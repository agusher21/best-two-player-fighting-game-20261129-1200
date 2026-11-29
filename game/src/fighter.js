// Ember & Tide: Shrine Clash — the fighter.
// One job: a fighter's state machine, physics and attacks. Drawing lives in render.js.

import { ARENA_LEFT, ARENA_RIGHT, GROUND_Y, MAX_HP, MAX_METER, MOVES, PHYSICS, PROJECTILE } from './config.js';

export const STATE = {
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', CROUCH: 'crouch', BLOCK: 'block',
  ATTACK: 'attack', HIT: 'hit', KO: 'ko', WIN: 'win',
};

let projectileId = 0;

export class Fighter {
  constructor(def, side, x) {
    this.def = def;
    this.side = side; // -1 faces right (left fighter), +1 faces left
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = side === 0 ? 1 : -1;
    this.state = STATE.IDLE;
    this.stateTime = 0;
    this.hp = MAX_HP;
    this.meter = 0;
    this.roundsWon = 0;
    this.move = null; // active move key
    this.moveTime = 0;
    this.moveHasHit = false;
    this.onGround = true;
    this.blockStun = 0;
    this.hitStun = 0;
    this.walkPhase = 0;
    this.attackId = 0;
    this.projectiles = [];
    this.chipFlash = 0;
    this.hitstop = 0;
    this.wantBlock = false;
    this.age = 0;
    this.bufferedMove = null;
    this.bufferedAt = -10;
  }

  reset(x, keepMeter) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.state = STATE.IDLE;
    this.stateTime = 0;
    this.hp = MAX_HP;
    if (!keepMeter) this.meter = 0;
    this.move = null;
    this.moveHasHit = false;
    this.onGround = true;
    this.blockStun = 0;
    this.hitStun = 0;
    this.projectiles = [];
  }

  get busy() {
    return this.state === STATE.ATTACK || this.state === STATE.HIT || this.state === STATE.KO;
  }

  get blocking() {
    return this.state === STATE.BLOCK || (this.state === STATE.CROUCH && this.wantBlock);
  }

  startMove(key, inAir) {
    const move = MOVES[key];
    if (!move) return false;
    if (key === 'special' && this.meter < MAX_METER) return false;
    this.move = key;
    this.moveTime = 0;
    this.moveHasHit = false;
    this.state = STATE.ATTACK;
    this.stateTime = 0;
    this.attackId++;
    if (key === 'special') this.meter = 0;
    return true;
  }

  update(dt, input, foe) {
    this.stateTime += dt;
    this.age += dt;
    this.chipFlash = Math.max(0, this.chipFlash - dt);
    if (this.state === STATE.KO || this.state === STATE.WIN) {
      this.vx = 0;
      this.updateProjectiles(dt);
      return;
    }
    // Input buffer: a strike pressed mid-swing (or mid-hitstun) comes out
    // the moment the fighter is free again, if it is still fresh (< 0.2s).
    const pressedMove = input.special ? 'special'
      : input.heavy ? (input.crouch ? 'low' : 'heavy')
      : input.jab ? (input.crouch ? 'low' : 'jab') : null;
    if (pressedMove && (this.state === STATE.ATTACK || this.state === STATE.HIT)) {
      this.bufferedMove = pressedMove;
      this.bufferedAt = this.age;
    }
    if (this.hitStun > 0) {
      this.hitStun -= dt;
      this.x += this.vx * dt;
      this.vx *= 0.86;
      this.clampArena();
      if (this.hitStun <= 0 && this.state === STATE.HIT) {
        this.setState(STATE.IDLE);
        this.tryBuffered();
      }
      this.updateProjectiles(dt);
      return;
    }
    if (this.blockStun > 0) {
      this.blockStun -= dt;
      this.x += this.vx * dt;
      this.vx *= 0.8;
      this.clampArena();
      if (this.blockStun <= 0 && this.state === STATE.BLOCK) this.setState(STATE.IDLE);
      this.updateProjectiles(dt);
      return;
    }
    if (this.state === STATE.ATTACK) {
      this.updateAttack(dt, foe);
      this.updateProjectiles(dt);
      return;
    }

    // Facing: always turn toward the foe on the ground.
    if (this.onGround) this.facing = foe.x >= this.x ? 1 : -1;

    const wantLeft = input.left;
    const wantRight = input.right;
    const dir = (wantRight ? 1 : 0) - (wantLeft ? 1 : 0);

    if (!this.onGround) {
      this.state = STATE.JUMP;
      if ((input.jab || input.heavy) && !this.move) this.startMove('air', true);
      else if ((input.jab || input.heavy) && this.move) { this.bufferedMove = 'air'; this.bufferedAt = this.age; }
      this.vy += PHYSICS.gravity * dt;
      this.y += this.vy * dt;
      this.x += this.vx * dt;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
        this.vx = 0;
        this.setState(STATE.IDLE);
        this.tryBuffered();
      }
      this.clampArena();
      this.updateProjectiles(dt);
      return;
    }

    if (input.block) {
      this.setState(input.crouch ? STATE.CROUCH : STATE.BLOCK);
      this.wantBlock = true;
      this.vx = 0;
    } else if (input.jump) {
      this.vy = -880;
      this.onGround = false;
      this.vx = dir * PHYSICS.walkSpeed * 0.9;
      this.setState(STATE.JUMP);
      this.wantBlock = false;
    } else if (dir !== 0) {
      this.vx = dir * PHYSICS.walkSpeed;
      this.x += this.vx * dt;
      this.walkPhase += dt * 11;
      this.setState(STATE.WALK);
      this.wantBlock = false;
    } else {
      this.vx = 0;
      this.setState(input.crouch ? STATE.CROUCH : STATE.IDLE);
      this.wantBlock = false;
    }

    if (input.jab) this.startMove(input.crouch ? 'low' : 'jab', false);
    else if (input.heavy) this.startMove(input.crouch ? 'low' : 'heavy', false);
    else if (input.special) this.startMove('special', false);

    this.clampArena();
    this.updateProjectiles(dt);
  }

  updateAttack(dt, foe) {
    const move = MOVES[this.move];
    this.moveTime += dt;
    // An air attack keeps falling: gravity still applies mid-swing.
    if (!this.onGround) {
      this.vy += PHYSICS.gravity * dt;
      this.y += this.vy * dt;
      this.x += this.vx * dt;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
      }
    }
    const total = move.startup + move.active + move.recovery;
    // Lunge a little on heavy and special so the range reads.
    if (this.move === 'heavy' && this.moveTime < move.startup) this.x += this.facing * 55 * dt;
    if (this.move === 'special' && this.moveTime >= move.startup && !this.moveHasHit) {
      this.moveHasHit = true;
      this.spawnProjectile();
    }
    if (!this.moveHasHit && this.move !== 'special' && this.moveTime >= move.startup && this.moveTime <= move.startup + move.active) {
      this.tryHit(foe, move);
    }
    if (this.moveTime >= total) {
      this.move = null;
      this.setState(STATE.IDLE);
      this.tryBuffered();
    }
    this.clampArena();
  }

  tryBuffered() {
    if (!this.bufferedMove) return;
    const key = this.bufferedMove;
    this.bufferedMove = null;
    // No expiry here: the buffer is set only while the fighter is busy and
    // fires the instant they are free, so it is always fresh when it lands.
    this.startMove(key, false);
  }

  tryHit(foe, move) {
    if (foe.state === STATE.KO) return;
    const reach = move.reach;
    const gap = Math.abs(foe.x - this.x);
    const inFront = (foe.x - this.x) * this.facing > 0;
    const heightOk = Math.abs(foe.y - this.y) < 150;
    if (!inFront || gap > reach + PHYSICS.fighterHalfWidth || !heightOk) return;
    this.moveHasHit = true;
    foe.receiveHit(move, this.facing, this.attackId);
    this.onLandedHit(move);
  }

  onLandedHit(move) {
    this.meter = Math.min(MAX_METER, this.meter + 9);
    this.hitstop = move.hitstop;
  }

  receiveHit(move, fromFacing, attackId) {
    const blocked = this.blocking || this.state === STATE.BLOCK;
    if (blocked) {
      this.hp = Math.max(1, this.hp - 1); // chip: a block never kills
      this.meter = Math.min(MAX_METER, this.meter + 4);
      this.blockStun = 0.22;
      this.vx = fromFacing * 130;
      this.setState(STATE.BLOCK);
      this.lastHit = { blocked: true, damage: 1, attackId };
      return;
    }
    this.hp = Math.max(0, this.hp - move.damage);
    this.meter = Math.min(MAX_METER, this.meter + 6);
    this.hitStun = move.damage >= 10 ? 0.34 : 0.22;
    this.vx = fromFacing * move.push;
    this.chipFlash = 0.18;
    this.setState(this.hp <= 0 ? STATE.KO : STATE.HIT);
    this.stateTime = 0;
    this.lastHit = { blocked: false, damage: move.damage, attackId };
    if (this.hp <= 0) this.vx = fromFacing * 320;
  }

  spawnProjectile() {
    projectileId++;
    this.projectiles.push({
      id: projectileId,
      x: this.x + this.facing * 60,
      y: this.y - 130,
      vx: this.facing * PROJECTILE.speed,
      radius: PROJECTILE.radius,
      life: PROJECTILE.life,
      owner: this.def.id,
    });
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.life -= dt;
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 && p.x > -80 && p.x < 1360);
  }

  setState(s) {
    if (this.state !== s) {
      this.state = s;
      this.stateTime = 0;
    }
  }

  clampArena() {
    this.x = Math.max(ARENA_LEFT + PHYSICS.fighterHalfWidth, Math.min(ARENA_RIGHT - PHYSICS.fighterHalfWidth, this.x));
  }
}
