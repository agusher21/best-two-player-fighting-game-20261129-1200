// Ember & Tide: Shrine Clash — tuning, colours and controls.
// One job: every number the rest of the game reads, in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 604;
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = VIEW_W - 70;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;

export const PHYSICS = {
  walkSpeed: 265,
  jumpVelocity: -880,
  gravity: 2500,
  fighterHalfWidth: 34,
  fighterHeight: 205,
  pushbackOnHit: 170,
  cornerPush: 40,
};

export const CONTROLS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', jab: 'KeyF', heavy: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', jab: 'KeyJ', heavy: 'KeyK', special: 'KeyL' },
};

// Moves: startup / active / recovery in seconds, reach in px, damage, hitstop, push.
export const MOVES = {
  jab:    { startup: 0.09, active: 0.07, recovery: 0.16, reach: 96,  damage: 5,  hitstop: 0.06, push: 70,  height: 0.55 },
  heavy:  { startup: 0.20, active: 0.10, recovery: 0.30, reach: 132, damage: 10, hitstop: 0.11, push: 180, height: 0.55 },
  low:     { startup: 0.12, active: 0.08, recovery: 0.22, reach: 118, damage: 7,  hitstop: 0.08, push: 120, height: 0.25 },
  air:     { startup: 0.06, active: 0.14, recovery: 0.10, reach: 100, damage: 7,  hitstop: 0.08, push: 140, height: 0.50 },
  special: { startup: 0.24, active: 0.05, recovery: 0.34, reach: 90,  damage: 13, hitstop: 0.14, push: 260, height: 0.55 },
};

export const PROJECTILE = { speed: 560, radius: 26, damage: 13, life: 2.2 };

export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'Flame of the Shrine',
    skin: '#f2b28c',
    cloth: '#ff5a2a',
    clothDark: '#b3271e',
    trim: '#ffc23d',
    glow: '#ff7a1a',
    hair: '#ff8c1a',
    pants: '#3a2a2e',
    accent: '#ffd23d',
  },
  tide: {
    id: 'tide',
    name: 'TIDE',
    title: 'Voice of the Deep',
    skin: '#9fd8e8',
    cloth: '#1f9fd8',
    clothDark: '#0d5f8a',
    trim: '#7ef0d4',
    glow: '#2fd4ff',
    hair: '#2fd4ff',
    pants: '#1d2f3d',
    accent: '#7ef0d4',
  },
};

export const STAGE = {
  skyTop: '#2b1a4d',
  skyMid: '#7a2d5e',
  skyLow: '#e86a3a',
  sunColor: '#ffd9a0',
  moonColor: '#eaf6ff',
  volcano: '#241430',
  volcanoGlow: '#ff6a2a',
  sea: '#123a5e',
  seaLight: '#2f7fb8',
  stone: '#4a3f55',
  stoneDark: '#332a3d',
  stoneLight: '#6b5a78',
  pillar: '#8a4a3a',
  floorLine: '#241d2e',
};
