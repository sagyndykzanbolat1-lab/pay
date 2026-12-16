# Sand & Steel: Arena Duels (English 3D sword-duel game)

- `src/`: sources (`index.html`, `game.js`). Uses three.js; esbuild bundles it into one file. The shared kit is `../kit/kit.js`.
- Before the first build, run `npm install` in `games/`.
- Build: `node ../build.js arena` produces:
  - `dist/index.html` (single file);
  - `release/arena-web.zip` for game portals, with Playgama Bridge and `web/playgama-bridge-config.json`.
- Promo images: `node tools/promo.js` writes them to `promo/`.
- Store texts: `promo/TEXTS_EN.md`.

Bosses are defined in `BOSSES` in `game.js`. Their attacks come from `MOVES`, and their poses from `POSES`. After the 8th boss the game loops with stronger "Veteran" versions.
