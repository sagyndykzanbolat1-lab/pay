# Bunny Hop Rush

A 3D casual game ("залипалка"). A bunny runs across floating islands. If you jump **exactly when you land** (a bunny hop), you pick up speed, PERFECT xN. If you wait on the ground, you slow down. Gaps keep getting wider, so you need speed. Steer by sliding your finger, or with A/D.

- If you slip at the edge, the bunny jumps on its own. Each jump is nudged a little so you land on an island, not in a gap. You only fall if you're going too slowly.
- Extras: coins, boost rings, mushroom springs. The world theme changes every 700 m (Meadow, Candy, Sunset, Snow, Night).
- 8 bunny skins bought with coins. "Keep going" once per run (rewarded ad on Playgama, free on YouTube).

Build: `cd games && node build.js hop && node hop/tools/yt.js` (YouTube: `release/hop-youtube.zip`, Playgama: `release/hop-web.zip`).
Pictures: `node hop/tools/promo.js`.
