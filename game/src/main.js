// EMBERFALL — boot and the one requestAnimationFrame loop. Fixed-timestep
// simulation (60 Hz) with an accumulator, interpolated rendering by the
// canvas itself; pause on visibility change and on the pause menu.
// ?seed=N fixes the spawn pattern. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { FIELD, STEP, BEST_KEY } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createGame, startGame, stepGame, applyUpgrade, resetGame } from './world.js';
import { render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_LEVELUP, SCREEN_PAUSE, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot');

const game = createGame(seed);
const input = createInput(canvas);
const audio = createAudio();
let screen = SCREEN_TITLE;
let accumulator = 0;
let lastTime = 0;
let rafId = 0;

function resize() {
  // Uniform scale, centred: the 1280x720 world never stretches, whatever
  // the window's aspect ratio; the leftover strip is the backdrop colour.
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(rect.width));
  const height = Math.max(240, Math.floor(rect.height));
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  const offsetX = (canvas.width - FIELD.width * scale) / 2;
  const offsetY = (canvas.height - FIELD.height * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
}

// Input coordinates are in canvas backing pixels; convert them to world
// space fresh from the raw values each frame (never mutate in place),
// undoing the letterbox transform resize() applies.
function scaleInput() {
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  const offsetX = (canvas.width - FIELD.width * scale) / 2;
  const offsetY = (canvas.height - FIELD.height * scale) / 2;
  input.aimX = (input.aimRawX - offsetX) / scale;
  input.aimY = (input.aimRawY - offsetY) / scale;
}

function announce(text) {
  if (status) status.textContent = text;
}

function setScreen(next) {
  screen = next;
  if (next === SCREEN_TITLE) announce('Emberfall title screen. Press Enter to play.');
  else if (next === SCREEN_OVER) announce(`Game over. Final score ${game.score}. Press R to play again.`);
  else if (next === SCREEN_LEVELUP) announce(`Level ${game.player.level}. Choose a boon with keys 1, 2 or 3.`);
}

function clickAt(x, y) {
  // Canvas buttons: title PLAY, level-up cards, game-over PLAY AGAIN.
  if (screen === SCREEN_TITLE) {
    if (x > FIELD.width / 2 - 150 && x < FIELD.width / 2 + 150 && y > 430 && y < 494) {
      audio.ensure();
      audio.sfx.click();
      startGame(game);
      setScreen(SCREEN_PLAY);
    }
    return;
  }
  if (screen === SCREEN_LEVELUP && game.draft) {
    const cards = game.draft.options;
    const cardW = 300;
    const gap = 28;
    const total = cards.length * cardW + (cards.length - 1) * gap;
    let cx = (FIELD.width - total) / 2;
    for (let i = 0; i < cards.length; i += 1) {
      if (x >= cx && x <= cx + cardW && y >= 240 && y <= 460) {
        audio.sfx.click();
        applyUpgrade(game, i);
        setScreen(SCREEN_PLAY);
        return;
      }
      cx += cardW + gap;
    }
    return;
  }
  if (screen === SCREEN_OVER) {
    if (x > FIELD.width / 2 - 150 && x < FIELD.width / 2 + 150 && y > 510 && y < 570) {
      audio.ensure();
      audio.sfx.click();
      startGame(game);
      setScreen(SCREEN_PLAY);
    }
  }
}

canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const rawX = (event.clientX - rect.left) * (canvas.width / rect.width);
  const rawY = (event.clientY - rect.top) * (canvas.height / rect.height);
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  const offsetX = (canvas.width - FIELD.width * scale) / 2;
  const offsetY = (canvas.height - FIELD.height * scale) / 2;
  clickAt((rawX - offsetX) / scale, (rawY - offsetY) / scale);
});

function frame(now) {
  rafId = requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - lastTime) / 1000 || 0);
  lastTime = now;
  input.updateMove();
  scaleInput();
  if (input.mutePressed) audio.setMuted(!audio.muted);
  if (screen === SCREEN_TITLE) {
    stepGame(game, input, STEP, null);
    if (input.confirmPressed) {
      audio.ensure();
      audio.sfx.click();
      startGame(game);
      setScreen(SCREEN_PLAY);
    }
  } else if (screen === SCREEN_PLAY) {
    if (input.pausePressed) { setScreen(SCREEN_PAUSE); }
    else {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepGame(game, input, STEP, audio);
        accumulator -= STEP;
        if (game.state === 'over') { setScreen(SCREEN_OVER); break; }
        if (game.state === 'levelup') { setScreen(SCREEN_LEVELUP); break; }
      }
      audio.intensity = Math.min(1, game.wave / 8);
      audio.musicTick();
    }
  } else if (screen === SCREEN_LEVELUP) {
    if (input.choice >= 0) {
      applyUpgrade(game, input.choice);
      setScreen(SCREEN_PLAY);
    }
  } else if (screen === SCREEN_PAUSE) {
    if (input.pausePressed) setScreen(SCREEN_PLAY);
    else if (input.restartPressed) { startGame(game); setScreen(SCREEN_PLAY); }
  } else if (screen === SCREEN_OVER) {
    if (input.restartPressed || input.confirmPressed) {
      audio.ensure();
      startGame(game);
      setScreen(SCREEN_PLAY);
    }
  }
  render(ctx, game, screen);
  input.endFrame();
}

function runShot(name) {
  const staged = stageShot(name, game);
  setScreen(staged);
  render(ctx, game, staged);
  render(ctx, game, staged);
  window.__shotReady = true;
}

resize();
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === SCREEN_PLAY) setScreen(SCREEN_PAUSE);
});

if (shot) {
  runShot(shot);
} else {
  lastTime = performance.now();
  rafId = requestAnimationFrame(frame);
}

export { game, BEST_KEY, rafId };
