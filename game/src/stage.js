// Ember & Tide: Shrine Clash — the stage.
// One job: draw the shrine arena behind the fighters: dusk sky, volcano and sea,
// the gate, the stone floor and the drifting embers and spray.

import { GROUND_Y, STAGE, VIEW_H, VIEW_W } from './config.js';

const TAU = Math.PI * 2;

// Deterministic drifting motes, seeded once so screenshots are stable.
const MOTES = [];
for (let i = 0; i < 46; i++) {
  const left = i % 2 === 0;
  MOTES.push({
    x: (i * 137.5) % VIEW_W,
    y: 60 + ((i * 89) % 420),
    r: 1.5 + (i % 4) * 0.8,
    speed: 12 + (i % 5) * 6,
    drift: (i % 7) - 3,
    left,
  });
}

export function drawStage(ctx, time) {
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, STAGE.skyTop);
  sky.addColorStop(0.55, STAGE.skyMid);
  sky.addColorStop(1, STAGE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 4);

  // Stars fading in at the top.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 211) % VIEW_W;
    const sy = (i * 97) % 180;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Setting sun, low and huge behind the gate.
  const sunX = VIEW_W * 0.42;
  const sunY = 400;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  sunGlow.addColorStop(0, 'rgba(255, 217, 160, 0.9)');
  sunGlow.addColorStop(0.35, 'rgba(255, 150, 80, 0.45)');
  sunGlow.addColorStop(1, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = STAGE.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 74, 0, TAU);
  ctx.fill();

  // Volcano, left: a dark cone with a lava-lit crater and smoke.
  ctx.fillStyle = STAGE.volcano;
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(120, 300);
  ctx.lineTo(210, 268);
  ctx.lineTo(300, 330);
  ctx.lineTo(360, 470);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = STAGE.volcanoGlow;
  ctx.beginPath();
  ctx.ellipse(165, 288, 46, 12, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 106, 42, 0.35)';
  ctx.beginPath();
  ctx.moveTo(150, 292);
  ctx.lineTo(165, 380);
  ctx.lineTo(180, 292);
  ctx.closePath();
  ctx.fill();
  // Smoke curls.
  ctx.strokeStyle = 'rgba(200, 180, 200, 0.35)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const ox = 150 + i * 18;
    const oy = 270 - ((time * 14 + i * 40) % 120);
    ctx.beginPath();
    ctx.moveTo(ox, oy + 30);
    ctx.quadraticCurveTo(ox + 14, oy + 10, ox - 6, oy - 12);
    ctx.stroke();
  }

  // Sea, right: layered waves under a pale moon.
  ctx.fillStyle = STAGE.moonColor;
  ctx.beginPath();
  ctx.arc(VIEW_W - 170, 120, 34, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(234, 246, 255, 0.25)';
  ctx.beginPath();
  ctx.arc(VIEW_W - 170, 120, 46, 0, TAU);
  ctx.fill();
  ctx.fillStyle = STAGE.sea;
  ctx.beginPath();
  ctx.moveTo(880, 470);
  ctx.lineTo(VIEW_W, 440);
  ctx.lineTo(VIEW_W, 560);
  ctx.lineTo(880, 560);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = STAGE.seaLight;
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const wy = 470 + i * 20;
    ctx.beginPath();
    for (let x = 900; x <= VIEW_W; x += 16) {
      const yy = wy + Math.sin(x / 60 + time * 1.4 + i * 1.7) * 4;
      if (x === 900) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // The shrine gate, centre-back: twin pillars and a double lintel.
  ctx.fillStyle = STAGE.pillar;
  ctx.fillRect(508, 250, 26, 220);
  ctx.fillRect(746, 250, 26, 220);
  ctx.fillStyle = '#a8543f';
  ctx.fillRect(478, 236, 324, 22);
  ctx.fillRect(496, 264, 288, 14);
  ctx.fillStyle = '#c98a5a';
  ctx.fillRect(478, 236, 324, 6);
  // Hanging lanterns on the gate.
  for (const lx of [521, 759]) {
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.ellipse(lx, 306, 10, 14, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#b3271e';
    ctx.fillRect(lx - 10, 296, 20, 4);
    ctx.fillRect(lx - 10, 316, 20, 4);
  }

  // Distant hills.
  ctx.fillStyle = '#33224a';
  ctx.beginPath();
  ctx.moveTo(360, 470);
  ctx.quadraticCurveTo(560, 400, 760, 460);
  ctx.quadraticCurveTo(900, 430, 1020, 470);
  ctx.lineTo(1020, 500);
  ctx.lineTo(360, 500);
  ctx.closePath();
  ctx.fill();

  // Stone floor.
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
  floor.addColorStop(0, STAGE.stoneLight);
  floor.addColorStop(0.25, STAGE.stone);
  floor.addColorStop(1, STAGE.stoneDark);
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  // Floor seams and moss.
  ctx.strokeStyle = STAGE.floorLine;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y + 34);
  ctx.lineTo(VIEW_W, GROUND_Y + 34);
  ctx.moveTo(0, GROUND_Y + 78);
  ctx.lineTo(VIEW_W, GROUND_Y + 78);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(36, 29, 46, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const x = 80 + i * 140;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y);
    ctx.lineTo(x - 24, VIEW_H);
    ctx.stroke();
  }
  // Warm light pooling from the volcano side, cool from the sea side.
  const warm = ctx.createLinearGradient(0, 0, 500, 0);
  warm.addColorStop(0, 'rgba(255, 106, 42, 0.16)');
  warm.addColorStop(1, 'rgba(255, 106, 42, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, GROUND_Y, 500, VIEW_H - GROUND_Y);
  const cool = ctx.createLinearGradient(VIEW_W, 0, VIEW_W - 500, 0);
  cool.addColorStop(0, 'rgba(47, 212, 255, 0.14)');
  cool.addColorStop(1, 'rgba(47, 212, 255, 0)');
  ctx.fillStyle = cool;
  ctx.fillRect(VIEW_W - 500, GROUND_Y, 500, VIEW_H - GROUND_Y);

  // Drifting motes: embers on the left, spray on the right.
  for (const m of MOTES) {
    const y = m.y + Math.sin(time * 0.8 + m.x) * 8 - ((time * m.speed) % 480);
    const yy = y < -10 ? y + 480 : y;
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = m.left ? '#ff9a3d' : '#9fe8ff';
    ctx.beginPath();
    ctx.arc((m.x + Math.sin(time + m.y) * m.drift * 4 + VIEW_W) % VIEW_W, yy, m.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Vignette: darken the frame edges so the fighters pop.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.62);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10, 5, 20, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
