# Lantern Vigil (English horde-survival game)

- `src/`: sources (`index.html`, `game.js`). Shared code lives in `../kit/kit.js`.
- Build: `node ../build.js lantern` produces:
  - `dist/index.html` (single file);
  - `release/lantern-web.zip` for game portals, with Playgama Bridge and `web/playgama-bridge-config.json`.
- Promo images: `node tools/promo.js` writes them to `promo/`.
- Store texts: `promo/TEXTS_EN.md`.

The night lasts 10 minutes (`DAWN` in `game.js`). Bosses appear at 3, 6 and 9 minutes. Elites appear every minute.
