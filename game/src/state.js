/**
 * Deterministic PRNG and complete run state container for When the Mountain Calls.
 * Tracks seed, phase ('ascent' | 'return' | 'ended'), quest & true clue verification,
 * adventurer vitals, gear inventory, pass region grids, and tactical log history.
 */

export const MAP_COLS = 28;
export const MAP_ROWS = 11;

export const PHASE_ASCENT = 'ascent';
export const PHASE_RETURN = 'return';
export const PHASE_ENDED = 'ended';

export const OUTCOME_VICTORY = 'victory';
export const OUTCOME_FALLEN = 'fallen';

/** Mulberry32 deterministic 32-bit PRNG for seeded pass generation and encounter rolls. */
export function createRng(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)];
    },
  };
}

/** Create fresh initial run state for a given numeric seed. */
export function createInitialState(seed) {
  const normalizedSeed = ((Number(seed) % 9999) + 9999) % 9999 || 7419;
  return {
    seed: normalizedSeed,
    rng: createRng(normalizedSeed),
    turn: 0,
    phase: PHASE_ASCENT,
    outcome: null,
    outcomeTitle: '',
    outcomeCause: '',
    regionIndex: 0, // 0..8 representing Regions 1..9
    highestRegion: 0,
    player: {
      x: 2,
      y: 5,
      hp: 16,
      maxHp: 16,
      warmth: 14,
      maxWarmth: 14,
      stamina: 10,
      maxStamina: 10,
    },
    quest: null,
    clueVerified: false,
    gear: {},
    gearLog: [],
    alertness: 0, // Mountain echo level affecting Return Descent hazards
    encountersResolved: 0,
    tacticalChoices: [],
    activeEncounter: null,
    regions: [],
    logs: [],
  };
}

/** Append a high-signal entry to the adventurer's field log (capped for clean HUD display). */
export function pushLog(state, text, tone = 'info') {
  state.logs.unshift({ turn: state.turn, text, tone });
  if (state.logs.length > 24) state.logs.length = 24;
}

/** Clamp a numeric stat cleanly between 0 and max. */
export function adjustStat(state, key, delta) {
  const maxKey = `max${key[0].toUpperCase()}${key.slice(1)}`;
  const maxVal = state.player[maxKey] ?? 99;
  state.player[key] = Math.max(0, Math.min(maxVal, state.player[key] + delta));
  return state.player[key];
}
