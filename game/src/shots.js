// Ember & Tide: Shrine Clash — staged screenshots.
// One job: put the game into a fixed, readable scene for `?shot=...`, so the
// screenshots are real renders of the game's own code, not composites.
// Every shot seeds the RNG, so the same shot always looks the same.

import { GROUND_Y, MAX_HP, MAX_METER, VIEW_W } from './config.js';
import { STATE } from './fighter.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function stageFight(game, rng) {
  const { a, b } = game;
  a.x = 470 + rng() * 40;
  b.x = 810 - rng() * 40;
  a.y = GROUND_Y;
  b.y = GROUND_Y;
  a.facing = 1;
  b.facing = -1;
  a.hp = 62;
  b.hp = 58;
  a.meter = 64;
  b.meter = 82;
  a.roundsWon = 1;
  b.roundsWon = 0;
}

export function applyShot(game, name, seed) {
  const rng = mulberry32(seed || 1);
  const { a, b, effects } = game;
  game.phase = 'fight';
  game.timer = 47;
  game.round = 2;
  game.bannerText = null;
  if (name === 'title') {
    game.phase = 'title';
    stageFight(game, rng);
    a.hp = MAX_HP;
    b.hp = MAX_HP;
    a.meter = 40;
    b.meter = 40;
    a.roundsWon = 0;
    b.roundsWon = 0;
    return;
  }
  if (name === 'fight') {
    stageFight(game, rng);
    // Ember mid-jab, Tide reeling from the hit: sparks in the air.
    a.state = STATE.ATTACK;
    a.move = 'jab';
    a.moveTime = 0.1;
    a.stateTime = 0.1;
    b.state = STATE.HIT;
    b.hitStun = 0.3;
    b.stateTime = 0.05;
    effects.burst(b.x - 40, b.y - 130, '#ffd23d', 22, 1);
    effects.burst(b.x - 40, b.y - 130, '#ff5a2a', 10, 0.8);
    effects.damageNumber(b.x - 20, b.y - 220, '5', '#ffd23d');
    effects.addShake(4);
    return;
  }
  if (name === 'special') {
    stageFight(game, rng);
    a.x = 430;
    b.x = 830;
    a.meter = MAX_METER;
    b.meter = MAX_METER;
    // Ember unleashes the fireball; Tide braces behind a block shield.
    a.state = STATE.ATTACK;
    a.move = 'special';
    a.moveTime = 0.26;
    a.stateTime = 0.26;
    a.moveHasHit = true;
    a.projectiles.push({
      id: 9001, x: 620, y: GROUND_Y - 130, vx: 560, radius: 26, life: 2.2, owner: 'ember',
    });
    b.state = STATE.BLOCK;
    b.stateTime = 0.2;
    b.wantBlock = true;
    effects.burst(620, GROUND_Y - 130, '#ff7a1a', 8, 0.6);
    return;
  }
  if (name === 'ko') {
    stageFight(game, rng);
    game.round = 3;
    a.x = 560;
    b.x = 820;
    a.hp = 34;
    b.hp = 0;
    a.meter = 20;
    b.meter = 55;
    a.roundsWon = 1;
    b.roundsWon = 1;
    a.state = STATE.WIN;
    a.stateTime = 0.6;
    b.state = STATE.KO;
    b.stateTime = 0.6;
    game.phase = 'roundEnd';
    game.roundEndTimer = 2.4;
    game.winner = a;
    effects.burst(b.x - 60, b.y - 60, '#7ef0d4', 16, 1);
    effects.showBanner('K.O.!', 'EMBER TAKES ROUND 3', '#ffd23d', 99);
    return;
  }
  // Unknown shot: a plain mid-fight.
  stageFight(game, rng);
}
