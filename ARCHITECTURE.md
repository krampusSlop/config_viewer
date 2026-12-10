# Architecture

    dataDir  (settings.ini, read only) -> tools/build-data.mjs -> .data/<build id>/ -> browser loads pieces on demand
    imageDir (settings.ini, read only) -> image manifest        -> data/images.json  -> <img loading=lazy>, only for files that exist

## Parts
- `web/js/core/`: the model, no page drawing needed. Runs in Node (build) and in the browser.
  `classify` + `indexer` (build only) recognise files and index them; `entities`, `queries`, `scans` answer questions;
  `remote` (browser only) loads data on demand; `state` holds `S`; `text` reads tables and the TextMap.
  Some `core` files still import view helpers from `ui` (they build elements); they only run in the browser.
- `web/js/ui/`: the pages. `app` draws, `router` handles addresses and history, `prefetch` holds speed hints,
  `images` resolves game image paths, the rest is the prototype's view code split by topic.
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
| `def/<n>` | one source file's definitions, its "mentioned by" links, its abilities' owners, its text |
| `config/<n>` | one character / monster / event / servant config |
| `table/<kind>` + `text/<lang>/table/<kind>` | one table, and only the game text its rows use (one text file per language) |
| `text/<lang>/def/<n>`, `labels`, `skills`, `aliases` | the text a definition file uses; the entries' names (`[name, subtitle]` for Currency Wars entries, whose subtitle is game text too); the skills' names; every tooltip term with the underlined strings that stand for it (per language, see below) |
| `stage/<n>`, `stage/index` | StageConfig in pieces of 400, by StageID |
| `scans` | max HP flags, linked HP, created Battle Events (need the whole data set) |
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

## Addresses
`#/characters/1504?tab=abilities&def=NAME`, `#/monsters/ID?variant=ID`, `#/files/PATH`, `#/stages/as/3022/DIFFICULTY`.
`version=normal|novaflare`, `n=` picks among definitions sharing a name.
A monster opened from a stage adds `stage=STAGEID&wave=N[&group=I]&from=pf-2010`: the stage values are rebuilt from the stage
data (`ctxFromLink`), `group` picks the monster group in a wave with several (own elite ratio), `from` is the stage page for
"Back to stage". A link shows a plainer banner title ("Pure Fiction · stage … · wave 2"). "Show without stage" drops the
parameters. Sliders, scroll and the full stage title are in `history.state`: they survive Back, Forward and reload, not links.
`#/cw` is the Currency Wars section's landing page, `#/cw/equipment/ID?tab=abilities|recipes&season=1` an equipment page
and `#/cw/search?q=TEXT` its search page (see "Currency Wars" below); `season=` is left out for the latest season.
`#/search?q=TEXT` is the search page (Enter in the search box, `ui/search.js`): entries with IDs and what matched,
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

## Data folder
`dataDir` may be laid out any way. The build reads every `.json` file under it, at any depth, and skips `.layout.json`
files and everything else. Files are recognised by their content (`web/js/core/classify.js`), so moving a file to another
folder changes nothing, with these exceptions:
- **File names matter** for tables that share a shape with others: the stage and endgame tables (`StageConfig`,
  `StageInfinite*`, `InfiniteEliteGroup`, `Challenge*`, `ScheduleDataChallenge*`, `MazeBuff`, `CocoonConfig`,
  `MappingInfo`), `EliteGroup`, `HardLevelGroup`, `CommonAvatarSkillConfig` and the Currency Wars tables (`GridFightEquipment`,
  `GridFightItems`, `GridFightConsumables`, `GridFightEquipCategoryInfo`, `GridFightSeasonItem`, `GridFightCraftConfig`,
  `GridFightSeasonCraft`, `GridFightEquipUpgrade`, `GridFightEquipTag`, `GridFightConstCommon`,
  `GridFightRolePropertyConfig`; `CW_TABLES` in `classify.js`) and `AvatarPropertyConfig` (the game's stat names). `AvatarConfigEnhanced`,
  `GridFightBackRoleRank` and the monster `*Unique*`/`*Test*` tables are left out on purpose. "Servant", "BattleEvent",
  "AvatarSkill" and "Avatar" in a name tell some skill and source tables apart. So keep the game's file names (an
  8-character hash prefix such as `0a1b2c3d-` is ignored).
- **Configs** of characters, monsters, servants and Battle Events are found by the file name their table row points to
  (`JsonPath`, `JsonConfig`, `Config`): they keep their names too, in any folder.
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
- Files it does not recognise are listed on the home page under "Source files not used".

The site was built and tested with a hand-picked data folder (tables, the configs and ability files it uses, and the
TextMaps of 13 languages). Pointing `dataDir` at a whole game data dump has not been tried: it would bring thousands of
files the site does not use.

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
`GridFightItems`), with `cw: {cat, tab, seasons, pair, up, banned}` in `boot`. They stay out of the Viewer's lists,
home cards and search page; links to them (`openEntity`) open the section.
- **Sidebar:** a season picker (seasons from `GridFightSeasonItem`; the latest by default, `S.cwSeason`), then
  "Equipment" (the landing page) and the Equipment Index's tabs as the game names them (user, 2026-12-06): Basic,
  Advanced and Privileged Equipment, Faction Emblem, Consumables, Other Equipment, plus "Unindexed Equipment" for the
  season's entries the index leaves out. Tab by `EquipCategory` (`TAB_OF`): Other Equipment holds Diamond, ?, ???,
  Treasure Gem, Other, Meal, Express and Hacking Components and Fixed Equipment; unindexed are the consumables on
  `GridFightConstCommon` `GridFight_EquipAtlas_BanList` and Plot Armor (it has its own handbook,
  `GridFightHandBookReward` `HandBookSpotLight`). Season 2 then has the 154 entries the user counted in game. The data
  has no list of the index's tabs (the client draws them; only their names are in the TextMap), and the ban list
  exists only since 4.7, when Season 2 came. Season 1 can no longer be checked in game: its Bond Equipment is in Other
  Equipment (user), and so are its Destiny Components, which is assumed and said so on the page (`TAB_NOTE`; the user
  remembers them in the index). Season 1 then has 156 and no unindexed entries.
  Advanced and Privileged lists are in recipe order (last four ID digits), the rest by ID. Tabs open on a click, while
  searching, or when they hold the entry on screen (`S.cwOpen`).
- **Search:** the search box searches this section's entries while in it (name, type, ID, ability and internal names;
  the Viewer and the section keep their own text); Enter opens `#/cw/search`, which lists matches in every season.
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
- **Ability values:** equipment abilities read their numbers as `#ADF_1`, `#ADF_2`, … (DynamicValues with ReadInfo
  `None`). `paramMap` takes `#ADF_n` as the equipment's `ParamList[n−1]`: every `#ADF_n` the 174 equipment abilities
  read lies within the row's ParamList, descriptions use the same positions (`#2[i]`), and the user confirmed the
  values in game (Anti-Grav Boots 12% / 24%). Hover shows the source.
- **Descriptions:** a placeholder without a format (`#1` in Awesome Shades' "#1/#2/#3[i]") is filled as well; the game
  shows 180/240/300 there (user). Only in this section: other game text uses `#1` as plain text ("Genius Society
  member #1"). `JsonPath` names a level config (`Config/Level/GridFight/Equip/…`), which the game data does not
  include.
