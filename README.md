# HSR Config Viewer (site)

Set up once per computer:

1. Copy `settings.example.ini` to `settings.ini`.
2. In `settings.ini`, set `dataDir` to the folder with the game data. Any folder layout works; see "Data folder" in
   `ARCHITECTURE.md` for what the build looks for.
3. Optionally set `imageDir` to the folder with the game images.
4. For more languages, put more TextMap files (`TextMapJP.json`, …) in the data folder; the site gets a language menu.
   Each language adds about 1.5 s to every data build; `languages` in `settings.ini` limits which are built.
5. Optionally set `historyDir` to a full git clone of turnbasedgamedata and run `node tools/endgame_history.mjs`, again after
   every update of the game data. It makes the files for the version buttons of past endgame rotations.

Then:

    npm run dev        # builds the data if needed, serves http://localhost:5173/, rebuilds and reloads on changes
    npm run data       # only build the data (npm run data -- --force rebuilds anyway)
    npm run build      # dist/: static files for any web host
    npm run preview    # serve dist/

Needs Node 20 or newer and nothing else: no packages to install. `settings.ini` is your own and is not shared (it is
in `.gitignore`); `settings.example.ini` explains every setting. The `PORT` environment variable overrides the port.

`imageDir` may be the folder that holds `SpriteOutput`, anything above it, or `SpriteOutput` itself. Keep the original
names. PNG, WebP and JPG work, in any letter case. See `ARCHITECTURE.md` for how it all works.
