// Brineboost Bay: shared constants, racer roster and item catalogue.
// An original saltflat-lagoon kart sprint: eight little karts, three laps,
// soda-fizz boosts, soap slicks and paper planes over a teal bay.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const RACER_COUNT = 8;

export const RACERS = [
  { name: 'YOU · Pip', short: 'PIP', body: '#ffcf3f', trim: '#173f5f', helmet: '#ff5d47', skill: 1.0 },
  { name: 'Mara Vane', short: 'MAR', body: '#ff5d47', trim: '#fff3e0', helmet: '#173f5f', skill: 0.985 },
  { name: 'Tobin Reef', short: 'TOB', body: '#2ec4b6', trim: '#07333d', helmet: '#ffcf3f', skill: 0.975 },
  { name: 'Juno Pell', short: 'JUN', body: '#7b61c9', trim: '#ffe9f4', helmet: '#2ec4b6', skill: 0.965 },
  { name: 'Caspian Lo', short: 'CAS', body: '#3f8cff', trim: '#ffffff', helmet: '#ff8fab', skill: 0.955 },
  { name: 'Fern Okafor', short: 'FER', body: '#58b368', trim: '#fff8d6', helmet: '#7b3f2a', skill: 0.945 },
  { name: 'Sable Quinn', short: 'SAB', body: '#2b2d42', trim: '#ffcf3f', helmet: '#edf2f4', skill: 0.935 },
  { name: 'Ivo Marlin', short: 'IVO', body: '#ff8fab', trim: '#5f0f40', helmet: '#ffffff', skill: 0.925 },
];

export const ITEMS = {
  fizz:   { label: 'SODA FIZZ',  icon: 'FIZZ',  color: '#ffd23f', blurb: 'A shaken soda boost. Hold on.' },
  bubble: { label: 'BUBBLE GUARD', icon: 'BUBL', color: '#7fe7dc', blurb: 'One hit pops the bubble, not you.' },
  soap:   { label: 'SOAP SLICK', icon: 'SOAP',  color: '#cdb4f6', blurb: 'Dropped behind you. Very slippery.' },
  plane:  { label: 'PAPER PLANE', icon: 'PLANE', color: '#ffffff', blurb: 'Homes in on the kart ahead.' },
  magnet: { label: 'COIN MAGNET', icon: 'MAGNET', color: '#ff9f1c', blurb: 'Coins leap to you; each one nudges speed.' },
  anchor: { label: 'POCKET ANCHOR', icon: 'ANCHOR', color: '#90a4ae', blurb: 'A heavy surprise for the leader.' },
};

export const PALETTE = {
  deepWater: '#07333d', water: '#0e6e7e', shallow: '#35b5a8',
  sand: '#f2d492', sandDark: '#e0b96f', grass: '#5fae67', grassDark: '#478a52',
  asphalt: '#39424e', asphaltLight: '#46525f', kerbRed: '#e64545', kerbWhite: '#fff6ea',
  ink: '#10222b', cream: '#fff6ea', gold: '#ffcf3f', coral: '#ff5d47',
};

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) { return a + (b - a) * t; }

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

// Small deterministic generator so decorations and staged screenshots
// land in the same place on every run with the same seed.
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, '0')}`;
}
