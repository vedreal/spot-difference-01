# Twin Lanterns

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/vedreal/spot-difference-01/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/vedreal/spot-difference-01/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

A spot-the-difference voyage in six pictures. Two near-identical scenes sit
side by side under the lanterns; one of them has been quietly changed. Find
every difference before your hearts run out.

Every picture is drawn from scratch in code (canvas shapes, gradients and
seeded decoration), so the game is fully original and plays offline from
static files with no network requests, no images and no fonts to load.

## The six pictures

1. **Harbor Dawn** — first light over the little port: lighthouse, sailboats, a leaping fish.
2. **Mushroom Grove** — a picnic under the old oaks, with an owl, a fox and one suspicious tent.
3. **Night Market** — lanterns, spice stalls, pumpkins and one cat.
4. **Snowy Village** — quiet roofs, woodsmoke, a snowman and a decorated pine.
5. **Desert Oasis** — shade, water, a patient camel and a blooming cactus.
6. **Coral Reef** — slow turtles, bright fish, a jellyfish and buried treasure.

Each picture hides 7 differences of mixed kinds: things that vanish, things
that appear, colours that swap, doors that close, moons that shrink.

## How to play

- Click or tap either picture where the two disagree. Golden rings mark each
  find on **both** pictures at once, and the counter at the top shows how
  many differences remain.
- A wrong tap costs a heart and 40 points. Lose all five hearts and the hunt ends.
- Quick finds build a combo for bonus points; a hint makes a lantern glow
  near a difference, but costs 60 points. You get three hints per picture.
- Earn up to three stars per picture for speed and accuracy. Progress, best
  scores, mode and mute are saved in `localStorage`.
- **Relaxed mode** counts up with no clock pressure. **Timed mode** counts
  down, and a wrong tap costs five seconds.

### Keyboard

| Key | Action |
| --- | --- |
| Arrow keys | Move the crosshair (Shift for bigger steps) |
| Tab | Switch the crosshair to the other picture |
| Enter / Space | Mark a difference at the crosshair |
| H | Hint |
| P | Pause |
| R | Restart the picture |
| Esc | Back to the menu |

Sound is synthesised live with WebAudio (find chimes rise with your combo);
the ♪ button mutes it.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
node selftest.mjs        # headless logic + painter tests (452 checks)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

Screenshot scenes are staged through the real game states:
`?shot=start|play|play2|play3|end&seed=1`, and `?level=0..5` deep-links a picture.

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/logic.js` — pure rules: levels, differences, hit-testing, scoring, stars.
- `game/src/scenes.js` — the six scene painters (original vs changed variants).
- `game/src/main.js` — canvas UI: menu, play, pause, win/fail, sound, input.
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the make.fun dossier library, copied unchanged from the kit.
- `screenshots/` — four real renders of the game (menu plus three mid-hunt scenes).

MIT licensed; see `LICENSE`.
