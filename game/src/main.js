// Ember & Tide: Shrine Clash — the game itself.
// One job: the loop, the input, the rounds and the collisions. Fighters,
// drawing, sound, stage and effects live in their own files.

import { ARENA_LEFT, ARENA_RIGHT, CONTROLS, FIGHTERS, GROUND_Y, MAX_HP, PHYSICS, ROUND_TIME, ROUNDS_TO_WIN, VIEW_H, VIEW_W } from './config.js';
import { Fighter, STATE } from './fighter.js';
import { drawBanner, drawFighter, drawHUD, drawProjectile } from './render.js';
import { drawStage } from './stage.js';
import { Effects } from './effects.js';
import { CpuBrain } from './ai.js';
import { applyShot } from './shots.js';
import * as audio from './audio.js';

const TAU = Math.PI * 2;

function emptyInput() {
  return { left: false, right: false, jump: false, block: false, crouch: false, jab: false, heavy: false, special: false };
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.a = new Fighter(FIGHTERS.ember, 0, 420);
    this.b = new Fighter(FIGHTERS.tide, 1, 860);
    this.effects = new Effects();
    this.cpu = new CpuBrain();
    this.phase = 'title'; // title | intro | fight | roundEnd | matchEnd
    this.round = 1;
    this.timer = ROUND_TIME;
    this.time = 0;
    this.timescale = 1;
    this.freezeTimer = 0;
    this.introTimer = 0;
    this.roundEndTimer = 0;
    this.winner = null;
    this.matchWinner = null;
    this.p2Human = false;
    this.paused = false;
    this.keys = new Set();
    this.pressed = new Set();
    this.inputA = emptyInput();
    this.inputB = emptyInput();
    this.lastHitA = 0;
    this.lastHitB = 0;
    this.shotMode = false;
    this.titleButtons = [];
    this.slowmoTimer = 0;
  }

  start() {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (shot) {
      this.shotMode = true;
      applyShot(this, shot, Number(params.get('seed') || 1));
    }
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    this.canvas.addEventListener('mousedown', (e) => this.onClick(e));
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  onKeyDown(e) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    this.keys.add(e.code);
    this.pressed.add(e.code);
    audio.ensureAudio();
    if (e.code === 'KeyM') audio.toggleMute();
    if (e.code === 'KeyP' && this.phase === 'fight') this.paused = !this.paused;
    if (e.code === 'Enter' || e.code === 'Space') {
      if (this.phase === 'title') this.beginMatch(true);
      else if (this.phase === 'matchEnd') this.rematch();
    }
    if (e.code === 'KeyR' && this.phase === 'matchEnd') this.rematch();
    // Any P2 key means a human took the second fighter.
    if (Object.values(CONTROLS.p2).includes(e.code)) this.p2Human = true;
  }

  onKeyUp(e) {
    this.keys.delete(e.code);
  }

  onClick(e) {
    audio.ensureAudio();
    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (VIEW_W / rect.width);
    const y = (e.clientY - rect.top) * (VIEW_H / rect.height);
    if (this.phase === 'title') {
      for (const btn of this.titleButtons) {
        if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
          audio.playSelect();
          this.beginMatch(btn.vsCpu);
          return;
        }
      }
    } else if (this.phase === 'matchEnd') {
      this.rematch();
    }
  }

  beginMatch(vsCpu) {
    this.p2Human = !vsCpu;
    this.a.roundsWon = 0;
    this.b.roundsWon = 0;
    this.a.reset(420, false);
    this.b.reset(860, false);
    this.round = 1;
    this.startRound();
    audio.startMusic();
  }

  rematch() {
    this.matchWinner = null;
    this.beginMatch(!this.p2Human);
  }

  startRound() {
    this.a.reset(420, true);
    this.b.reset(860, true);
    this.timer = ROUND_TIME;
    this.phase = 'intro';
    this.introTimer = 1.5;
    this.winner = null;
    this.effects.showBanner('ROUND ' + this.round, 'EMBER  vs  TIDE', '#ffffff', 1.1);
  }

  frame(dt) {
    this.time += dt;
    if (this.shotMode) {
      // Staged screenshot: the scene holds its pose; only the ambience moves.
      this.effects.update(dt);
      this.render();
      return;
    }
    if (this.paused) { this.render(); return; }

    if (this.freezeTimer > 0) {
      this.freezeTimer -= dt;
      this.effects.update(dt * 0.25);
      this.render();
      this.pressed.clear();
      return;
    }

    const scaled = dt * this.timescale;
    if (this.slowmoTimer > 0) {
      this.slowmoTimer -= dt;
      if (this.slowmoTimer <= 0) this.timescale = 1;
    }

    this.readInputs();
    if (this.phase === 'intro') {
      this.introTimer -= dt;
      if (this.introTimer <= 0.9 && !this.introBell) {
        this.introBell = true;
        this.effects.showBanner('FIGHT!', '', '#ffd23d', 0.6);
        audio.playBell();
      }
      if (this.introTimer <= 0) {
        this.phase = 'fight';
        this.introBell = false;
      }
    } else if (this.phase === 'fight') {
      this.timer -= scaled;
      this.a.update(scaled, this.inputA, this.b);
      this.b.update(scaled, this.inputB, this.a);
      this.separateBodies();
      this.updateProjectiles(scaled);
      this.handleHits();
      // Hitstop: a landed blow freezes the world for a beat.
      const hs = Math.max(this.a.hitstop || 0, this.b.hitstop || 0);
      if (hs > 0) {
        this.freezeTimer = hs;
        this.a.hitstop = 0;
        this.b.hitstop = 0;
      }
      if (this.a.hp <= 0 || this.b.hp <= 0) this.endRound(this.a.hp <= 0 ? this.b : this.a);
      else if (this.timer <= 0) this.endRoundByTime();
    } else if (this.phase === 'roundEnd') {
      this.roundEndTimer -= dt;
      this.a.update(scaled, emptyInput(), this.b);
      this.b.update(scaled, emptyInput(), this.a);
      this.updateProjectiles(scaled);
      if (this.roundEndTimer <= 0) {
        if (this.matchWinner) this.phase = 'matchEnd';
        else if (this.winner) { this.round++; this.startRound(); }
        else this.startRound(); // a drawn round replays at the same number
      }
    } else if (this.phase === 'matchEnd' || this.phase === 'title') {
      this.a.update(scaled, emptyInput(), this.b);
      this.b.update(scaled, emptyInput(), this.a);
    }

    this.effects.update(scaled);
    this.render();
    this.pressed.clear();
  }

  readInputs() {
    const k = this.keys;
    const p = this.pressed;
    const c1 = CONTROLS.p1;
    const c2 = CONTROLS.p2;
    const ia = this.inputA;
    ia.left = k.has(c1.left);
    ia.right = k.has(c1.right);
    ia.jump = p.has(c1.jump);
    ia.block = k.has(c1.block);
    ia.crouch = k.has(c1.block);
    ia.jab = p.has(c1.jab);
    ia.heavy = p.has(c1.heavy);
    ia.special = p.has(c1.special);
    const ib = this.inputB;
    if (this.p2Human) {
      ib.left = k.has(c2.left);
      ib.right = k.has(c2.right);
      ib.jump = p.has(c2.jump);
      ib.block = k.has(c2.block);
      ib.crouch = k.has(c2.block);
      ib.jab = p.has(c2.jab);
      ib.heavy = p.has(c2.heavy);
      ib.special = p.has(c2.special);
    } else {
      this.cpu.control(this.b, this.a, 1 / 60, ib);
      ib.jump = ib.jump && !this.b.busy;
      ib.jab = ib.jab && !this.b.busy;
      ib.heavy = ib.heavy && !this.b.busy;
      ib.special = ib.special && !this.b.busy && this.b.meter >= 100;
    }
  }

  separateBodies() {
    const minGap = PHYSICS.fighterHalfWidth * 2 - 8;
    const gap = this.b.x - this.a.x;
    if (Math.abs(gap) < minGap && Math.abs(this.a.y - this.b.y) < 120) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      this.a.x = Math.max(ARENA_LEFT + PHYSICS.fighterHalfWidth, this.a.x - push * dir);
      this.b.x = Math.min(ARENA_RIGHT - PHYSICS.fighterHalfWidth, this.b.x + push * dir);
    }
  }

  updateProjectiles(dt) {
    for (const owner of [this.a, this.b]) {
      const foe = owner === this.a ? this.b : this.a;
      for (const p of owner.projectiles) {
        if (p.life <= 0) continue;
        const dx = p.x - foe.x;
        const dy = p.y - (foe.y - 110);
        if (Math.abs(dx) < 62 && Math.abs(dy) < 115 && foe.state !== STATE.KO) {
          p.life = 0;
          const move = { damage: 13, hitstop: 0.14, push: 260 };
          foe.receiveHit(move, Math.sign(p.vx) || 1, p.id);
          this.onProjectileHit(p, foe);
        }
      }
    }
    // Projectile clash: two fireballs meeting cancel each other out.
    const pa = this.a.projectiles;
    const pb = this.b.projectiles;
    for (const x of pa) {
      for (const y of pb) {
        if (x.life > 0 && y.life > 0 && Math.abs(x.x - y.x) < 50 && Math.abs(x.y - y.y) < 50) {
          x.life = 0;
          y.life = 0;
          this.effects.burst((x.x + y.x) / 2, (x.y + y.y) / 2, '#ffffff', 18, 1);
          this.effects.ring((x.x + y.x) / 2, (x.y + y.y) / 2, '#ffd23d');
          audio.playBlock();
        }
      }
    }
  }

  onProjectileHit(p, foe) {
    const blocked = foe.lastHit && foe.lastHit.blocked;
    const x = foe.x - Math.sign(p.vx) * 40;
    const y = foe.y - 130;
    if (blocked) {
      this.effects.burst(x, y, '#7ef0d4', 10, 0.7);
      audio.playBlock();
    } else {
      this.effects.burst(x, y, '#ff7a1a', 26, 1.3);
      this.effects.ring(x, y, '#ff5a2a');
      this.effects.damageNumber(x, y - 60, '13', '#ff8c1a');
      this.effects.addShake(9);
      audio.playSpecialHit();
    }
  }

  handleHits() {
    for (const [me, foe, lastKey] of [[this.a, this.b, 'lastHitA'], [this.b, this.a, 'lastHitB']]) {
      const hit = me.lastHit;
      if (!hit || hit.attackId === this[lastKey]) continue;
      this[lastKey] = hit.attackId;
      const x = foe.x - me.facing * 40;
      const y = foe.y - 130;
      if (hit.blocked) {
        this.effects.burst(x, y, '#9fe8ff', 8, 0.6);
        audio.playBlock();
      } else {
        this.effects.burst(x, y, '#ffd23d', hit.damage >= 10 ? 24 : 14, hit.damage >= 10 ? 1.2 : 0.9);
        this.effects.damageNumber(x, y - 60, String(hit.damage), '#ffffff');
        this.effects.addShake(hit.damage >= 10 ? 8 : 4);
        if (hit.damage >= 10) this.effects.addFlash(0.12);
        audio.playHit();
      }
    }
    // Swing sounds: a fresh attack whistles through the air.
    for (const f of [this.a, this.b]) {
      if (f.state === STATE.ATTACK && f.moveTime < 0.05 && f.attackId !== f.soundedId) {
        f.soundedId = f.attackId;
        if (f.move === 'special') audio.playSpecialCast();
        else if (f.move === 'heavy') audio.playWhoosh();
        else audio.playJab();
      }
    }
  }

  endRound(winner) {
    this.winner = winner;
    winner.roundsWon++;
    const loser = winner === this.a ? this.b : this.a;
    loser.state = STATE.KO;
    loser.stateTime = 0;
    winner.state = STATE.WIN;
    winner.stateTime = 0;
    this.phase = 'roundEnd';
    this.roundEndTimer = 2.6;
    this.timescale = 0.3;
    this.slowmoTimer = 0.9;
    this.effects.showBanner('K.O.!', winner.def.name + ' TAKES ROUND ' + this.round, '#ffd23d', 2.2);
    this.effects.addShake(12);
    this.effects.addFlash(0.2);
    audio.playKO();
    if (winner.roundsWon >= ROUNDS_TO_WIN) {
      this.matchWinner = winner;
      audio.playRoundWin();
    }
  }

  endRoundByTime() {
    if (this.a.hp === this.b.hp) {
      // A drawn round is replayed: nobody scores.
      this.effects.showBanner('DRAW', 'ROUND ' + this.round + ' REPLAYED', '#ffffff', 1.6);
      this.phase = 'roundEnd';
      this.roundEndTimer = 2.0;
      this.winner = null;
      return;
    }
    this.endRound(this.a.hp > this.b.hp ? this.a : this.b);
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    drawStage(ctx, this.time);
    ctx.save();
    this.effects.applyShake(ctx);
    // Fighter reflections on the wet stone: feet mirror just under the floor line.
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.translate(0, GROUND_Y + 8 + 0.45 * GROUND_Y);
    ctx.scale(1, -0.45);
    drawFighter(ctx, this.a, this.time);
    drawFighter(ctx, this.b, this.time);
    ctx.restore();
    drawFighter(ctx, this.a, this.time);
    drawFighter(ctx, this.b, this.time);
    for (const p of this.a.projectiles) drawProjectile(ctx, p, this.a.def);
    for (const p of this.b.projectiles) drawProjectile(ctx, p, this.b.def);
    this.effects.draw(ctx);
    ctx.restore();

    if (this.phase !== 'title') drawHUD(ctx, this);
    if (this.effects.banner) {
      drawBanner(ctx, this.effects.banner.text, this.effects.banner.sub, this.effects.banner.color);
    }
    if (this.phase === 'title') this.drawTitle(ctx);
    if (this.phase === 'matchEnd' && this.matchWinner) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 5, 20, 0.55)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
      drawBanner(ctx, this.matchWinner.def.name + ' WINS!', 'PRESS R OR CLICK FOR A REMATCH', '#ffd23d');
    }
    if (this.paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 5, 20, 0.6)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
      drawBanner(ctx, 'PAUSED', 'P TO RESUME  ·  M TO MUTE', '#ffffff');
    }
    ctx.restore();
  }

  drawTitle(ctx) {
    ctx.save();
    // A dim that is strong at the top (where the title sits) and fades out
    // toward the floor, so the two fighters stay vivid behind the menu.
    const dim = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    dim.addColorStop(0, 'rgba(12, 6, 24, 0.82)');
    dim.addColorStop(0.55, 'rgba(12, 6, 24, 0.55)');
    dim.addColorStop(1, 'rgba(12, 6, 24, 0.12)');
    ctx.fillStyle = dim;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('EMBER & TIDE', VIEW_W / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('S H R I N E   C L A S H', VIEW_W / 2, 208);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#e8d8ff';
    ctx.fillText('Two elemental duelists. One shrine. Best of three rounds.', VIEW_W / 2, 248);

    // Buttons.
    this.titleButtons = [
      { x: VIEW_W / 2 - 330, y: 300, w: 300, h: 64, label: '▶  VS CPU', vsCpu: true },
      { x: VIEW_W / 2 + 30, y: 300, w: 300, h: 64, label: '▶  2 PLAYERS', vsCpu: false },
    ];
    for (const btn of this.titleButtons) {
      ctx.fillStyle = '#ff5a2a';
      ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
      ctx.strokeStyle = '#ffd23d';
      ctx.lineWidth = 3;
      ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
    }
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('P1 — A/D move · W jump · S block · F jab · G heavy · H special', VIEW_W / 2, 412);
    ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ block · J jab · K heavy · L special', VIEW_W / 2, 440);
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('Build meter to unleash a special — or press any P2 key and a friend takes over from the CPU.', VIEW_W / 2, 478);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('ENTER starts · P pauses · M mutes · an original game, drawn and sounded in code', VIEW_W / 2, 516);
    ctx.restore();
  }
}

// Boot: the page owns one canvas and one game.
const canvas = document.getElementById('game');
if (canvas) {
  const game = new Game(canvas);
  game.start();
  window.__game = game;
}
