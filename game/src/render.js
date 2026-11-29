// Ember & Tide: Shrine Clash — drawing the fighters and the HUD.
// One job: turn a Fighter's state into bold, readable shapes on the canvas.

import { GROUND_Y, MAX_HP, MAX_METER, MOVES, VIEW_W } from './config.js';
import { STATE } from './fighter.js';

const TAU = Math.PI * 2;

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function blob(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

// Pose: where the joints sit, from state. Returns joint positions in fighter space
// (origin at the feet, +x toward the foe, +y up).
function pose(f) {
  const t = f.stateTime;
  const d = f.def;
  const p = {
    hipY: 108, lean: 0, headY: 178, headX: 4, crouch: 0,
    // Arm joints are absolute canvas coords (x, y; y negative = above the feet).
    frontArm: [34, -126], backArm: [-26, -116],
    frontLeg: [20, 0], backLeg: [-18, 0],
    frontFoot: [30, 0], backFoot: [-26, 0],
  };
  const bob = Math.sin(t * 5) * 2.5;
  switch (f.state) {
    case STATE.IDLE:
      p.hipY = 108 + bob * 0.4;
      p.headY = 178 + bob;
      p.frontArm = [34, -126 + bob];
      p.backArm = [-26, -116 + bob];
      break;
    case STATE.WALK: {
      const s = Math.sin(f.walkPhase);
      const c = Math.cos(f.walkPhase);
      p.frontFoot = [26 + s * 26, Math.max(0, c * 10)];
      p.backFoot = [-24 - s * 26, Math.max(0, -c * 10)];
      p.frontLeg = [14 + s * 14, 52];
      p.backLeg = [-12 - s * 14, 52];
      p.hipY = 106;
      p.headY = 176;
      p.frontArm = [30, -124];
      p.backArm = [-24, -116];
      break;
    }
    case STATE.JUMP:
      p.hipY = 100;
      p.headY = 172;
      p.frontLeg = [26, 40];
      p.backLeg = [-20, 48];
      p.frontFoot = [44, 62];
      p.backFoot = [-34, 66];
      p.frontArm = [36, -132];
      p.backArm = [-30, -128];
      break;
    case STATE.CROUCH:
    case STATE.BLOCK:
      p.crouch = 1;
      p.hipY = 78;
      p.headY = 140;
      p.headX = 8;
      p.lean = 0.12;
      p.frontArm = [36, -104];
      p.backArm = [28, -128];
      p.frontLeg = [26, 30];
      p.backLeg = [-26, 26];
      p.frontFoot = [40, 0];
      p.backFoot = [-36, 0];
      break;
    case STATE.ATTACK: {
      const m = MOVES[f.move];
      const mt = f.moveTime;
      const windup = Math.min(1, mt / m.startup);
      const strike = mt >= m.startup && mt <= m.startup + m.active ? 1 : 0;
      if (f.move === 'jab' || f.move === 'air') {
        const ext = strike ? 1 : windup * 0.5;
        p.frontArm = [26 + ext * 52, f.move === 'air' ? -116 : -126];
        p.lean = 0.08 + ext * 0.1;
        if (f.move === 'air') { p.frontLeg = [30, 44]; p.frontFoot = [58, 66]; p.hipY = 100; }
      } else if (f.move === 'heavy') {
        const ext = strike ? 1 : windup;
        p.frontArm = [10 + ext * 66, -190 + ext * 64];
        p.backArm = [-30 + ext * 20, -160 + ext * 34];
        p.lean = -0.14 + ext * 0.3;
        p.hipY = 104;
      } else if (f.move === 'low') {
        p.crouch = 1;
        p.hipY = 76;
        p.headY = 138;
        const ext = strike ? 1 : windup * 0.5;
        p.frontLeg = [24 + ext * 56, 20];
        p.frontFoot = [30 + ext * 66, 6];
        p.backLeg = [-28, 26];
        p.frontArm = [32, -100];
      } else if (f.move === 'special') {
        const ext = strike ? 1 : windup * 0.7;
        p.frontArm = [30 + ext * 30, -138];
        p.backArm = [28 + ext * 30, -152];
        p.lean = 0.06 + ext * 0.08;
        p.hipY = 104;
      }
      break;
    }
    case STATE.HIT:
      p.lean = -0.28;
      p.hipY = 104;
      p.headY = 174;
      p.frontArm = [18, -168];
      p.backArm = [-30, -162];
      break;
    case STATE.KO:
      p.hipY = 22;
      p.headY = 34;
      p.lean = 0;
      p.frontArm = [20, -8];
      p.backArm = [-24, -6];
      p.frontLeg = [30, 6];
      p.backLeg = [-28, 4];
      break;
    case STATE.WIN:
      p.frontArm = [36, -202];
      p.backArm = [-36, -198];
      p.hipY = 108 + Math.abs(Math.sin(t * 6)) * 6;
      p.headY = 178 + Math.abs(Math.sin(t * 6)) * 6;
      break;
  }
  return p;
}

export function drawFighter(ctx, f, time) {
  const d = f.def;
  const x = f.x;
  const y = f.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f.facing, 1);

  // Shadow on the floor.
  const airH = Math.max(0, GROUND_Y - y);
  const shScale = Math.max(0.45, 1 - airH / 500);
  ctx.fillStyle = 'rgba(10, 6, 18, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 62 * shScale, 10 * shScale, 0, 0, TAU);
  ctx.fill();

  if (f.state === STATE.KO) {
    // Fallen flat: a sprawled body on the ground — legs toward the foe,
    // head away, crest visible, X eyes. Outlined so it reads on dark stone.
    ctx.save();
    ctx.lineWidth = 4;
    ctx.strokeStyle = d.clothDark;
    // Legs sprawled toward the foe (local +x).
    limb(ctx, 10, -12, 92, -6, 15, d.pants);
    limb(ctx, 4, -10, 84, -20, 14, d.pants);
    // Torso.
    ctx.fillStyle = d.cloth;
    ctx.beginPath();
    ctx.ellipse(-8, -18, 82, 24, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // Chest trim.
    ctx.fillStyle = d.trim;
    ctx.fillRect(-52, -26, 44, 7);
    // Arm flung out.
    limb(ctx, -30, -20, -72, -34, 12, d.skin);
    // Head with crest, X eyes.
    blob(ctx, -96, -20, 21, 21, d.skin);
    ctx.fillStyle = d.hair;
    ctx.beginPath();
    ctx.moveTo(-112, -28);
    ctx.quadraticCurveTo(-120, -52, -98, -44);
    ctx.quadraticCurveTo(-88, -58, -82, -34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#241d2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-104, -26); ctx.lineTo(-90, -14);
    ctx.moveTo(-90, -26); ctx.lineTo(-104, -14);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }

  const p = pose(f);
  const flash = f.chipFlash > 0;
  const aura = f.meter >= MAX_METER;

  // Winner's glow: a gold halo behind a fighter celebrating.
  if (f.state === STATE.WIN) {
    ctx.save();
    ctx.globalAlpha = 0.4 + 0.15 * Math.sin(time * 5);
    ctx.shadowColor = '#ffd23d';
    ctx.shadowBlur = 46;
    blob(ctx, 0, -105, 52, 88, '#ffd23d');
    ctx.restore();
  }

  // Meter-full aura.
  if (aura && f.state !== STATE.KO) {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(time * 6);
    ctx.shadowColor = d.glow;
    ctx.shadowBlur = 40;
    blob(ctx, 0, -105, 46, 86, d.glow);
    ctx.restore();
  }

  // Back limbs.
  limb(ctx, -4, -p.hipY, p.backLeg[0], -p.backLeg[1] - 0, 15, d.pants);
  limb(ctx, p.backLeg[0], -p.backLeg[1], p.backFoot[0], -p.backFoot[1], 13, d.pants);
  limb(ctx, -6, -p.hipY - 46, p.backArm[0], p.backArm[1], 13, d.clothDark);

  // Torso: a bold trapezoid with a belt.
  ctx.save();
  ctx.translate(0, -p.hipY);
  ctx.rotate(p.lean);
  ctx.fillStyle = flash ? '#ffffff' : d.cloth;
  ctx.strokeStyle = d.clothDark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, 6);
  ctx.lineTo(-20, -58);
  ctx.lineTo(20, -58);
  ctx.lineTo(26, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Chest trim + belt.
  ctx.fillStyle = d.trim;
  ctx.fillRect(-20, -52, 40, 7);
  ctx.fillStyle = d.clothDark;
  ctx.fillRect(-26, -6, 52, 9);
  ctx.restore();

  // Front leg.
  limb(ctx, 4, -p.hipY, p.frontLeg[0], -p.frontLeg[1], 16, d.pants);
  limb(ctx, p.frontLeg[0], -p.frontLeg[1], p.frontFoot[0], -p.frontFoot[1], 14, d.pants);

  // Front arm (the striking arm): drawn after the torso so it reads.
  const armFrom = [6, -p.hipY - 46];
  limb(ctx, armFrom[0], armFrom[1], p.frontArm[0], p.frontArm[1], 14, flash ? '#ffffff' : d.skin);
  // Fist glow while attacking.
  if (f.state === STATE.ATTACK && (f.move === 'jab' || f.move === 'heavy' || f.move === 'air')) {
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.shadowColor = d.glow;
    ctx.shadowBlur = 26;
    blob(ctx, p.frontArm[0], p.frontArm[1], 13, 13, d.glow);
    ctx.restore();
  }

  // Head + crest.
  const hx = p.headX;
  const hy = -p.headY;
  blob(ctx, hx, hy, 21, 22, flash ? '#ffffff' : d.skin);
  // Crest: Ember's flame, Tide's fin.
  ctx.fillStyle = d.hair;
  ctx.beginPath();
  if (d.id === 'ember') {
    ctx.moveTo(hx - 16, hy - 10);
    ctx.quadraticCurveTo(hx - 26, hy - 40, hx - 6, hy - 30);
    ctx.quadraticCurveTo(hx - 2, hy - 52, hx + 8, hy - 32);
    ctx.quadraticCurveTo(hx + 20, hy - 42, hx + 16, hy - 12);
  } else {
    ctx.moveTo(hx - 18, hy - 8);
    ctx.quadraticCurveTo(hx - 30, hy - 34, hx - 4, hy - 30);
    ctx.quadraticCurveTo(hx + 4, hy - 48, hx + 14, hy - 26);
    ctx.quadraticCurveTo(hx + 22, hy - 18, hx + 16, hy - 8);
  }
  ctx.closePath();
  ctx.fill();
  // Eye: one bold dot, angry brow.
  ctx.fillStyle = '#1c1420';
  ctx.beginPath();
  ctx.arc(hx + 8, hy - 2, 3.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#1c1420';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx + 2, hy - 10);
  ctx.lineTo(hx + 14, hy - 7);
  ctx.stroke();

  // Block shield.
  if (f.state === STATE.BLOCK || (f.state === STATE.CROUCH && f.wantBlock)) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = d.trim;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(38, -110, 52, -1.2, 1.2);
    ctx.stroke();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = d.trim;
    ctx.beginPath();
    ctx.arc(38, -110, 52, -1.2, 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Special charge orb between the hands.
  if (f.state === STATE.ATTACK && f.move === 'special') {
    const orbX = 66;
    const orbY = -p.hipY - 60;
    ctx.save();
    ctx.shadowColor = d.glow;
    ctx.shadowBlur = 34;
    const r = 12 + Math.sin(time * 18) * 4 + f.moveTime * 22;
    blob(ctx, orbX, orbY, r, r, d.glow);
    blob(ctx, orbX, orbY, r * 0.55, r * 0.55, '#ffffff');
    ctx.restore();
  }

  ctx.restore();
}

export function drawProjectile(ctx, p, def) {
  ctx.save();
  ctx.shadowColor = def.glow;
  ctx.shadowBlur = 30;
  const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.4, def.glow);
  grad.addColorStop(1, def.clothDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, TAU);
  ctx.fill();
  // Trail.
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = def.glow;
  ctx.beginPath();
  ctx.arc(p.x - Math.sign(p.vx) * 34, p.y, p.radius * 0.55, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function healthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.save();
  ctx.fillStyle = 'rgba(12, 8, 20, 0.85)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = '#3a2a33';
  ctx.fillRect(x, y, w, h);
  const bw = w * Math.max(0, frac);
  ctx.fillStyle = color;
  if (flip) ctx.fillRect(x + w - bw, y, bw, h);
  else ctx.fillRect(x, y, bw, h);
  // Damage ghost: a white trailing edge is drawn by the caller via frac only.
  ctx.strokeStyle = '#ffd23d';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
  ctx.restore();
}

export function drawHUD(ctx, game) {
  const { a, b, timer, round } = game;
  const barW = 480;
  const barH = 26;
  const y = 26;

  // Names + health.
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23d';
  ctx.fillText('EMBER', 40, y - 4 + 26);
  ctx.textAlign = 'right';
  ctx.fillText('TIDE', VIEW_W - 40, y - 4 + 26);
  healthBar(ctx, 40, y + 34, barW, barH, a.hp / MAX_HP, '#ff5a2a', false);
  healthBar(ctx, VIEW_W - 40 - barW, y + 34, barW, barH, b.hp / MAX_HP, '#2fd4ff', true);

  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(52 + i * 30, y + 116, 9, 0, TAU);
    ctx.fillStyle = i < a.roundsWon ? '#ffd23d' : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(VIEW_W - 52 - i * 30, y + 116, 9, 0, TAU);
    ctx.fillStyle = i < b.roundsWon ? '#ffd23d' : 'rgba(255,255,255,0.25)';
    ctx.fill();
  }
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ROUND ' + round, 108, y + 120);
  ctx.textAlign = 'right';
  ctx.fillText('BEST OF 3', VIEW_W - 108, y + 120);

  // Timer in the middle.
  ctx.save();
  ctx.fillStyle = 'rgba(12, 8, 20, 0.9)';
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, y + 44, 34, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#ffd23d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.max(0, Math.ceil(timer))), VIEW_W / 2, y + 46);
  ctx.restore();

  // Special meters.
  meterBar(ctx, 40, y + 68, barW, 12, a.meter / MAX_METER, '#ff8c1a', false, 'EMBER SPECIAL — H');
  meterBar(ctx, VIEW_W - 40 - barW, y + 68, barW, 12, b.meter / MAX_METER, '#2fd4ff', true, 'TIDE SPECIAL — L');
}

function meterBar(ctx, x, y, w, h, frac, color, flip, label) {
  ctx.save();
  ctx.fillStyle = 'rgba(12, 8, 20, 0.8)';
  ctx.fillRect(x, y, w, h);
  const bw = w * Math.max(0, frac);
  ctx.fillStyle = frac >= 1 ? '#ffffff' : color;
  if (flip) ctx.fillRect(x + w - bw, y, bw, h);
  else ctx.fillRect(x, y, bw, h);
  if (frac >= 1) {
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(Date.now() / 90);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 1;
  }
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = frac >= 1 ? '#ffd23d' : 'rgba(255,255,255,0.75)';
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.fillText(frac >= 1 ? 'SPECIAL READY!' : label, flip ? x + w : x, y + h + 13);
  ctx.restore();
}

export function drawBanner(ctx, text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = color || '#ffd23d';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText(text, VIEW_W / 2, 300);
  if (sub) {
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, VIEW_W / 2, 368);
  }
  ctx.restore();
}
