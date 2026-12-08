// config.js — every constant that shapes Nusantara Derby lives here:
// the world size, the pitch geometry, the two teams and the match rules.

export const WORLD = { width: 1280, height: 800 };

// The pitch is drawn inside the stands; all play happens in these bounds.
export const PITCH = {
  left: 150,
  top: 110,
  right: 1130,
  bottom: 700,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get midX() { return (this.left + this.right) / 2; },
  get midY() { return (this.top + this.bottom) / 2; },
};

export const GOAL = {
  mouth: 150,        // height of the opening in the goal line
  depth: 26,         // how far the net box sticks out behind the line
  postRadius: 5,
};

export const MATCH = {
  durationSeconds: 120,   // one two-minute match, clock counts down
  goalCelebrationSeconds: 2.6,
  kickoffCountdownSeconds: 1.2,
  playersPerTeam: 5,      // a goalkeeper and four outfielders
};

export const PHYSICS = {
  ballFriction: 0.55,     // fraction of ball speed kept after one second
  ballRadius: 9,
  playerRadius: 13,
  walkSpeed: 225,
  sprintSpeed: 315,
  aiSpeed: 205,
  keeperSpeed: 260,
  shotMaxSpeed: 760,
  passSpeed: 520,
  tackleRange: 21,
};

// Team definitions: names, kit colours and which goal each side attacks.
// side +1 attacks the right-hand goal, side -1 attacks the left-hand goal.
export const TEAMS = [
  {
    id: 'garuda',
    name: 'GARUDA RED',
    short: 'GAR',
    side: 1,
    shirt: '#d7263d',
    shorts: '#ffffff',
    socks: '#d7263d',
    keeperShirt: '#f4b41a',
    skin: ['#8d5524', '#a9713a', '#c68642', '#6f451d', '#e0ac69'],
  },
  {
    id: 'nusa',
    name: 'NUSA BLUE',
    short: 'NUS',
    side: -1,
    shirt: '#1d6fd1',
    shorts: '#10243e',
    socks: '#1d6fd1',
    keeperShirt: '#23b06b',
    skin: ['#c68642', '#8d5524', '#e0ac69', '#a9713a', '#6f451d'],
  },
];

// Formation spots as fractions of the pitch (x from own goal, y across),
// one per outfielder, mirrored for the team defending the right goal.
export const FORMATION = [
  { x: 0.30, y: 0.50 },  // centre forward, takes the kickoff spot
  { x: 0.20, y: 0.24 },  // left winger
  { x: 0.20, y: 0.76 },  // right winger
  { x: 0.10, y: 0.50 },  // holding midfielder
];
