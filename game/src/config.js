// config.js — every fixed number of Senja Kickoff in one place: the canvas, the pitch
// rectangle the whole game is played inside, the two teams' kits and names, and the
// match length. Nothing else in the game hard-codes a dimension.

export const VIEW = { width: 1280, height: 720 };

// The pitch is drawn inside this rectangle; goals sit on its left and right edges.
export const PITCH = {
  x: 70,
  y: 122,
  width: 1140,
  height: 552,
};
PITCH.right = PITCH.x + PITCH.width;
PITCH.bottom = PITCH.y + PITCH.height;
PITCH.cx = PITCH.x + PITCH.width / 2;
PITCH.cy = PITCH.y + PITCH.height / 2;

// The goal mouth is this tall, centred on each short edge.
export const GOAL_WIDTH = 128;
export const GOAL_DEPTH = 26;

// One match lasts this many real seconds; the stadium clock shows it stretched
// over a full 90 minutes.
export const MATCH_SECONDS = 180;
export const DISPLAY_MINUTES = 90;

// The two clubs are invented for this game. SENJA (sunset orange) attacks the
// right-hand goal, ARUS (river teal) attacks the left-hand one.
export const TEAMS = [
  {
    id: 'senja',
    name: 'SENJA',
    fullName: 'Senja FC',
    shirt: '#f2762e',
    shirtDark: '#c85a1d',
    shorts: '#26221f',
    socks: '#f2762e',
    skin: ['#f2c79b', '#c68850', '#8a5a33', '#6e4525'],
    attacks: 1, // +1: towards the right goal
  },
  {
    id: 'arus',
    name: 'ARUS',
    fullName: 'Arus United',
    shirt: '#1fa8a0',
    shirtDark: '#147a74',
    shorts: '#f2efe9',
    socks: '#1fa8a0',
    skin: ['#f2c79b', '#c68850', '#8a5a33', '#6e4525'],
    attacks: -1, // -1: towards the left goal
  },
];

// Formation spots as fractions of the pitch, from a team's own goal (0) to the
// far goal (1): goalkeeper, two defenders, two midfielders... five a side here is
// keeper, defender, two midfielders and a forward.
export const FORMATION = [
  { role: 'GK', fx: 0.045, fy: 0.50 },
  { role: 'DF', fx: 0.24, fy: 0.50 },
  { role: 'MF', fx: 0.42, fy: 0.28 },
  { role: 'MF', fx: 0.42, fy: 0.72 },
  { role: 'FW', fx: 0.62, fy: 0.50 },
];

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 7;
