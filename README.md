# HSR Config Viewer (site)

Set up once per computer:

1. Copy `settings.example.ini` to `settings.ini`.
2. In `settings.ini`, set `dataDir` to the folder with the game data. Any folder layout works; see "Data folder" in
   `ARCHITECTURE.md` for what the build looks for.
3. Optionally set `imageDir` to the folder with the game images.
4. For more languages, put more TextMap files (`TextMapJP.json`, …) in the data folder; the site gets a language menu.
   Each language adds about 1.5 s to every data build; `languages` in `settings.ini` limits which are built.
5. Optionally set `historyDir` to a full git clone of turnbasedgamedata, for updates (below) and for the version buttons of
   past endgame rotations, whose files `node tools/endgame_history.mjs` makes.

Then:

    npm run dev        # builds the data if needed, serves http://localhost:5173/, rebuilds and reloads on changes
    npm run data       # only build the data (npm run data -- --force rebuilds anyway)
    npm run build      # dist/: static files for any web host
    npm run preview    # serve dist/

Needs Node 20 or newer and nothing else: no packages to install. `settings.ini` is your own and is not shared (it is
in `.gitignore`); `settings.example.ini` explains every setting. The `PORT` environment variable overrides the port.

## Updating to a new version of the game

Needs `historyDir` (step 5 above) and a data folder that is already filled: the script updates one, it does not make one.

1. Get the new files of the game: `git pull` in the clone.
2. See what the update brings and takes away. This changes nothing:

       node tools/update_data.mjs

   If it says "WARNING: this upload looks half finished", wait for the next upload, pull and look again.
3. Do it, about a minute for one version:

       node tools/update_data.mjs --apply

   It copies the changed and the new files to `dataDir`, keeps what the game removed in a folder of its last version
   (`4.7/`), which the site still shows with a note, and redoes the version buttons of past endgame rotations. If versions
   were left out, it goes through each of them. A running `npm run dev` rebuilds the site by itself, otherwise its next
   start does. For the static site, run `npm run build` again.
4. Go through its list "To look at" and open those pages. What the lines mean:
   - "New … without “skills”" (or “stats”, …): the game's files do not have them yet; a later upload may.
   - "… that have no “…” any more", "Another name than before", "Rows that are gone, …": often right, but worth a look.
   - "Cavern of Corrosion that have no “amounts” any more" (or another kind of farming stage): their drop lists give what no counted
     runs have confirmed yet, so their pages show the rewards without amounts. Once counted runs do, the new form goes into
     `COUNTED` in `web/js/core/farm.js`.
   - "Farming stages of a kind that the site does not know": they are on no page until the kind has its place in `FARM` in the same file.
   - "New tables with the endgame's “Challenge” in their names": maybe a new endgame mode. The site does not show it until
     it has code for it.
   - "New words in fields that the site uses": the site shows them as they are in the data until its code has a wording.
   - "Fields that the site uses and that no row has any more": the code that reads them needs a change.
   - "Used by abilities, but defined in none of the game's files": nothing to do, the game has no more on them.
   - "New in what enemies do on their turns, and not known to their pages, …": the tabs "Skill order", "Targets" and "AI file"
     of these enemies show it as it is in the files, or say that they are unsure, until the site's code has a rule for it.
   - "New in the rules of autoplay, and shown as the files have it": the same for the tab "Autoplay" of characters (also in Currency
     Wars), memosprites and battle events; points that depend on it are "?".
   - "New constants, which their page shows without a text": they are on the page Mechanics: Constants as "not known", until they have a text in
     `GROUPS` in `web/js/core/constanttexts.js`.
   - "New scoring groups of which the page Scoring can't say what fights they are for": they are on the page Mechanics: Scoring with the kind of
     their stages, until they have their mode in `MODE` in `web/js/core/battlescore.js`.
   - "New in how points are counted, and shown on the page Scoring as the files have it": the same page shows these names of the files until
     `web/js/ui/battlescore.js` has words for them.
   - "New tables with “Rogue” in their names": maybe a new season of Divergent Universe with something of its own (Season 3
     brought Masks and Miracles). Its Blessings, Equations, Curios and Occurrences show by themselves; what is in the new
     tables needs code (`web/js/core/universe.js`).
   - "In Simulated and Divergent Universe, and not known to the site's code": what the lines say, mostly that a mode has no name
     or that the columns of a table can't be told apart. The entries in question are left out or shown without a mode.
   - "New tasks in dialogues of the Universe": the pages of these occurrences name them. If one changes what is said or chosen,
     `storyReader` in the same file needs it.
   - "New tasks at the start of a fight": if one of them brings something into the fight, it is a step that the site does not
     count yet (`STEP` in `web/js/core/autoplay.js`).
   - "New battle events of which the files do not say what creates them": nothing to do, their pages say so, too. A later upload may have it.
   - "New kinds of tasks that create battle events": the table "Created by" on the pages of these battle events lacks what such a task does, until the
     kind has its place in `CREATES` in `web/js/core/scans.js`.
5. "New tables that are like others here, not copied" are used by nothing on the site yet. Copy one by hand if it should be.
6. New hashes without a name stay numbers on the site. When a name is found, it goes into `hashes.json` in `dataDir` and
   into `resources/hashes.json`, which have to stay the same.

If it says that the site's code fails with the new files, nothing was changed, and the code needs a fix first: the message
says where. `--full` lists everything instead of the first few of each kind. How it decides and what it cannot do:
"Updating the data folder" in `ARCHITECTURE.md`.

## Images

`imageDir` may be the folder that holds `SpriteOutput`, anything above it, or `SpriteOutput` itself. Keep the original
names. PNG, WebP and JPG work, in any letter case. See `ARCHITECTURE.md` for how it all works.
