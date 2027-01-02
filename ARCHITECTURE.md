# Architecture

    dataDir  (settings.ini, read only) -> tools/build-data.mjs -> .data/<build id>/ -> browser loads pieces on demand
    imageDir (settings.ini, read only) -> image manifest        -> data/images.json  -> <img loading=lazy>, only for files that exist

## Parts
- `web/js/core/`: the model, no page drawing needed. Runs in Node (build) and in the browser.
  `classify` + `indexer` (build only) recognise files and index them; `entities`, `queries`, `scans` answer questions;
  `ai` reads what enemies do on their turns, `aiscan` (build only) finds what their abilities have to do with it; see "Enemies' turns";
  `autoplay` (build, but for a few small functions) collects what characters, memosprites and battle events do on autoplay, also those of Currency Wars; see "Autoplay";
  `creators` (build, but for a few small functions) finds who creates each battle event; see "Who creates a battle event";
  `battlerules` (build only) reads the settings that hold in every fight; see "Battle Rules";
  `codenames` (build only) collects the names that the game's program looks for itself, and what uses them; see "Names for the Code";
  `constants` (build only) puts the settings of `ConstValueCommon` together with what they are for (`constanttexts`, the texts); see "Constants";
  `battlescore` (build, but for the names of the modes) finds what gives points in the fights that count some; see "Scoring" (`ui/scoring.js` is something else: the points that autoplay goes by);
  `universe` (build, but for the functions at its end) makes the entries of Simulated and Divergent Universe; see the chapter of that name;
  `remote` (browser only) loads data on demand; `state` holds `S`; `text` reads tables and the TextMap.
  Some `core` files still import view helpers from `ui` (they build elements); they only run in the browser. But the data build
  loads those files, and through them nearly every `ui` module, in Node: a module may use what only a browser has (`document`,
  `matchMedia`, …) inside its functions, never while it loads, or the data build fails. A change in `ui` alone starts no build, so
  run `node tools/build-data.mjs --force` after adding a module.
- `web/js/ui/`: the pages. `app` draws, `router` handles addresses and history, `prefetch` holds speed hints,
  `images` resolves game image paths, `crumbs` draws the path above a page's title, the rest is the prototype's view code
  split by topic. Currency Wars: `cw` (characters, equipment, Plot Armor, search), `cwservants` (the characters' servants),
  `cwmore` (the other categories), `cwseason` (the pages that are not lists of entries: the gambits, Ascension Levels, the
  guides, Expected Profit), `cwtables` (Store Items, the characters' special tables), `cwadvantages`
  (the Advantage Layout).
  The Abilities tab: `ability`, and `deflist` for where its list stands and how it scrolls; see "The list on the Abilities tab".
  Mechanics pages (tables of the game's rules): `mechanics`, and `battlerules`, `codenames`, `constants` and `battlescore` for the pages Battle Rules, Names for the Code, Constants and Scoring; a new one needs an entry in `core/mechanics.js` and a page in `ui/mechanics.js`, and if it has a data file of its own, a loader in `core/remote.js`.
  Items: `items` (an item's page, the table of all items, their part of the sidebar and of the home page); see "Items" below.
  Enemies' turns: `aitabs` (the tabs Skill order and Targets), `aifile` (the tab AI file), `ai` (how both say it in words); see "Enemies' turns" below.
  Autoplay: `autoplay` (the tabs Autoplay and AI file of characters, memosprites and battle events, also of Currency Wars characters and servants), `autoorder` (what holds for all: who goes first, the start of a fight,
  the tags; also on the Overview of battle events and on the page Mechanics: Autoplay), `scoring` (the points in words); see "Autoplay" below.
  Battle events: `creators` (the table "Created by" on their Overview); see "Who creates a battle event" below. `places` has where stages and stage buffs are, in which rotations, for this table and for the page Scoring.
  Stories and lore: `lore` (the Story and Lore tabs, and which tabs a Viewer page has); see "Stories and lore" below.
  Readables: `books` (what their item pages have on top); see "Readables". Texts to read of all three kinds are set by `prose`; see "Texts to read".
  Past endgame rotations in the versions they ran in: `endgame` (the buttons, the list of what was different), with `core/endgame.js`
  (the values of then); see "Past versions of endgame rotations".
  Stages: `stages` (the endgame modes, and the blocks for a stage's fight that all stage pages use), `farm` (the stages of the Survival Index),
  with `core/farm.js`; see "Farming stages (Survival Index)". What enemies give: `drops`, with `core/drops.js`; see "What enemies give".
  What characters need for their upgrades is in `core/materials.js`, shown by `items` and `overview`; see "Items".
  Simulated Universe and Divergent Universe: `universe` (the whole section: sidebar, tables, entries, dialogues, search); see the chapter of that name.
- `tools/`: `build-data`, `build-site`, `serve`, `config` (reads `settings.ini`; only `dataDir` has to be set), and two that are run by hand and read
  the history of the game's files (`history`): `update_data`, which brings the data folder to a new version of the game (see "Updating the data
  folder"), and `endgame_history`, which it runs as well (see "Past versions of endgame rotations"). Both take from `rotations` which rows of the
  game's tables the pages of an endgame rotation read.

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
| `boot` | entities for the sidebar, table sizes, config names, the paths of the icons in texts (`textIcons`, see "Icons in texts") |
| `search` | per entry: file names and skill IDs for search (loaded on first use of the search box) |
| `skills` | every skill row's ID, name, trigger, table and the entries showing it (for the search page) |
| `statuses` + `text/<lang>/statuses` | every in-battle status effect, for the search page: ID, table, type, whether it can be dispelled, its icon, its modifier and the entries it is used by (see "Modifiers' in-battle statuses"); its name and what its effect is called (`StatusEffect`). 67 KB + 34 KB compressed |
| `defs` | name, kind, file and parent of every ability, modifier, template and pool; `instances`: modifier names AddModifier makes from a template (`ReferenceModifierName`), which have no definition of their own |
| `def/<n>` | one source file's definitions, its "mentioned by" links, its abilities' owners (a character or servant whose config lists one, and which version: 1 Novaflare, 2 in the overworld), the names the configs listing an ability give its inputs (`inputs`, see "Hashes of names"), the rows that give an ability its parameters (`adf`, `be`, `buffParams`, see "Parameters of abilities"), its modifiers' in-battle statuses (`status`: from MonsterStatusConfig, AvatarStatusConfig or StatusConfig by `ModifierName`), its text |
| `config/<n>` | one character / monster / event / servant config |
| `table/<kind>` + `text/<lang>/table/<kind>` | one table, and only the game text its rows use (one text file per language) |
| `text/<lang>/def/<n>`, `labels`, `skills`, `aliases` | the text a definition file uses; the entries' names (`entries`: `[name, subtitle]` for Currency Wars entries, whose subtitle is game text too) and those of the items' categories (`itemCats`); the skills' names; every tooltip term with the underlined strings that stand for it (per language, see below) |
| `stage/<n>`, `stage/index` | StageConfig in pieces of 400, by StageID |
| `items` + `text/<lang>/items` | the index of the items (ID, category, type, stars, max held, icon: one list per field) and their names; 72 KB compressed. `boot` has only their categories, with how many items each holds |
| `text/<lang>/itemtexts` | each item's description, or its lore where it has none, for the table of all items and the search in it (115 KB compressed) |
| `item/<n>` + `text/<lang>/item/<n>` | the items' rows in pieces of 100, with what belongs to each (`itemMore` in `core/items.js`: where to get it and the stages this leads to, the characters that need it, what using or salvaging it gives, its other rarities, a relic's set, whose Eidolons it unlocks, refills, wordings to choose from) |
| `ai/<n>` | what an enemy does on its turns: its AI files, and what the build found in its abilities, modifiers and task templates (`aiPiece` in `core/aiscan.js` says what is in one). 1 KB compressed, the largest 3 KB. Enemies with the same content share one (in 4.8: 493 for 665 enemies); an entry's `ai` in `boot` says which |
| `text/<lang>/ainames` | the names of the effects in all of these, one file (2 KB compressed) |
| `auto/<n>` | the points by which a character, memosprite or battle event chooses on autoplay: its abilities with their lists of rules, the rules, its tags, whom each ability can be aimed at (`autoPiece` in `core/autoplay.js`). 1 to 2 KB compressed; entries with the same content share one (in 4.8: 408 for 420 entries). An entry's `auto` in `boot` says which, `autoNova` that of its Novaflare version. Of a Currency Wars character or servant `auto` is that of its On-Field version (`{star: number}` if the stars differ, which they do not in 4.8), and `autoBack` the ID of the Battle Event that it is Off-Field, if that one has points |
| `autoplay` + `text/<lang>/autoplay` | what holds for all (`autoIndex`): the kinds of Ultimates with their numbers and who has which, the steps of the start of a fight, in which step each battle event joins, the tags with who has, sets and asks them. 16 KB compressed |
| `creators` + `text/<lang>/creators` | what creates each battle event, and whose that is (`creatorsIndex` in `core/creators.js`, which has the fields; see "Who creates a battle event"). 24 KB compressed with the text |
| `text/<lang>/autonames` | the names of the effects in the rules, one file (1 KB compressed) |
| `lore/<n>` + `text/<lang>/lore/<n>` | the stories of one character, or the lore of 10 Light Cones or 2 relic sets; an entry's `lore` in `boot` says where its own is: `[file, place in it]` |
| `book/<n>` + `text/<lang>/book/<n>` | the texts of 10 readables with their series and world (`bookReader` in `core/books.js`), 3 to 8 MB per language, so they are loaded with the page of one; the 1s in `book` of the index `items` count them |
| `imagepaths`, `itemimagepaths` | the pictures the data names, and those only items use; the server and `build-site` make `images.json` and `itemimages.json` from them (which of them exist) |
| `cwskill/<n>`, `cwskill/index` | GridFightFrontSkill (Currency Wars characters' On-Field skills, 12.8 MB) in pieces of 25 skill IDs with every level, by SkillID (`frontSkillRows` in `core/cw.js`) |
| `cwpage/<name>` + `text/<lang>/cwpage/<name>` | Currency Wars' pages that are not lists of entries (`seasonData` in `core/cwseason.js`): `gambit` (both gambits: ranks, nodes, rewards), `levels` (Ascension Levels), `guides` (Startup and Season Guide), `profit` (Expected Profit); made from tables too large to send (QuestData, FinishWay, RewardData, ItemConfig) or of no use alone. `null` when the data folder lacks the page's tables: the page then names them |
| `farm/<key>` + `text/<lang>/farm/<key>` | the stages of a kind in the Survival Index (`farmData` in `core/farm.js`; `ornament`, `golden`, `crimson`, `shadow`, `cavern`, `eow`): names, places, levels, rewards with their amounts, buffs, and which StageConfig rows their fights are; 2 to 8 KB compressed with the text, as their tables are far larger. `null` when the data folder lacks the kind's table: the page then names it |
| `drops` + `text/<lang>/drops` | what every enemy gives at each Equilibrium Level, and in how many fights (`dropsData` in `core/drops.js`; see "What enemies give"): 7 KB compressed with the text. `null` without `MonsterDrop` |
| `materials` + `text/<lang>/materials` | the two materials a character needs from a Stagnant Shadow and an Echo of War (`materialsData` in `core/materials.js`; see "Items"): 2 KB compressed with the text. `null` without the tables of the costs |
| `profiles` + `text/<lang>/profiles` | the faction and the introduction of every character (`profilesData` in `core/lore.js`; see "Stories and lore"): 15 KB compressed with the text. `null` without any |
| `rules` + `text/<lang>/rules` | the settings that hold in every fight, and which effects have the marks they name (`battleRules` in `core/battlerules.js`; see "Battle Rules"): 22 KB compressed with the text. `null` without `GameCoreConstValue` |
| `codenames` | the names in `GameCoreConstValue` that the game's program looks for, and which definitions set, read or call them, as numbers in `defs` (`codeNames` in `core/codenames.js`; see "Names for the Code"): 4 KB compressed. It has no texts of the game. `null` without that file |
| `constants` + `text/<lang>/constants` | every setting of `ConstValueCommon` in its section: value, what it is for, how sure that is and why, values of older versions, what its numbers stand for, and the Trace points of all characters (`constantsPage` in `core/constants.js`; see "Constants"): 22 KB compressed with the text. `null` without that file |
| `scoring` + `text/<lang>/scoring` | the points that some fights count: the groups with their stages and events, the rules, what each gives points for, in which numbers and with which conditions, and the marks that enemies have for it (`scoring` in `core/battlescore.js`; see "Scoring"): 20 KB compressed with the text. `null` without both tables, `ScoringGroup` and `ScoringConfig` |
| `universe/index` + `text/<lang>/universe/index` | the entries of Simulated and Divergent Universe (`universeFiles` in `core/universe.js`): one list per field, their names, the modes and the groups of the lists. Loaded when the section is opened; its entries then join `S.ents` (`makeUniverse` in `core/remote.js`). 38 KB compressed. `boot` has only how many there are and the categories of the newest season (`universe`), for the home page |
| `universe/<n>` + `text/<lang>/universe/<n>` | what their pages and tables show: the entries of a category and mode in one file, occurrences eight at a time. 2 to 97 KB compressed with the text, half of them under 10 KB |
| `universe/raw/<n>` + `text/<lang>/universe/raw/<n>` | the table rows behind the entries of `universe/<n>`, for "Raw data"; the text only where the other file does not have it |
| `universe/words` + `text/<lang>/universe/words` | all texts of the section once each, and which of them each entry has, for its search page (0.5 MB compressed; loaded with the first search for a word) |
| `scans` | max HP flags, linked HP, corrosion modifiers that stop at the Dirty HP threshold, the character with Elation Debt and its values, created Battle Events, characters that enemies turn yours into (need the whole data set): found by walking each monster's own abilities, where checks on its own ID are followed (`ownIdCheck` in `core/scans.js`). Its own are those of its config and those that its rows in MonsterConfig name (`AbilityNameList`); what only some variants have is marked with them (`variants`), and a page shows what the variant in question has (`ofVariant`) |
| `names`, `enums` | hash names, enum names |

The build id is a fingerprint of the sources, model code and build script, so files never change once written and cache
for good. Only `current.json` (which build), `images.json` and, once a page needs the items, `itemimages.json` are checked every time.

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
`#/stages/cavern/1203/6` is a farming stage at a difficulty (`ornament`, `golden`, `crimson`, `shadow`, `cavern`, `eow`: Echo of War); where all stages of a kind are in one
table, that is the open row, and `#/stages/cavern/all/4` the table without one.
`#/stages/memory/100/15` is a permanent stage of Forgotten Hall, its tab "Memory"; `#/stages/moc/1037` its tab "Memory of Chaos". Until 2026-12-26 the permanent ones were a part of Memory of Chaos: addresses of then (`moc/100/15`), also in the
browser's history and in `from=`, lead to the same stage (`toItsMode` in `ui/stages.js`).
`#/stages/pf/2027/20274/4.6v2` is a past endgame rotation as it was in a version it ran in (`4.6v2`: the second state within 4.6;
`3.4` for "3.4 – 3.5"), `#/stages/pf/2027/20274/current` with the current values; without that part the page picks (see "Past versions of
endgame rotations"). `version=normal|novaflare`, `n=` picks among definitions sharing a name. `tab=lore` is the Story or Lore tab; an entry without one opens at Overview.
`tab=order`, `tab=targets` and `tab=aifile` are the tabs on an enemy's turns; on the last, `at=7` is the 7th decision of its AI file and `at=list` the list of skills in the tables.
`tab=autoplay` and `tab=aifile` are those of characters, memosprites and battle events that have points for autoplay (`#/cw/character/ID` and `#/cw/servant/ID` have them, too, with `version=`), `#/mechanics/autoplay` the page about all of them.
`#/items/ID` is an item's page (no tabs), `#/items` the table of all items, which is a part of the search page:
`#/search?show=items&category=tab105,readables&type=Gift&rarity=5&sort=max&dir=asc&q=TEXT`. `category` is `tab` and the ID of a
tab of the game's inventory, or a key in `core/items.js`; `type`, `effect` (food: its ItemGroup, `effect=2000,2003`), `world` (readables: the number in BookSeriesWorld, `world=2,5`) and
`bookshelf` (readables: `yes` or `no`) count only with a category; `visible` is `yes` or `no` (the inventory shows the item or not); `sort` is `name`, `rarity`, `max` or `id`.
A monster opened from a stage adds `stage=STAGEID&wave=N[&group=I]&from=pf-2010`: the stage values are rebuilt from the stage
data (`ctxFromLink`), `group` picks the monster group in a wave with several (own elite ratio), `from` is the stage page for
"Back to stage", with the version where there is one (`from=pf-2027-20274-4.6v2`; without it the values are the current ones, as links from
before the versions showed). A link shows a plainer banner title ("Pure Fiction · stage … · wave 2"). "Show without stage" drops the
parameters. Sliders, scroll and the full stage title are in `history.state`: they survive Back, Forward and reload, not links.
`#/cw` is the Currency Wars section's landing page (`S.cwView` "home"), `#/cw/characters`, `#/cw/equipment` and
`#/cw/plot-armor` those of characters, equipment and Plot Armor, `#/cw/character/ID?version=off-field` a character page (the
Off-Field version of one with both; `tab=offfield` its Off-Field Eidolon/Light Cone tab, `tab=table` the special table some
have, as do some Bonds and a Voyage Companion), `#/cw/servants` and `#/cw/servant/ID?tab=abilities|text&version=off-field&star=2`
the characters' servants (ID: the character's),
`#/cw/equipment/ID?tab=abilities|recipes&season=1` an equipment page, `#/cw/plot-armor/ID?tab=abilities` a Plot Armor page,
`#/cw/bonds`, `#/cw/investment-strategies`, `#/cw/investment-environments`, `#/cw/voyage-companions`, `#/cw/opponents`,
`#/cw/affixes` the other indexes' landing pages and `#/cw/bond/ID?tab=abilities` (`version=ID` one of a Bond's versions),
`#/cw/investment-strategy/ID?tab=abilities`, `#/cw/investment-environment/ID`, `#/cw/voyage-companion/ID?tab=abilities`,
`#/cw/opponent/ID`, `#/cw/affix/ID?tab=abilities` their entries, `#/cw/items` and `#/cw/item/ID` the items no index lists
(resources have words for IDs: `#/cw/item/Exp`), `#/cw/store-items` and `#/cw/store-item/ID?tab=abilities` the Store Items
(`#/cw/store-item/320`, `#/cw/store-item/trailblaze-101`), `#/cw/npcs` and `#/cw/npc/ID` the NPCs, `#/cw/advantage-layout` and `#/cw/advantage/ID?tab=abilities` the
Advantage Layout (`#/cw/advantage/1031`; a season's: `#/cw/advantage/s2-2011`) (`KIND` in `core/cwmore.js`), `#/cw/standard-gambit` and
`#/cw/overclock-gambit` (`rank=3`: the nodes of that rank, 1 to 9; without it those of the highest), `#/cw/ascension-levels`,
`#/cw/startup-guide`, `#/cw/season-guide` and `#/cw/expected-profit` the pages that are not lists of entries (`PAGE` in
`core/cwseason.js`), and
`#/cw/search?q=TEXT&show=plot&index=basic&etags=1,6&ematch=all&ptags=1,7&pmatch=all&pdiff=0,3&group=miracles,trail&plane=1,3&season=all` its search page
with filters (see "Currency Wars" below; `tags=`, `match=`, `diff=` are still read as `ptags=` …, `btype=` and `quality=` as
`group=`); `season=` is left out for the latest season, `season=all` is all seasons together.
`#/universe` is the landing page of Simulated and Divergent Universe (`S.uniView` "home"), `#/universe/curios` the table of a category and `#/universe/curios/9093` an
entry; the categories' words are the `path`s of `KIND` in `core/universe.js` (`blessings`, `path-resonances`, `equations`, `curios`, `weighted-curios`, `occurrences`,
`golden-bloods-boons`, `titans`, `masks`, `miracles`, `domains`, `beacons`, `scepters`, `components`, `dice`, `dice-faces`, `ability-trees`). An ID can be a word
(`titans/Moneta`, `ability-trees/sd-1`), and `occurrences/728801-1` is one dialogue of an occurrence whose dialogues have several entries. `tab=abilities&def=NAME` as
in the Viewer. `mode=sd` (`su`, `sd`, `gg`, `ud`, `du1` …, `all`) is there only where the address alone would open another one: without it that is the newest season, or
an entry's own mode. `#/universe/search?q=TEXT&show=curios&group=stars3,negative&rarity=2` is its search page.
The way up (user, 2026-12-12): every page but the home page, `#/cw`, `#/universe` and the stage pages has a path above its title
(`ui/crumbs.js`: "Currency Wars › Store Items", "Viewer › Characters"; real links, so they open in new tabs), and the top
bar's button of the section you are in goes to its landing page (from another section it returns to where you were there).
`#/search?q=TEXT` is the search page (Enter in the search box or "Advanced search", `ui/search.js`; filters: `show=characters&type=regular&rarity=5&path=Warrior&element=Fire&faction=101&sort=hp&dir=asc`; a faction by its number in `AvatarCamp`; battle events by team and subtype, with the values of `BattleEventConfig`: `show=battle-events&team=TeamDark&subtype=AssistEvent`; user, 2027-01-02): entries with IDs and what matched,
skills by ID or name (from `skills`), status effects by ID, name or what their effect is called (`show=status-effects`, from `statuses`; user, 2026-12-24), ability definitions by name. Entries the lists hide (`e.hidden`: FateRin and
GridFight skill pools) and their pool definitions are left out unless "Include hidden entries" is ticked (`&hidden=1`). An address that names nothing shows "Nothing here" and
stays in the address bar. Another entity or stage page starts at the
top; tabs, definitions and settings on the same page keep the scroll (`pageOf` in `app.js`).

## The list on the Abilities tab
A click on a modifier or an ability must move neither the scrollbars of the list nor the page (user, 2026-12-22). `ui/deflist.js`:
- The list stays beside the definition while the page scrolls and has a scrollbar of its own (`.deflist`, sticky). `fitList` makes it
  end where the page's box ends. In windows up to 760 px wide it is above the definition and scrolls with the page.
- `render()` replaces the whole page, so `keepList` notes before that how far the list, its Modifiers and Task templates boxes and the
  boxes of the config file are scrolled, and puts them back. The entry that was opened keeps its place on screen; one that was
  not in sight (opened by a link or an address) is brought to the middle of the list.
- Everything that opens a definition calls `showDef(def)` in `ui/ability.js` (`null`: the page's own first one). The page then scrolls only
  if the definition's heading is out of view (`startInView`). A page without tabs (Mechanics) has no place for it: there the definition opens on its file's page
  (user, 2026-12-26: "these 2 links dont work"; only the address changed).
- Nothing above the list may depend on the definition shown, or the list moves with every click: the hint on reading formulas is
  therefore below the definition's heading. The marked entry is drawn heavier with a stroke, as bold letters are wider and wrap
  names differently.

## Visitors' storage
The site may be hosted publicly, so it must not fill visitors' caches. It fetches only what the pages they open need, stores
nothing in Cache Storage or IndexedDB (in localStorage only the chosen language and whether the page Constants shows its proofs, in sessionStorage one number), and leaves eviction to the browser's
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
- A sentence with a count or a name in it: take it from the data, or say which version it is from ("in version 4.7 the user counted 11 there").
  Updates change them, and a page that states an old one as today's is wrong (user, 2026-12-23).
- A text that belongs to one entry of a list or table stands on its own: no "The same, …", "such a …" or "step 2" that only another entry explains. New data
  brings new entries and moves old ones (user, 2026-12-27: "don't put things that reference other entries like this it makes no sense in general").
- An ID field: `ID_FIELDS` in `ui/ability.js` names the fields of abilities whose set number is linked to its entry, `ID_TASKS`
  the tasks a field counts in where its name means other things elsewhere. CustomValues that are a monster's ID are linked by
  `customLink`, whatever their name.
- A visual detail to hide ("Hide visual, sound, UI and timing details" on the Abilities tab and on stage pages): a task goes into `FX`, a field into
  `FX_FIELDS` (`ui/ability.js`), once it is sure that nothing in battle depends on it. Both are lists of names, so what a later version adds stays
  visible until someone puts it there. A task with tasks of its own in it stays (`NEST`); one with nothing but hidden fields besides its target goes, too.

## Data folder
`dataDir` may be laid out any way. The build reads every `.json` file under it, at any depth, and skips `.layout.json`
files and everything else. Files are recognised by their content (`web/js/core/classify.js`), so moving a file to another
folder changes nothing, with these exceptions:
- **File names matter** for tables that share a shape with others: the stage and endgame tables (`StageConfig`,
  `StageInfinite*`, `InfiniteEliteGroup`, `Challenge*`, `ScheduleDataChallenge*`, `ScheduleDataGlobal` (optional: the dates of the few
  rotations that have only a `GlobalScheduleID`), `MazeBuff`, `CocoonConfig`,
  `MappingInfo`, for the farming stages `FarmElementConfig`, `RogueTournCocoonConfig`, `FarmStageUnlockConfig`, `GameplayGuideTab`, `GameplayGuideData`,
  `GameplayGuideSubTypeData`, `MazePlane`, `WorldDataConfig` (each optional: `core/farm.js`), for what enemies give `MonsterDrop` and `PlaneEvent` (both optional: `core/drops.js`), and for Voracity Corrosion `StageInvasionConfig`, `StageMonsterInvasionParam`, `StageInvasionBuff`, `ActivityVoracityInvasionBuf`, and for the Mechanics pages `AvatarBreakDamage`, `ElationBasicLevelDamage`, `PlayerLevelConfig`, all optional:
  `core/corrosion.js`), `EliteGroup`, `HardLevelGroup`, `CommonAvatarSkillConfig` and the Currency Wars tables (`GridFightEquipment`,
  `GridFightItems`, `GridFightConsumables`, `GridFightEquipCategoryInfo`, `GridFightSeasonItem`, `GridFightCraftConfig`,
  `GridFightSeasonCraft`, `GridFightEquipUpgrade`, `GridFightEquipTag`, `GridFightConstCommon`,
  `GridFightRolePropertyConfig`, and for Plot Armor `GridFightSpotLight`, `GridFightSpotLightTag`, `GridFightSpotLightRemark`,
  `GridFightRoleRecomSpotLight`, `GridFightRoleBasicInfo`, `GridFightTraitBasicInfo`, `GridFightSpotLightMazebuff`,
  for characters `GridFightRoleStar`, `GridFightRoleSkillDisplay`, `GridFightRoleRecommendEquip`,
  `GridFightServantStar`, `GridFightServantSkill` (it would join the Viewer's servant skills), `GridFightBackServant`,
  `GridFightEquipRecommendRole`, `GridFightFrontSkill`, `GridFightRoleTagInfo`, `GridFightBackRoleRank` (it shares its shape
  and, for 42 characters, its IDs with `AvatarRankConfig`), `GridFightBackRoleExRank`, `GridFightBackEquipment`,
  `GridFightRankSkillModify`, `GridFightRankAttachment`, `GridFightFrontSpecialSP`, `GridFightBackSkillExtraDesc`, also `StatusConfig`, `ActivityAvatarConfig` and `SpecialAvatar`, which are kept apart from the Viewer's statuses and characters they
  would join by shape (some of `ActivityAvatarConfig` are Characters with the tag Event: see "Characters of events"); for the other indexes and Expected Profit `GridFightTraitLayer`, `GridFightTraitMazebuff`, `GridFightTraitMazebuffPlus`, `GridFightAugmentMazebuff`,
  `GridFightTraitRemark`, `GridFightSubTraitBasicInfo`, `GridFightSeasonTraitShow`, `GridFightAugment`, `GridFightSeasonAugment`, `GridFightAugmentRemark`,
  `GridFightPortalBuff`, `GridFightSeasonPortal`, `GridFightPortalRemark`, `GridFightNpcConfig`, `GridFightBasicBonusPoolV2`,
  `GridFightCombinationBonus`, `GridFightPetPal`, `GridFightPetPalEff`, `GridFightPetPalEffHandBook`, `GridFightCamp`,
  `GridFightCampSeason`, `GridFightMonster`, `GridFightAffixConfig`, `GridFightAffixMazebuff`, `GridFightForge`,
  `GridFightGamePlayResource`, `GridFightTalent`, `GridFightSeasonTalent`, `GridFightDivisionStage`, `GridFightDivisionInfo`,
  `GridFightDivisionLevelShow`, `GridFightSeasonModule`, the store and special tables named under "Currency Wars" below,
  `ActivityQuestRewardConfig`, `ActivityQuestRewardTab`, `ActivityQuestRewardData`, `QuestData`, `FinishWay`,
  and `RewardData`; for the gambits, Ascension Levels and the guides `GridFightStageRoute`, `GridFightNodeTemplate`,
  `GridFightNodeTypeShow`, `GridFightNodePlugInShow`, `GridFightPenaltyRule`, `GridFightBonusRule`, `GridFightBinaryNodeRule`,
  `GridFightBinaryDiffAddRule`, `GridFightOrbDisplay`, `GridFightAugmentMonster`, `GridFightBonfireHeal`, `GridFightSeasonExpScore`,
  `GridFightScoreReward`, `GridFightVictoryBonus`, `GridFightSettleRank`, `GridFightTutorialStage`, `GridFightGuideQuest`,
  `GridFightSeasonGuideQuest`, `CycleScoreReward`, `ConstValueCommon`, `OfferingTypeConfig`, `OfferingLevelConfig`; for Voyage Companions' Tea Breaks
  `GridFightBonfireEvent`, `GridFightBonfireEventOption`, `GridFightTreasuryInfo`; `CW_TABLES` in `classify.js`), what belongs to the items
  (`ItemPurpose`, `InventoryTabData`, `ItemComefrom`, `RelicConfig`, `StaminaSaleConfig`, `TextJoinConfig`, `TextJoinItem`, `ItemUseData`, `ItemGiftPackData`, `ItemComposeConfig`, `ItemComposeTag`, and for readables `LocalbookConfig`, `BookSeriesConfig`, `BookSeriesWorld`, all optional: `ITEM_TABLES`;
  the item tables themselves, `ItemConfig`, `ItemConfigRelic`, `ItemPlayerCard`, …, are found by their layout), the characters' stories and factions
  (`AvatarAtlas`, `AvatarCamp`, `AtlasAvatarChangeInfo`, `StoryAtlas`, `StoryAtlasTextmap`, `AtlasUnlockData`, `AtlasUnlockTextmap`, `MultiplePathAvatarAtlas`, `MultiplePathAvatarConfig`, `MainMission`, all
  optional: `LORE_TABLES`), what characters are in the overworld (`AdventurePlayer`, `AdventurePlayerLD`, `AdventurePlayerEnhanced`, all optional: `OVERWORLD_TABLES`; see "Characters in the overworld"), those of Simulated and Divergent Universe (74 tables, nearly all named `Rogue…`, all optional: `UNIVERSE_TABLES`, whose kinds are
  their names; the update script puts them in `configs/universe`), `AvatarPropertyConfig` (the game's stat names) and
  `AvatarStatusConfig` / `AvatarStatusConfigLD` (characters' statuses; by shape they would join MonsterStatusConfig).
  Tables only the build reads are not written to `.data` (`BUILD_ONLY` in `build-data.mjs`: the `PARAM_TABLES`, StatusConfig,
  AvatarStatusConfig, SpecialAvatar, GridFightAugmentMazebuff, GridFightEhanceMazebuff, GridFightRankAttachment, GridFightBackSkillExtraDesc,
  GridFightSpecialModify, GridFightOrb, BattleAchievement, the bonus tables, the rank tables (GridFightDivision…), the quest,
  reward and item tables and all others that only `core/cwseason.js`, `core/items.js`, `core/books.js`, `core/lore.js`, `core/farm.js`, `core/drops.js` and
  `core/universe.js` read, the three `AdventurePlayer…` tables, and `ScoringGroup`, `ScoringConfig`, AchievementData and the tables of events of `core/battlescore.js`). Six tables are made by the build: `cwCoin`, ItemConfig's Gold Coin row, `cwTalentItem`, its row of
  what Advantages cost, `cwModify`, GridFightSpecialModify by skill, `cwGives`, what the Bonds' trials and amounts give,
  `cwSupplies`, what every run starts with, and `cwNpcQuest`, the quests that count NPCs. `AvatarConfigEnhanced`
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
  (`JsonPath`, `JsonConfig`, `Config`; `PlayerJsonPath` for what a character has in the overworld): they keep their names too, in any folder.
- **Points of fights** (user, 2026-12-31; all optional, see "Scoring"): known by their names (`SCORING_TABLES` in `classify.js`): `ScoringGroup`, `ScoringConfig`, and only for names `AchievementData`
  and the tables of events that lead from a stage to its event (`FantasticStoryBattleID`, `ActivityRogueAreaConfig`, `StrongChallengeStage`, `ActivityTelevisionLevel`, `ActivityTelevisionStage`,
  `EvolveBuildConstValueCommon`, `EvoBdSCConstValueCommon`).
- **What enemies do on their turns** (user, 2026-12-24; all optional, see "Enemies' turns"): found by content.
  - *AI files* (`Config/ConfigAI/…`; an `AIName` and a `DecisionList`): each keeps its name, as `AIPath` of MonsterTemplateConfig or `OverrideAIPath` of MonsterConfig
    gives it. An enemy whose file is not there lacks the three tabs, and nothing else changes.
  - `TargetAliasConfig` (an `AliasDict`): what the general names of targets stand for. Those of one enemy are defined in its ability file (`GlobalTargetAlias`). Of two
    definitions of a name the general file's counts, else a current file's before one in the folder of an older version (`alias` in `core/indexer.js`).
  - *Scores* (`ConfigAI/ComplexSkillAIGlobalGroup/…`; a `GroupsMap` with `Factors`, a `SkillMap`, or both): by which an enemy's skill picks its target, and by which characters,
    memosprites and battle events choose on autoplay (see "Autoplay"). A character's file is the one its row names (`AIPath`); names of rules are unique over all files.
- **What everybody else does on autoplay** (user, 2026-12-26; all optional, see "Autoplay"): besides the scores
  - `PriorityConfig` (a `ConfigList` with `AIUltraSkillPriority`): the kinds of Ultimates with their numbers, and two more lists of priorities.
  - `GameCoreConstValue` (a list `CharacterIDGroups`): who is in a group of characters that a rule names. The file is also known by `DefenceAdd` and `TeamBPFloatMax`, and has the settings of the page
    Battle Rules (see there).
  - `StageCommonTemplate` (an `OnStartSequece` that creates the player's team): how a fight begins, task by task. Of several, the one that most stages name counts.
  - `AvatarConfigEnhanced` (the Novaflare versions): only its `AIPath` is read, in the build.
  - The scores that `AIPath` of `GridFightRoleStar` and `GridFightServantStar` names (`…/GridFight/3.5/…`, `4.7/…`): those of the Currency Wars characters and servants. Without them
    their pages show the points of the normal game, and say that the file is not there.
- **Scripts of stages** (user, 2027-01-01; all optional, see "Who creates a battle event"): files of `Config/Level/SubLevelGraph` (an `OnStartSequece`). StageConfig names them by their paths in the game (`SubLevelGraphs`);
  the build looks for them by that path, else by the file's name. Only those that create a battle event are of use, 13 of the 318 that stages name in 4.8.
- **Dialogues of Simulated and Divergent Universe** (user, 2026-12-26; all optional): three kinds of files, found by content (`rogueNpc`: a `DialogueList`;
  `rogueOptions`: an `OptionList`; `graph`: an `OnStartSequece`). A table names the first kind (`NPCJsonPath`), which names the other two, by their paths in the game.
  The build looks for them by that path, else by the file's name alone (`S.graphs`; no two have the same name), so they may lie in any folder. An entry whose dialogue
  is not there says so. `TalkSentenceConfig` has the sentences of all the game's stories (43 MB, 250,000); the build keeps only those that these dialogues say
  (`core/indexer.js`).
- **Older versions:** a folder at the top of the data folder named after a game version (`4.6`, `4.7`) holds what that version was the last to have
  (user, 2026-12-12; for everything since 2026-12-23, `tools/update_data.mjs` makes them). Each is optional. Nothing in it takes the place of
  something current:
  - *Tables:* the rows whose ID no current row has join the current ones, from the newest version first (`addKept` in `core/indexer.js`; where the columns have
    scrambled names, which can be others by now, each file's own first column is its ID). Their page
    begins with "The files of the current version no longer have this. It is shown as it was in version 4.7, the last one that had it."
    (`kept` of an entity in `boot`, `keptFrom` in `classify.js`, `keptNote` in `ui/format.js`).
  - `OLD_TABLES` (`classify.js`) are kept apart, for pages of their own that need more than that: `GridFightAffixConfig` as `cwAffixOld`,
    Season 1's Affixes (`4.6`) and those that Season 2's table lost since (`4.7`); `GridFightSeasonTalent` as `cwSeasonTalentOld`,
    Season 1's Seasonal Advantages, and in every folder with Affixes what tells the version's season (the table only ever has the
    season it is from); `ItemConfig` as `itemOld`, for the item they cost, which had another name and icon (a row that is gone joins as above); and
    `ItemComefrom` as `itemFromOld`, the sources of items, which come and go one by one ("in the data until version 4.7" on the item's page); and `ConstValueCommon` as `constValueOld`, the
    settings that have another value by now (one that is gone joins as above).
  - *Other files* (configs, abilities, skill pools) are read if no current file has their name.
  - *TextMaps* fill in texts the current ones lack (they are read first, so the current ones win) and may hold just those. A language of which only
    such a folder has texts is none of the site's. The game also gives a text key another text in a
    later version (Season 2's Advantages took over the keys of Season 1's), so each text of an older version is also filed under
    "4.6|<hash>", and the rows of its tables refer to it so (`addTexts`, `withOldTexts` in `core/indexer.js`); a row's raw data on
    a page shows the plain hash.

  Deeper folders named like that (`Config/ConfigAbility/GridFight/4.7`) are the game's own.
- **The order of a table's rows** means nothing. It changes with nearly every update (37 of the 302 tables with 4.8), and pages that took the first row
  of something then showed something else: the items of six characters' Eidolons lost their link that way. So the rows of every table are put in
  the order of their IDs when they are read (`inOrder` in `core/indexer.js`), and code may rely on that order, never on the file's. Tables that begin
  with a word (`Monster`, `Boss`, …) have no such ID; where pages show their rows in order, the order is written down in `WORD_ORDER`. Tested
  (2026-12-23) with all rows of all tables reversed: of 21,235 pages 8 were different, and those only in the order of a Bond's remarks or a special
  table's rows, which have no ID.
- **`Endgame/`** (optional): what was different in past endgame rotations while they ran, a file per rotation, made by
  `tools/endgame_history.mjs` from the history of the game's files; not files of the game. See "Past versions of endgame rotations".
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
  `{NICKNAME}` is "Trailblazer" (in English, in every language). `<s>` is shown struck through, `<align>` dropped.
- **Icons in texts** (user, 2027-01-02): `<icon SpriteName=AvatarCyrene id=0 width=1 height=1>` names a picture, whose path `TextSpriteConfig` has (140 names in 4.8). A few
  texts have the path itself (`<icon SpritePath=… color=ffffff>`), or `SpritePath=#1`, a path that only the run has. In the site's texts of 4.8 there are three names: those of
  Himeko • Nova and of Cyrene, which mark what opens their linked skills, and `RogueCoin` in a text of Curio 9259.
  - Three cases. Without the table a character stands for the icon: ✵ and ∞, which look like the icons of Himeko • Nova and Cyrene, and U+FFFC for all others. With the table but
    without the picture it is the same, with the picture's path on hover. With both it is the picture (`textIcon` in `ui/images.js`, for `gameText` and `prose`). Names, search words
    and hover texts always have the character (`text`, `keyText` and `noTags` in `core/text.js`; `richText` and `richKeyText` keep the tag).
  - Only the build reads the table. It notes the icons in the texts of every language (`noteIcons`): `boot` gets their paths, `imagepaths` their pictures, and the log says which have no path.
  - As in the game (user's screenshots) the icon has the colour of the text around it, and so has that stretch of text (`iconsInColour` in `ui/text.js`; class `own`, darker on a light
    page); all other colours of descriptions are dropped. That the game colours the pictures themselves fits its English texts of 4.8: every picture in coloured text is a white one
    (1,040 places), and the coloured ones are between white tags (1,131) or in text without a colour (189). Six pictures were not there to look at.
  - Where a skill's text has an icon, a click opens the linked skills, as in the game, with the text's terms on a second tab (user, 2027-01-02; `popup` in `ui/text.js`: each part of
    the window is a tab, one part alone has a title). It goes by the icon, not by the underline: in Portuguese the phrase has none, and in French Cyrene's icon stands
    in the middle of it. An underlined phrase with an icon is not matched to the text's terms.
  - The characters of a linked skill are those `AvatarSkillLink` and `AvatarServantSkillLink` name (`linkedBlock` in `ui/text.js`). An ID that `MultiplePathAvatarConfig` has as
    BaseAvatarID stands for the character on every Path (8001 and 1001 at Himeko • Nova's Companion Protocols, whose ability asks for groups with all their versions); any other
    stands for its version alone (8007 at Cyrene's Ode to Genesis, whose ability asks for 8007 and 8008, the Trailblazers of Remembrance; user, 2027-01-02).
  - Chrome gives U+FFFC no width, so the page draws the sign for it, OBJ in a dashed square (`.object` in `styles.css`).
- **Texts that name other texts** are filled in when a TextMap is read (`fillIn` in `core/indexer.js`; 2026-12-22, for the Items):
  `{TextID#key}` stands for the text with that key, mostly a place; `#{name:…,key}` for one with a number of the player's own in it;
  `{TEXTJOIN#n}` for a wording the player chooses in the game, here its default, or where that is empty the first that is not (`TextJoinConfig` DefaultItem →
  `TextJoinItem`, `wordings` in `core/text.js`; an item's page names the others). Without those tables, or without the text, the marker stays as it is.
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
  phrase is kept when it lines up in at least half of the texts that list the term and underline it unplaced, counted
  for each part of the game alone (Currency Wars, Simulated and Divergent Universe, everything else), as their wordings
  differ. This
  also takes in places where a translation underlines a different word than English (Spanish underlines the skill
  name "Destello trascendental" where English underlines "action advances"); the term shown is then the one the game
  shows for that text.
- `SkillTreePointPreset_*.json` (skill-tree presets of trial characters) are recognised by content.
- Files it does not recognise are listed on the home page under "Source files not used".
- **What is not there** (user, 2026-12-26: "the site does work properly if data from SU/DU or any of the other newly added sections is missing
  right ?"; before: "make sure this doesn't fall apart if old files are not included"): a page leaves out what needs a missing table or file, and all others
  stay as they are. A sentence must not turn a missing table into a statement about the game: not "It has no description in the data" or "In the
  game's index: No", but which table is not in the data folder. Pages see what there is by the names in `getBoot().counts` (a kind without a file has no
  entry), the build by `S.tables`. A link whose page needs a file that is missing is plain text (`partLink` in `ui/autoorder.js`), or leads to "Nothing
  here" (`itemLink` in `ui/items.js`), but is never dead. Checked with copies of the site: ten whose data folder lacked a whole section
  (Simulated and Divergent Universe, each of the two, their dialogues, autoplay, the Survival Index with the factions, the enemies' AI files, items and
  stories, the Currency Wars tables since the Advantage Layout, all of these), one without the folders of old versions, and 36 in which each of the 158 tables
  of these sections was missing twice, always with others; in each 1,507 pages of all kinds were opened. A new table should go through the same: build without it, and
  read the pages that use it.

The site was built and tested with a hand-picked data folder (tables, the configs and ability files it uses, and the
TextMaps of 13 languages). Pointing `dataDir` at a whole game data dump has not been tried: it would bring thousands of
files the site does not use.

## Updating the data folder
The steps, and what the lines of its list mean, are in `README.md`, "Updating to a new version of the game". In short: pull the clone of
turnbasedgamedata (`historyDir` in `settings.ini`), then in this folder (user, 2026-12-23: updates should break nothing by themselves):

    node tools/update_data.mjs            # what the update brings and takes away; changes nothing
    node tools/update_data.mjs --apply    # does it, about a minute for one version

- **What it does:** it copies the files that changed and new ones that belong to those there (a new enemy's AI file, as a field of a table names it, and scores its
  skills name), saves what is gone in the folder of its last version
  (see "Older versions" above), and runs `endgame_history.mjs`. What is gone: entries, and the rows that the pages of endgame rotations read (stages,
  waves, buffs, dates; `tools/rotations.mjs`), as a mode that the game replaces can lose those while its rotations are still there. If versions were left out, it goes through each, so nothing is lost that only one of
  them had. It works on a copy beside the data folder and moves over what is different at the very end, so a stop on the way changes nothing. By
  which rules it chooses files and rows is at the top of the script. `hashes.json` stays as it is.
- **Farming stages** (2026-12-25) are entries, too, a group for each kind. Tried with a made-up 4.9 without six of them (one of each kind): each stays on the site, "until 4.8",
  with its rewards, buff and fights from `4.8/`. A changed drop list is under "To look at" ("… that have no “amounts” any more"), and so is a kind that the site does not know.
- **Simulated and Divergent Universe** (2026-12-26): its modes and entries are entries, too, so a season that the game takes out stays, with its tables' rows and
  dialogues in the folder of its last version. New dialogue files come by what names them: a new occurrence's file by its table, the dialogues and choices by that file.
  Rows that a page looks for and that the update takes away (a sentence, a choice) are kept with their texts: the pages note what they look for in vain (`absent` in
  `core/universe.js`), and the script takes from it what the game's files have. Tables with scrambled column names are kept whole, as their names can only be told from
  the whole table. Several occurrences can share a page; one that only moved to another's page is not counted as gone. Under "To look at": new tables with "Rogue" in
  their names (there may be a new kind of thing in a new season), what `core/universe.js` warns of (a mode without a name, columns it can't read), and tasks in
  dialogues that it does not know.
- **Who creates a battle event** (2027-01-01): a new script of a stage comes if it creates one, and new tables of battle events with the others. From 4.7 to 4.8 that brought the 13 scripts in the data folder, and the
  list named the one new battle event that nothing in the files creates (30602).
- **Constants** (2026-12-30): every setting of `ConstValueCommon` is an entry, too, so one that the game takes out stays on the page. One that gets another value is saved as it
  was, in the folder of the last version that had it (`4.8/ConstValueCommon.json` then has only these rows); a value that is only written in another form (`FloatValue` until 4.1,
  now `DoubleValue`) is no other value (`sameValue` in `core/constants.js`). Tried from 2.6 to 4.8: it found the eight changes that there were, each in its version, and nothing
  else. A made-up 5.0 that takes out three settings, changes five and brings seven: all on the page, those without a text in the section that their name is most like.
- **What it says:** new entries by group; what is gone and kept; new files; new tables that are only like those there and were left out; and "To look at":
  new entries that lack what others have (skills, stats, effects, an enemy's AI file), entries that have less than before or another name, words and fields the
  site's code does not know, hashes without a name, names of abilities and modifiers that no file defines, and what enemies do on their turns that their pages do
  not know (`newInPiece` in `core/aiscan.js`; see "Enemies' turns"), the same for the rules of autoplay (`unknownIn` in `ui/scoring.js`), and new tasks at the start of a fight
  (`startTasks` in `core/autoplay.js`; see "Autoplay"). New tables whose names begin like those of
  all endgame modes ("Challenge…") are there too, as they may be of a new mode: of the 19 versions from 2.7 to 4.8 four had some, one of them
  3.6 with Anomaly Arbitration. A new mode that shares a table with one the site knows shows as "Endgame rotations: <its type> <ID>", and the
  pages of the known mode leave it out (`ChallengeGroupType`). An upload that looks half finished gets
  a warning: of the tables that every update changes, 10 % or more are as before (the first upload of 4.8: 12 of 77; the finished ones none).
- **What it cannot do:** write code for something new. A new table that no rule knows is only listed, and a new word of the game (an item's
  `UseMethod`) shows as it is until it has a wording. If the site's code fails with the new files, the script says where and changes nothing.
- **Known limits:** the site's code reads the files of version 4.2 and later; older ones have Currency Wars tables with other fields.
- **How it was tested** (2026-12-23): 4.7 to 4.8 gave the same 5,702 files as the update by hand; 4.6 to 4.7 the same but for two more; 4.6 to 4.8 in
  one go the same as in two steps; a half-finished upload first and the finished one later the same as the finished one at once; 4.2 to 4.6 all but
  the files of a kind of folder that was new then (`ConfigCommonSkillPool`). A made-up version that lacks a table, an ability file and a language: all kept.
  A made-up 5.0 without Pure Fiction, once with all its tables gone and once with only its stages, waves and buffs gone: its 293 pages (every rotation,
  difficulty and version) are the same as with everything still there, but for the note and the button of 5.0, and so are all other rotations' and enemies'.
  The same with a made-up new mode in tables of its own or in Pure Fiction's.
- **With AI files** (2026-12-24): 4.7 to 4.8, and 4.3 to 4.8 in one go, brought exactly the 388 files that are in the data folder. A made-up 5.0 with a new enemy (its AI
  file in a new folder, a score file of its own, a condition that does not exist), and without the enemy Moonlit Pegasus: the new one has its tabs, with the condition
  named as not known; Pegasus keeps its own, from `4.8/`; the others' stay the same.
- **With Simulated and Divergent Universe** (2026-12-26): 4.7, 4.6 and 4.4 to 4.8 in one go brought all of its files that are in the data folder; so did 4.2, with 30
  more that no table names (new files of a folder that is here). A made-up 4.9 without Season 1, one Mask, one Miracle, a sentence and a choice, with other names for
  the scrambled columns and with a Season 4 that has one occurrence with a task that does not exist: everything gone is kept, nothing is there twice, the new occurrence
  has its page, the task is named there and in the list, and all other entries are the same but for the number of what they link to.
- **One run at a time:** a second one on the same data folder stops, as both would use the same copy (`.made-by-update_data` in it has the process number).
- **Something the game announces early** can be in the tables without a content: relic set 135 has names in 4.8, but no effect. `noEffect` in `ui/text.js`
  says so in place of the keys of texts that do not exist.

## Endgame modes
The sections of the Stages are `ENDGAME` (`core/endgame.js`) and `FARM` (`core/farm.js`; see "Farming stages"). A group of stages belongs to a mode by its `ChallengeGroupType`.
- **Forgotten Hall has two sections,** as in the game (user, 2026-12-26): Memory of Chaos, which rotates, and Memory with the permanent stages: The Last Vestiges of Towering Citadel (100) and The
  Voyage of Navis Astrigera (900). The sidebar and the home page list Forgotten Hall once (`LISTS` in `ui/stages.js`: sections with the same `of` are one entry), a click opens Memory of Chaos, and
  tabs under the heading lead to the other (`modeTabs`; user, 2026-12-26). In the table both have the type `Memory`; permanent are the groups without the number of a schedule (`modeOf`, no IDs in it). Their floors have the names of the
  game, "Memory (I)" to "(XV)" and "Memory of Xianzhou (I)" to "(VI)", they have no button to a current one, and the first group is shown first.
- **Rotations that were never in the game** stay in the list, with a mark there and under their dates (user, 2026-12-26: "it's fine to leave these in but they should be marked"; `neverRan` in
  `ui/stages.js`). By the dates of the table, for every mode; in 4.8 only Memory of Chaos has such rotations:
  - "before the launch": over by 2023-04-26, the day the game came out: 101 to 107 and 116. They may have run in the beta (user). That day is written in the code (`LAUNCH`), as the game's data does not
    say it. 117 (from 2023-04-17) goes beyond it: it was the first of the released game.
  - "never runs": it has not begun, although a rotation with a higher number is over: 108 and 109, which the table dates to 2033.

## Past versions of endgame rotations
The game has one row per enemy, skill, buff and wave, so an update that changes one also changes the rotations that had it before. A past
rotation in which something was different has buttons under its dates: each version it ran in, and "Current" (user, 2026-12-22: "for each one
that there is a difference, there should be a toggle between the versions during which it ran and the current version"). A version with two
states has a button for each ("4.6", "4.6 v2"); versions with the same differences share one ("3.4 – 3.5"). A rotation without differences
has no buttons.

Not to be mixed up with the button beside the picker of rotations: "Current" leads to the rotation that runs now, by the dates in the schedule tables
and the visitor's clock (Anomaly Arbitration has none, its newest runs). Without one it is "Newest" and leads to the newest that has started,
which is also the one shown first: when the data folder is too old, and when the game has replaced the mode, as 5.0 does with Pure Fiction (user,
2026-12-23). A rotation that is only there from the folder of an older version never runs, whatever its dates say (`isRunning` in `ui/stages.js`).

A rotation that ended before the oldest files there are is compared with those: "2.6, oldest files". That is the nearest to what it had, but
not known to be it, and the page says so. The number is that of the oldest upload in the history, so it follows by itself if older ones are added.
- **The files:** `Endgame/<mode>-<ID>.json` in the data folder, made by `node tools/endgame_history.mjs`: it reads the uploads of the game's
  files (`historyDir` in `settings.ini`: a full git clone of turnbasedgamedata, so far from 2.6 on) and writes, per version, only the fields
  that differ from the current tables:
  `{Rotation:"pf-2027", Versions:[{Label:"4.6 v2", From:"2026-10-19 15:55", Files:[…], Tables:{StageInfiniteWaveConfig:[{InfiniteWaveID, MaxMonsterCount, Where}]}}]}`.
  `null` is a field that a row did not have then; a changed name or description is in place, in every language (`{"Text":{"EN":…}}`), and only
  comes with other numbers: a new wording alone is no difference. `NoFilesBefore`: the rotation began before the oldest upload.
  `EndedBefore`: it was over by then, so its only version is that upload. An upload that lacks the rotation's group or a stage does not count, as
  the game had taken it out. Rows kept from older versions (`4.8/`) count as current, as on the site.
- **After an update of the data folder** the script has to run again, as the differences are to the current tables (`update_data.mjs` does that). `compared_with.json` has
  the git hash of each table it compared with. The build compares them with the tables it reads: where they differ it logs a warning, and the
  endgame pages say so (`boot.endgameTables`). Without the folder there are no buttons, and everything else is as before.
- **The values of then** are laid over the tables while a page is built: `S.old` (`oldValues` in `core/endgame.js`), set anew by each build of a
  page. `rows()`, `byKey()` and `monsterView()` give copies of the rows with the values of then, so every page part works without knowing of
  it. What is cached for later pages must come from `currentRows()`. A table that gets such values needs its key in `KEY` (`core/endgame.js`)
  and its fields in the script.
- **Which version a page shows:** the one in the address (`S.stageNav.version`), else the last one it ran in, and while it runs the current
  values. An enemy opened from there has the same version (`versionFrom` in `ui/stages.js`), with the buttons in its stage banner; so do its
  summons. Another variant picked on that page that the stage does not have shows its current values (`otherVariant`).
- **A mistake in the game's table:** since 4.6 the waves of stage 30301011 (Pure Fiction 2003) stand under `_CreateBattleEvent` instead of
  `_StageInfiniteGroup`. `stageData` in `ui/stages.js` and the script read a Battle Event that does not exist, but is a wave group, as the
  stage's waves; the page has a note.
- **Not covered:** the ability files on the Abilities tab are the current ones, with the numbers of then where these come from a table.

## Farming stages (Survival Index)
The stages page has two groups (user, 2026-12-25: "put Survival Index below endgame"): the endgame modes, and what the game calls the Survival Index: Ornament Extraction,
Calyx (Golden), Calyx (Crimson), Stagnant Shadow, Cavern of Corrosion and Echo of War, 110 stages in 4.8. `core/farm.js` makes a piece for each kind in the build,
`ui/farm.js` shows it, and the fights are the blocks of all stage pages (`nodeCard` in `ui/stages.js`). No ID of a stage, item or set is written in the code, so stages
that an update adds join by themselves.
- **Layout** (user: "i want A for echo of war and Stagnant Shadow, B for the rest"): those two one at a time with a picker, the other kinds each in one table (`table` in `FARM`), whose rows
  open to the fight. The clicked row stays where it is on screen (`keepRow`), and an address with an open row starts at it. Up to 1200 px wide a stage's cells are below each other.
- **Where it comes from:** the rows for each level are in CocoonConfig (Calyxes, caverns, Echo of War, by `FarmType`), FarmElementConfig (shadows) and RogueTournCocoonConfig (ornaments);
  the rewards that the game shows in MappingInfo (ornaments: in their own table); names, order and groups in the GameplayGuide… tables, the place by `UIEnterBattleArea` (its first digits
  are the MazePlane), an event's stages by `ActivityModuleID` in FarmStageUnlockConfig.
- **Levels:** FarmStageUnlockConfig says from which to which world level a stage can be entered. The rows outside of that are in the data (Calyx (Golden) at Lv. 66 and 80, …), without
  any rewards; only Echo of War shows its own, level 0, "(not in game)" (user: "show difficulty 0 in echo of war but with a note that it is not reachable in game"; `shut` in `FARM`).
- **How much a run gives** is in no table as such, but for Trailblaze EXP and the Credits of Buds of Treasures. `DropList` has bare numbers. What they stand for was worked out (2026-12-25) by comparing all lists with
  the rewards shown; the rule is written above `COUNTED` in `core/farm.js`. It reads every list of the 20 versions from 2.6 to 4.8, and the user's tables of 13,224 counted runs agree with it in every cell
  (Ornament Extraction has none, but the lists of caverns one difficulty higher). A list only shows amounts if they are in one of the forms in `COUNTED`, which those runs confirm (user: no "heuristic approach",
  "the risk of false information is pretty high, especially whenever a new update adds more"). Else its rewards have none, the page says why, and the build and `update_data.mjs` name the stage. When counted runs confirm a
  new form, it goes into `COUNTED`. How often the extra piece of a "2–3" comes, the Credits of other stages and the small materials of Calyx (Golden) are not in the repo. The averages of the
  counted runs are not on the site (user: "the sample sizes are just too low / unless we find the real drop rates its not necessary").
- **Stage buffs:** a cavern's text is in CocoonConfig (`BuffDesc`, `ParamList`), its ability in StageConfig (`StageAbilityConfig`: `FarmRelicAbility_…`, defined in
  `ConfigAbility/Level/Level_FarmStage_Ability.json`). Of the others only three Echoes of War have something of their own, Battle Events (`_CreateBattleEvent`). In Ornament Extraction nothing in the data gives a buff: what the 33 ability files
  that ask for its stage type (`RogueRelic`) do there is change the music. Every stage page names the abilities of `StageAbilityConfig`, which 49 stages of Memory of Chaos (rotations 1015, 1020, 1029) and
  19 of Pure Fiction (2001 to 2010) have, too (class `add`).
- **A new kind** needs a place in `FARM`. Until then its stages are on no page, and the build and `update_data.mjs` say so (`unknownTypes`).
- **Links from items:** the sources on item pages lead here; see "Where to get it" under "Items".

## What enemies give
The part "Drops" of an enemy's Overview (user, 2026-12-25: "do enemies have their own rewards associated with them? and can you see when they apply"; the layout, items as rows and
Equilibrium Levels as columns, is the user's choice out of two). `core/drops.js` makes one piece in the build, `ui/drops.js` shows it. All of it has the class `add`.
- **What:** `MonsterDrop` has a row for each enemy (MonsterTemplateConfig) and world level, with character EXP and items. 416 of the 666 enemies of 4.8 have something, in 39 different lists.
  How many of an item, and how often, is not in the data; the page says so.
- **When:** only in the fights of `PlaneEvent` with `IsUseMonsterDrop`, 2,147 events in 4.8: 2,117 with stages of the type Mainline, which are those on the maps and in missions, and 30 of Aetherium Wars, whose
  enemies have nothing. An event has a row and a stage for each world level; the page counts it once. 284 of the 416 enemies are in none of these fights, and their pages say so. That a fight without the field gives nothing of the list is concluded from its name and from
  which fights have it, not tested in the game.
- **Not on the page:** 22 of these events also have a DropList of their own. It belongs to the fight, not to its enemies. 4000006 (21 events, 20411007 to 20411030) is very likely the story item Castrum Kremnos
  Crest (140513): they are the fights of the part of mission 1040105 in which the crests are collected. That is concluded, no table says so. 4000004 (20211008, the Shape Shifter of mission 1020201) is
  likely the readable Undelivered Letter (190357): nothing in the repo gives it, and the mission gives only the story item of that name (140186). Also only concluded.
- An enemy that is only in the folder of an older version has its list with the note that says so, but nothing about fights: those of its time can be gone from the files.

## Modifiers' in-battle statuses
A modifier the game shows as a status has a row in MonsterStatusConfig (monsters), AvatarStatusConfig (characters) or
StatusConfig (everything else: stages and modes, Currency Wars, Battle Events, …); the three name different modifiers.
The build gives each definition file its modifiers' rows (`status` in `def/<n>`, `Def.status` in `core/remote.js`), and
the abilities tab shows the modifier's status name, type, description and the values its #1, #2, … read
(`ReadParamList`) in every part of the site (`statusBox` in `ui/monster.js`; user, 2026-12-12: "whenever a modifier has
a description, add it in the abilities tab, this is for all viewers"). The single-file viewer showed MonsterStatusConfig's
only: the other two, and the table name and effect after the title, carry class `add`.
After the type stands "Unremovable" (user, 2026-12-24; the game's own word, which it writes before the text of such an
effect in battle) where the row has no `CanDispel`: dispelling does not take the effect off. It can still run out, or be
removed by an ability that names it. Certain: `DispelStatus` has a switch `OnlyCanDispel`, on unless a task says false,
as three abilities do in 4.8. In 4.8 that is 3,251 of the 4,366 definitions with a status. A `DispelStatus` without a
`BuffType` takes off debuffs.

The search page finds the effects by name (user, 2026-12-24: "they should be searchable by name like skills are") and shows their
icons (`StatusIconPath`; 2027-01-02) on the dark square of the Abilities tab, as most of them are white. Its column
"Used by" has the entries whose Abilities tab lists the effect's modifier: the build goes through the tabs of all entries
(`abilityGroups`) in every version and variant, and a link opens the first version that lists it. Where no entry does, it has those
that list what mentions the modifier ("mentioned by"), or what mentions that, and so on ("mentioned indirectly by"; the way
is in the link's hover text). That is so for modifiers in files for all (`GlobalModifier_…`), for many of Currency Wars'
Off-Field characters, and for the two kinds without a definition: made from a template, or a status whose name another modifier shows
(`SetModifierOverrideNameForStatus`). For these `S.back` also has names that no definition has: what AddModifier makes from
a template, and each status row's `ModifierName`. A mention can also be a check or a removal, so it says less than being listed.
The entries of Simulated and Divergent Universe are only added to these (2026-12-26): they are looked for on the same way, the nearest that
list or mention the effect, but take no other entry's place. In `statuses` they are negative numbers (-1 is the first in `universe/index`),
which the page loads when it shows such an effect.
In 4.8, of 4,489 effects 2,494 are listed by an entry, 461 mentioned, 231 mentioned indirectly (without that section 2,154, 361 and 194); for
1,303 the page says "none found". Those belong mostly to what has no Abilities tab here: consumables, buffs of endgame stages. The
column "File" says where they are. 130 effects have no name.

## Enemies' turns
Three tabs of an enemy's page (user, 2026-12-23 and 2026-12-24): "Skill order", the turns played through and below them the steps with their rules; "Targets", whom each skill is
aimed at and whom its damage hits; and "AI file", the file itself in the look of the Abilities tab. The first two end with links to the abilities, modifiers and task templates
that change the order or only the targets. In 4.8, 665 of the 666 enemies have them; the file of Senior Staff: Team Leader (8033013) is named in the tables, but not in the game's data.
- **Where it comes from:** no text or table of the game says any of this in words. The AI file is a list of decisions, each with conditions, a score and tasks. Most count: a number
  (`AIFlag`, …) says which step it is, and each decision sets the next. Which number that is, `sectionsOf` finds by what the file does with it, not by its name. Then there are
  the list of skills in MonsterTemplateConfig (`AISkillSequence`), which one kind of AI file goes by; whom the config lets each skill be aimed at (`SkillList`); and what abilities,
  modifiers and task templates set that the file asks for. The head of `core/ai.js` says which is read for what.
- **Who does what:** the build goes through an enemy's abilities, for which a browser would need hundreds of files, and writes one piece per enemy (`core/aiscan.js`; no visitor loads
  that code; 5 s of the build). The browser makes the steps and the turns from the AI file in the piece (`core/ai.js`) and says them in words (`ui/ai.js`).
- **How sure it is** stands on the tabs, under "How this is read, and how sure it is" (`NOTES` in `ui/aitabs.js`): read from the files, concluded, checked in game, assumed, or not in
  the files. Something that is found out about it goes there, too.
- **Left and right:** in battle a team stands with position 4 on the left and position 1 on the right (user, 2026-12-24, in game: the first attack of Furiae Praetor, "starting from the
  leftmost target", hits positions 4, 3 and 2). `positionOf` in `core/ai.js` turns a place in a list of targets into that. A row with memosprites has them on the left of the one who
  summoned them (read from their files).
- **Scores:** a few skills pick the target with the highest score (in 4.8 the hand of Divine Skull). The Targets tab names what the score is made of only where it is
  a plain sum of stats (`statsOf` in `ui/ai.js`): "current HP + current Shield". For anything else it says "score", and the AI file tab shows the parts. No file says that
  the points of the parts are added; why it has to be so stands on the AI file tab (`SCORES` in `ui/aifile.js`).
- **Taunt** (user, 2026-12-24): the column on the Targets tab says for each skill whether the one who taunts decides whom it goes for. `tauntIn` in `core/aiscan.js` finds it from where
  the damage goes, or, for a skill without damage, whatever else it does to somebody (`DOES`); the words are `TAUNT` in `ui/aitabs.js`.
  - Read from the files: Taunt limits whom an enemy can select, and only for skills at one character (`TargetSelectRestrict` with `TargetSelectRestrictType: EnemySelect` in the effect).
    Nothing keeps abilities from picking somebody else by themselves; some ask for a taunter first (`TargetFetchByTauntAndAggro`).
  - **counts**: it goes to the one the skill is aimed at (and those beside), or a taunter is picked first. **ignored**: picked at random, by place, or by what somebody has or did.
    **partly**: some of each. **—**: it goes to everybody, to itself or to its own side, or the player selects somebody in it (`playersChoice`). **?**: it has a part that is not known here.
  - "(concluded)" stands where the AI file has a preference: that Taunt goes before it is not said anywhere. The reasons are in the notes on the page (`NOTES`).
    Whether aggro plays a part among several that fit a preference is not in the files either.
  - **Both were tested in game with one skill** (user, 2026-12-25, version 4.8): Radiating Venom of Skaracabaz (Synthetic) (8025010, Echo of War), which prefers somebody without Entanglement. Mortenax
    Blade with +1000% Aggro and Pearl, the same Base Aggro, nobody Entangled, nobody taunting: 50 uses, Blade 28, Pearl 22. By aggro (11 to 1, so 45.8 of 50 for Blade) that has a probability of 1.6e-11; an even
    chance fits (p = 0.48). Blade's share is 41 to 70 % (95 %), so a small tilt cannot be ruled out. With Blade taunting it always hit Blade (number of uses not noted). There the column says "(tested)":
    `TAUNT_TESTED` in `ui/aitabs.js` names the skills this was seen with, by AI file and key. For all others it stays "(concluded)".
  - A mark that a skill puts on somebody and then goes by stands for whoever got it. Where other skills put the same mark, the skill's own is used if it also takes the mark away (`ownMarks`).
    If it puts the mark only on some of its ways, it goes by somebody else's on the others (`everyWay`; Hemotort Decapitation of 4064010: "partly").
  - Tested: each of twelve kinds that this goes by made unknown in turn. A skill that depends on it then says "?", never another word (only `TurnInsertAction`: 13 skills in which the
    player selects somebody keep their "—", without that reason).
    A second reading of the game's files by a separate script gives the same for 2,782 of 2,939 skills; the kinds of differences among the rest were looked at, and the page was right in each.
- **What an update brings** (user, 2026-12-24: "would it say it can't figure it out or say something wrong if it's a structure it cannot untangle"): no rule names an enemy, a skill or
  a version. The rules go by the kinds of blocks the files are made of (`$type`), their fields, and the choices of some fields. Those that count are listed: `KNOWN`, `SHOWN`, `HOLDS`, `NAMES` and
  `BEGINS` in `core/aiscan.js`, `CHOICES` in `core/ai.js`. Nothing is guessed about any other: a condition or target is shown as the file has it, and where a new task, field or choice
  can change what is said, it is named beside it ("unsure: … is not known to this page"). `update_data.mjs` lists what is new of this. Once it is clear what such a block does: write
  the rule where its kind is handled, then add it to its list. Without a rule nothing breaks.
  - Not known in 4.8: the conditions `ByCompareSkillUsageLimit` (3002040, 4022010, 4022011) and `ByCompareAliveEnemyNumber` (8012020), the choice `Bit_OnStage` of `AliveStateMask`
    (4033020, 4033024), and two tasks with scrambled names (5014025).
  - Tested: each of 130 known kinds made unknown in turn. Of the parts of pages that changed, 96 % say so; the rest mostly lack a row under "Can change the order". And with all kinds
    that came after 2.6 made unknown: of the 312 enemies added since, 256 read as they do now, and the other 56 name what they do not know.
  - It cannot notice a block that keeps its name and fields and means something else.
- **Fixed names** in the rules, which the game uses everywhere: the effect `OneMore` and the flag `OneMoreCount` (further actions in a turn), the flag `Taunt`, the mark `MCommon_SkillTarget`, effects
  that begin with `StageAbility_`, the names of the groups (`AllEnemy`, `AllLightTeam`, …),
  the names for the enemy itself (`Caster`, `ModifierOwnerEntity`, those ending in `_Self`), a team of four, `_FateRin` (the event that is played with two characters),
  and `SelectAvatar`, the kind of battle event in which the player selects a character.

## Autoplay
What a character, memosprite or battle event does on autoplay (user, 2026-12-26). Two tabs: "Autoplay" (which ability is used, on whom, and who goes first when several are ready) and "AI file",
the file itself in the look of the enemies' tab. A page in Mechanics has what holds for all: everybody by kind, the start of a fight step by step, the tags. The Overview of a battle event says when it
joins a fight. In 4.8, 107 characters, 7 memosprites, 192 battle events, and in Currency Wars 138 of 140 characters (102 On-Field, 79 Off-Field) and all 12 servants have points. One battle event has a file like an enemy's (60005, of the Engine of Creation in the fight with
Cocolia) and so the enemies' three tabs; it is found by what its file does, not by its ID (`byPoints`). Currency Wars characters and servants have the tabs, too (below).
- **Where it comes from:** no text of the game says any of this. The head of `core/autoplay.js` lists the files. An ability has up to two lists of rules with weights: `ComplexSkillAIPreCheck` (is it used?) and
  `ComplexSkillAI` (on whom?); a rule is a list of factors: what is looked at, and how many points which value gives.
- **Currency Wars** (user, 2026-12-26: "yes, add them"): On-Field, a character or servant has the file that its table row names (`AIPath` of `GridFightRoleStar` / `GridFightServantStar`), the same at every star
  in 4.8; the build takes each star by itself (`autoViews`). What this file leaves out comes from the file it builds on, as for a Novaflare version (`filesOf`, `bases` of a piece): the character's own in the
  normal game, and before that the Novaflare version's where the trial character is that one (`cw.nova`). Concluded: 55 of the 102 files are empty, and those characters would have no points at all otherwise.
  The page names the files, and says of each ability whether its points are as in the normal game, changed, or only here; in 4.8 25 of the 99 characters' files change something. An ability that the config
  does not have is left out. Off-Field they are Battle Events: the tab shows what that one's page does. Names in the order and the lists of tags (`autoorder`) are those of the normal game, and Currency Wars
  only where it differs ("in Currency Wars also: …").
  - A Plot Armor can set tags on the character who has it (4.8: only Wild Gale Fist, 100306). The points with it stand under the table, for the characters that the game lists for it (`SuitableAvatarList`);
    whether others can get it is not in the files, so their pages only say which rules need it (`plots` in `viewOf`).
- **How sure it is** stands on the pages, under "How this is read, and how sure it is" (`NOTES` in `ui/autoplay.js` and `ui/autoorder.js`), each conclusion with its reason. Something that is found out
  about it goes there, too. Tested in game by the user (4.8, 2026-12-25 and 26): of what is ready, the lowest number of its kind goes first, none counts as 0; with the same number the one that joined the
  fight first; decided again after each one; and that the priority `Assist` counts before all points. The notes on the pages name the fights.
- **The Assist Skill that Himeko • Nova gives her team** (user, 2026-12-26, tested in six fights): who uses it is a check in the game's own code (`SourceHimokeNovaAssist`), and the files only say what it is given.
  `assistSection` in `ui/autoplay.js` shows its groups of characters in their order, who is in them (`GameCoreConstValue`), what the game calls them (the ability whose linked characters are all in the group), which
  effects are no crowd control for it (`CtrlExcludeModifierNames`; in 4.8 Grudge Ablaze, which otherwise is), and which abilities set another order: the text that `OverrideGroupsKey` names, `texts` of the piece
  `autoplay` (in 4.8 two versions of a Bond of Currency Wars). What the check does with them comes from the tests alone, so that part is written in the page, with its version (`FIGHTS`).
- **When a battle event joins:** the files have no number for it. The steps are those tasks of the template that bring something into a fight, counted in its order (`STEP`, `fightSteps`), and a battle event joins in
  the step of what creates it (`joinsOf`; who that is: "Who creates a battle event" below): the stage, a script of the stage, a buff (its `InBattleBindingType` names the step; none counts as `StageAbility`,
  concluded), an ability of a stage. What an ability of an enemy, a character or another battle event creates can't be there before its owner, so it joins in its owner's step or later ("6+").
  Callbacks that only a running fight has are in `DURING`; one that is in no list gives no step, and the page says so. Which of two in the same step is first is not in the files.
- **Formulas:** an ID that a file writes as a formula is worked out where it holds nothing but a number, or where a table gives the parameters of its ability (`#ADF_1`). The page always shows the
  formula, too (user, 2026-12-26). Those that no table settles are listed below the steps.
- **Points in words** (`ui/scoring.js`): the factors of a rule are joined from left to right, a factor with `Mul` multiplies all that the rule gave before, and a rule with `Mul` multiplies with the sum of
  its parts. So a row of a table can come from several factors (`rowsOfRule`). What is settled for this character by its tags is left out, and named below the table; a tag that one of its abilities
  switches is not settled.
- **What an update brings:** `SOURCES`, `ENDS`, `SCORE` and `ABILITY` in `ui/scoring.js` list each kind of block with the fields and choices that are read. Nothing is read as if it were like something else: a
  source with anything else in it is shown as the file has it; a rule that has it in what joins its parts is not calculated, and its points and the sum are "?". `update_data.mjs` names it. Once it is clear
  what it does: write the rule where its kind is handled, then add it to its list.
  - Tested: each of 197 kinds and choices made unknown in turn: the page says so, or it is one that nothing on the tab goes by. Two readings rest on what 4.8 never writes out (`CompareType: Greater`,
    `InBattleBindingType: StageAbility`); the script says so if a later version does.
  - No words in 4.8 for the sources `SourceMaxSkillTagWeight`, `SourceValueEvaluator`, and one `SourceRetarget`.
- **Tested against the raw files** by separate scripts: every rule, ability and tag, the kinds and steps of all battle events; and the words of all 2,051 scores read back as numbers, in
  1.3 million made-up situations. An update from 4.7 brought exactly the files that 4.8 has.

## Who creates a battle event
The table "Created by" on a battle event's Overview, below its descriptions (user, 2026-12-31: "add stages to "Created by" in Battle Event Viewer"; 2027-01-01: "can we fully automate this, including
for any updates in the future"): who creates it, with what, and when it then joins the fight. Model: `core/creators.js`; page: `ui/creators.js`. No ID of a battle event, a stage or a character is written in
either, so an update needs nothing. In 4.8, 595 of 750 battle events have the table; the other 155 are named by nothing that creates battle events, and their pages say so.
- **The ways:** a stage names it (`_CreateBattleEvent` in StageConfig); a stage runs a script that creates it (`SubLevelGraphs`, files of `Config/Level/SubLevelGraph`: 13 of them do, see "Data folder"); an ability,
  modifier or template has a task that does (`CREATES` in `core/scans.js`), with the ID as a number or as a formula for which a table has the numbers (`byTable`); or the Off-Field ability of a Currency Wars
  character does, whose task has no ID (`CreateBattleEventFromGridFightBackend`). For this one the ID stands beside the ability in `GridFightRoleStar` (`BackAbilityName`, `BEID`). That it comes from there is concluded: no
  file says it, but it fits in 481 of 481 rows, and the page says that it is concluded.
- **Whose a task is** (`ownersOf`): from the definition it stands in, back over everything that *starts* that one (adds the modifier, triggers or adds the ability, includes the template), until something names the
  ability: the config or table of an entry, a stage, the file that every fight begins with, a row of a table such as a stage buff. Every way back is followed. What only mentions a definition (looks for it, removes it)
  does not count, and neither does the file it is in: some files have abilities that nobody uses, and then the page says "not known" and names the file. In 4.8 that is so for 50 of the 753 rows. A config that no entry of the site
  has is named as what it is ("Config without a page here"), such as those of an event's characters in `Config/ConfigCharacter/FinalityBattle`.
  Which names a config or table gives an entry, the build collects with the lists of the Abilities tabs (`namedBy` in `tools/build-data.mjs`), without the groups that only the file brings (`unnamed` in `core/queries.js`).
- **Enemies** are found in two ways, as their own scan (`core/scans.js`) knows the checks on their own ID. Where only some variants of an enemy have the ability, they are named (in 4.8 once: Asat Pramad creates 20048 only as 801503001). An enemy whose check keeps it from the task is left out (`isKept`), such as Live Stream Assistant (Battle Event 20040).
- **When it joins** is worked out in `core/autoplay.js` (see "Autoplay") for each task, by the same owners (`ownerSides`), and shown in the last column.
- **What an update brings:** new stages, abilities, buffs and characters come by themselves. `update_data.mjs` copies scripts of stages that create a battle event, and lists under "To look at" the new battle events without
  a creator and tasks that by their name create battle events and that `CREATES` does not have. Tried on the files of every version from 2.6 to 4.8: only 3.7 brought such tasks.
- **What is missing** only takes its own rows away: tried without the scripts, StageConfig, Currency Wars, the Universe, the tables of stage buffs, MonsterConfig, the configs, the enemies' abilities and the file that every fight begins with
  (then nothing has a step, and the column is left out).

## Battle Rules
A page in Mechanics (user, 2026-12-26: "ooh we could make this another page on mechanics / the damage stuff, turns stuff, immunities, and the 114 stats"), with what `GameCoreConstValue` says
for every fight. It is there when this file is in the data folder. Collected by `core/battlerules.js`, shown by `ui/battlerules.js`.
- **Values** (`NUMBERS`): one row each, with the names of the fields. That total RES went from 90% to 200% in 4.0 is a fixed note, read in the older versions of the file (0.9 up to the last upload of 3.8, 2 from
  the first one of 4.0 on); the value itself comes from the file. That `DamageTakenRatioMax` (3.5) is the whole Vulnerability multiplier, 100% + 250% from effects, is from the user (2026-12-27), not from the file.
- **DEF of enemies** (`enemyDef`): base DEF (`MonsterTemplateConfig`) × the ratio of the level (`HardLevelGroup`) is 200 + 10 × level for most, which is also why the 10 of the DEF formula is said to go with the level.
  Everything that is different is worked out from the tables: enemies with another base DEF (Trotters), single variants (`DefenceModifyRatio`), levels that do not go by it (120 has the DEF of 100), and level tables
  of which fewer than nine in ten levels do (events).
- **Marks of effects** (`BehaviorFlagList` of a modifier; some are written as numbers, named by `ModifierBehaviorFlag` in `JsonEnumDefineConfig`): which ones keep others away (`ModifierBehaviorFlagImmuneMap`,
  `ModifierStatusTypeImmuneMap`), remove them (`ModifierBehaviorFlagEventMap`), ignore RES to them (`…AntiDebuffResistList`) or stay on a unit that dies (`…KeepOnDeathrattle`). `effectsWith` lists the effects that have
  each mark, also those made from a template. The page has words for the marks whose meaning the game's texts confirm; one that only effects of a single name have goes by this name; all others by their own.
- **Stats of memosprites** (`ServantSyncPropertyList`): `statGroups` puts the parts of a stat together (`BaseAttack`, `AttackDelta`, …) and the seven Types.
  That a memosprite takes the values its memomaster has outside of battle, and that effects don't carry over, is a fixed text: the list doesn't say it. It is from the user's tests (2026-12-27, 4.8, Mem and the Summer Songbirds) and from how
  abilities give a boost that is to count for both to each of them; the page's notes have the numbers and what was not tested.
- **What it does not understand it says.** A setting that is missing or has another form is "not known", a mark with an unknown rule as well (the build prints a warning); a missing table is named. The reader never
  throws, whatever the file holds, so it cannot stop the build.
- **Action Value of a turn** (user, 2026-12-27: "usually when people are talking about AV, base AV is 10000/SPD / does it appear somewhere"): the setting `SpeedToDelayDistance` is 1,000, and the page shows ten times
  that by SPD. Abilities count the time to a unit's next turn as 1000 / SPD (Firefly's `MAvatar_Sam_00_ActionBarPreShow`), and where a text names an Action Value they have a tenth of it (Welt in Currency Wars:
  `#Skill03_P9_TimeBackTurn / 10` for "delaying the combat end countdown by #9[i] action value").
- **Turn order** (user, 2027-01-01 and 02; `ui/turnorder.js`): 11 rules and the 38 tests they come from, both written by hand, as the files don't say how the game breaks ties. They are from 4.8, and the page says so.
  The tables work out SPD and Action Value themselves, in whole steps of 2^-32 as the game stores them (`stored`: digit by digit, so 18% is slightly more than 0.18): "AV, exact" without rounding, "AV in the game" with
  a turn rounded to the nearest step. A new test is one more row in `TESTS`, with the numbers of the rules that decide.
- **Left out**, as nothing says what they are for: `LowHPFlagRatio`, `DamageToLowHPRatio`, `RoundAddBoostPoint`, `MonsterHitAdditiveWeightBase`, `ComboConstConfig`, `MonsterInvasionSeq`; the groups of
  characters (`CharacterIDGroups`, on Himeko • Nova's Autoplay tab); looks. The names in the file have a page of their own:

## Names for the Code
A page in Mechanics (user, 2026-12-27: "names for the code i meant add this to the mechanics too"): the names of values, events and calls that the game's program looks for itself. `GameCoreConstValue` has them, each
with a key such as `KeyHashShield`. Collected by `core/codenames.js`, shown by `ui/codenames.js`. It is there when this file is in the data folder.
- **Which names** (`namesIn`, `reportsIn`): by the form of a setting, not by a list, so what a later version adds comes along: all settings …ConstKeys and …DynamicValueKeys, those with declared values (`Floats`),
  every `{"Hash": number}` anywhere else in the file, what is counted in a kind of stage (`BattleReportCustomValueByStage`), and four single ones (`SINGLE`). A number whose name nobody knows stays a number.
  `MainCharacterID` (`CHARACTER`) is the ID of a character: the page lists the versions that `MultiplePathAvatarConfig` gives this BaseAvatarID.
  `StoryPlayerBoyID` and `StoryPlayerGirlID` are only in scripts of the story, which the data folder does not have, so what uses them is written by hand (`OFF_SITE` in `ui/codenames.js`).
- **What uses them** (`usesOf`): the build looks in all definitions of the present version (abilities, effects, task lists), in the files that start a fight, in the configs of characters and enemies, and in the
  conditions for winning or losing a stage. `wayOf` tells apart who sets a value, who reads it (a formula, a condition, an effect that waits for its change), who declares it, and the same word as a stat or as a mark
  of effects. An effect inside an ability counts for itself, not for the ability.
- **Calls to effects** (`callsIn`, `ModifierCustomEvents`): each call has a number and the marks (`BehaviorFlagList`) of the effects it reaches; the names of the numbers are in `JsonEnumDefineConfig`
  (`ModifierCustomEventType`). An effect reacts with `OnCustomEvent`; a call is a task `Trigger…CustomEvent`.
- **What they are for:** the texts are written by hand (`WHAT`, `CALL`, `EVENTS` in `ui/codenames.js`), each with whether the files show it (`true`) or only the key says so; the page says "(by its key)" to the second
  kind. A name without a text is "not known". The names in use come first in their table, so their order changes with the data.
- **"nothing in the files"** is about this site's files. A value that is read but that nothing sets is set by the game's program; not so for `ConstKeys`, where it can be a tag that nobody has.
- **What it does not understand it says**, as Battle Rules does: a name, a group or a call in another form is "not known" (the build prints a warning). Without ability files, `StageConfig`, `JsonEnumDefineConfig` or `MultiplePathAvatarConfig`
  the page says which is missing, and "not known" in place of "nothing in the files".

## Constants
A page in Mechanics (user, 2026-12-30: "make the Constants page with all of the constants in the file / put the event stuff last"): all settings of `ConstValueCommon.json`, 284 in 4.8, such as the Relic
limit. Model: `core/constants.js`; texts: `core/constanttexts.js`; page: `ui/constants.js`. It is there when this file is in the data folder. `GameCoreConstValue` is another file; it has pages of its own (above).
- **Values** come from the file: a number, a text, yes or no, a list, or a map, of which the file only has the last pair and not of what it is ("Costs without an item" in the page's notes). Item IDs link to
  the item, missions have their name beside them, seconds are also given in minutes or hours. What the numbers of a setting are is in its text (`item`, `mission`, `quest`, `time`); without one its name tells
  (`…ItemID`, `…MissionID`, `…QuestID`), but only if there is something with each of its IDs. A value in another form is shown as the file has it, with "The site can't read it".
- **Texts** are written by hand, as the file explains nothing: `GROUPS` has the sections in the order of the page, events last, and for each setting how sure the text is (certain, likely, a guess, not known),
  what it is for, and why. They come from the user's tests and notes, the game's texts, the files of 2.6 to 4.8, and the installed game, whose interface scripts are not on this site. Each stands on its own (user,
  2026-12-27: no "The same, …"), never repeats the value, and says its version where it can go out of date. One that is not known can go without a reason (`[N]`; user, 2026-12-30: the two `Gameplay_Savedata_…`).
- **What a later version brings** needs nothing: a setting without a text is on the page as well, "not known", in the section of the one whose name begins with the most of the same words (`placeOf`); one of a
  new event under "Other events", one that is like none under "Others". The build and `update_data.mjs` list them ("New constants, which their page shows without a text"); a text in `GROUPS` puts it in its place.
  One that the game takes out stays, "Only in the files up to Version 4.8". An older value is below the current one, "Until Version 2.7: 240": from the folders of older versions, and those from before them from
  `EARLIER` (the uploads of 2.6 to 4.8 have eight, and no setting was ever taken out).
- **Trace points** (user, 2026-12-30: "add the table as smth that auto updates"): below the formula for Traces, folded, what the Traces of every character count for Combat Power at their highest levels, most first.
  The build works it out (`tracePoints`), nothing of it is written by hand: `Combat_Power_PerSkillTree_Level` × Level × the number of `LevelUpSkillID`, of the highest row of each Trace in `AvatarSkillTreeConfig`
  (and `…LD`), without trial and event characters and with one of the two Trailblazers. A new character is in it as soon as the tables have it. If the Normal and the Novaflare version of one differ, both are listed
  (none do in 4.8); a character without such Traces is named below the list; a table that can't be read gives a note in its place and a warning of the build; without the table or the setting there is no list. A
  formula in `GROUPS` gets a list by its fifth part (`LISTS` in `ui/constants.js`). The rule is from the user's tests in game; which characters were in them is in `TRACES_TESTED`, by hand and with its version.
- **Combat Power, how sure** (user, 2026-12-30: "update explanations for stuff in the combat power section that we tested"): the texts say what the user's 47 tests in game show for each setting and what they don't cover. `FITS` gives the
  values with which all 47 come out as they did, the other settings as they are; the numbers are rounded outwards and, like all numbers in these texts, written by hand for 4.8.
- **The bar at the top** (`selector` in `ui/constants.js`; user, 2026-12-30: "it's only on top and it jumps down / either freeze it on top or put it on the side / prbably freeze it") stays in view while the page
  scrolls. It has a button for each section, and the one in view is marked (`markSection`: the last section that starts at the bar or above it; after a click the one that was asked for, as the last ones may be too short to
  get to the top). Up to 1250 px the buttons would take four lines and more, and a dropdown takes their place. `--catbar` is the bar's height: what is scrolled to starts below it (`scroll-margin-top` of the sections and
  links, not `scroll-padding-top` of the page, with which the browser scrolls when a button of the bar itself gets the focus).
- **Proofs/Hints** (user, 2026-12-30: "it wouldn't touch the "What is it for" column / it's just there is a lot of text and if someone doesn't want/need it then it can be turned off"): a switch in the bar, off at first (user:
  "make the proofs/hints unitcked by default"), shows everything of class `proof`: the reasons below "How sure it is", and how the formulas were checked. So a formula in `GROUPS` has what belongs to it (third part) apart from how it was checked (fourth part), and `about`
  has `text` and `proof`. The row in sight stays where it is, and switching back in the same place returns exactly there (`showProofs`). The browser remembers it (localStorage `hsr-proofs`, only while it is on).
- **Search:** the page's words include every setting's name, so the search box finds it by any of them.

## Scoring
A page in Mechanics (user, 2026-12-31: "let's just make a Scoring page in mechanics / use both of these tables together"): the points that fights count, as in Pure Fiction, Apocalyptic Shadow and events. Model:
`core/battlescore.js` (its first comment has the fields of the piece); page: `ui/battlescore.js`. It is there when `ScoringGroup` or `ScoringConfig` is in the data folder.
- **What belongs together:** `StageConfig.BattleScoringGroup` names a group; `ScoringGroup` has what the fight shows (`ScoreName`) and the rules of the group; `ScoringConfig` has the ability of a rule. The points are in the
  abilities: a task `SetBattleScoringItem` names the rule that it gives points to. All abilities are searched for it, as some give points to the rule of another one.
- **How it is read:** for every effect with that task: when it gives points, under which conditions, how many (the formula), whom it is on (the `AddModifier` that brings it), and where each number in the formula
  comes from. What numbers are at the start depends on the enemy in most rules; `casesOf` goes through all ways that the tasks can take and `shortest` makes them the fewest rows that say the same, tried out for every
  combination of what they ask. What a number is ("points for its defeat") goes by how the formulas use it (`rolesOf`), not by its name; for some effects of 4.8 it is written by hand (`ABOUT` in `ui/battlescore.js`).
- **"nothing in the files gives it a value":** no definition that can reach the number sets it (`others`: also those that name the effect, and the other effects of its ability). So the game's program has to do it, as with
  the points for an enemy's HP in Excessive Conversion (rule 90012).
- **Where a group is used:** endgame rotations by their stages; events by the tables that lead from a stage or a group to the event (`eventNames`). The modes built on Simulated Universe share one kind of stage, so which
  of them a group is for is written by hand (`MODE` in `core/battlescore.js`; user, 2026-12-31: Conversion Data "is for Divergent Universe Conversion domains"). A later group with the same words is of the same mode; any
  other is shown with the kind of its stages.
- **Rules for achievements:** the first rules have the IDs of achievements and give no points; an ability reports them with `SetBattleAchievement`. Name and text: `BattleAchievement` → `FinishWay` → `QuestData` → `AchievementData`.
- **What a later version brings** needs nothing: groups and rules, their conditions, cases and formulas are read from the files, and an event, a condition or a value without words is shown as the files have it. `update_data.mjs`
  lists new groups that `MODE` lacks and new kinds of conditions. A group or a rule that the game takes out stays, with the note of its last version (no version from 2.6 to 4.8 took one out).
- **What is missing it says:** without one of the two tables, `StageConfig` or the ability files there is a note and the rest of the page.

## Items
A group of the Viewer (user, 2026-12-22: "add an Item section to the viewer, it should have the rarities, max held, descriptions, ids etc.").
Model: `core/items.js`; pages: `ui/items.js`. There are 5,639 items, more than all other entries together, so they are neither in `boot` nor
entities of the build: the sidebar and the home page show their categories (`S.itemCats`), and the items join `S.ents` once something needs
them (`need('items')`): an opened category, a search text, an item's page, the table. The home page loads none of it.
- **Which:** the rows of every table with the columns ID, ItemMainType and ItemSubType, so a table a later version adds joins by itself. One entry per
  ID; where two rows have the same ID, the one with a name counts.
- **Rarity:** `Rarity` as stars, as ItemRarityConfig gives each its star picture (Normal 1, NotNormal 2, Rare 3, VeryRare 4, SuperRare 5).
  **Max held:** `PileLimit`. For Light Cones and relics that counts one ID; the limit the game shows is the inventory tab's
  (`DisplayCapacityLimit`), so their pages and headings name both.
- **Categories:** the tabs of the game's inventory, with their names and order (`InventoryTabData`: the tab with the item's
  InventoryDisplayTag that lists its ItemSubType). Virtual items (currencies, points, EXP) have a category of their own, which comes first; the rest goes by ItemSubType, else ItemMainType.
- **Type:** the game's label (`PurposeType` → `ItemPurpose`), which half of the items have; the others' ItemSubType in words (`TYPE_NAME`, by hand, with
  the game's terms), one that is not in that list as its own name with spaces.
- **Texts:** the page shows description (`ItemDesc`) and lore (`ItemBGDesc`), the table the description or, in grey, the lore; for readables, whose description repeats
  the title, that of their series.
- **Where to get it:** `ItemComefrom`, in the order of its `Sort`; 1,492 items have rows there. The game takes some out with most updates (13 of the 19
  from 2.6 to 4.8). Those that went since 4.6 are in the version folders and stay on the page, with the last version that had them (`past` in `itemMore`).
  A source that names a stage of the Survival Index or an endgame mode is a link to its page (user, 2026-12-25: "that's also how those work ingame"; `stageFinder` in `core/farm.js`):
  - The table has the number that the game's own button opens (`GotoParam`). The source leads to the farming stage with this number, if that stage gives the item. Two kinds of stages can have
    one number (Credits: an ornament and a Calyx), so only the kind counts that fits most sources with the same `GotoID`. In 4.8 all 1,012 sources that name a single stage lead to exactly that one.
  - A source without a number that is called like a kind of stage or a mode ("Calyx (Golden)", "Echo of War", "Pure Fiction") leads to that section, in a table to the first stage that gives the item (34 sources).
    "Forgotten Hall" leads to Memory of Chaos: every rotation of it gives all five items with this source, the permanent stages (Memory) only four of them. The names of the
    modes are written in the code (`ENDGAME` in `core/endgame.js`), in English, so in a build with another main language these few stay text.
  - All others (shops, the Omni-Synthesizer, Simulated Universe, …) are text, as is a source whose stage is not in the data.
- **Characters that need it** (user, 2026-12-25; `core/materials.js`): on the pages of the 30 ascension materials of Stagnant Shadows, the Trailblazer's own (no stage gives it) and the 10 trace materials
  of Echoes of War, with the amount for all ascensions or all traces; a character's Overview has links to its two (class `add`). They are found in the costs (`AvatarPromotionConfig`,
  `AvatarSkillTreeConfig`) by the items' types, AvatarRank and WeeklyMonsterDrop; of the second only those that an Echo of War gives, as Tracks of Destiny has this type, too. The game's table
  `AvatarUseMaterialData`, which the site does not read, names the same two for all 101 characters of 4.8. The Paths of one character share their ascension, but not their traces (the game's help), so
  they are one entry there, with the amount once; both Trailblazers of a Path are one everywhere. Trial and event characters are left out.
- **What it gives** (user, 2026-12-22; `giftReader`): `ItemUseData` has a row with the item's ID, and the item's `UseMethod` says what its UseParam is. `GIVES`, by hand,
  has the four methods that give something, 78 items: FixedRewardGift (every `RewardData` row, 21), PlayerSelectedReward (one of them, 25),
  PlayerSelectedRewardPack (named groups in `ItemGiftPackData`, 4) and RandomRewardGift (28: only the number of a pool, which is in no table). That all
  rows of the first are given and one of the second's is what the items' descriptions say; that a pack gives one thing of each group is concluded from the groups. An item with any other
  method shows no such part, so a new kind of gift needs a line there.
- **What other fields of the row mean** (user, 2026-12-22, from the game; then compared with all 5,639 items):
  - `SellType`: Sell = can be salvaged, which gives `ReturnItemIDList` (879 items; all have that list, no other item has one); Destroy = can be destroyed,
    which gives nothing (132); without a value neither. A 5-star relic can become Relic Remains instead: `Relic_Rank5_ReturnItem_RelicRemains_ItemID` and
    `…_ItemNum` in ConstValueCommon (`salvageReader`, for every rarity that has such a constant).
  - `isVisible`: whether the inventory shows the item. Stellar Jade and Credits prove it: the tab "Upgrade Materials" lists their type, they do not have
    `isVisible`, and the game does not show them there. 41 items of a tab's types are hidden this way, four Virtual ones are shown (under Valuables).
    The table's filter Visibility (user, 2026-12-22) goes by this field alone: 4,553 items have it, 1,086 do not. It is for all items, also those of categories without
    a tab, where nothing is known to depend on it, so unlike the filters of `PARTLY` it is always there and stays when a category is chosen. Index: `visible`,
    empty if no item has the field, and then there is no such filter.
  - `UseMethod`: what "Use" does, one kind of action each (`USES` in `ui/items.js`, by hand; a method that is not in it, such as those of a single item, is shown by its name).
  - `ItemGroup`: what belongs together: the rarities of one material (each is synthesized from the one below, `ItemComposeConfig`), food by effect,
    1001 for events, modes and decorations. The page links the other rarities where the items of a group differ in rarity (`familyReader`).
- **Food by effect** (user, 2026-12-22; `foodEffects`): a filter of the table, shown when the chosen categories and types have food. The effect is the food's
  ItemGroup, a number; its name is the tag the Omni-Synthesizer sorts recipes by (`ItemComposeConfig` ItemComposeTag → `ItemComposeTag`, "Attack
  Consumables"). The 95 recipes for foods prove that they belong together: all of one group have the same tag, each of the five groups its own. A new group gets its
  name the same way, without a recipe it is "Group" and its number; without the two tables there is no such filter.
- **Links to items** elsewhere: `itemLink` and `rewardItem` in `ui/items.js` (rewards of Currency Wars and of Trailblaze Levels, the Phantasmal Orb, the Gold Coin).
- **Links:** Light Cones and characters have the ID of their item, a relic piece's set is in `RelicConfig` (that of "any piece of a set", RelicSetShowOnly, in the
  item's CustomDataList: all 256 name the same set), whose Eidolons an item unlocks in `AvatarRankConfig`
  (UnlockCost) and `AvatarExRankConfig` (scrambled field names, so found by an object with an ItemID); only characters that exist count, as
  Novaflare's ranks have IDs of their own (1121701, which would be a character 11217).
- **Refills** on Trailblaze Power's page: `StaminaSaleConfig`. That it belongs to item 11 is the one fixed ID here (`POWER`): no table says so.
  That the prices start over each day is from the game's message "Today's Trailblaze Power purchase limit reached!" (TextMap 11064846692494174881).
- **By hand:** the names of the categories that are no inventory tab and `TYPE_NAME`, both in English in every language. A type that is in neither list still
  has a category and a name, as above.
- **Only in the raw data,** as their meaning is not known for sure: CustomDataList (but for relic sets, see Links), and UseMultipleMax and IsAutoUse of ItemUseData.
- **Not in the data folder:** `ItemConfigTrainDynamic` (52 decorations again, without names), `ActivityItemConfigAvatarLD` (its 6 are in
  `ActivityItemConfigAvatar`), the two test tables (no rows with data) and `StaminaItemList`.

**Trailblaze Level EXP** (`#/mechanics/trailblaze-level`): `PlayerLevelConfig` with each level's reward (`playerLevels` in `core/items.js`: LevelRewardID → `RewardData`).
`PlayerExp` is the EXP since Level 1, not from one level to the next: from Level 69 to 70 it takes 79,710 (user, in game, 2026-12-22). EXP past the last level becomes
Credits, 10 for each (`PlayerExp_Scoin_ConvertRate` in `ConstValueCommon`; the build writes it on the last level's row as `Convert`). Seen in game at Level 70 (user, 2026-12-22): the
Daily Training reward for 200 points, 380 EXP and no Credits in the data, gave 3,800 Credits.

## Stories and lore
A tab of its own beside Skill text (user, 2026-12-22): "Story" on 101 characters, "Lore" on 174 Light Cones and 64 relic sets (4.8); the event and trial characters have none.
Collected by the build (`loreReader` in `core/lore.js`), drawn by `ui/lore.js`; it is loaded when the tab is opened.
- **Characters:** `StoryAtlas` (a row per part), their names in `StoryAtlasTextmap`, what unlocks a part in `AtlasUnlockTextmap` (the game's words; its #1 is the name of the mission in
  `AtlasUnlockData`, from `MainMission`). Versions with another Path have the first one's stories (`MultiplePathAvatarConfig` BaseAvatarID), of which
  `MultiplePathAvatarAtlas` StoryIDList says which each shows.
- **Faction and Character Introduction** (user, 2026-12-26: what the game shows of a character "apart from Voice and Story", for the Overview; class `add`): `profilesData` in
  `core/lore.js`, one file for all, drawn by `factionFact` and `introFact` in `ui/overview.js`. The faction is the Name in `AvatarCamp` of the character's `CampID` in `AvatarAtlas`; the
  introduction is the `ItemBGDesc` of the item with the character's ID, for Himeko word for word what the user sees in the game. In 4.8 all 112 entries have an introduction and 92 a faction
  of their own. March 7th (The Hunt) and the eight later Trailblazers have no row in `AvatarAtlas`: they get the faction of the first version (BaseAvatarID, as with the stories), and the
  page says so. In game all nine have it, too (user, 2026-12-26). The event and trial characters have no faction in the data. A `CampID` without a name shows its number.
- **Factions that change** (user, 2026-12-26: Acheron is Self-Annihilator and Sunday Astral Express "after some Trailblaze Mission"): `factionChanges` in `core/lore.js` reads them from
  `AtlasAvatarChangeInfo`, whose rows are a running number, an unlock, a character and a faction. In 4.8: Acheron Galaxy Ranger → Self-Annihilator, Sunday Penacony → Cosmos → Astral Express,
  Ashveil Planarcadia → Galaxy Ranger. All of it is as the user remembers it from the game (2026-12-26). The Overview lists them in that order, each with the game's words for its
  unlock, as the Story tab has them. The columns have scrambled names that nearly every version changes, so they are told from their values: the one with nothing but characters, the one with
  nothing but factions, the one with nothing but unlocks. That gives exactly one each in all ten versions of the table since 2.6. If it ever does not, the pages say that they can't tell, and the
  build warns. In the advanced search a character is found by all of its factions.
- **"Later in its place":** a part with a `ReplaceID` stands under the part it names, in a box with its own condition (Acheron, Phainon, Evernight, Cyrene). That the game shows it
  instead of the first is concluded from the field's name; Acheron's are the same texts without the blacked-out lines. The page says so.
- **Light Cones:** `ItemBGDesc` of their item. **Relic sets:** `RelicDataInfo`, for each piece its text and its story; the browser's table goes without these texts (`LORE_FIELDS`), which only this tab shows.
- **How texts look:** see "Texts to read".
- **Tabs:** `tabsOf` lists a page's tabs, `tabOn` gives the one it shows for a chosen tab, `tabFor` the one chosen after opening another entry. Mechanics pages and items have none and leave the choice for the next entry.

## Readables
The texts of the 1,140 items of that category, books, letters and notices, on their item pages (user, 2026-12-22). Collected by the build (`bookReader` in `core/books.js`), drawn by
`ui/books.js`: World and Series among the facts, with links to the other parts, what the series is about, and the text.
- **Tables:** `LocalbookConfig` has a row per text: BookID is the item's ID, BookContent the text, BookInsideName its title within the series ("Page 1"), LocalBookImagePath the
  pictures in it. `BookSeriesConfig` has the name, description and world of each of the 849 series (756 have one part, the longest 22), `BookSeriesWorld` the worlds' names and icons.
  A page shows what is there: without the first table a readable looks like any other item.
- **Order of the parts:** BookSeriesInsideID, or the IDs where several parts of a series have the same one.
- **World:** 161 series lack `IsShowInBookshelf`, and some of these have a wrong world: five resumes from the museum in Belobog have The Xianzhou Luofu. So the pages of all 161 say that
  it can be wrong. That the field is about the game's bookshelf is concluded from its name.
- **What it is about:** BookSeriesComments of the series. Left out where it only repeats the title or is a placeholder ("None", "N/A"): fewer than 10 characters that three or more of the
  161 share (`aboutReader` in `core/items.js`). In 11 languages that finds the same 48 series, in Indonesian and Russian 47 of them. Decided once, by the main language.
- **Filters** of the table of all items (user, 2026-12-22), shown when the chosen categories and types have readables: World, and Bookshelf, Yes for those whose series has
  `IsShowInBookshelf` (917) and No for the rest (223). The index `items` has both for each (`world`, `bookshelf`). They work like the food's effect (`PARTLY` in `ui/items.js`, one line per
  such filter); of Bookshelf only one can be chosen. The number on a button counts what the other filters let through, Rarity and Visibility too, but not a search text. Without the series there are neither, without the worlds no World.
- **Versions:** 28 of the texts have parts that differ by what the player did in the game (`{TEXTJOIN#n}`). The text has the default, or where that is empty (names in "Record of the
  Departed") the first that is not; a box below it lists all. What decides is in no table.
- **Without a page:** four texts have no item (190418, 190419, 190513, 190623).

## Texts to read
`prose` in `ui/prose.js` sets stories, lore and readables as the game does; descriptions (`gameText`) go without most of this. Checked by reading the raw texts a second time with other
code and comparing lines, sides, sizes, colours and readings as drawn: the same for all 1,140 readables in all 13 languages (2026-12-22).
- **Tags:** italics, bold, underlined, struck through, `<align>`, `<size>`, `<color>`, icons, a reading above a word (`{RUBY_B#…}`), pictures (`{Img#1}`: the first of LocalBookImagePath; without
  the image its file name). An end without its start is left out. Anything else in < > is text, like the face <(￣︶￣)>.
- **Colours** are the theme's, as the game's are for its dark pages: red, light blue, gold.
- **Sizes** are relative to the normal one, which no table gives. Taken: 22. It is more than 20, as the answers in a form are smaller than its headings (190454), and less than 25, as the
  headlines of a flyer are larger than its text (190106).
- **Lines:** an aligned part gets a line of its own, as some translations lack the line break before a signature; fewer than 8 characters stay with what is beside them (Portuguese has
  quotation marks around centred lines). Empty lines at the start and the end are dropped.
- **Drawings:** a paragraph with three lines in a row that are at least a third signs, of more than one kind, is set in letters of one width. It finds the same two texts in every
  language: notes for the lyre (190749) and a cow (192002).
- **Long stretches** without a space (████████…) may break at the end of a line (class `long`). The panel's rule for that must not reach the rest: it also splits words with a reading above them.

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

A variant of an enemy can have a description of its own for a skill: a text in its `OverrideSkillParams` (MonsterConfig), next to parameters of its
own (`withOverride` in `core/entities.js`, by form, as the names of the fields there change; 4 of 353 entries in 4.8, of one variant each of Yabuli, Aventurine
of Stratagems and Pollux). It stands in place of the skill's, which is folded below (`ownText` in `ui/monster.js`, class `add`); where both say the
same in the chosen language there is no note. That such a variant shows it is concluded from its place, not seen in game.

Where a skill's row has fewer parameters than its text needs, the text keeps its `#2[i]` and a line below names the missing ones (`withLack` in `ui/text.js`, class
`add`): in 4.8 Netherwing's enhanced "Breath Scorches the Shadow", the forms of Himeko • Nova's Assist Skill, eight Battle Events, and in Currency Wars two skills
of Feixiao and one of Clara.

The Abilities tab of an entry with a config file (characters, monsters, servants, Battle Events, Currency Wars characters)
starts with that file (`configBox` in `ui/ability.js`, class `add`; user, 2026-12-13): the inputs it declares, with their values on the
page, its `CustomValues` and its raw JSON, each filled when opened. An input is marked "not used" when none of the entry's own
abilities, modifiers and task templates reads it (by hash in `DynamicHashes` or `Hash`, by name in any text, or in the
`ReadParamList` of a modifier's status), nor the config itself, nor an enemy's AI file ("only used by its AI file"); another entry's ability may.

A custom value of an enemy that the tables leave out is 0, and is shown and used in formulas as that (class `add`; 2026-12-24, concluded: none of the 1,334 values
in MonsterConfig is a written 0, and 35 have none, such as `SkillIndex` and `StoryMode`).

A character's config can list abilities of an event under a skill (user, 2026-12-23): Saber's Talent, `SkillP01`, lists three of a story
fight of 3.4 (`Activity_FateStory_Ability`), which only that fight's Battle Event 100010 uses. They have a section of their own, "Event abilities (FateStory)",
the last of this config's, after "Not listed in the config" (`abilityGroups` in `core/queries.js`; class `add`), and the note
above the list says so. The rule needs no upkeep: an ability whose file is in `ConfigAbility/Activity`, listed under a skill
(`SkillAbilityList`) that does not start with it (it is no `EntryAbility`, `PrepareAbility` or passive in `AbilityList`), in the config of a character,
servant or Currency Wars version. Characters with a config in `ConfigCharacter/Activity`, enemies and Battle Events are left as they are. In
4.8 that is only Saber, normal and Currency Wars. So the skill's link opens the character's own ability, the event's abilities are not shown
with that skill's values, and of the event's file only modifiers declared under the listed abilities count as the character's.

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

Who creates a Battle Event is a table on the site (class `add`; see "Who creates a battle event"); the single-file viewer has lines for it, "Created by monsters", "Created in" and "Created by".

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

## Characters of events
The Viewer's Characters are the rows of `AvatarConfig` and `…LD`, after them those of events (tag Event), and last those of `AvatarConfigTrial` (tag Trial), in this order in every list (`characterOrder` in `core/entities.js`).
Those of events are the rows of `ActivityAvatarConfig` ("Activity" is the files' word for an event)
- with a config in `ConfigCharacter/Activity/Avatar`, and any that an ability turns a character into (`NewAvatarID`; user, 2026-12-15);
- that Currency Wars has as characters (`AvatarID` of `GridFightRoleBasicInfo`; user, 2027-01-02: "for now just add king pom pom", "the currency wars seasons are Events anyway"): in 4.8 only King Pom-Pom (6042), and none without the Currency Wars tables.
  The Overview has a link to the character's page there. The skills have names but no descriptions in `ActivityAvatarSkillConfig`, and other parameters than in the fights: Currency Wars has the character Off-Field only, with skill rows for that version (the Skill 200% in the one, 800% at 1★ in the other).
  For such a character (`offFieldOnly` in `core/queries.js`) the tabs Abilities and Skill text say so, with a link (`warsNote` in `ui/ability.js`), and the page of an ability file, which takes the values of the character whose config lists the ability, doesn't take these (`givesValues`).

The table's other 13 (4.8) belong to events with a mode of their own and are not on the site: 6026 to 6030, 6036 to 6041, 8901 and 8902.
What the files of an event character define is its own, whatever its name, so the Abilities tab lists the rest of them under "Not listed in the config". Its files are those of its skills: what is always on
(`AbilityList` of the config) is in a file for all characters, `Avatar_Common_Ability`, of which only what it uses counts, and modifiers that are under no ability, as on every character's page.
An update brings the config of a new one, in whichever folder it is ("the config of a character" in `tools/update_data.mjs`).

## Characters in the overworld
A character has a second config for the overworld (user, 2027-01-02: "use the AdventurePlayer table to assign each character their LocalPlayer Config … add the localplayer abilities
below the ones from the avatar config"; class `add`), in `Config/ConfigCharacter/LocalPlayer`, with abilities in a file of its own (`LocalPlayer_…_Ability`).
- **Whose it is** (`overworld` in `core/entities.js`, kept in `boot`): `PlayerJsonPath` of the row in `AdventurePlayer` or `AdventurePlayerLD` that the character's `AdventurePlayerID` names, so a trial character
  has that of the character it is. Characters that only fight have no skill for the overworld (an `AttackType` `Maze` or `MazeNormal`) and name March 7th's row, as if to fill the field: in 4.8 King Pom-Pom and the five
  that enemies turn a character into. The tab lists those abilities, too (user, 2027-01-02: "i don't see it on the site"), and says whose they are and that they are probably not used (`overworldOf`, kept in `boot`: the
  `AvatarID` of that row). `AdventurePlayerEnhanced` has the rows of the Novaflare versions; in 4.8 all ten name the config of the normal version, one of its own would be used
  (`overworldNova`).
- **On the Abilities tab**, below all that comes from the other config: "Overworld abilities" (`overworldGroups` in `core/queries.js`), by the skills that the config starts them with: `NormalAtk`, the overworld attack;
  `MazeSkill`, the Technique; `MazeCommonPassve…` (the game's spelling), always on. That the first two are the character's skills of these kinds is told by their names, and for the Technique also by the inputs, which
  are its parameters. The attack's rows have no `SkillTriggerKey`, so both are found by their `AttackType`. The modifiers and task templates of these files are in the boxes with the others (in 4.8 they have no templates).
- **Its values** come from its own config, which has a box below the other one with the same three parts. So `overworldView(en)` is the character with that config, as `novaView` is the one of the Novaflare version;
  a definition of these files is read with it, also where the character's Technique buff names a modifier of them, and on the page of the file.
- **Shared:** `Adventure_AbilityCommon` (what an attack that starts a fight does to the Toughness) is listed by all of them and belongs to nobody. Told by the data: a file whose abilities the configs of more than two characters list, and that is named
  after none of them (`indexer.js`). Two can share one: the female Trailblazer of the Remembrance uses an ability of the male one's file.
- On the Skill text tab the overworld attack leads to its ability here; a Technique leads to what it does in battle, where it has that, else here.
- A config that is not there: the note above the list says so. Without the tables nothing is said, and the page is as it was.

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
  sidebar. Each card of the section's overview has a switch, "Show all in the sidebar" / "Show fewer in the sidebar", which opens and closes the card's groups there
  (`sideSwitch` in `ui/sidebar.js`, the same as on the home page and on Universe's overview; user, 2027-01-01). Whatever opens or closes a group calls
  `syncSwitches`, so that the words fit.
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
  them to Plot Armor: the Plot Armor's level config (`JsonPath`) would, and no version of the game data has one. The build
  links 29 of the 30 (`plotAbilities` in `core/cw.js`; user, 2026-12-22: find out what they do, and say how it is known;
  result in `cw.abilities` in `boot`, so the browser never loads `StatusConfig`) by what the data shows, the surest first:
  icon (24: the in-battle status, `StatusConfig`, of one of the ability's modifiers has the Plot Armor's own icon,
  `…/MainCharacterBuff/<Plot Armor ID>.png`), the status's name, params (Soul Striker, Joint Follow-Up ATK: the buff's
  `ParamList` is their `EffectParamList` and no other's), part (Rushing Partygoer: its 50 is among the values of no other), order
  (Drysea Walker: the two buffs before and the two after belong to Plot Armors with ascending IDs, and it is the only one between
  them left), read (`READ_PLOT`, by hand: Arrogant Giant, whose text alone doubles the DMG). All 14 Plot Armors without a level
  config have an ability, 15 with one do; the other 53 do everything in their level config, e.g. Ant Effect: On-Field and
  Off-Field Strength are values a character has in Currency Wars, and no battle ability raises them for it.
  The Abilities tab shows an ability with the usual view (sub-abilities such as `…_FireBall` too) and says how it was linked, or that
  there is none; the Overview says what carries the Plot Armor out. `#ADF_n` are the buff's parameters, `role_id` (in all 30) is the
  character that has the Plot Armor; inputs the level config or the battle would set (`MDF_KillLine`, …) show as names.
  131000030 stays unlinked: its status "Inherited Will" has the icon of a Plot Armor 100901 that is in no table (listed
  with 131000031 on the Abilities tab of Plot Armor without an ability).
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
  talent). Its own skills are those of its Novaflare version where the trial character is that one (`EnhancedID` in
  `SpecialAvatar`, `cw.nova` in `boot`; 18 of 140 in 4.8): its rows replace Novaflare skills, and its config has Novaflare
  abilities, whose inputs only these skills fill; Off-Field, its Battle Event (`BEID`; `GridFightBackBEConfig` / `…Data` / `…SkillConfig` are Battle Events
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
  What belongs to their texts is in a table of its own, `GridFightBackSkillExtraDesc`: the terms for the tooltips, and for 468 of the 1,062 in 4.8 the
  condition for their use ("Use during action. Yao Guang acts at 200% SPD."). The build adds it to the skills' rows (`addExtra` in `core/indexer.js`); the page
  shows the condition above the description, with a label of ours, "Activation condition" (`conditionBlock` in `ui/cw.js`), and in the short description where its short wording differs. Battle Events whose
  skills are from this table show it, too, and their texts have the section's markers (`cwText`). Without the table the page says so.
  Currency Wars' own skills (a row with a name or text of its own; all Off-Field skills) come first on the Skill text
  tab and their groups first on the Abilities tab, then replacing skills that borrow the replaced skill's text, then the
  character's own (`cwOwnSkill` in `core/cw.js`; user, 2026-12-12). The tabs Autoplay and AI file of both versions, of characters and servants, are in "Autoplay" above.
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
  index's tabs as groups (`KIND[k].tabs`; the game's names where it has them; "Other Bonds" / "Not in the index" / "Not in pool" are the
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
    the build resolves them (`cw.supplies`, `cw.later`), and `ShowNpcIDList` (Peppy; see NPCs below).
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
    What an effect does (user, 2026-12-22): it runs the level config its row names (`JsonPath`, the file name the page shows), which is
    in no version of the data. What is left of it are its parameters: the page shows what they lead to (`leadsTo`): a Tea Break
    event (`GridFightBonfireEvent`, its options `GridFightBonfireEventOption`), an assignment, Pearliefin's treasury
    (`GridFightTreasuryInfo`), an item, an NPC. This is in an indented box below the effect that opens (user's choice of two layouts, 2026-12-22); opened
    boxes are open again after Back (`palOpen`). Battle abilities (`companionAbilities` in `core/cwmore.js`): the parameters of two effects and
    one Tea Break option have the ID of a stage buff as a 32-bit float; of a ten-digit ID it is that float divided by 128 (105005,
    Mr. Yang's Belobog Robot: 28047696 × 128 fits 3590105005 and no other). Where several IDs share the float, `PAL_READ` (by hand:
    Bubble Wolf's two) says which one, read from what their abilities do.
  - Opponents (`GridFightCamp`, seasons and each season's enemies `GridFightCampSeason`, except that Dreammaker Interactive,
    Grayhand Biotech and The Erudition Lab are Season 1's only (user, 2026-12-12): they lost IfRandomEnabled in 4.7, the
    leftover Season 2 rows are ignored, `SEASON1_CAMPS`; one that loses it with a later season is likewise only in the seasons
    before). Tab Reward Nodes: the five that never had it and share InitialRandomCode 9, inferred to be the enemies of Reward
    Nodes (codes 900 to 904): three
    Independent Ventures, and Updraft Capital and Updraft Ventures, the Trotters of the Investment Environments Economic
    Overheat and Economic Hyperheat (`REWARD_PORTAL`; Ventures' are the fast ones). The index is the season's
    opponents with IfRandomEnabled (Season 2: 20, the user's count; inferred), by ID (the game puts the ones the
    player has met first). Enemies by `GridFightMonster`
    MonsterTier: 6 Boss Enemy, 3 Elite Enemy, 1 and 2 Normal Enemy, as the game's Opponent Index shows Strifront Legion
    (user's screenshot: boss Savage God, Mad King, Incarnation of Strife, 3 elites, 5 normal enemies); tiers 5 (another
    version of the boss) and 4 apart, but a tier 5 monster with another name is a second Boss Enemy (only Strifront
    Legion's The Giver, Master of Legions, Lance of Fury: same fight, user). Story: the boss's MonsterIntroduction. Enemies link to the Viewer's monsters.
  - Affixes (`GridFightAffixConfig`, 52 in 4.8 like the game's index (user), All Affixes): no season in the data. Season 2's are the
    current table's, Season 1's the 55 of version 4.6 with its values (`affixRow`). A second group, Not in pool (user, 2026-12-23), has
    those that a season's table lost in an update before the season ended: Blazing Vengeance (2004), gone with 4.8, from `4.7/`. By rule,
    not by ID (`affixVersions`, `affixEntities`): the tables of all versions there are, each with its season; per season the newest
    table is the pool (`cw.rowOf`: the version a row is from), and what only an older one of it has is out (`cw.tabIn`: the group per
    season, read by `tabOf` in `core/cw.js`; in Season 1 the same Affix is in All Affixes). So the next one that goes needs no code,
    only its version's folder. Without `4.6/` Season 1 has the current ones but the 12 that came with 4.7
    (`SEASON2_AFFIXES`). Abilities: no table names an Affix's stage buff (`GridFightAffixMazebuff`). What adds it is the Affix's level
    config (`JsonPath`), in no version of the data; other level configs get the ID of the buff they add as a parameter (Investment
    Strategies, Store Items), an Affix's gets none, so it must be written in the file. `RuleParamList`, used until 2026-12-12, is a
    leftover number, right for 1001 to 1005 and 4041 only. `affixBuffs` in `core/cwmore.js` finds the buffs by rules (user, 2026-12-22;
    before that a list made by hand, which it gives again for all 67): the in-battle status of the ability's modifier has the Affix's
    name (48), or a part of it (4: 1006 to 1009), the only buff left with its values (7), several buffs that have its values one after the
    other (2: 3004 and 3005, which pair is whose by their order, so assumed), or the one between those of its neighbours (1). Five
    have none (4018, 4019, 4020, 4039, 4040: the Store, squad HP). The Abilities tab says which rule it was. 1006 to 1009 have new values
    in their text since 4.7, but their stage buffs still the old ones: the Overview says so ("Values"). The landing page lists the
    stage buffs of no Affix.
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
  - NPCs (user, 2026-12-23, one group, "All NPCs", as Affixes have; `npcEntities`, page `npcOverview` in `ui/cwmore.js`): the 28 rows of
    `GridFightNpcConfig`, the members of a squad that are not characters: 8 Peppys, 13 furbos, 3 Owlberts, and March Bunny and 3
    Mr. Yangs of the Voyage Companions. Those that share a name have their ID behind it.
    The table does not say what brings one. `cw.from` lists the sources, with `how` each is known, which the NPC's page says too:
    `list`, an Investment Environment's `ShowNpcIDList`; `effect`, a Voyage Companion's effect whose first parameter is the NPC's ID, both of the
    same name; `name`, an Investment Strategy whose name or text has the NPC's name, if no other NPC, character or companion is called that;
    `text`, by hand (`NPC_OF`): 15 strategies that only say "Peppy", "furbo" or "Owlbert", told by what their text and the NPC's
    share, with the reason. What they create is in their level configs (`JsonPath`), which are in no version of the data. **A new
    strategy that brings an NPC without its name needs an entry there**; without one nothing breaks, the NPC's page says "Not known".
    `copy`, by hand (`NPC_COPY`): Peppy & Peppi duplicates the Peppy one has, along with all its equipment (user, in game, 2026-12-23), so
    all 8 list it, last, and it counts neither for the seasons nor as where one is from. `cw.maybe`: strategies that name a Peppy but
    not which (Companions Mobilization). Peppy 3 (two Emblems) has no known source.
    Seasons: those of the sources, else every season. NpcType: 1 Peppy, 2 furbos and companions, 9 Owlbert. Two quests count NPCs by
    it (`NPC_FINISH`: "Have 3 Peppys when clearing a run", "Encountered a total of 10 different furbos"); `npcQuests` makes a small table of
    them, as QuestData and FinishWay are too large to send.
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
- **Pages that are not lists of entries** (`PAGE` in `core/cwseason.js`, which gives them their address, title, sidebar button, card on
  the landing page and place in the search; pages: `ui/cwseason.js`; user, 2026-12-22, Expected Profit 2026-12-12). A new one needs an
  entry in `PAGE`, its data in `seasonData` and its page in `PAGE_OF`.
- **Standard Gambit, Overclock Gambit:** the nodes of the chosen rank (`rank=`), then the ores and what is known to be in them, the types of
  nodes, the ranks of the season, what is in effect at each, rewards for ranks, the rating, point rewards, and the beginner stages and the first
  run, which have nodes of their own. Chain: `GridFightStageRoute` (a route's nodes) → `GridFightNodeTemplate` (type, Gold, `IsAugment`,
  `PenaltyBonusRuleID`) → `GridFightPenaltyRule` (countdown, squad HP lost) and `GridFightCombinationBonus` (what it drops: ores,
  `GridFightOrb`; `BonusNumberList` 11000 is read as one, and 10% for one more). Points: `GridFightSeasonExpScore`. Many contents are
  only a number ("reward list 20019"): they are in no table of any version. Inferred, and said so on the page: a rank's route is its score
  rule × 1000 + 100 for each rank above the first (`ROUTE`; the routes change where the ranks' texts do), and the rules of an Encounter
  Node's difficulties (`ENCOUNTER_SET`, by hand, by the tens digit of its number; an unknown digit shows less). By hand from the game's rules, as no
  table has it: Plot Armor before the boss battles of planes 1 and 2 (`PLOT_PLANES`), in seasons that have Plot Armor. Not known: whether
  `GridFight_OCSeasonExpRatio` 60 lowers an Overclock Gambit's Ascension Points below the table's (the page says so).
  Point rewards: `CycleScoreReward` (7 days, shared with Divergent and Simulated Universe since 4.2), before that `GridFightScoreReward`.
- **Ascension Levels:** `GridFightSeasonModule` OfferingID → `OfferingTypeConfig` (highest level) → `OfferingLevelConfig` → `RewardData`; a table per
  season with its total.
- **Startup Guide, Season Guide:** `GridFightGuideQuest`, `GridFightSeasonGuideQuest` (from 4.7 on): chapters of quests, shown like those of
  Expected Profit; ChapterAimQuest is the chapter's own quest.
- **Expected Profit** (`#/cw/expected-profit`, user 2026-12-12): the season's quests by tab. Chain: GridFightSeasonModule
  (ActivityQuestConfigID) → ActivityQuestRewardConfig (QuestTabGroupList) → ActivityQuestRewardTab ("Expected Profit":
  QuestTabList) → ActivityQuestRewardData (tab name, QuestList) → QuestData → FinishWay (the completion condition:
  FinishType and parameters) and RewardData (Hcoin = Stellar Jade, ItemConfig 1; ItemID_n / Count_n) → ItemConfig.
  A title's #1, #2, #3, #4 are the FinishWay's ParamInt1, ParamInt2, ParamInt3 and Progress. Parameters are links
  where the FinishType's name says what they are (…Trait… a Bond, …Role… a character, …SpotLight… a Plot Armor, …).
  Every quest unlocks after quest 7302101 (no title; GridFightDivisionStageFinish, ParamInt1 1). The build makes the
  page's data (`cwpage/profit`), so the large tables are never sent. The page explains no numbers (user, 2026-12-12), but links
  a condition to what it counts where the data tells: the ability that checks a BattleChallenge (`BattleAchievement`) or
  raises a saved value (`finishSources` in `core/cwseason.js`; `by` in the page's data), and the special table it is about (`QUEST_TABLE`).

## Simulated and Divergent Universe
A section of its own (user, 2026-12-26: "a simulated/divergent universe section, similar to currency wars / it should have categories such as blessings, curios,
occurences etc."; top bar button "Simulated/Divergent Universe", on narrow windows "Universe"; `S.mode` `uni` and `unisearch`). The game calls these modes Rogue; the
names of 226 of its tables begin so. Model: `core/universe.js`; pages: `ui/universe.js`. Its 3,365 entries (4.8) are of group "Universe", with `un: {kind, modes, tab, stars,
abilities, …}`; they are loaded when the section is opened and stay out of the Viewer's lists and search page. Links to them (`openEntity`) open the section.
- **Everything is made by the build** (`universeData`), from tables and dialogue files the browser never gets: a page needs several tables, and the sentences are in one
  of 43 MB. An entry is what its page shows: texts by level with their numbers, facts, links, dialogues, abilities. The pages only draw that, so a new category needs a
  block in `universeData`, a line in `KIND`, and one in `COLUMNS` and `INTRO` of `ui/universe.js`.
- **Modes** are what seasons are in Currency Wars: the seasons of Divergent Universe (`du3`, …; from `RogueTournModule`, with the names of their event pages: a new one
  appears by itself) and Simulated Universe, Swarm Disaster, Gold and Gears and Unknowable Domain (`OWN_MODES`: they have tables of their own). The newest season is
  shown at first (`S.uniMode` undefined). The sidebar has them in a drop-down list, the landing page as buttons. "All" is all together. What tells an entry's mode:
  - Divergent Universe: `TournMode` in the table row. Blessings have none: the seasons whose pools (`RogueTournBuffGroup`) list their tag. Occurrences: the season in
    whose folder (`RogueEventTourn3`) most dialogues of their ID range are.
  - Simulated Universe: Curios by the thousands of their ID, occurrences by its first digit. What a range is follows from the game's index, whose entries name their
    modes: the one that all entries of a range have in common (`groupModes`). Certain for what is in the index, concluded for what is not. Blessings: the modes that
    have their Path (`RogueAeon`, `RogueDLCAeon`, `RogueNousAeon`); that Swarm Disaster has none of Erudition is concluded.
  - Without a mode, and said so: 4 Equations and 2 occurrences. They show under "All".
- **Categories** (17), in the lists only where the chosen mode has some: Blessings, Path Resonances (with Formations and Interplays), Equations, Curios, Weighted
  Curios, Occurrences; Golden Blood's Boons and Titans (Protean Hero); Masks, Miracles, Domains and Beacons (Arcadian Chronicles); Scepters and Components (Unknowable
  Domain); Dice and Dice Faces (Swarm Disaster, Gold and Gears); Ability Trees. Their groups are the game's (Paths, stars, the types of its index); a category without
  any has one group, "All …", as in Currency Wars. What the game's index leaves out is in a group "Not in the game's index".
- **Stars:** the tables have words. Blessings and Curios: Common, Rare, Legendary are 1 to 3 stars; Equations: Rare, Epic, Legendary. The game's texts say "1-star" to
  "3-star". A Boundary Equation is a `PathEcho`.
- **Several rows, one page:** the rows of one index entry in one mode are versions of a Curio ("Its versions"). An occurrence's page has all dialogues that its index
  entry names; those of the same occurrence that the index does not name follow below. The 73 dialogues without a name are on no page; the Occurrences page says how
  many there are.
- **Numbers in texts:** `#1[i]` is the first parameter of the row (all levels: "20%/30%"; a number is cut as the game's text says, with the full value on hover).
  `#{miracle:9258}`, `#{room_comp_type:5}`, `#{room_attribute:128}` name a Curio, a Domain, a Beacon: a link. `#{blackboard:…}`, and numbers of a choice that are in no
  file, are set during the run: "[…]", which says so on hover. Nothing is guessed.
- **Terms** for the tooltips are in the row that has the text, or in the one that shows it: a Curio's in `RogueMiracleEffectDisplay` under the ID of its effect. A short
  description has the list of the long one (Equations, Golden Blood's Boons). The three texts of a die have `EffectExtraDesc`, `ExtraDesc` and `PassiveEffectExtraDesc`, in
  this order: concluded, as only the last one lists "Path Boost", which only the third text underlines.
- **Dialogues** (`storyReader`): a file of `Act` is a graph of steps; a step says lines and ends with choices, the next step or the end. The page shows it as a story:
  under each choice what follows it. For 527 of the 3,950 choices of 4.8, mostly those with odds, no file says what follows; the page says so, and lists the outcomes
  that only events lead to ("12 outcomes without a choice that leads there"). In a choice's text, `#2`, `#5`, `#6`, `#7` are its `DescValue` to `DescValue4`, `#1` one
  of several words (`DynamicMap`); since Season 3 a row of `RogueDialogueOption` has them in order. A task of a kind that the reader does not know is named on the page.
- **Missing tables and files:** all of the section's are optional. `lacksOf` lists the tables, and the files that tables name, that the data folder lacks: the
  landing page and the lists say it in a folded note, the build in a warning. With all files of a version there is none. Whether an entry is in the game's index is "Not
  known" without the index's table (`notIn`; group "Index not in the data folder"), an index entry without its type is in "Type not in the data folder", and
  groups whose name is missing are "Path 129", "Die 1", "Kind 2". A season whose name can't be found is "Season 3".
- **Files that no table names** are left out: 45 of occurrences in 4.8 (`Config/Level/Rogue/RogueNPC`). 18 of them would be occurrences that Protean Hero does not have
  here, and 4 such of Unknowable Domain, with names of other modes' (Nomadic Miners, The Cremators, …). Nothing says whether they are in the game.
- **What kind of Domain an occurrence appears in** is not shown: no file says it (looked for at length, 2026-12), and it differs between modes. The type is what the
  game's index gives. The user wants nothing there that is only likely: "either from testing that i know of or from the game data itself".
- **Abilities tab:** entries whose stage buffs start abilities have one: Blessings, Path Resonances, Equations, Weighted Curios, Golden Blood's Boons, Scepters,
  Components (`uniAbilities`, `abilityGroups` in `core/queries.js`). `#ADF_n` are the buff's parameters.
- **Tables with scrambled column names** (`COLUMNS` in `core/universe.js`: Masks, Miracles, Domains, Beacons, their ability trees, and `RogueBuffGroup`): the names
  changed with 4.1, 4.2 and 4.3, the order of the columns did not. They are read by the known names, else by their order, and only if number and kinds of values fit;
  else the category is left out and the update script says so. What each column is was told from its contents: a Miracle's list of numbers is one of Masks, as the 130
  Miracles that name a Mask in their text have exactly its ID.
- **Words of ours:** the names of the modes, Paths, types and of nearly all entries are the game's, in every language. The site's own are the categories, "Grand
  Miracles" for the rarity `Core` (concluded: the other three have a name in the game), the attacks of Scepters (`LIMIT`: Bounce, Blast, AoE ATK, Focus; confirmed by
  the components' texts), and the names of the 24 Active components, which have none in the data ("<Scepter> (Active)").
- **Search page:** names, IDs and all texts, also of dialogues, in the chosen mode; filters by category, its groups and rarity.
- **Left out so far:** the Aeons' own scenes, Trailblaze Bonuses, worlds and difficulties, the weekly challenges, workbenches, ranks, what weakens bosses, and the
  keywords' own list.
- **Upkeep:** a new season needs nothing if it uses the tables of the last. New are most likely tables of its own (Season 2 brought Titans, Season 3 Masks to Beacons):
  "To look at" of the update names them.
