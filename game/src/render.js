// EMBERFALL — all drawing: the arena, every entity, the HUD and the screens.
// The HUD is drawn in canvas so a screenshot always shows the same game the
// player sees: score at the top centre, lives top-left, wave top-right, XP
// bar along the bottom, weapon and upgrade icons above it.
import { FIELD, PLAYER, PALETTE, FONT, WAVE } from './config.js';
import { mulberry32 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_LEVELUP = 'levelup';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

// Fixed ground speckles, seeded once so every render agrees.
const SPECKLES = (() => {
  const rand = mulberry32(99);
  const list = [];
  for (let i = 0; i < 90; i += 1) list.push({ x: rand() * FIELD.width, y: rand() * FIELD.height, r: 1 + rand() * 2 });
  return list;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -5, -10, 0, -5);
  ctx.bezierCurveTo(5, -10, 9, -3, 0, 5);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff5d7a' : '#3a2a2e';
  ctx.fill();
  if (!filled) { ctx.strokeStyle = '#6b4a52'; ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.restore();
}

function drawGem(ctx, x, y, size, big) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  const s = big ? size * 1.5 : size;
  ctx.fillStyle = '#7dffce';
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.fillStyle = '#d8ffef';
  ctx.fillRect(-s / 4, -s / 4, s / 2, s / 2);
  ctx.restore();
}

function drawEnemy(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flash > 0;
  const body = flash ? '#ffffff' : e.color;
  if (e.kind === 'boss') {
    // Crowned ember king: big spiked body, glowing core, angry eyes.
    ctx.fillStyle = body;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + time * 0.3;
      const r = i % 2 === 0 ? e.radius + 12 : e.radius - 4;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0b06';
    ctx.beginPath(); ctx.arc(-14, -8, 5, 0, Math.PI * 2); ctx.arc(14, -8, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-18, -22); ctx.lineTo(-8, -32); ctx.lineTo(0, -22); ctx.lineTo(8, -32); ctx.lineTo(18, -22); ctx.stroke();
  } else if (e.kind === 'spitter') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a0b2e';
    ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4f1e8';
    ctx.beginPath(); ctx.arc(-5, -4, 2.5, 0, Math.PI * 2); ctx.arc(5, -4, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'splitter') {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius); ctx.lineTo(e.radius, 0); ctx.lineTo(0, e.radius); ctx.lineTo(-e.radius, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0b1410';
    ctx.beginPath(); ctx.arc(-5, -2, 3, 0, Math.PI * 2); ctx.arc(6, -2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'charger') {
    // Telegraph: shake and glow while winding up (state 1).
    const shake = e.state === 1 ? Math.sin(time * 40) * 2 : 0;
    ctx.translate(shake, 0);
    ctx.fillStyle = e.state === 1 ? '#fff3d6' : body;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 4); ctx.lineTo(e.radius, e.radius); ctx.lineTo(-e.radius, e.radius);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1a0b06';
    ctx.beginPath(); ctx.arc(-4, 2, 2.5, 0, Math.PI * 2); ctx.arc(5, 2, 2.5, 0, Math.PI * 2); ctx.fill();
  } else {
    // Chaser / elite: ember wisp with a hot core and trailing tail.
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.kind === 'elite' ? '#ffd166' : '#fff3d6';
    ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0b06';
    ctx.beginPath(); ctx.arc(-5, -3, 2.5, 0, Math.PI * 2); ctx.arc(5, -3, 2.5, 0, Math.PI * 2); ctx.fill();
    if (e.kind === 'elite') {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // Health bar over anything that has taken a hit.
  if (e.hp < e.maxHp && e.kind !== 'chaser') {
    const w = e.radius * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(-w / 2, -e.radius - 12, w, 5);
    ctx.fillStyle = '#ff5d3a';
    ctx.fillRect(-w / 2, -e.radius - 12, w * (e.hp / e.maxHp), 5);
  }
  ctx.restore();
}

function drawPlayer(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Lantern glow behind the warden.
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 70);
  glow.addColorStop(0, 'rgba(255, 179, 71, 0.45)');
  glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 70, 0, Math.PI * 2); ctx.fill();
  if (p.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = Math.sin(p.walkPhase) * 2;
  // Cloak.
  ctx.fillStyle = '#2ec4b6';
  ctx.beginPath();
  ctx.moveTo(0, -16 + bob);
  ctx.lineTo(13, 14);
  ctx.lineTo(-13, 14);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#f4f1e8';
  ctx.beginPath(); ctx.arc(0, -6 + bob, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b1410';
  ctx.beginPath(); ctx.arc(-3, -7 + bob, 1.8, 0, Math.PI * 2); ctx.arc(3, -7 + bob, 1.8, 0, Math.PI * 2); ctx.fill();
  // Lantern held toward the aim.
  const aim = Math.atan2(p.aimY, p.aimX);
  ctx.save();
  ctx.rotate(aim);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(14, -5, 10, 10);
  ctx.fillStyle = '#fff3d6';
  ctx.fillRect(16, -3, 6, 6);
  ctx.restore();
  ctx.restore();
}

function drawHud(ctx, game) {
  const p = game.player;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Top bar: a translucent strip so the score stays readable over the action.
  ctx.fillStyle = 'rgba(11, 20, 16, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, 64);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 64, FIELD.width, 2);
  // Lives, top-left, as hearts.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('LIVES', 20, 24);
  for (let i = 0; i < p.maxLives; i += 1) drawHeart(ctx, 34 + i * 30, 44, 22, i < p.lives);
  // Score, top-centre, big.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(String(game.score).padStart(6, '0'), FIELD.width / 2, 40);
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`BEST ${Math.max(game.best, game.score)}`, FIELD.width / 2, 58);
  // Combo, under the score when it is running.
  if (game.combo > 1) {
    ctx.font = `800 20px ${FONT}`;
    ctx.fillStyle = '#ff7a1a';
    ctx.fillText(`COMBO x${game.combo}`, FIELD.width / 2 + 190, 38);
  }
  // Wave and kills, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText(`WAVE ${game.wave}`, FIELD.width - 20, 36);
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  const waveLeft = Math.max(0, Math.ceil(WAVE.seconds - game.waveTime));
  ctx.fillText(`${waveLeft}s  ·  ${game.kills} FELLED`, FIELD.width - 20, 56);
  // Boss bar, under the top strip.
  if (game.boss && game.boss.active) {
    const w = 420;
    const x = (FIELD.width - w) / 2;
    const y = 76;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, x, y, w, 16, 8); ctx.fill();
    ctx.fillStyle = '#ff1e56';
    const frac = Math.max(0, game.boss.hp / game.boss.maxHp);
    roundRect(ctx, x + 2, y + 2, (w - 4) * frac, 12, 6); ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('THE CINDER KING', FIELD.width / 2, y + 30);
  }
  // Wave banner.
  if (game.bannerTimer > 0) {
    ctx.globalAlpha = Math.min(1, game.bannerTimer);
    ctx.textAlign = 'center';
    ctx.font = `800 30px ${FONT}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(game.banner, FIELD.width / 2, 150);
    ctx.globalAlpha = 1;
  }
  // XP bar along the bottom + level + upgrade pips.
  const barW = FIELD.width - 240;
  const barX = 120;
  const barY = FIELD.height - 26;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, barX, barY, barW, 12, 6); ctx.fill();
  ctx.fillStyle = '#7dffce';
  roundRect(ctx, barX, barY, barW * Math.min(1, p.xp / p.xpNext), 12, 6); ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`LV ${p.level}`, 20, barY + 11);
  ctx.textAlign = 'right';
  ctx.fillText(`${p.xp} / ${p.xpNext} XP`, FIELD.width - 20, barY + 11);
  // Weapon line: shots, pierce, dash and bomb readiness.
  ctx.textAlign = 'left';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  const dashReady = p.dashCooldown <= 0;
  const bombReady = p.bombTimer <= 0;
  ctx.fillText(
    `SHOTS ${p.shots}  ·  PIERCE ${p.pierce}  ·  DASH ${dashReady ? 'READY' : Math.ceil(p.dashCooldown) + 's'}  ·  BOMB ${bombReady ? 'READY [E]' : Math.ceil(p.bombTimer) + 's'}`,
    20, FIELD.height - 44,
  );
  ctx.restore();
}

function drawWorld(ctx, game) {
  const p = game.player;
  // Arena floor: deep teal with a stone ring and faint runes.
  ctx.fillStyle = PALETTE.arena;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Warm centre glow and fixed ground speckles so the floor never reads flat.
  const centre = ctx.createRadialGradient(FIELD.width / 2, FIELD.height / 2, 40, FIELD.width / 2, FIELD.height / 2, 380);
  centre.addColorStop(0, 'rgba(255, 122, 26, 0.10)');
  centre.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = centre;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = 'rgba(157, 184, 168, 0.16)';
  for (const s of SPECKLES) {
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = PALETTE.arenaEdge;
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(FIELD.width / 2, FIELD.height / 2, 330, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = PALETTE.rune;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(FIELD.width / 2, FIELD.height / 2, 300, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = PALETTE.rune;
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.fillText('✦', FIELD.width / 2 + Math.cos(a) * 315, FIELD.height / 2 + Math.sin(a) * 315 + 5);
  }
  ctx.restore();
  // Ambient embers.
  for (const em of game.embers) {
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(game.time + em.phase));
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(em.x, em.y, em.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Gems.
  for (const g of game.gems) {
    if (!g.active) continue;
    drawGem(ctx, g.x, g.y, 7, g.big);
  }
  // Bullets: glowing orbs with a short trail.
  for (const b of game.bullets) {
    if (!b.active) continue;
    ctx.fillStyle = b.hostile ? '#ff5d3a' : '#ffd166';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2); ctx.fill();
  }
  // Enemies, then the player on top.
  for (const e of game.enemies) {
    if (!e.active) continue;
    drawEnemy(ctx, e, game.time);
  }
  drawPlayer(ctx, p, game.time);
  // Particles.
  for (const pt of game.particles) {
    if (!pt.active) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Damage numbers.
  ctx.textAlign = 'center';
  for (const f of game.floaters) {
    if (!f.active) continue;
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.font = `800 15px ${FONT}`;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  // Bomb flash.
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255, 209, 102, ${game.flash * 0.5})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
}

function drawTitle(ctx, game) {
  drawWorld(ctx, game);
  ctx.fillStyle = 'rgba(11, 20, 16, 0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff7a1a';
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText('EMBERFALL', FIELD.width / 2, 220);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText('Last Light of the Ember Isles', FIELD.width / 2, 262);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 17px ${FONT}`;
  ctx.fillText('The embers have turned. Hold the lantern. Survive the waves.', FIELD.width / 2, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('WASD / ARROWS — move      MOUSE — aim      SPACE — dash      E — nova bomb', FIELD.width / 2, 360);
  ctx.fillText('Collect ember gems to level up. Every 5th wave brings the Cinder King.', FIELD.width / 2, 388);
  // Start button, drawn as a real target the player can click.
  ctx.fillStyle = '#ff7a1a';
  roundRect(ctx, FIELD.width / 2 - 150, 430, 300, 64, 12); ctx.fill();
  ctx.fillStyle = '#1a0b06';
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText('PLAY', FIELD.width / 2, 472);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 15px ${FONT}`;
  ctx.fillText('or press ENTER', FIELD.width / 2, 522);
  if (game.best > 0) {
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText(`BEST SCORE  ${game.best}`, FIELD.width / 2, 566);
  }
  ctx.restore();
}

function drawLevelUp(ctx, game) {
  drawWorld(ctx, game);
  drawHud(ctx, game);
  ctx.fillStyle = 'rgba(11, 20, 16, 0.82)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7dffce';
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText(`LEVEL ${game.player.level} — CHOOSE A BOON`, FIELD.width / 2, 150);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 17px ${FONT}`;
  ctx.fillText('Press 1, 2 or 3 — or click a card', FIELD.width / 2, 182);
  const cards = game.draft ? game.draft.options : [];
  const cardW = 300;
  const cardH = 220;
  const gap = 28;
  const total = cards.length * cardW + (cards.length - 1) * gap;
  let x = (FIELD.width - total) / 2;
  const y = 240;
  cards.forEach((card, i) => {
    const rank = game.player.upgrades[card.id] || 0;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, cardW, cardH, 14); ctx.fill();
    ctx.strokeStyle = '#ff7a1a';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, cardW, cardH, 14); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText(`[ ${i + 1} ]`, x + cardW / 2, y + 36);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(card.name, x + cardW / 2, y + 78);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText(card.desc, x + cardW / 2, y + 112);
    ctx.fillStyle = '#7dffce';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`RANK ${rank + 1} OF ${card.max}`, x + cardW / 2, y + 178);
    x += cardW + gap;
  });
  ctx.restore();
}

function drawPause(ctx, game) {
  drawWorld(ctx, game);
  drawHud(ctx, game);
  ctx.fillStyle = 'rgba(11, 20, 16, 0.8)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText('PAUSED', FIELD.width / 2, 300);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 18px ${FONT}`;
  ctx.fillText(`Score ${game.score}  ·  Wave ${game.wave}  ·  ${game.kills} felled`, FIELD.width / 2, 344);
  ctx.fillText('P or ESC to resume — M to mute — R to restart', FIELD.width / 2, 378);
  ctx.restore();
}

function drawOver(ctx, game) {
  drawWorld(ctx, game);
  ctx.fillStyle = 'rgba(11, 20, 16, 0.82)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d3a';
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText('THE LIGHT FADES', FIELD.width / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `400 20px ${FONT}`;
  ctx.fillText('The embers scatter. The isles wait for another warden.', FIELD.width / 2, 252);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('FINAL SCORE', FIELD.width / 2, 320);
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 72px ${FONT}`;
  ctx.fillText(String(game.score), FIELD.width / 2, 396);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText(`WAVE ${game.wave}  ·  ${game.kills} FELLED  ·  LEVEL ${game.player.level}`, FIELD.width / 2, 440);
  if (game.score >= game.best && game.score > 0) {
    ctx.fillStyle = '#7dffce';
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText('NEW BEST SCORE', FIELD.width / 2, 476);
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(`BEST  ${game.best}`, FIELD.width / 2, 476);
  }
  ctx.fillStyle = '#ff7a1a';
  roundRect(ctx, FIELD.width / 2 - 150, 510, 300, 60, 12); ctx.fill();
  ctx.fillStyle = '#1a0b06';
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText('PLAY AGAIN', FIELD.width / 2, 549);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 15px ${FONT}`;
  ctx.fillText('or press R', FIELD.width / 2, 606);
  ctx.restore();
}

/** Paint one frame. `screen` is one of the SCREEN_* constants. */
export function render(ctx, game, screen) {
  ctx.save();
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  // Screen shake, trauma-based and capped.
  if (game.shake > 0) {
    const mag = game.shake * game.shake * 9;
    ctx.translate((game.random() * 2 - 1) * mag, (game.random() * 2 - 1) * mag);
  }
  if (screen === SCREEN_TITLE) drawTitle(ctx, game);
  else if (screen === SCREEN_LEVELUP) drawLevelUp(ctx, game);
  else if (screen === SCREEN_PAUSE) drawPause(ctx, game);
  else if (screen === SCREEN_OVER) drawOver(ctx, game);
  else {
    drawWorld(ctx, game);
    drawHud(ctx, game);
    if (game.player && game.player.x !== undefined && game.touch) {
      // Touch joystick hint, bottom-left; dash button, bottom-right.
      ctx.fillStyle = 'rgba(244, 241, 232, 0.25)';
      ctx.beginPath(); ctx.arc(90, FIELD.height - 90, 56, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 122, 26, 0.6)';
      ctx.beginPath(); ctx.arc(FIELD.width - 90, FIELD.height - 90, 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a0b06';
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('DASH', FIELD.width - 90, FIELD.height - 85);
    }
  }
  ctx.restore();
}
