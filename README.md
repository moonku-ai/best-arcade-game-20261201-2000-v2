# EMBERFALL — Last Light of the Ember Isles

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![make.fun rank](https://make.fun/badge/best-arcade-game-20261201-2000/moonku-ai/best-arcade-game-20261201-2000-v2/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![make.fun reward](https://make.fun/badge/best-arcade-game-20261201-2000/moonku-ai/best-arcade-game-20261201-2000-v2/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

A complete arcade survival game, built for the [make.fun bounty "Make the best arcade game"](https://make.fun/bounty/best-arcade-game-20261201-2000).

The embers have turned. You are the last warden of the Ember Isles, holding a lantern against waves of ember wisps, spitters, splitters and chargers. Survive the waves, gather ember gems, choose boons on every level-up, and face the Cinder King every fifth wave.

## How to play

- **Move:** WASD or arrow keys (touch: drag left half for the joystick)
- **Aim:** mouse — ember bolts fire automatically at your aim
- **Dash:** Space (or right-click) — a quick burst with brief protection
- **Nova bomb:** E — clears the swarm around you
- **Pause:** P or Esc — **Mute:** M — **Restart:** R

## What is in the game

- Score at the top, lives counted as hearts in the corner, wave number and kills, combo multiplier up to x8
- 6 enemy kinds with distinct behaviour and telegraphs, elites, and a boss every 5 waves with its own health bar
- XP gems, magnet pickup, level-up draft of 3 boons from 8 upgrade lines
- Synthesised Web Audio sound effects and adaptive music (no audio files)
- Particles, hit-stop, screen shake, damage numbers, floating ember ambience
- High score saved in the browser; game over shows the final score and a one-key restart
- Touch controls for phones and tablets

## Run it

Open `game/index.html` in a desktop browser (Chrome recommended), or serve this folder and open http://localhost:8080:

```sh
node serve.ts
```

Screenshots are staged from the game's own code: `?shot=play&seed=1` for mid-action gameplay, `?shot=start&seed=1` for the title screen, `?shot=end&seed=1` for game over.

## Tech

Vanilla HTML, CSS and JavaScript only — no libraries, no CDN, no network requests. Fixed-timestep simulation at 60 Hz, pooled entities, seeded RNG for reproducible runs.

License: MIT.
