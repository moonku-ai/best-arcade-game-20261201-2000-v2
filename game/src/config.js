// EMBERFALL — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A wave lasts this long; the wave counter is the round number the HUD shows. */
export const WAVE = { seconds: 40, max: 99 };

export const PLAYER = {
  radius: 16,
  speed: 250,
  maxLives: 3,
  invulnerable: 1.6,
  dashSpeed: 720,
  dashTime: 0.16,
  dashCooldown: 2.2,
  bombCooldown: 14,
  pickupRadius: 26,
  magnetRadius: 110,
  fireInterval: 0.34,
  bulletSpeed: 560,
  bulletDamage: 12,
};

/** Enemy kinds: chaser, spitter, splitter, charger, elite, boss. */
export const ENEMY = {
  chaser:   { radius: 15, hp: 22,  speed: 92,  damage: 1, score: 50,  xp: 1, color: '#ff5d3a' },
  spitter:  { radius: 14, hp: 18,  speed: 70,  damage: 1, score: 80,  xp: 1, color: '#c77dff' },
  splitter: { radius: 18, hp: 30,  speed: 78,  damage: 1, score: 90,  xp: 2, color: '#2ec4b6' },
  charger:  { radius: 14, hp: 26,  speed: 66,  damage: 1, score: 120, xp: 2, color: '#ffd166' },
  elite:    { radius: 26, hp: 160, speed: 62,  damage: 1, score: 400, xp: 5, color: '#ff2e63' },
  boss:     { radius: 46, hp: 900, speed: 52,  damage: 1, score: 2000, xp: 12, color: '#ff1e56' },
};

/** Spawn pacing: interval shrinks and the mix widens as waves climb. */
export const SPAWN = {
  baseInterval: 1.25,
  intervalPerWave: 0.06,
  minInterval: 0.28,
  maxAlive: 26,
  maxAlivePerWave: 2,
  eliteFromWave: 3,
  bossEvery: 5,
};

/** XP needed to reach the next level: base * level ^ 1.35. */
export const XP = { base: 8, power: 1.35 };

/** Level-up draft: eight upgrade lines, each with five ranks. */
export const UPGRADES = [
  { id: 'damage',  name: 'Ember Rounds',  desc: '+25% bullet damage',          max: 5, apply: (p) => { p.damageMul *= 1.25; } },
  { id: 'rapid',   name: 'Quick Hands',   desc: '+18% fire rate',              max: 5, apply: (p) => { p.fireMul *= 1.18; } },
  { id: 'multi',   name: 'Split Shot',    desc: '+1 bullet per volley',         max: 4, apply: (p) => { p.shots += 1; } },
  { id: 'pierce',  name: 'Piercing Light',desc: 'Bullets pierce +1 enemy',     max: 3, apply: (p) => { p.pierce += 1; } },
  { id: 'speed',   name: 'Swift Boots',   desc: '+10% move speed',             max: 5, apply: (p) => { p.speedMul *= 1.10; } },
  { id: 'magnet',  name: 'Lantern Pull',  desc: '+35% pickup radius',          max: 4, apply: (p) => { p.magnetMul *= 1.35; } },
  { id: 'heart',   name: 'Warm Heart',    desc: 'Restore 1 life, +1 max life', max: 3, apply: (p) => { p.maxLives += 1; p.lives = Math.min(p.maxLives, p.lives + 1); } },
  { id: 'bomb',    name: 'Nova Charge',   desc: 'Bomb recharges 25% faster',   max: 4, apply: (p) => { p.bombCooldownMul *= 0.75; } },
];

/** Combo: kills inside this window keep the multiplier climbing, to x8. */
export const COMBO = { window: 3.0, max: 8 };

/** Pooled transient objects, allocated once at boot. */
export const POOL = { particles: 500, bullets: 160, floaters: 48, enemies: 90 };

export const PALETTE = {
  backdrop: '#0b1410',
  arena: '#101d16',
  arenaEdge: '#1d3327',
  rune: '#1e4d3a',
  player: '#ffb347',
  playerCore: '#fff3d6',
  bullet: '#ffd166',
  gem: '#7dffce',
  text: '#f4f1e8',
  muted: '#9db8a8',
  danger: '#ff5d3a',
  panel: '#122019',
  panelEdge: '#2a4a38',
  gold: '#ffd166',
  teal: '#2ec4b6',
  violet: '#c77dff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
