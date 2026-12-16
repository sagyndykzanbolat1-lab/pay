# Puff Slide: 99 Berry Puzzles

An original puzzle game for kids. Puff, a fluffy snow bunny, slides across ice and doesn't stop until it hits something. Collect every berry on the level in as few moves as you can.

## Prompt / plan the game was built from
> Make an original game for kids aged 5–12 for YouTube Playables. One simple action (a swipe), no reading needed, no violence, no losing: falling in the water only puts you back one move.
> 99 levels in 9 worlds of 11 levels each. Every world adds one new thing:
> - Snowy Meadow: ice and rocks.
> - Honey Grove: honey (stops you).
> - Splash Lake: water (splash, step back).
> - Windy Hills: arrows (they push you).
> - Star Caves: magic holes (teleport).
> - Then mixes of these, up to Sky Castle.
>
> Difficulty grows smoothly inside each world and drops a little at the start of the next one (a "saw" curve).
> Every level is generated, then checked by a solver: it is always solvable, and the minimum number of moves is known exactly.
> - Stars: 3 for the best solution, 2 for best+3, 1 for any win.
> - A hint shows the next correct move (with a hint you get at most 2 stars).
> - Undo and restart, no penalty.
>
> Stars unlock 10 hats for Puff, giving a long-term goal.
> Bright cartoon art, cheerful music and sounds, confetti. Everything is drawn in code, no images or downloads.
> It must be small and load fast: YouTube allows ≤30 MiB to the first screen and ≤250 MiB total.

## Files
- `src/sim.mjs`: the sliding rules and the BFS solver.
- `tools/gen.mjs`: the level generator. It writes `src/levels.js` (seed 20261216, takes about 8 s).
- `src/game.js`, `src/index.html`: the game itself (canvas 2D).
- `tools/yt.js`: the YouTube Playables build. It adds the SDK `https://www.youtube.com/game_api/v1` and has no third-party ads.
- `tools/promo.js`: the icon, cover and screenshots in `promo/`.

## Build
```
cd games
node slide/tools/gen.mjs        # only if you changed the levels
node build.js slide             # dist/index.html + release/slide-web.zip (Playgama)
node slide/tools/yt.js          # release/slide-youtube.zip (YouTube Playables)
```

## YouTube SDK
The game calls these: `loadData` → `firstFrameReady` (first frame) → `gameReady` (title screen), `saveData`, `onPause`/`onResume`, `isAudioEnabled`/`onAudioEnabledChange`, and `engagement.sendScore` (total stars).
Outside YouTube, saves go to localStorage / the Playgama Bridge.
On Playgama there is an interstitial ad once every 3 levels (no more than once every 90 s). The YouTube build has no ads.
