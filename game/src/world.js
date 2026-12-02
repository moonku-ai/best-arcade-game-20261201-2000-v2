// EMBERFALL — the simulation: player, enemies, bullets, gems, waves, boss,
// combo, level-up draft. Fixed-timestep, pooled entities, no allocation in
// the hot loop beyond short-lived scratch values.
import { FIELD, PLAYER, ENEMY, SPAWN, WAVE, XP, UPGRADES, COMBO, POOL, STEP } from './config.js';
import { mulberry32, pickWeighted } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_LEVELUP = 2;
export const EVENT_WAVECLEAR = 4;
export const EVENT_BOSS = 8;

export function createGame(seed) {
  const random = mulberry32(seed || 1);
  const game = {
    seed,
    random,
    state: 'title',
    time: 0,
    wave: 1,
    waveTime: 0,
    spawnTimer: 0.8,
    score: 0,
    best: 0,
    kills: 0,
    combo: 1,
    comboTimer: 0,
    shake: 0,
    hitStop: 0,
    flash: 0,
    banner: '',
    bannerTimer: 0,
    draft: null,
    boss: null,
    events: [],
    player: null,
    enemies: [],
    bullets: [],
    gems: [],
    particles: [],
    floaters: [],
    embers: [],
  };
  try { game.best = Number(localStorage.getItem('emberfall.best') || 0) || 0; } catch { game.best = 0; }
  for (let i = 0; i < POOL.enemies; i += 1) game.enemies.push(makeEnemy());
  for (let i = 0; i < POOL.bullets; i += 1) game.bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, damage: 0, hostile: false, pierce: 0, radius: 5, life: 0 });
  for (let i = 0; i < 160; i += 1) game.gems.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, value: 1, big: false });
  for (let i = 0; i < POOL.particles; i += 1) game.particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: '#fff' });
  for (let i = 0; i < POOL.floaters; i += 1) game.floaters.push({ active: false, x: 0, y: 0, text: '', color: '#fff', life: 0, max: 1 });
  for (let i = 0; i < 130; i += 1) {
    game.embers.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 1 + random() * 2.2, speed: 6 + random() * 14, drift: random() * Math.PI * 2, phase: random() * Math.PI * 2 });
  }
  resetGame(game);
  // Screenshot staging spawns through this, the same path the waves use.
  game.spawnForShot = (kind, x, y) => spawnEnemy(game, kind, x, y);
  return game;
}

function makeEnemy() {
  return { active: false, kind: 'chaser', x: 0, y: 0, vx: 0, vy: 0, hp: 1, maxHp: 1, radius: 15, speed: 90, damage: 1, score: 50, xp: 1, color: '#ff5d3a', t: 0, state: 0, tx: 0, ty: 0, spitTimer: 0, burstTimer: 0, flash: 0 };
}

export function resetGame(game) {
  game.state = 'title';
  game.time = 0;
  game.wave = 1;
  game.waveTime = 0;
  game.spawnTimer = 0.8;
  game.score = 0;
  game.kills = 0;
  game.combo = 1;
  game.comboTimer = 0;
  game.shake = 0;
  game.hitStop = 0;
  game.flash = 0;
  game.banner = '';
  game.bannerTimer = 0;
  game.draft = null;
  game.boss = null;
  game.events.length = 0;
  for (const e of game.enemies) e.active = false;
  for (const b of game.bullets) b.active = false;
  for (const g of game.gems) g.active = false;
  for (const p of game.particles) p.active = false;
  for (const f of game.floaters) f.active = false;
  game.player = {
    x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0,
    lives: PLAYER.maxLives, maxLives: PLAYER.maxLives,
    level: 1, xp: 0, xpNext: XP.base,
    damageMul: 1, fireMul: 1, shots: 1, pierce: 0, speedMul: 1, magnetMul: 1, bombCooldownMul: 1,
    fireTimer: 0, dashTimer: 0, dashCooldown: 0, bombTimer: 0, invuln: 0,
    aimX: 1, aimY: 0, walkPhase: 0, upgrades: {},
  };
}

export function startGame(game) {
  resetGame(game);
  game.state = 'play';
  game.banner = 'WAVE 1 — THE EMBERS STIR';
  game.bannerTimer = 2.2;
}

function spawnParticles(game, x, y, color, count, speed) {
  let placed = 0;
  for (const p of game.particles) {
    if (placed >= count) break;
    if (p.active) continue;
    const a = game.random() * Math.PI * 2;
    const s = speed * (0.3 + game.random() * 0.7);
    p.active = true; p.x = x; p.y = y;
    p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s;
    p.max = 0.4 + game.random() * 0.4; p.life = p.max;
    p.size = 2 + game.random() * 3.5; p.color = color;
    placed += 1;
  }
}

function addFloater(game, x, y, text, color) {
  for (const f of game.floaters) {
    if (f.active) continue;
    f.active = true; f.x = x; f.y = y; f.text = text; f.color = color; f.max = 0.9; f.life = 0.9;
    return;
  }
}

function spawnEnemy(game, kind, x, y) {
  for (const e of game.enemies) {
    if (e.active) continue;
    const def = ENEMY[kind];
    const hpScale = 1 + (game.wave - 1) * 0.16;
    const spScale = 1 + Math.min(0.4, (game.wave - 1) * 0.02);
    e.active = true; e.kind = kind;
    e.x = x; e.y = y; e.vx = 0; e.vy = 0;
    e.maxHp = Math.round(def.hp * hpScale); e.hp = e.maxHp;
    e.radius = def.radius; e.speed = def.speed * spScale;
    e.damage = def.damage; e.score = def.score; e.xp = def.xp; e.color = def.color;
    e.t = 0; e.state = 0; e.spitTimer = 1 + game.random() * 1.5; e.burstTimer = 2.5; e.flash = 0;
    if (kind === 'boss') game.boss = e;
    return e;
  }
  return null;
}

function spawnWaveEnemy(game) {
  const p = game.player;
  // Spawn on an edge, never on top of the player.
  let x = 0; let y = 0;
  for (let tries = 0; tries < 8; tries += 1) {
    const side = Math.floor(game.random() * 4);
    if (side === 0) { x = game.random() * FIELD.width; y = -30; }
    else if (side === 1) { x = game.random() * FIELD.width; y = FIELD.height + 30; }
    else if (side === 2) { x = -30; y = game.random() * FIELD.height; }
    else { x = FIELD.width + 30; y = game.random() * FIELD.height; }
    if (Math.hypot(x - p.x, y - p.y) > 260) break;
  }
  const w = game.wave;
  const table = [{ value: 'chaser', weight: 10 }];
  if (w >= 2) table.push({ value: 'spitter', weight: 3 + w * 0.3 });
  if (w >= 2) table.push({ value: 'splitter', weight: 2 + w * 0.3 });
  if (w >= 3) table.push({ value: 'charger', weight: 2 + w * 0.35 });
  if (w >= SPAWN.eliteFromWave) table.push({ value: 'elite', weight: 0.8 + w * 0.12 });
  const kind = pickWeighted(game.random, table);
  spawnEnemy(game, kind, x, y);
}

function dropGems(game, x, y, count, big) {
  let placed = 0;
  for (const g of game.gems) {
    if (placed >= count) break;
    if (g.active) continue;
    const a = game.random() * Math.PI * 2;
    g.active = true; g.x = x; g.y = y;
    g.vx = Math.cos(a) * 120; g.vy = Math.sin(a) * 120;
    g.value = big ? 5 : 1; g.big = big;
    placed += 1;
  }
}

function fireBullet(game, x, y, angle, damage, hostile, pierce) {
  for (const b of game.bullets) {
    if (b.active) continue;
    b.active = true; b.x = x; b.y = y;
    b.vx = Math.cos(angle) * PLAYER.bulletSpeed;
    b.vy = Math.sin(angle) * PLAYER.bulletSpeed;
    b.damage = damage; b.hostile = hostile; b.pierce = pierce;
    b.radius = hostile ? 6 : 5; b.life = 1.4;
    return;
  }
}

function killEnemy(game, e, awardScore) {
  e.active = false;
  game.kills += 1;
  if (awardScore) {
    game.comboTimer = COMBO.window;
    const gained = e.score * game.combo;
    game.score += gained;
    addFloater(game, e.x, e.y - e.radius, `+${gained}`, '#ffd166');
    if (game.combo < COMBO.max) game.combo += 1;
  }
  spawnParticles(game, e.x, e.y, e.color, e.kind === 'boss' ? 60 : 14, 220);
  dropGems(game, e.x, e.y, e.xp, e.kind === 'elite' || e.kind === 'boss');
  if (e.kind === 'splitter') {
    const miniA = spawnEnemy(game, 'chaser', e.x - 18, e.y);
    const miniB = spawnEnemy(game, 'chaser', e.x + 18, e.y);
    for (const m of [miniA, miniB]) {
      if (!m) continue;
      m.radius = 10; m.maxHp = 10; m.hp = 10; m.speed *= 1.25;
    }
  }
  if (e.kind === 'boss') {
    game.boss = null;
    game.player.lives = Math.min(game.player.maxLives, game.player.lives + 1);
    game.banner = 'CINDER KING FALLEN — +1 LIFE';
    game.bannerTimer = 2.4;
    game.shake = 1;
    game.events.push('bossdown');
  } else {
    game.events.push('die');
  }
}

function hurtPlayer(game) {
  const p = game.player;
  if (p.invuln > 0 || p.dashTimer > 0) return;
  p.lives -= 1;
  p.invuln = PLAYER.invulnerable;
  game.combo = 1;
  game.comboTimer = 0;
  game.shake = 0.7;
  game.hitStop = 0.06;
  spawnParticles(game, p.x, p.y, '#ff5d3a', 22, 260);
  game.events.push('hurt');
  if (p.lives <= 0) {
    game.state = 'over';
    game.events.push('over');
    if (game.score > game.best) {
      game.best = game.score;
      try { localStorage.setItem(BEST_KEY, String(game.best)); } catch { /* ignore */ }
    }
    game.events.push('gameover');
  }
}

function openDraft(game) {
  const owned = game.player.upgrades;
  const available = UPGRADES.filter((u) => (owned[u.id] || 0) < u.max);
  const pool = available.length > 0 ? available : UPGRADES;
  const picks = [];
  const copy = pool.slice();
  while (picks.length < 3 && copy.length > 0) {
    const i = Math.floor(game.random() * copy.length);
    picks.push(copy.splice(i, 1)[0]);
  }
  game.draft = { options: picks };
  game.state = 'levelup';
  game.events.push('levelup');
}

export function applyUpgrade(game, index) {
  const option = game.draft && game.draft.options[index];
  if (!option) return;
  const p = game.player;
  option.apply(p);
  p.upgrades[option.id] = (p.upgrades[option.id] || 0) + 1;
  addFloater(game, p.x, p.y - 30, option.name.toUpperCase(), '#7dffce');
  game.draft = null;
  game.state = 'play';
  game.events.push('pick');
}

function useBomb(game) {
  const p = game.player;
  if (p.bombTimer > 0) return;
  p.bombTimer = PLAYER.bombCooldown * p.bombCooldownMul;
  game.flash = 0.55;
  game.shake = 1;
  game.hitStop = 0.09;
  spawnParticles(game, p.x, p.y, '#ffd166', 60, 420);
  for (const e of game.enemies) {
    if (!e.active) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < 340) {
      e.hp -= 220;
      e.flash = 0.2;
      if (e.hp <= 0) killEnemy(game, e, true);
    }
  }
  game.events.push('bomb');
}

function stepPlay(game, input, dt) {
  const p = game.player;
  game.time += dt;
  game.waveTime += dt;
  if (game.comboTimer > 0) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) game.combo = 1;
  }
  // Wave ends on the clock: bonus, banner, next wave, boss every fifth.
  if (game.waveTime >= WAVE.seconds) {
    game.waveTime = 0;
    game.wave += 1;
    game.score += 250;
    game.events.push('waveclear');
    if (game.wave % SPAWN.bossEvery === 0) {
      spawnEnemy(game, 'boss', FIELD.width / 2, -60);
      game.banner = `WAVE ${game.wave} — THE CINDER KING`;
      game.events.push('boss');
    } else {
      game.banner = `WAVE ${game.wave}`;
    }
    game.bannerTimer = 2.2;
  }
  // Spawning ramps with the wave.
  const alive = game.enemies.reduce((n, e) => n + (e.active ? 1 : 0), 0);
  const maxAlive = Math.min(SPAWN.maxAlive, 8 + game.wave * SPAWN.maxAlivePerWave);
  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0 && alive < maxAlive) {
    spawnWaveEnemy(game);
    const interval = Math.max(SPAWN.minInterval, SPAWN.baseInterval - game.wave * SPAWN.intervalPerWave);
    game.spawnTimer = interval * (0.7 + game.random() * 0.6);
  }
  // Movement + dash.
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.bombTimer = Math.max(0, p.bombTimer - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  if (input.dashPressed && p.dashCooldown <= 0 && (input.moveX !== 0 || input.moveY !== 0)) {
    p.dashTimer = PLAYER.dashTime;
    p.dashCooldown = PLAYER.dashCooldown;
    game.events.push('dash');
  }
  const speed = PLAYER.speed * p.speedMul * (p.dashTimer > 0 ? PLAYER.dashSpeed / PLAYER.speed : 1);
  p.vx = input.moveX * speed;
  p.vy = input.moveY * speed;
  p.x = Math.max(PLAYER.radius, Math.min(FIELD.width - PLAYER.radius, p.x + p.vx * dt));
  p.y = Math.max(PLAYER.radius, Math.min(FIELD.height - PLAYER.radius, p.y + p.vy * dt));
  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    spawnParticles(game, p.x, p.y, '#ffb347', 1, 40);
  }
  p.walkPhase += Math.hypot(p.vx, p.vy) * dt * 0.05;
  if (input.bombPressed) useBomb(game);
  // Aim follows the mouse when it has moved; otherwise the nearest enemy.
  let aimX = p.x + p.aimX;
  let aimY = p.y + p.aimY;
  if (input.aimActive) { aimX = input.aimX; aimY = input.aimY; }
  else {
    let nearest = null; let nd = Infinity;
    for (const e of game.enemies) {
      if (!e.active) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < nd) { nd = d; nearest = e; }
    }
    if (nearest) { aimX = nearest.x; aimY = nearest.y; }
  }
  p.aimX = aimX - p.x;
  p.aimY = aimY - p.y;
  const aimLen = Math.hypot(p.aimX, p.aimY) || 1;
  p.aimX /= aimLen; p.aimY /= aimLen;
  // Auto-fire at the aim direction.
  p.fireTimer -= dt;
  const anyEnemy = game.enemies.some((e) => e.active);
  if (p.fireTimer <= 0 && anyEnemy) {
    p.fireTimer = PLAYER.fireInterval / p.fireMul;
    const base = Math.atan2(p.aimY, p.aimX);
    const spread = 0.14;
    for (let i = 0; i < p.shots; i += 1) {
      const offset = (i - (p.shots - 1) / 2) * spread;
      fireBullet(game, p.x + p.aimX * 22, p.y + p.aimY * 22, base + offset, Math.round(PLAYER.bulletDamage * p.damageMul), false, p.pierce);
    }
    game.events.push('shoot');
  }
  // Enemies.
  for (const e of game.enemies) {
    if (!e.active) continue;
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;
    if (e.kind === 'chaser' || e.kind === 'elite' || e.kind === 'splitter') {
      e.x += nx * e.speed * dt;
      e.y += ny * e.speed * dt;
    } else if (e.kind === 'spitter') {
      e.spitTimer -= dt;
      if (dist > 300) { e.x += nx * e.speed * dt; e.y += ny * e.speed * dt; }
      else if (dist < 200) { e.x -= nx * e.speed * 0.6 * dt; e.y -= ny * e.speed * 0.6 * dt; }
      if (e.spitTimer <= 0) {
        e.spitTimer = 2.2;
        fireBullet(game, e.x, e.y, Math.atan2(dy, dx), 1, true, 0);
        game.events.push('spit');
      }
    } else if (e.kind === 'charger') {
      if (e.state === 0) {
        e.x += nx * e.speed * dt;
        e.y += ny * e.speed * dt;
        if (dist < 260) { e.state = 1; e.t = 0; e.tx = nx; e.ty = ny; }
      } else if (e.state === 1) {
        // Telegraph: hold still, flash, then charge.
        if (e.t > 0.7) { e.state = 2; e.t = 0; }
      } else {
        e.x += e.tx * 520 * dt;
        e.y += e.ty * 520 * dt;
        if (e.t > 0.45) { e.state = 0; e.t = 0; }
      }
    } else if (e.kind === 'boss') {
      e.x += nx * e.speed * dt;
      e.y += ny * e.speed * dt;
      e.burstTimer -= dt;
      if (e.burstTimer <= 0) {
        e.burstTimer = 2.6;
        for (let i = 0; i < 10; i += 1) {
          const a = (i / 10) * Math.PI * 2 + e.t;
          fireBullet(game, e.x, e.y, a, 1, true, 0);
        }
        game.events.push('bossshot');
      }
      if (e.t > 6 && game.random() < dt * 0.25) {
        spawnEnemy(game, 'chaser', e.x + 40, e.y + 40);
        e.t = 0;
      }
    }
    e.x = Math.max(-60, Math.min(FIELD.width + 60, e.x));
    e.y = Math.max(-60, Math.min(FIELD.height + 60, e.y));
    // Touching the player hurts.
    if (dist < e.radius + PLAYER.radius - 2) hurtPlayer(game);
  }
  // Bullets.
  for (const b of game.bullets) {
    if (!b.active) continue;
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) { b.active = false; continue; }
    if (b.hostile) {
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < b.radius + PLAYER.radius - 2) { b.active = false; hurtPlayer(game); }
      continue;
    }
    for (const e of game.enemies) {
      if (!e.active) continue;
      const d = Math.hypot(b.x - e.x, b.y - e.y);
      if (d < b.radius + e.radius) {
        e.hp -= b.damage;
        e.flash = 0.12;
        spawnParticles(game, b.x, b.y, '#ffd166', 3, 120);
        addFloater(game, b.x, b.y - 10, String(b.damage), '#fff3d6');
        game.events.push('hit');
        if (e.hp <= 0) killEnemy(game, e, true);
        if (b.pierce > 0) { b.pierce -= 1; }
        else { b.active = false; }
        break;
      }
    }
  }
  // Gems drift, then magnet toward the player and get collected.
  const magnet = PLAYER.magnetRadius * p.magnetMul;
  for (const g of game.gems) {
    if (!g.active) continue;
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < magnet) {
      const pull = 620 * (1 - d / (magnet + 40));
      g.vx += (dx / d) * pull * dt * 4;
      g.vy += (dy / d) * pull * dt * 4;
    } else {
      g.vx *= 0.92; g.vy *= 0.92;
    }
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    if (d < PLAYER.pickupRadius) {
      g.active = false;
      p.xp += g.value;
      game.events.push('pickup');
      spawnParticles(game, g.x, g.y, '#7dffce', 3, 90);
      if (p.xp >= p.xpNext) {
        p.xp -= p.xpNext;
        p.level += 1;
        p.xpNext = Math.round(XP.base * Math.pow(p.level, XP.power));
        openDraft(game);
        return;
      }
    }
  }
  // Particles and floating numbers.
  for (const pt of game.particles) {
    if (!pt.active) continue;
    pt.life -= dt;
    if (pt.life <= 0) { pt.active = false; continue; }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.96; pt.vy *= 0.96;
  }
  for (const f of game.floaters) {
    if (!f.active) continue;
    f.life -= dt;
    if (f.life <= 0) { f.active = false; continue; }
    f.y -= 42 * dt;
  }
  // Ambient embers drift upward.
  for (const em of game.embers) {
    em.y -= em.speed * dt;
    em.x += Math.sin(game.time + em.phase) * 12 * dt;
    if (em.y < -4) { em.y = FIELD.height + 4; em.x = game.random() * FIELD.width; }
  }
  game.bannerTimer = Math.max(0, game.bannerTimer - dt);
  game.shake = Math.max(0, game.shake - dt * 2.2);
  game.flash = Math.max(0, game.flash - dt * 1.8);
  game.hitStop = Math.max(0, game.hitStop - dt);
}

/** Advance the simulation one fixed step; returns an event bitmask. */
export function stepGame(game, input, dt, audio) {
  game.events.length = 0;
  if (game.state === 'play') {
    if (game.hitStop > 0) {
      game.hitStop -= dt;
      return 0;
    }
    stepPlay(game, input, dt);
  } else if (game.state === 'title') {
    game.time += dt;
    for (const em of game.embers) {
      em.y -= em.speed * dt;
      if (em.y < -4) { em.y = FIELD.height + 4; em.x = game.random() * FIELD.width; }
    }
  }
  let events = 0;
  if (game.events.includes('over')) events |= EVENT_OVER;
  if (game.events.includes('levelup')) events |= EVENT_LEVELUP;
  if (game.events.includes('waveclear')) events |= EVENT_WAVECLEAR;
  if (game.events.includes('boss')) events |= EVENT_BOSS;
  if (audio) {
    for (const name of game.events) {
      if (name === 'shoot') audio.sfx.shoot();
      else if (name === 'hit') audio.sfx.hit();
      else if (name === 'die') audio.sfx.die();
      else if (name === 'pickup') audio.sfx.pickup();
      else if (name === 'levelup') audio.sfx.levelup();
      else if (name === 'hurt') audio.sfx.hurt();
      else if (name === 'dash') audio.sfx.dash();
      else if (name === 'bomb') audio.sfx.bomb();
      else if (name === 'boss') audio.sfx.boss();
      else if (name === 'gameover') audio.sfx.gameover();
      else if (name === 'waveclear') audio.sfx.waveclear();
      else if (name === 'pick') audio.sfx.click();
    }
  }
  game.events.length = 0;
  return events;
}

/** Autopilot for the screenshot scenes: chase gems, keep clear of enemies. */
export function autopilot(game) {
  const p = game.player;
  let moveX = 0;
  let moveY = 0;
  let nearestEnemy = null;
  let nd = Infinity;
  for (const e of game.enemies) {
    if (!e.active) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < nd) { nd = d; nearestEnemy = e; }
  }
  let target = null;
  let td = Infinity;
  for (const g of game.gems) {
    if (!g.active) continue;
    const d = Math.hypot(g.x - p.x, g.y - p.y);
    if (d < td) { td = d; target = g; }
  }
  if (nearestEnemy && nd < 90) {
    moveX = (p.x - nearestEnemy.x) / nd;
    moveY = (p.y - nearestEnemy.y) / nd;
  } else if (target) {
    moveX = (target.x - p.x) / td;
    moveY = (target.y - p.y) / td;
  } else {
    moveX = (FIELD.width / 2 - p.x) / 400;
    moveY = (FIELD.height / 2 - p.y) / 400;
  }
  const len = Math.hypot(moveX, moveY) || 1;
  return {
    moveX: moveX / len, moveY: moveY / len,
    aimX: nearestEnemy ? nearestEnemy.x : p.x + 1, aimY: nearestEnemy ? nearestEnemy.y : p.y,
    aimActive: true, dashPressed: nd < 55, bombPressed: false,
  };
}

export { STEP };
