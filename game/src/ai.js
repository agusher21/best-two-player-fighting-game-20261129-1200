// Ember & Tide: Shrine Clash — the CPU opponent.
// One job: decide what the second fighter does when no human is on its keys.
// A simple readable brain: close in, strike in range, block sometimes, jump
// rarely, and spend a full meter on a special. It re-decides every 0.12s so
// it feels like a sparring partner, not a script.

import { MAX_METER } from './config.js';

export class CpuBrain {
  constructor() {
    this.decision = { left: false, right: false, jump: false, block: false, crouch: false, jab: false, heavy: false, special: false };
    this.timer = 0;
    this.aggression = 0.55;
  }

  // `input` is the object the game loop reads; the brain rewrites it each frame.
  control(me, foe, dt, input) {
    this.timer -= dt;
    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x;
    const out = this.decision;

    if (this.timer <= 0) {
      this.timer = 0.12 + Math.random() * 0.1;
      out.left = false;
      out.right = false;
      out.jump = false;
      out.block = false;
      out.crouch = false;
      out.jab = false;
      out.heavy = false;
      out.special = false;

      if (me.state === 'ko' || me.state === 'win') return input;
      if (foe.state === 'attack' && dist < 190 && Math.random() < 0.45) {
        // Read the incoming swing: block it.
        out.block = true;
        return input;
      }
      if (me.meter >= MAX_METER && dist > 200 && Math.random() < 0.7) {
        out.special = true;
        return input;
      }
      if (dist > 150) {
        // Close the gap, sometimes with a hop.
        if (toward) out.right = true;
        else out.left = true;
        if (Math.random() < 0.12) out.jump = true;
      } else if (dist > 95) {
        if (toward) out.right = true;
        else out.left = true;
        if (Math.random() < this.aggression * 0.5) out.jab = true;
      } else {
        // In range: mix jabs and heavies, duck sometimes.
        const roll = Math.random();
        if (roll < 0.42) out.jab = true;
        else if (roll < 0.62) out.heavy = true;
        else if (roll < 0.72) { out.crouch = true; out.jab = true; }
        else if (roll < 0.8) out.block = true;
        else if (roll < 0.86) out.jump = true;
      }
      // Back off a little after taking a beating.
      if (me.hp < 30 && Math.random() < 0.3) {
        out.left = toward;
        out.right = !toward;
        out.block = true;
      }
    }

    input.left = out.left;
    input.right = out.right;
    input.jump = out.jump;
    input.block = out.block;
    input.crouch = out.crouch;
    input.jab = out.jab;
    input.heavy = out.heavy;
    input.special = out.special;
    return input;
  }
}
