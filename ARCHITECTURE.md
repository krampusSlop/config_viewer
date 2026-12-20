# Architecture

    dataDir  (settings.ini, read only) -> tools/build-data.mjs -> .data/<build id>/ -> browser loads pieces on demand
    imageDir (settings.ini, read only) -> image manifest        -> data/images.json  -> <img loading=lazy>, only for files that exist

## Parts
- `web/js/core/`: the model, no page drawing needed. Runs in Node (build) and in the browser.
  `classify` + `indexer` (build only) recognise files and index them; `entities`, `queries`, `scans` answer questions;
  `remote` (browser only) loads data on demand; `state` holds `S`; `text` reads tables and the TextMap.
  Some `core` files still import view helpers from `ui` (they build elements); they only run in the browser.
- `web/js/ui/`: the pages. `app` draws, `router` handles addresses and history, `prefetch` holds speed hints,
  `images` resolves game image paths, `crumbs` draws the path above a page's title, the rest is the prototype's view code
  split by topic. Currency Wars: `cw` (characters, equipment, Plot Armor, search), `cwservants` (the characters' servants),
  `cwmore` (the other categories, Expected Profit), `cwtables` (Store Items, the characters' special tables), `cwadvantages`
  (the Advantage Layout).
  Mechanics pages (tables of the game's rules): `mechanics`; a new one needs an entry in `core/mechanics.js` and a page in `ui/mechanics.js`.
- `tools/`: `build-data`, `build-site`, `serve`, `config` (reads `settings.ini`; every setting but `dataDir` has a default).

## Loading: Pending
Code reads data as if it were all there. `rows(kind)`, `def.body`, `S.configs.get(x).d`, `S.names`, `S.enums`, `en.row` and so on
throw `Pending(keys)` when a piece is missing. `render()` catches it, loads the keys and builds the page again.
Event handlers made with `h()` are wrapped in `guard()`, which does the same. Rules:
- Building a page, or a handler up to its last read, must not change anything: it may run several times.
- For lists whose items each need their own file, use `mapAll(list, fn)` instead of `map`, so they load in parallel.
- After `render()`, use `afterRender(fn)` for anything that needs the new page (scrolling to something).
- `prefetch.js` is only a hint: leaving something out costs a round trip, never correctness.

## Data files (`.data/<build id>/`)
| File | Content |
|---|---|
| `boot` | entities for the sidebar, table sizes, config names |
| `search` | per entry: file names and skill IDs for search (loaded on first use of the search box) |
| `skills` | every skill row's ID, name, trigger, table and the entries showing it (for the search page) |
| `defs` | name, kind, file and parent of every ability, modifier, template and pool; `instances`: modifier names AddModifier makes from a template (`ReferenceModifierName`), which have no definition of their own |
| `def/<n>` | one source file's definitions, its "mentioned by" links, its abilities' owners, the names the configs listing an ability give its inputs (`inputs`, see "Hashes of names"), the rows that give an ability its parameters (`adf`, `be`, `buffParams`, see "Parameters of abilities"), its modifiers' in-battle statuses (`status`: from MonsterStatusConfig, AvatarStatusConfig or StatusConfig by `ModifierName`), its text |
| `config/<n>` | one character / monster / event / servant config |
| `table/<kind>` + `text/<lang>/table/<kind>` | one table, and only the game text its rows use (one text file per language) |
| `text/<lang>/def/<n>`, `labels`, `skills`, `aliases` | the text a definition file uses; the entries' names (`[name, subtitle]` for Currency Wars entries, whose subtitle is game text too); the skills' names; every tooltip term with the underlined strings that stand for it (per language, see below) |
| `stage/<n>`, `stage/index` | StageConfig in pieces of 400, by StageID |
| `cwskill/<n>`, `cwskill/index` | GridFightFrontSkill (Currency Wars characters' On-Field skills, 12.8 MB) in pieces of 25 skill IDs with every level, by SkillID (`frontSkillRows` in `core/cw.js`) |
| `cwprofit` + `text/<lang>/cwprofit` | Currency Wars' Expected Profit: each season's quest tabs, quests, completion conditions and rewards (`profitData` in `core/cwmore.js`), made from QuestData, FinishWay, RewardData and ItemConfig, which are not sent |
| `scans` | max HP flags, linked HP, corrosion modifiers that stop at the Dirty HP threshold, the character with Elation Debt and its values, created Battle Events, characters that enemies turn yours into (need the whole data set): found by walking each monster's own abilities, where checks on its own ID are followed (`ownIdCheck` in `core/scans.js`) |
| `names`, `enums` | hash names, enum names |

The build id is a fingerprint of the sources, model code and build script, so files never change once written and cache
for good. Only `current.json` (which build) and `images.json` are checked every time.

Building is safe with several processes at once (two dev servers, `npm run data` beside `npm run dev`, `npm run build`):
- `.data/build.lock` lets one build run at a time; the next waits, then usually finds the data up to date. A lock whose
  process is gone, or older than 5 minutes, is taken over.
- Each build writes into its own `<id>.<process id>.tmp` folder, checks that every file it wrote is still there, then
  renames the folder into place and replaces `current.json` in one step. A failed build publishes nothing.
- `build-site` copies only the current build, holding the lock.
- In the browser, a data file that is gone because a newer build replaced the page's own (a rebuild, or new data on the
  host) makes the page reload onto the new build, keeping its address and history.

The dev server reloads open pages when something changes (`LIVE` in `tools/serve.mjs`; the built site has none of it). That
needs a connection that stays open, and browsers allow 6 to a site, all tabs together. So one tab holds it (Web Lock
`live`) and tells the others (BroadcastChannel `live`): with one per tab, the 6th tab froze the site. Pages from an earlier
run of the server reload once it is back.

## Addresses
`#/characters/1504?tab=abilities&def=NAME`, `#/monsters/ID?variant=ID`, `#/files/PATH`, `#/stages/as/3022/DIFFICULTY`.
`version=normal|novaflare`, `n=` picks among definitions sharing a name.
A monster opened from a stage adds `stage=STAGEID&wave=N[&group=I]&from=pf-2010`: the stage values are rebuilt from the stage
data (`ctxFromLink`), `group` picks the monster group in a wave with several (own elite ratio), `from` is the stage page for
"Back to stage". A link shows a plainer banner title ("Pure Fiction · stage … · wave 2"). "Show without stage" drops the
parameters. Sliders, scroll and the full stage title are in `history.state`: they survive Back, Forward and reload, not links.
`#/cw` is the Currency Wars section's landing page (`S.cwView` "home"), `#/cw/characters`, `#/cw/equipment` and
`#/cw/plot-armor` those of characters, equipment and Plot Armor, `#/cw/character/ID?version=off-field` a character page (the
Off-Field version of one with both; `tab=offfield` its Off-Field Eidolon/Light Cone tab, `tab=table` the special table some
have, as do some Bonds and a Voyage Companion), `#/cw/servants` and `#/cw/servant/ID?tab=abilities|text&version=off-field&star=2`
the characters' servants (ID: the character's),
`#/cw/equipment/ID?tab=abilities|recipes&season=1` an equipment page, `#/cw/plot-armor/ID?tab=abilities` a Plot Armor page,
`#/cw/bonds`, `#/cw/investment-strategies`, `#/cw/investment-environments`, `#/cw/voyage-companions`, `#/cw/opponents`,
`#/cw/affixes` the other indexes' landing pages and `#/cw/bond/ID?tab=abilities` (`version=ID` one of a Bond's versions),
`#/cw/investment-strategy/ID?tab=abilities`, `#/cw/investment-environment/ID`, `#/cw/voyage-companion/ID`,
`#/cw/opponent/ID`, `#/cw/affix/ID?tab=abilities` their entries, `#/cw/items` and `#/cw/item/ID` the items no index lists
(resources have words for IDs: `#/cw/item/Exp`), `#/cw/store-items` and `#/cw/store-item/ID?tab=abilities` the Store Items
(`#/cw/store-item/320`, `#/cw/store-item/trailblaze-101`), `#/cw/advantage-layout` and `#/cw/advantage/ID?tab=abilities` the
Advantage Layout (`#/cw/advantage/1031`; a season's: `#/cw/advantage/s2-2011`) (`KIND` in `core/cwmore.js`), `#/cw/expected-profit` the
season's quests, and
`#/cw/search?q=TEXT&show=plot&index=basic&etags=1,6&ematch=all&ptags=1,7&pmatch=all&pdiff=0,3&group=miracles,trail&plane=1,3&season=all` its search page
with filters (see "Currency Wars" below; `tags=`, `match=`, `diff=` are still read as `ptags=` …, `btype=` and `quality=` as
`group=`); `season=` is left out for the latest season, `season=all` is all seasons together.
The way up (user, 2026-12-12): every page but the home page, `#/cw` and the stage pages has a path above its title
(`ui/crumbs.js`: "Currency Wars › Store Items", "Viewer › Characters"; real links, so they open in new tabs), and the top
bar's button of the section you are in goes to its landing page (from another section it returns to where you were there).
`#/search?q=TEXT` is the search page (Enter in the search box or "Advanced search", `ui/search.js`; filters: `show=characters&type=regular&rarity=5&path=Warrior&element=Fire&sort=hp&dir=asc`): entries with IDs and what matched,
skills by ID or name (from `skills`), ability definitions by name. Entries the lists hide (`e.hidden`: FateRin and
GridFight skill pools) and their pool definitions are left out unless "Include hidden entries" is ticked (`&hidden=1`). An address that names nothing shows "Nothing here" and
stays in the address bar. Another entity or stage page starts at the
top; tabs, definitions and settings on the same page keep the scroll (`pageOf` in `app.js`).

## Visitors' storage
The site may be hosted publicly, so it must not fill visitors' caches. It fetches only what the pages they open need, stores
nothing in Cache Storage or IndexedDB (in localStorage only the chosen language, in sessionStorage one number), and leaves eviction to the browser's
HTTP cache. Don't add whole-data downloads, service-worker precaching or prefetching beyond what a page reads.
Known cost: a new data build changes every file's address, so after an update returning visitors fetch again what they open.

## Adding things
- A new table: copy it into the data folder, recognise it in `classify.js`, read it with `rows('kind')`.
- A language: put its TextMap in the data folder; the build finds it and the site offers it (see "Data folder").
- An image: `imgEl(row.SomePath, alt, cssClass)` returns null when the file does not exist.
- A number: never round without saying so (user: every hidden decimal is at least on hover). `fmt` (up to 6 decimals), `list`,
  `round2` and `stat3` in `ui/dom.js` see to it. What `fmt` returns is text that carries the full value between two marks
  when it was shortened, also inside longer text ("0.001%", "[0.001, 2]"); `h` turns it into the hover text, adds "Full value: …"
  to an element that has one already, and writes the full value where the text is itself a hover text. For another
  rounding use `brief(text, number)`; text that is not put on the page by `h` needs `withFull` (as in `gameText`).
- An ID field: `ID_FIELDS` in `ui/ability.js` names the fields of abilities whose set number is linked to its entry, `ID_TASKS`
  the tasks a field counts in where its name means other things elsewhere. CustomValues that are a monster's ID are linked by
  `customLink`, whatever their name.

## Data folder
`dataDir` may be laid out any way. The build reads every `.json` file under it, at any depth, and skips `.layout.json`
files and everything else. Files are recognised by their content (`web/js/core/classify.js`), so moving a file to another
folder changes nothing, with these exceptions:
- **File names matter** for tables that share a shape with others: the stage and endgame tables (`StageConfig`,
  `StageInfinite*`, `InfiniteEliteGroup`, `Challenge*`, `ScheduleDataChallenge*`, `MazeBuff`, `CocoonConfig`,
  `MappingInfo`, and for Voracity Corrosion `StageInvasionConfig`, `StageMonsterInvasionParam`, `StageInvasionBuff`, `ActivityVoracityInvasionBuf`, and for the Mechanics pages `AvatarBreakDamage`, `ElationBasicLevelDamage`, all optional:
  `core/corrosion.js`), `EliteGroup`, `HardLevelGroup`, `CommonAvatarSkillConfig` and the Currency Wars tables (`GridFightEquipment`,
  `GridFightItems`, `GridFightConsumables`, `GridFightEquipCategoryInfo`, `GridFightSeasonItem`, `GridFightCraftConfig`,
  `GridFightSeasonCraft`, `GridFightEquipUpgrade`, `GridFightEquipTag`, `GridFightConstCommon`,
  `GridFightRolePropertyConfig`, and for Plot Armor `GridFightSpotLight`, `GridFightSpotLightTag`, `GridFightSpotLightRemark`,
  `GridFightRoleRecomSpotLight`, `GridFightRoleBasicInfo`, `GridFightTraitBasicInfo`, `GridFightSpotLightMazebuff`,
  for characters `GridFightRoleStar`, `GridFightRoleSkillDisplay`, `GridFightRoleRecommendEquip`,
  `GridFightServantStar`, `GridFightServantSkill` (it would join the Viewer's servant skills), `GridFightBackServant`,
  `GridFightEquipRecommendRole`, `GridFightFrontSkill`, `GridFightRoleTagInfo`, `GridFightBackRoleRank` (it shares its shape
  and, for 42 characters, its IDs with `AvatarRankConfig`), `GridFightBackRoleExRank`, `GridFightBackEquipment`,
  `GridFightRankSkillModify`, `GridFightRankAttachment`, `GridFightFrontSpecialSP`, also `StatusConfig`, `ActivityAvatarConfig` and `SpecialAvatar`, which are kept apart from the Viewer's statuses and characters they
  would join by shape (of `ActivityAvatarConfig`, the characters with a config in `Activity/Avatar` are Characters with the tag Event: `core/entities.js`); for the other indexes and Expected Profit `GridFightTraitLayer`, `GridFightTraitMazebuff`, `GridFightTraitMazebuffPlus`, `GridFightAugmentMazebuff`,
  `GridFightTraitRemark`, `GridFightSubTraitBasicInfo`, `GridFightSeasonTraitShow`, `GridFightAugment`, `GridFightSeasonAugment`, `GridFightAugmentRemark`,
  `GridFightPortalBuff`, `GridFightSeasonPortal`, `GridFightPortalRemark`, `GridFightNpcConfig`, `GridFightBasicBonusPoolV2`,
  `GridFightCombinationBonus`, `GridFightPetPal`, `GridFightPetPalEff`, `GridFightPetPalEffHandBook`, `GridFightCamp`,
  `GridFightCampSeason`, `GridFightMonster`, `GridFightAffixConfig`, `GridFightAffixMazebuff`, `GridFightForge`,
  `GridFightGamePlayResource`, `GridFightTalent`, `GridFightSeasonTalent`, `GridFightDivisionStage`, `GridFightDivisionInfo`,
  `GridFightDivisionLevelShow`, `GridFightSeasonModule`, the store and special tables named under "Currency Wars" below,
  `ActivityQuestRewardConfig`, `ActivityQuestRewardTab`, `ActivityQuestRewardData`, `QuestData`, `FinishWay`,
  `RewardData` and `ItemConfig`; `CW_TABLES` in `classify.js`), `AvatarPropertyConfig` (the game's stat names) and
  `AvatarStatusConfig` / `AvatarStatusConfigLD` (characters' statuses; by shape they would join MonsterStatusConfig).
  Tables only the build reads are not written to `.data` (`BUILD_ONLY` in `build-data.mjs`: the `PARAM_TABLES`, StatusConfig,
  AvatarStatusConfig, SpecialAvatar, GridFightAugmentMazebuff, GridFightEhanceMazebuff, GridFightRankAttachment,
  GridFightSpecialModify, GridFightOrb, BattleAchievement, the bonus tables, the rank tables (GridFightDivision…), the quest,
  reward and item tables). Five tables are made by the build: `cwCoin`, ItemConfig's Gold Coin row, `cwTalentItem`, its row of
  what Advantages cost, `cwModify`, GridFightSpecialModify by skill, `cwGives`, what the Bonds' trials and amounts give, and
  `cwSupplies`, what every run starts with. `AvatarConfigEnhanced`
  and the monster `*Unique*`/`*Test*` tables are left out on purpose. "Servant", "BattleEvent",
  "AvatarSkill" and "Avatar" in a name tell some skill and source tables apart. So keep the game's file names (an
  8-character hash prefix such as `0a1b2c3d-` is ignored).
- **Parameters of abilities** (user, 2026-12-12: "do the replacement with #ADF_1 on hover everywhere"): `#ADF_1`, `#ADF_2`, …
  are parameters 1, 2, … of the table row that starts the ability: the `ParamList` of a stage buff (`InBattleBindingKey`
  names the ability: `MazeBuff`, `RogueMazeBuff`, the Currency Wars `…Mazebuff` tables, …), of a Pure Fiction wave
  (`StageInfiniteWaveConfig`), of Currency Wars equipment, a raid target, … Not the list of the entry that has the buff,
  which can differ. Proof in the data: a task that reads buffs by position (`SetDynamicValueByMazeBuffConfig`) fills
  `#ADF_1` from "MazeBuffID 3113799, Index 1", and its 395 uses all stay within the buff's list, counting from 1. That
  task also reads parameters under other names; it shows their values too. The build finds the rows of each ability
  (`givenParams` in `build-data.mjs`; any table with a ParamList that names one; a sub-ability such as `…_Insert` takes
  those of the ability it is named after), `givenInputs` in `core/queries.js` makes them inputs: one value as a number,
  several as 0.4/0.6 (levels, or rows of different entries; on the page of an entry with rows of its own only those),
  more than 8 different lists as the name with the range on hover. `#BattleEvent_P1_ADF`, … likewise from
  `BattleEventConfig`. Positions that are 0 in every row of a table are padding and give nothing: `FateMazeBuff` fills its
  lists up to 20, while FateChess reads its bonuses from `#ADF_11` to `#ADF_14` ("by #1% (+#11%)"). The values fill in
  formulas, worked-out damage lines, comparisons, the list of declared inputs and the texts of in-battle statuses
  (`ReadParamList`). A task that sets `#ADF_n` keeps the name. 12 tables are in the data folder only for this
  (`PARAM_TABLES` in `classify.js`, build only, all optional).
- **Configs** of characters, monsters, servants and Battle Events are found by the file name their table row points to
  (`JsonPath`, `JsonConfig`, `Config`): they keep their names too, in any folder.
- **Older versions:** a folder at the top of the data folder named after a game version (`4.6`) holds files of that version,
  for what the current one no longer has (user, 2026-12-12). It is optional. Its tables are kept apart from the current
  ones of the same name, and only those in `OLD_TABLES` (`classify.js`) are read: `GridFightAffixConfig` as `cwAffixOld`,
  Season 1's Affixes, `GridFightSeasonTalent` as `cwSeasonTalentOld`, Season 1's Seasonal Advantages, and `ItemConfig` as
  `itemOld`, just the row of the item they cost, which had another name and icon. Its TextMaps fill in texts the current ones
  lack (they are read first, so the current ones win) and may hold just those. The game also gives a text key another text in a
  later version (Season 2's Advantages took over the keys of Season 1's), so each text of an older version is also filed under
  "4.6|<hash>", and the rows of its tables refer to it so (`addTexts`, `withOldTexts` in `core/indexer.js`); a row's raw data on
  a page shows the plain hash. Deeper folders named like that (`Config/ConfigAbility/GridFight/4.7`) are the game's own.
- **Folder names** only show in the site: an Ability file's address is its path inside the data folder
  (`#/files/Config/ConfigAbility/…`, so moving it changes its address); a skill pool's subtitle is its folder (none for
  `ConfigCommonSkillPool`); pools in `FateRin` or `GridFight` folders are hidden from the lists; two Ability files with
  the same name are told apart by their folders.
- **One table in several files** (`AvatarSkillConfig`, `…LD`, `…Trial`) is joined, so do not keep two copies of the same
  table: their rows would show twice. Where an ID is in two files, the first file in path order wins.
- **Text:** every TextMap is one language, named after it: `TextMap<LANG>.json` (`TextMapEN`, `TextMapJP`, …), also
  `TextMapMain<LANG>` and parts such as `TextMapKR_0` / `TextMapKR_1`, which are joined. Every language found becomes a
  choice in the site's language menu (hidden when there is only one); `language` in settings.ini is the default one.
  The default language is read with the other files; the others are read one at a time at the end of the build (each
  adds about 1.5 s and 14 MB; all 13 make a 23 s build of 214 MB). `languages` in settings.ini limits which are built.
  Node runs the build with `--expose-gc` so each language's TextMap is freed before the next (peak 1.25 GB instead of
  2.9 GB with all 13); the npm scripts and the dev server's rebuilds pass that flag. Visitors' choice is kept in their browser (localStorage `hsr-lang`); changing it reloads
  the page. A text file shaped like a TextMap but named otherwise counts as the default language. `hashes.json` (from
  `resolve_hashes.py`) is recognised by content too.
- **Hashes of names:** configs store many names (inputs, dynamic values) as a 32-bit hash (`stableHash` in `core/decode.js`).
  `hashes.json` lists `{"hash": ["name", …]}` and is final for every hash in it: a name taken out by hand does not come
  back (`ca6`, which has the hash of `max`), and an empty list keeps the number. For hashes it lacks, the build tries
  every string of the config and ability files (`core/indexer.js`), as the list can be older than the files. Inputs that
  still have no name get what the configs listing the ability say they are read from, "Skill04[0]": the build finds these
  per ability (`inputNames` in `build-data.mjs`; no two configs disagree) and `paramMap` fills them in where the page's
  entity does not know the input, above all on pages of ability files, which belong to no monster or Battle Event (user,
  2026-12-12: hashes stayed numbers there). The hover text names the config; a value is only shown where a page has one
  entity. Where the page does know an input's source, the hover text is the source and then the name, if there is one:
  "SkillP01[3]: #SkillP01_P4_LifeTime" (`inputSource` in `ui/ability.js`; user, 2026-12-13: the source alone hid the
  name). TextMap keys are another, 64-bit hash, and never in this file.
  How the names are built (2026-12-12; each of the 1,224 names that could be checked against a config's ReadInfo has the
  right source and position): `#<read from>_P<position, from 1>_<what it is>`. TriggerKey Skill04, Index 0 is
  `#Skill04_P1_DamagePercentage`; Eidolons are `#SkillRank_Rank01_P1_…`, traces `#SkillTree_PointB1_P1_…`, Light Cones
  `#SkillEquip_P1_…`, relic sets `#SkillRelic_104_4_P1_…`, event versions of characters `#Activity_ModifiedSkill_P1_…`,
  `#Activity_Stage_P1_…`, `#Activity_FR_P1_…`. Inputs no config reads from a table (set in battle) follow no such rule:
  `MDF_…`, `_…`, `ADF_…`.
- **Markers in game text:** readings over a word (`{RUBY_B#reading}base{RUBY_E#}`, furigana in Japanese) are shown
  above the word in descriptions and dropped elsewhere (names, titles, search); `{F#her}{M#him}` becomes "her/him";
  of `{LAYOUT_MOBILE#…}{LAYOUT_CONTROLLER#…}{LAYOUT_KEYBOARD#…}` the PC wording is kept; `{SPACE}` is a space;
  `{NICKNAME}` is "Trailblazer" (in English, in every language); `{TEXTJOIN#n}` is left as it is.
- Underlined keywords are matched to the text's terms in any script (`termsFor` in `core/terms.js`, used by the page
  and the build): English plurals and word beginnings for Latin script (French l'/d' dropped; a hyphenated word counts
  its parts of 3 letters or more, so German "Wind-WDS-DUR" holds "WDS-DUR"); Russian case and verb endings taken off before comparing; for
  Chinese, Japanese and Thai, which have no spaces, and Korean, which attaches particles to words, a term matches when
  its characters appear in the word in order, and more loosely when the two share a run of 2 characters (4 in Thai,
  which writes vowels and tone marks as separate characters; Japanese 行動順 and 行動前倒し); several terms tied only by
  such a run count as no match. A term is also taken when it is the only listed one sharing anything with the phrase;
  several are shown when they are equally close. Aliases
  confirmed in game go in `ALIASES`.
- `text/<lang>/aliases` (made by the build, one per language): every term in the tooltip lists, with its name and
  every underlined string that stands for it in that language's text, most used first. The page looks there only for
  underlines its rules place no term for, takes the term when exactly one listed term has the string, and loads the
  file (3-4 KB compressed) the first time that happens. Strings come from the rules (leaving out ones taken only
  because the text listed nothing closer, which would carry over to texts where they are not that term), and in the
  other languages also from lining up with the default language's version of the same text: as many underlines, one
  phrase (once or repeated) that no rule places, exactly one term the default language matched and this one did not,
  and every other term underlined as often as there (French "guérit" where English underlines "reinstates"). Such a
  phrase is kept when it lines up in at least half of the texts that list the term and underline it unplaced. This
  also takes in places where a translation underlines a different word than English (Spanish underlines the skill
  name "Destello trascendental" where English underlines "action advances"); the term shown is then the one the game
  shows for that text.
- `SkillTreePointPreset_*.json` (skill-tree presets of trial characters) are recognised by content.
- Files it does not recognise are listed on the home page under "Source files not used".

The site was built and tested with a hand-picked data folder (tables, the configs and ability files it uses, and the
TextMaps of 13 languages). Pointing `dataDir` at a whole game data dump has not been tried: it would bring thousands of
files the site does not use.

## Modifiers' in-battle statuses
A modifier the game shows as a status has a row in MonsterStatusConfig (monsters), AvatarStatusConfig (characters) or
StatusConfig (everything else: stages and modes, Currency Wars, Battle Events, …); the three name different modifiers.
The build gives each definition file its modifiers' rows (`status` in `def/<n>`, `Def.status` in `core/remote.js`), and
the abilities tab shows the modifier's status name, type, description and the values its #1, #2, … read
(`ReadParamList`) in every part of the site (`statusBox` in `ui/monster.js`; user, 2026-12-12: "whenever a modifier has
a description, add it in the abilities tab, this is for all viewers"). The single-file viewer showed MonsterStatusConfig's
only: the other two, and the table name and effect after the title, carry class `add`.

## Additions over the single-file viewer
The site grew out of a single-file viewer. Text it adds to what that viewer showed carries a class: `sid` (skill IDs, Participant IDs),
`via` ("from template" notes) and `add` (other added values: Initial AA on stage pages, a skill's next action delay).
A local comparison test kept outside the project leaves those out, so give new additions the same classes (`add` when
no other fits).

A skill's `DelayRatio` (MonsterSkillConfig; also two Battle Event skills) sets its user's next action at ratio × base
action value, as the template's `InitialDelayRatio` does for the first action (both confirmed by the user). Shown,
where not 1, as "Next action delay: 25%" / "Next action AA: 60%" on Skill text and in the Abilities tab's skill
reference values (`nextAction` in `ui/monster.js`), and the initial one on stage pages as "Initial AA: 50%".

Other additions: on the Skill text tab a skill's name links to its section on the Abilities tab (`skillHeading` and
`abilityOfSkill` in `ui/text.js`; characters, servants, Battle Events and monsters). A skill whose level follows another character's Eidolon (Aeon ★ Aha's Eidolon 0/2, `AvatarSeriesSkill`)
has the same Eidolon buttons on the Abilities tab as on the Skill text tab (`eidolonPicker` in `ui/ability.js`), in
place of the skill level menu, which does not apply to it.

The Abilities tab of an entry with a config file (characters, monsters, servants, Battle Events, Currency Wars characters)
starts with that file (`configBox` in `ui/ability.js`, class `add`; user, 2026-12-13): the inputs it declares, with their values on the
page, its `CustomValues` and its raw JSON, each filled when opened. An input is marked "not used" when none of the entry's own
abilities, modifiers and task templates reads it (by hash in `DynamicHashes` or `Hash`, by name in any text, or in the
`ReadParamList` of a modifier's status), nor the config itself; another entry's ability may.

IDs in abilities are followed by a link to the entry (class `add`), as `EventID` always was: Battle Events, servants, monsters and
characters by the fields in `ID_FIELDS` (user, 2026-12-13), also in lists and where the number is a formula of one fixed
value. A monster ID of 9 digits ending in 00 is the monster without the 00: 800205000 is 8002050 (no monster ID of any
version ends in 00). An ID without an entry stays a number.

Battle Event parameters: an ability input with ReadInfo `{Type: "BattleEvent", TriggerKey: "#BattleEvent", Index: n}`
(named `#BattleEvent_P1_ADF`, `_P2_`, … for Index 0, 1, …) is the Battle Event's BattleEventConfig `ParamList[n]`, the
list its Overview shows as Event parameters and its description's #1, #2, … use. `paramMap` fills these in wherever the
abilities are shown for a Battle Event (its own page, or a monster page's linked Battle Events); on an ability file's own
page there is no Battle Event, so they stay names. The value's hover starts with `#BattleEvent[n]:`, which the local
comparison test uses to turn it back into the name the single-file viewer shows.

A Battle Event's Overview shows its own texts from BattleEventConfig with #1, #2, … filled from its `ParamList`
(`eventTexts` in `ui/overview.js`, class `add`): the description (`DescrptionText`, a text key) and the action bar's
(`ActionBarDescrptionText`), the latter only where it is worded differently (otherwise "The action bar shows the same
text.").

AttackType names: in ability views, an AttackType (fields `AttackType`, `AttackTypes`, `OriginalAttackType`,
`RegardAttackType`, `ExtraAttackTypeMask`) is shown as the kind of DMG it is, with the internal name on hover
(`ATTACK_TYPE_NAME` / `attackTypeName` in `ui/ability.js`, class `atype` with `data-raw`): Normal Basic ATK DMG, BPSkill
Skill DMG, Ultra Ultimate DMG, Maze Technique DMG, ElationDamage Elation DMG, Assist Assist Skill DMG, Servant
Memosprite Skill DMG, Insert Follow-Up ATK DMG, Pursued Additional DMG, DOT DoT DMG, ElementDamage Break DMG,
TrueDamage True DMG, MazeNormal Overworld Basic ATK DMG (the game's name for the overworld attack in voice line
titles, VoiceAtlas), Unknown Consume (assumed: only on LoseHP / LoseHPByRatio). The names are the user's (2026-12-10). No game table names attack types, and most of these phrases exist only inside
sentences, so there is no text of their own to translate: they are the site's own English labels in every language.
Level and QTE have no name. The camera and character settings' own AttackType values (RangeAttack, MeleeAttack) have
none either, so they stay as they are.

Monster ranks: `CompareValue` of ByCompareMonsterRank, ByComparePreShowStanceBreakMonsterRank and
ByCompareAllWaveMonsterRank gets the rank name after the number, "3 (Elite)" (`MONSTER_RANK` in `ui/ability.js`, class
`add`): 1 Minion, 2 MinionLv2, 3 Elite, 4 LittleBoss, 5 BigBoss. Inferred: no table pairs them, but the game lists
the ranks in this order everywhere (MapRotationGlobalConfig, GameCoreConstValue MonsterRankScore, MazeConfig
WeakPointParaByMonsterRank); the user's understanding is the same.

## Currency Wars
A section of its own (top bar button, `S.mode` `cw` and `cwsearch`), like Stages, built from the GridFight tables
listed under "Data folder". Model: `core/cw.js` (also run by the build); pages: `ui/cw.js`. Its entries are entities
of group "Currency Wars equipment" (one per `GridFightEquipment` or `GridFightConsumables` ID, named from
`GridFightItems`), with `cw: {cat, tab, seasons, pair, up, banned, tags}` in `boot`, of group "Currency Wars Plot
Armor" (one per `GridFightSpotLight` ID, see "Plot Armor" below), with `cw: {plot, tab: 'plot', tags, diff, seasons,
abilities}`, and of group "Currency Wars characters" (one per `GridFightRoleBasicInfo` ID, see "Characters" below),
with `cw: {char, tab: 'costN', cost, seasons, versions, avatar, family, main}`. They stay out of the Viewer's lists,
home cards and search page; links to them (`openEntity`) open the section.
- **Sidebar:** "Advanced search" (the search page), a season picker (seasons from `GridFightSeasonItem`; the latest by
  default, `S.cwSeason`), then "Characters" (their landing page) with the index's categories, 1- to 5- and 7-Cost
  Character (user, 2026-12-11), their "Servants" (2026-12-14), then "Equipment" (the section's landing page) and the Equipment Index's tabs as the game names them (user, 2026-12-06): Basic,
  Advanced and Privileged Equipment, Faction Emblem, Consumables, Other Equipment, plus "Unindexed Equipment" for the
  season's entries the index leaves out. Tab by `EquipCategory` (`TAB_OF`): Other Equipment holds Diamond, ?, ???,
  Treasure Gem, Other, Meal, Express and Hacking Components and Fixed Equipment; unindexed are the consumables on
  `GridFightConstCommon` `GridFight_EquipAtlas_BanList` and the type Plot Armor (`SpotLightEquip`: the 4 Components
  that Plot Armor gives, such as Blade Collector's Starcleaver Blade). Season 2 then has the 154 entries the user counted in game. The data
  has no list of the index's tabs (the client draws them; only their names are in the TextMap), and the ban list
  exists only since 4.7, when Season 2 came. Season 1 can no longer be checked in game: its Bond Equipment is in Other
  Equipment (user), and so are its Destiny Components, which is assumed and said so on the page (`TAB_NOTE`; the user
  remembers them in the index). Season 1 then has 156 and no unindexed entries.
  Advanced and Privileged lists are in recipe order (last four ID digits), the rest by ID. Then "Plot Armor" (its
  landing page) and one group, "All Plot Armors", the one tab of the game's Plot Armor Index (by ID; a group so the
  sidebar stays short, user 2026-12-11). Groups open on a click, while searching, or when they hold the entry on
  screen (`S.cwOpen`; keys `costN` and `plot`). A season without Plot Armor (Season 1) has no Plot Armor in the
  sidebar.
- **Search:** the search box searches this section's entries while in it (name, type, ID, Plot Armor tags, ability and
  internal names; the Viewer and the section keep their own text). Enter opens `#/cw/search`, also with an empty box,
  and so does "Advanced search": the search page with filters (`S.cwFilter`, in the address): the season (the
  sidebar's, so the latest by default; or every season, `season=all`; user 2026-12-11), what to show (all, characters,
  equipment, Plot Armor: `show=chars|equipment|plot`), for equipment its Equipment Index tabs (`index=`) and tags (`etags=`, `GridFightEquipTag`, any or all:
  `ematch=all`), for Plot Armor its tags (`ptags=`, any or all: `pmatch=all`) and enemy difficulty (`pdiff=`, 0 for
  none). A kind's filters narrow only its own list; with "All" each kind's filters fold away until opened or set
  (`S.cwFilterOpen`). With an empty box and no filter nothing is listed; a filter lists everything it lets through
  (`show=plot` lists all Plot Armor); the season alone lists nothing. The text is also looked for in tags, descriptions,
  characters' Bonds and titles (every version of a character is listed) and, for Plot Armor, its related characters (compatible, and recommended as the game shows it: "Anaxa" lists the Plot
  Armor for Anaxa; user 2026-12-11), with what matched. Enter on the search page keeps the filters; from any other page
  it starts without them. Changing a filter keeps the scroll (`pageOf`). Results come in tables: Characters, Equipment
  and Plot Armor.
- **Equipment page:** Overview (description with parameters, facts, stats, tags, rules, synthesis recipes of the shown
  season, table rows; stats by their names in `GridFightRolePropertyConfig`, else `AvatarPropertyConfig` (Break
  Effect), as percentages except flat amounts (names ending in SP or Delta: Initial Energy), with the stat's term
  on hover where the table names one; Components (EquipType `Implants`) get a "Component slot" line: one per character
  apart from the equipment slots, per `GridFight_AvatarDressImplantsNum` / `GridFight_AvatarDressEquipNum`, confirmed
  by the user), Abilities (the row's `AbilityName`, with the usual ability view) and Recipes (what makes it and
  what it is used to make, in the shown season, with a count for other seasons). An entry not in the chosen season
  opens in its own latest season. Recipes: `GridFightCraftConfig` (`CostEquipList` → `CraftEquipID`), seasons from
  `GridFightSeasonCraft`.
- **Advanced / Privileged:** `GridFightEquipUpgrade` pairs (also Trash Bag / Golden Trash Bag) get a switch above the
  tabs. It keeps the tab, the definition and the scroll position (`pageOf` counts both as one page). All 52 pairs use
  the same ability; their parameters differ.
- **Ability values** of equipment (for all others see "Parameters of abilities"): `#ADF_1`, `#ADF_2`, … (DynamicValues with
  ReadInfo `None`). `paramMap` takes `#ADF_n` as the equipment's `ParamList[n−1]`: every `#ADF_n` the 174 equipment abilities
  read lies within the row's ParamList, descriptions use the same positions (`#2[i]`), and the user confirmed the
  values in game (Anti-Grav Boots 12% / 24%). Hover shows the source.
- **Descriptions:** a placeholder without a format (`#1` in Awesome Shades' "#1/#2/#3[i]") is filled as well when
  there is a parameter for it; the game shows 180/240/300 there (user). Only in this section: other game text uses
  `#1` as plain text ("Genius Society member #1"). `<gridfightinfo type=item id=N>` (Plot Armor texts) is the item's
  name from `GridFightItems`, `type=role` a character's; `<gainotherroletrait>` is dropped. `JsonPath` names a level
  config (`Config/Level/GridFight/Equip/…`), which the game data does not include.
- **Plot Armor** (`GridFightSpotLight`, 82 rows, the 82 the user counts in game): its own landing page
  (`#/cw/plot-armor`: the tags and enemy difficulties with their counts, each opening the search page with that
  filter, and a table of all Plot Armor with tags and enemy difficulty, by ID, which matches the game's index as far
  as the user has seen it) and a page with Overview and Abilities. Overview: description (`Desc`, `EffectParamList`),
  remark (`GridFightSpotLightRemark`: "Current Boost: [a value from the run]"), Bond (`TraitID`: name and first line
  from `GridFightTraitBasicInfo`; its levels, `GridFightTraitLayer`, are not shown), tags (`Tag`, names from
  `GridFightSpotLightTag`, in game order; each opens the search page with that tag), enemy difficulty
  (`EnemyDiffLvAdd`, "+5"; the game: "Certain Plot Armors will increase enemy difficulty"), Compatible Characters
  (`SuitableAvatarList`, the game's "Compatible Character" list, in its order; user 2026-12-11), Recommended for
  (`GridFightRoleRecomSpotLight`: per character an on-field (`Front`) and an off-field (`Back`) row, each with a
  first list (up to 4) and a second one. The game shows a character's first list as its recommended Plot Armor, from
  the row of the character's own `FrontBackType` (user's examples: Yunli, Fugue, and March 7th (The Hunt), off-field,
  with Off-Field Expert). Characters without a type whose rows differ (Clara, Blade, Mydei, Phainon, Hysilens) count
  for either row, marked "(on-field row)"; the other type's row and the second lists are shown apart, as not in the
  index; `recommendations` in `ui/cw.js`), the equipment its text or parameters name (links; equipment pages list the
  Plot Armor naming them), `IsCarry` and `IsOCEffective` as they are, the level config and parameters. Characters are
  `GridFightRoleBasicInfo` IDs (the character ID in Season 1, character ID × 100 + 2 in Season 2) shown by the Viewer's
  character name, else by `ActivityAvatarConfig` (King Pom-Pom, 6042); a name several share (Aeon ★ Aha: 151112,
  151122, 151132) once, with their IDs. Seasons: the data gives Plot Armor none; it is listed in the seasons of the
  characters its tables name (`GridFightRoleBasicInfo` `SeasonID`: all Season 2, `plotSeasons`), which agrees with
  the game (the user: Plot Armor came with Season 2), so Season 1 has none.
- **Plot Armor abilities:** `GridFight_SpotLight_01.json` holds `StageAbility_GridFight_SpotLight_<ID>` for 30 of the
  31 `GridFightSpotLightMazebuff` IDs (the buff's `InBattleBindingKey`; 131000031's is in no file). No table ties
  them to Plot Armor: the Plot Armor's level config (`JsonPath`), which is not in the game data, would. The build
  links them where the data allows (`plotAbilities` in `core/cw.js`; result in `cw.abilities` in `boot`, so the
  browser never loads `StatusConfig`): 23 by `StatusConfig` naming the in-battle status of one of the ability's
  modifiers exactly as the Plot Armor ("Reaper"), Poison Expert by a status ("Deconstruct") quoted in its description,
  and Soul Striker and Joint Follow-Up ATK by the buff's `ParamList` equalling their `EffectParamList` and no other's.
  The Abilities tab shows them with the usual ability view (sub-abilities such as `…_FireBall` too) and a note saying
  how each was linked and that the level config is missing. `#ADF_n` are the buff's parameters; inputs the level config or
  the battle would set (`MDF_KillLine`, …) show as names. Unlinked: 4 abilities
  (listed, as links to their file's page in the Viewer, on the Plot Armor landing page and on the Abilities tab of
  Plot Armor without one) and 131000031, whose ability is in no file.
- **Characters** (`GridFightRoleBasicInfo`, 77 in Season 1, 63 in Season 2; user 2026-12-11): an ID is the character
  ID in Season 1 (with a digit added for a few versions: 11011, 12041), character ID × 100 + 2 in Season 2 (with a
  version digit before the 2: Aeon ★ Aha 151112, 151122, 151132). Named as the Viewer's character, else from
  `ActivityAvatarConfig` (King Pom-Pom, 6042). Cost: `Rarity` (1 to 5), but 7 for `GridFight_SevenPriceRoleIdList`
  (Aha 151132; the user: Aha costs 4, 5 and 7). Versions of one character in a season are entries of their own
  (`family`) with a switch between their costs that keeps the place; the index lists the character once (`main`),
  under its highest cost (user: Aha only under 7-Cost Character; Season 1: Bronya 5/5, Jing Yuan 1/3/5, Silver Wolf
  LV.999 3/4/5), ties broken by `GridFight_InitialExceptRoleIdList`. On-Field and Off-Field versions: a character with
  a `FrontBackType` has only that one, one without has both (`GridFightRoleStar` has `Front…` and `Back…` data
  exactly so), switched on the page (`S.cwVersion`, `version=off-field`, not a new history entry, like Normal /
  Novaflare). Page (`rolePage`): the version's description (`GridFightRoleStar` `FrontOneWordDesc` /
  `BackOneWordDesc`, the same for every star), the character in the Viewer, cost, index category, versions, title and
  role tags (`GridFightRoleSkillDisplay`: "The Great Performer", DPS), Bonds (`TraitList`), recommended equipment
  (`GridFightRoleRecommendEquip`) and Plot Armor (`GridFightRoleRecomSpotLight`) of the version, first lists with the
  second lists apart, the Plot Armor listing it as compatible, star levels, `ChargeType`, its Battle Event and config.
  From the user's screenshots of Clara's index (2026-12-12): the title with the types of the skills the version shows
  (`shownTypes`), role tags by the game's names (`GridFightRoleTagInfo`; both versions' together), Character Details (HP,
  SPD Amplification, Base On-Field, Off-Field, Healing and Shield Strength per star from `GridFightRoleStar`, then what the
  game's screen leaves out, and `GridFightRankAttachment`'s DMG Amplification per Eidolon, `cw.eidolons`), Energy at the
  start and at most, or the Off-Field version's gauges (`ChargeType`: MaxSP Energy, EnergyBar Charge, Speed SPD), and the
  two Basic Equipment each recommended equipment is made of. Tab Off-Field Eidolon/Light Cone (`roleOffField`, characters
  with an Off-Field version): `BackendRankList` → `GridFightBackRoleRank` (with `GridFightRankSkillModify`: which value of
  which skill it changes, counted from 1 like #N), Jing Yuan's `GridFightBackRoleExRank`, and `GridFightBackEquipment`
  (one Light Cone, its values at each Superimposition).
  Plot Armor and equipment pages link
  to characters (the version where only one is concerned); equipment pages list the characters recommended for it
  (`GridFightEquipRecommendRole`) and those whose recommended equipment lists it. Landing page `#/cw/characters`: a
  table per category (versions, Bonds, title).
- **Character abilities and skills** (user, 2026-12-12: bring them in): tabs Abilities and Skill text with a star
  switch (`S.cwStar`, `star=`; 1★ by default) beside the version switch. `roleView(en, version, star)` in `core/cw.js`
  is the character as the ability view and skill lookups take it (`cwv`): On-Field, its config (`GridFightRoleStar`
  `JsonOverrideConfig`, `Config/ConfigCharacter/GridFight/…`, a complete config of its own, `CharacterOverrideConfig`
  naming the character's config as `ParentConfigPath`), the star's skills (`SkillOverrideDest`, which replace the
  character's skills `SkillOverrideSrc`, and `FrontShowSkillIDList`: `GridFightFrontSkill`, every level) and the
  character's own skills it does not replace (AvatarConfig `SkillList`, AvatarSkillConfig: Anaxa only gains a
  talent); Off-Field, its Battle Event (`BEID`; `GridFightBackBEConfig` / `…Data` / `…SkillConfig` are Battle Events
  in the Viewer already) with its config, plus the stage ability `BackAbilityName`, and the star's skills
  (`BESkillIDList`, `BackShowSkillIDList`). `abilityGroups`, `skillRows`, `defaultLevel` and `paramMap` take such a
  view, so the usual ability view fills skill parameters (Clara's `Skill02[0]`: 0.7 at 1★, 7 at 3★). Skill text:
  each skill at the chosen or default level, marked "shown in game" (the Show lists), "replaces the character's skill
  …" or "its own skill"; a replacing row with parameters only takes the replaced skill's name and text, filled with
  its own parameters (marked). Default levels: Currency Wars characters are trial characters (`SpecialAvatarID` at
  world level `GridFight_SpecialAvatarWorldLevel`, 6, in `SpecialAvatar`), whose `CustomSkillTreeKey` names a preset
  (`SkillTreePointPreset_*.json`): W5_Standard_70-80 for 135 of 140 (Basic ATK 5, Skill, Ultimate, Talent and Elation
  Skill 8, memosprite skills and talents 5; anchors Point01 Basic ATK, 02 Skill, 03 Ultimate, 04 Talent and Assist,
  19 and 20 memosprite skill and talent, 22 Elation Skill, 23 SkillAeon, as in AvatarSkillTreeConfig), MaxWithInLevel
  for 4 (the highest level 80 allows: the Viewer's defaults) and None for 1. The build works them out
  (`roleLevels`, `cw.levels` in `boot`), so the browser loads neither `SpecialAvatar` nor the presets.
  In game these are the levels of the trial character and of the player's own character where Mapping raises its
  traces to them; an own character with a higher trace uses that level (user, 2026-12-12; said in the level note).
  Off-Field skills have no levels (one `GridFightBackBESkillConfig` row per skill; each star has its own skills with
  other values, in all 84 Off-Field versions), so their pages have no level picker and say so instead of the level note.
  Currency Wars' own skills (a row with a name or text of its own; all Off-Field skills) come first on the Skill text
  tab and their groups first on the Abilities tab, then replacing skills that borrow the replaced skill's text, then the
  character's own (`cwOwnSkill` in `core/cw.js`; user, 2026-12-12).
- **Servants** (user, 2026-12-14: "add servants to CW section"; called so as in the Viewer: memosprites). Kind `servant` of
  `KIND` in `core/cwmore.js` (sidebar entry right after the characters, landing page, search), but with pages like the
  characters' (`ui/cwservants.js`): On-Field and Off-Field versions, stars, Overview, Abilities and Skill text. Model in
  `core/cw.js`: `servantEntities`, one entry per character that has one (6 a season), `servantView` as `roleView`,
  `linkedView` the other half of a view (the same version and star), which `linkedEntities` gives for views: so a character's
  Abilities and Skill text tabs end with its servant's, as in the Viewer. `hasVersions` is true for characters and servants.
  On-Field, the characters' abilities create the normal game's servant (`CreateServant`, ServantID 10000 + character ID);
  `GridFightServantStar` has what Currency Wars changes, per star: config (`JsonOverrideConfig`, a complete one) and skills
  (`SkillOverrideSrc` → `SkillOverrideDest`, 0 for a new one; `GridFightServantSkill`): Garmentmaker in both seasons, Season 1's
  Little Ica and Mem. For the others its row names neither, or there is no row (Evey, Demiurge): the same as in the normal
  game, at every star. Two configs no table names, `Avatar_GridFight_EvernightServant_00_Config` and its Season 2 version,
  replace nothing (`ReplacedSkillList` is empty). Off-Field, five have a Battle Event of their own (`GridFightBackServant`
  `ServantBEID`, `BESkillIDList`). The character's `BESkillIDList` holds those skills too; `roleView` leaves them to the
  servant, as their trigger keys can be the character's (`SkillP01` is both Hyacine's and Little Ica's talent).
  Max HP and SPD: `HPInherit` / `SpeedInherit` of the character's, plus `HPBase` / `SpeedBase`; `#5` is parameter 5 of the
  character's skill `HPSkill` / `SpeedSkill` (the skills' texts say the same). Default levels: the character's preset,
  memosprite skills and talents 5. An entry's ID is its character's; the ServantID (`cw.sid`, shown as its ID: `shownId`) is not
  unique: Evey's and Demiurge's are the normal game's in both seasons, and Season 2's (1000000 + character ID) are skill IDs
  too. Left out: five IDs of `GridFightServantStar` that are no character's (9156, 9162, 9174, 9177, 9187).
- A Currency Wars row for a skill it replaces often has only parameters. `skillRows` gives it the replaced skill's name
  (`borrowed`), for the Abilities tab; the Skill text tab also takes its text and says so.
- **Technique buffs** on a character's Overview and on the Viewer's character pages (Skill text), by one rule (user,
  2026-12-12; `mazeBuffs` in `core/queries.js`): AvatarMazeBuff rows that are the character's default ones
  (AvatarDefaultMazeBuff), take their values from its skills (`BuffDescParamByAvatarSkillID`), or have a name and are
  numbered after it (ID = character ID × 100 + n: March 7th's Charge 122401, the Bondmate 141404). Currency Wars lists
  only the named ones, as the game does under Character Effect, Technique Buff (user's screenshots). A buff without a
  ParamList takes the values of that skill (`mazeBuffParams`). `mazeBuffOn` notes the ones on enemies (MazeBuffIconType
  Debuff: Daze, Freeze, …) and those given to another character (DisplayType Extra: Bondmate).
- **Other indexes** (user, 2026-12-12; model `core/cwmore.js`, pages `ui/cwmore.js`): entities with `cw: {kind, tab,
  seasons, …}` of groups "Currency Wars Bonds", "… Investment Strategies", "… Investment Environments", "… Voyage
  Companions", "… Opponents", "… Affixes". Each has a landing page (a table per tab) and a sidebar entry with the
  index's tabs as groups (`KIND[k].tabs`; the game's names where it has them; "Other Bonds" / "Not in the index" are the
  site's), the section's landing page a card each, and the search page a table each.
  - Bonds (`GridFightTraitBasicInfo`): tabs Faction Bond and School Bond (user). `GridFightSeasonTraitShow` lists the
    index's Bonds per season: TraitType Class = School Bond, none = Faction Bond (inferred; Season 2: 12 and 11). Order
    (user, 2026-12-12): `TraitSortPriority` of `GridFightTraitBasicInfo`, which gives the user's Faction list exactly and
    Summon after Counter. Unique and Spotlight (Plot Armor) Bonds: "Other Bonds". Page:
    description, levels (`GridFightTraitLayer`: members needed, quality, the level's text as
    the game writes it, its stat line PropertyDesc followed by the BuffDesc of its stage buff `GridFightTraitMazebuff`;
    41 levels have only the stat line; ParamList and stats), remarks (`GridFightTraitRemark`;
    with a ParamSource their values are the levels', not their own list: TraitMazeBuff the level buff's ParamList,
    TraitMazeBuffPlus `GridFightTraitMazebuffPlus` BEParamList; values that differ by level are written for every level,
    200/200/200/400 SPD, as the game writes `<layerparam format=N>`), members (the season's
    characters with it in TraitList), Plot Armor (TraitID), Battle Events (BEIDList), quests. Abilities: the stage
    ability the level buffs name (InBattleBindingKey; 49 of the 67 Bonds, always `StageAbility_GridFight_Origin_<ID>`).
    The other 18 have an empty key: 8 of them (Phantasmoon Games, …) are linked to the abilities of that name
    (`byName`), 10 have none. Four Bonds have versions (`GridFightSubTraitBasicInfo`, `cw.versions`; user's screenshot,
    2026-12-12), each with its name, effect, levels (`GridFightTraitLayer` rows of its ID) and abilities (`of` in
    `cw.abilities`), switched on the page as by the tabs of the game's index: Phantasmoon Games (Wishpower 3/5/7/9,
    Experience, Roll-Call) and, in Season 1, The Planet of Festivities (7), Navigator (7), Holy Grail of Destiny (2).
    Character pages and Plot Armor link their Bonds.
  - Investment Strategies (`GridFightAugment`, seasons `GridFightSeasonAugment`): tabs Prismatic, Golden ("Gold" in the
    data), Silver; Season 2 has the user's 109 / 113 / 76. Plane of Appearance: `ChapterLimitList` (1 to 3: First,
    Second, Third Plane); an empty list means all three (user: Crossover Bundle). Search filters: quality (the index's tabs) and
    Plane of Appearance (`plane=`; several: any of them). Abilities (user, 2026-12-12): 53 strategies' first
    EffectParamList value is the ID of a stage buff (`GridFightAugmentMazebuff`, read by the build only) stored as a
    32-bit float, which at that size only holds multiples of 4, so it fits 2 to 5 buffs; the build picks the one whose
    status StatusConfig names like the strategy (21), the only one whose ParamList values are among the strategy's (26),
    or the one found by reading the abilities (6, `AUGMENT_READ`). The Abilities tab says so, and that the level config
    (`JsonPath`) is not in the game data.
  - Investment Environments (`GridFightPortalBuff`, seasons `GridFightSeasonPortal`): All Investment Environments
    (IfInBook; Season 2: 72 of 73, the user's count). What one gives: `ShowBonusIDList` (at the start) and `DelayedShowBonus` (later),
    bonuses of `GridFightBasicBonusPoolV2` (Item: equipment; SpecificAvatar: a character by its character ID, which in
    Season 2 is not the Currency Wars ID: 1221 Yunli is 122102, so it is shown as the season's character; RandomAvatar
    [cost, star]: a random character; BonusID 1: Gold Coins, as the quest "Claim the 99 Gold Coins" grants 99 of
    it) or
    `GridFightCombinationBonus` (BonusNumberList / 10000 of each: Scent of Gunpowder shows 2 Basic Weapon Box, its #1);
    the build resolves them (`cw.supplies`, `cw.later`), and `ShowNpcIDList` (`GridFightNpcConfig`: Peppy).
    Starting supplies (user, 2026-12-20), on each environment's page and in every row of the table: what it gives itself, the
    normal supplies, and the wrench of the rank; not what the Advantages Gold Blessing and Sustained Combat add. Normal: list
    90000, which no table names, 3 Gold Coins, 2 random 1-Cost characters and a server-only pool (20012) whose two outcomes are
    inferred (`SUPPLY_POOL`) and as the user sees them in game. In place of it (`cw.whole`): an Index Funds' own list (told by its
    Gold Coins; the user checked in game that it is all one gets) and Talent Reserve's 40028 (`OWN_SUPPLIES`, inferred), whose reward
    30000 is in no table and stays that number (user). By rank: `GridFightDivisionStage`'s text keys (`WRENCH`): Precision
    Disassembly Wrench, from Investment Master on Disassembly Wrench. By hand: what 11 environments give at the start by their
    description alone (`ENV_GIVES`); a new one without an entry shows the normal supplies, and its description stands above them.
    Blue Ocean (`cw.picks`) gives its Gold Coins and the supplies of the environment it picks: an Index Funds' in place of the normal
    ones (assumed, user 2026-12-20).
  - Voyage Companions (`GridFightPetPal`, by Sort): 11 in the index (the user's count; Little Raccoon, ID 1, has no
    description and no effects). Effects (`GridFightPetPalEff` SwitchDesc) grouped as `GridFightPetPalEffHandBook`
    groups them. Season: inferred from the image paths (`…/Season2/…`); the data gives none.
  - Opponents (`GridFightCamp`, seasons and each season's enemies `GridFightCampSeason`, except that Dreammaker Interactive,
    Grayhand Biotech and The Erudition Lab are Season 1's only (user, 2026-12-12): they lost IfRandomEnabled in 4.7, the
    leftover Season 2 rows are ignored, `SEASON1_CAMPS`). Tab Reward Nodes: the five never in the random pool in any
    version, inferred to be the enemies of Reward Nodes (codes 900 to 904, these share InitialRandomCode 9): three
    Independent Ventures, and Updraft Capital and Updraft Ventures, the Trotters of the Investment Environments Economic
    Overheat and Economic Hyperheat (`REWARD_PORTAL`; Ventures' are the fast ones). The index is the season's
    opponents with IfRandomEnabled (Season 2: 20, the user's count; inferred), by ID (the game puts the ones the
    player has met first). Enemies by `GridFightMonster`
    MonsterTier: 6 Boss Enemy, 3 Elite Enemy, 1 and 2 Normal Enemy, as the game's Opponent Index shows Strifront Legion
    (user's screenshot: boss Savage God, Mad King, Incarnation of Strife, 3 elites, 5 normal enemies); tiers 5 (another
    version of the boss) and 4 apart, but a tier 5 monster with another name is a second Boss Enemy (only Strifront
    Legion's The Giver, Master of Legions, Lance of Fury: same fight, user). Story: the boss's MonsterIntroduction. Enemies link to the Viewer's monsters.
  - Affixes (`GridFightAffixConfig`, 53, All Affixes): no season in the data. Season 2's are the
    current table's, Season 1's the 55 of version 4.6 with its values (`affixRow`; 14 of them are in the current table no
    more). Without that file (see "Older versions") Season 1 has the current ones but the 12 that came with 4.7
    (`SEASON2_AFFIXES`). Abilities:
    `AFFIX_BUFF` (by hand): the `GridFightAffixMazebuff` row with the Affix's parameters, where several have them the one
    whose ability does what the text says. No table names it: `RuleParamList`, used until 2026-12-12, gives another Affix's
    buff for 24 of them. In 47 of the 62 an in-battle status has the Affix's name. Five Affixes (the Store, squad HP) have none.
  - Items (user, 2026-12-12: "Basic Weapons Box and various invitations", which no index lists): the 11 `GridFightItems`
    that are neither equipment nor consumables, which are the rows of `GridFightForge` (description, type: Weapon Box,
    Employment Contract, Codex, Invitation; what one lets you choose: FuncType, EquipCategory, EquipNum, ParamList
    [cost, star]), seasons from `GridFightSeasonItem`, with the entries that mention each (`itemUses`: by the marker
    `<gridfightinfo type=item id=N>`, by name, or among what an environment shows); and the run's resources
    (`GridFightGamePlayResource`, names by text key; Plot Armor's two and Trailblaze Power are Season 2's) with Gold Coins
    (ItemConfig 281031). `chip(id)` links them wherever
    an equipment ID may be one of them.
  - Store Items (user, 2026-12-12: "a separate category for store items"; `goodsEntities`, pages in `ui/cwtables.js`): a
    group per store, each a Bond's (`STORE_BOND`), whose seasons they get. Aha's Miracles and, from the 7-Cost Aha on,
    their ascended versions (`GridFightSpecialGoods` groups 2 and 3, LowerGoodID = the version before), Cyrene's Poems
    (group 1, Season 1), the Trailblaze Store (`GridFightTrailblazeGoods`, IDs `trailblaze-N`, for Trailblaze Power),
    Jade's black market (`GridFightJadeUniqueTrait`, for Gold Coins or Squad HP). What one gives comes from its bonus
    (`bonusItems`). Battle abilities: 14 Miracles, linked by their first parameter like Investment Strategies
    (`GridFightEhanceMazebuff`), and the 7 Trailblaze goods of Type MazeBuff (`GridFightTraitMazebuffS2`). Crystal ores
    (`GridFightOrb`) are neither items nor store items (user); the build reads them for what they hold.
  - Advantage Layout (user, 2026-12-20; `advantageEntities`, pages in `ui/cwadvantages.js`): the 13 Permanent Advantages
    (`GridFightTalent`) and a season's 40 Seasonal Advantages (`GridFightSeasonTalent`; Season 1's from version 4.6, see "Older
    versions"; without that folder Season 1 has the permanent ones only, with a note). No drawing of the game's screen, but a table with
    what each needs (`PreTalentIDList`: "any of" them, or "all of" them for an `IsImportant` one; from the user's screenshot), what
    it opens, its cost and its total, the least it costs with everything it needs (`advantageTotals`). Seasonal ones need every
    permanent one first (the game: "Please complete the layout of all permanent Advantages first") and start anew each season. They cost the
    item `GridFight_TalentPointItemID`, Phantasmal Orb (Season 1: Equivalent Banknote), which is shown on this page and not among
    the Items (user: those are a run's). Entry IDs: the table's for permanent ones, `s2-2011` for a season's, as both seasons
    use the same; `cw.sid` is the one shown. Battle abilities: three, from `GridFightTalentMazebuff` (`ADVANTAGE_BUFF`, by hand).
  Search filters (user, 2026-12-12: "filters by subcategory"): every category by its groups (`group=`, `GROUP_TABS` in
  `ui/cw.js`: a character's cost, a Bond's index tab, a strategy's quality, an item's type, a store), shown where the
  season has at least two; a group narrows only its own category's list. Every result table has a Seasons column
  (`seasonCell`). Old `btype=` and `quality=` addresses still work.
- **Landing pages:** `#/cw` links every category of the season at its top and by the titles of its parts; each category
  has a page with a table per group (equipment: `equipHome`, with recipes, stats and effects).
- **Special tables** of characters (user, 2026-12-12, about Phainon's Torchflame: "another tab like the Overview/Abilities/
  Skill text"; `cw.table` from `roleTable` in `core/cw.js`, drawn by `ui/cwtables.js`): Season 2 Phainon (Torchflame per
  character absorbed, `GridFightPhanionUniqueTrait`; the second number is for `GridFight_PhanionEffectSpecialRoleIDList`,
  the Chrysos Heirs; MaxStarBonusID read as "at max star" from its name), Clara (`GridFightClaraEnhance`), Jade (her black
  market), Silver Wolf LV.999 (`GridFightSPSilverWolfChoose`), Aeon ★ Aha (Miracles side by side with their ascended
  versions, `GridFightAhaMaxStar`, `GridFightElationEquip`, and what Eidolon 2 sets: `GridFightSpecialModify`); Season 1
  Cyrene (Poems, and what each stack of "Epic of Chrysos" adds: `GridFightSpecialModify`), Black Swan and Silver Wolf
  LV.999 (`GridFightEnhance` groups 30021 and 30061 to 30063). Bond 100602's page has `GridFightTraitAstropolis`.
  Bonds (user, 2026-12-12; `bondTable` in `core/cwmore.js`, by the type of the Bond's effects): Beast Garden's chimeras
  (`GridFightChimeraInfo`), and in Season 1 Wolf Hunt's Borisin by Experience (`GridFightTraitBonus`,
  `GridFightMazeBuffEnhance`) and Holy Grail of Destiny's Wish and Curse Trials (`GridFightPrayQuest`); rewards at given
  amounts (`GridFightTraitBonus`) for Cosmic Scholar, Night Demigod and Phantasmoon Games' Wishpower. The 32 rows of
  `GridFightPrayQuest` of type PetPal are the assignments of the Voyage Companion Ashwolf. The build works out what the
  rewards hold (`cwGives`); bonuses 20xxx and 21xxx are in no table of any version, so they show as numbers.
- **Seasons:** one choice for the section, at the top of the sidebar and on the search page (`S.cwSeason`; `cwSeason()` in
  `core/cw.js`): a season, or all together (`ALL_SEASONS`; user, 2026-12-12), where S1 / S2 mark the entries of only one.
  Season 2, the latest, is the default. An entry's own page always shows one season (`seasonOf`). The seasons of some
  entries come from the data's history (`git log` of `turnbasedgamedata`: 4.7.0 brought Season 2, 4.6 is the last of
  Season 1): a season table can keep rows for what the season no longer has.
- **Expected Profit** (`#/cw/expected-profit`, user 2026-12-12): the season's quests by tab. Chain: GridFightSeasonModule
  (ActivityQuestConfigID) → ActivityQuestRewardConfig (QuestTabGroupList) → ActivityQuestRewardTab ("Expected Profit":
  QuestTabList) → ActivityQuestRewardData (tab name, QuestList) → QuestData → FinishWay (the completion condition:
  FinishType and parameters) and RewardData (Hcoin = Stellar Jade, ItemConfig 1; ItemID_n / Count_n) → ItemConfig.
  A title's #1, #2, #3, #4 are the FinishWay's ParamInt1, ParamInt2, ParamInt3 and Progress. Parameters are links
  where the FinishType's name says what they are (…Trait… a Bond, …Role… a character, …SpotLight… a Plot Armor, …).
  Every quest unlocks after quest 7302101 (no title; GridFightDivisionStageFinish, ParamInt1 1). The build makes the
  page's data (`cwprofit`), so the large tables are never sent. The page explains no numbers (user, 2026-12-12), but links
  a condition to what it counts where the data tells: the ability that checks a BattleChallenge (`BattleAchievement`) or
  raises a saved value (`finishSources`; `by` in `cwprofit`), and the special table it is about (`QUEST_TABLE`).
