// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by
// the autopilot, so the frame is what a short game really looks like and the
// same seed always gives the same frame. The cover shot is the play scene:
// mid-action, score on top, lives in the corner, wave number showing.
import { STEP } from './config.js';
import { autopilot, applyUpgrade, startGame, stepGame } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 55;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/**
 * Set `game` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, game) {
  startGame(game);
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) stepGame(game, autopilot(game), SAMPLE, null);
    game.state = 'title';
    return SCREEN_TITLE;
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  // The end scene plays with a careless pilot: it stands still in the open
  // and aims at the nearest enemy, so the swarm catches it once the waves
  // speed up, as a hurried player is.
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    let pilot = autopilot(game);
    if (name === 'end') pilot = { ...pilot, moveX: 0, moveY: 0, dashPressed: false, bombPressed: false };
    stepGame(game, pilot, SAMPLE, null);
    if (game.state === 'over') break;
    if (game.state === 'levelup') {
      // Take the first boon and keep playing: the shot is the action, not the draft.
      applyUpgrade(game, 0);
    }
  }
  if (game.state === 'over') return SCREEN_OVER;
  if (name === 'play') {
    // A cover frame needs the swarm visible: top the scene up through the
    // real spawn path so at least ten enemies share the frame with the
    // player, then let them close in for half a second.
    const p = game.player;
    let alive = 0;
    for (const e of game.enemies) if (e.active) alive += 1;
    const kinds = ['chaser', 'chaser', 'spitter', 'splitter', 'charger', 'elite'];
    let placed = 0;
    while (alive + placed < 12 && placed < 12) {
      const a = (placed / 12) * Math.PI * 2;
      const kind = kinds[placed % kinds.length];
      const x = p.x + Math.cos(a) * 320;
      const y = p.y + Math.sin(a) * 320;
      game.spawnForShot(kind, Math.max(40, Math.min(1240, x)), Math.max(80, Math.min(640, y)));
      placed += 1;
    }
    for (let i = 0; i < 30; i += 1) stepGame(game, autopilot(game), SAMPLE, null);
    if (game.state === 'levelup') applyUpgrade(game, 0);
  }
  return SCREEN_PLAY;
}
