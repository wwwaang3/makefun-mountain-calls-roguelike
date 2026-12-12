/**
 * Turn-by-turn roguelike movement, gear-gated hazard resolution, True Clue discovery,
 * Summit Vault quest completion, rest/camp action, and death/victory end conditions.
 */

import {
  MAP_COLS,
  MAP_ROWS,
  OUTCOME_FALLEN,
  OUTCOME_VICTORY,
  PHASE_ENDED,
  PHASE_RETURN,
  adjustStat,
  pushLog,
} from './state.js';
import { GEAR_CATALOG, grantGear, hasGear, spendGear } from './gear.js';
import { transformPassForReturn } from './returnPass.js';
import { sfx } from './audio.js';

/** Check if HP or Warmth has reached 0 and finalize the run outcome. */
export function checkRunEnd(state, lastHazard) {
  if (state.phase === PHASE_ENDED) return true;
  const region = state.regions[state.regionIndex];
  if (state.player.hp <= 0) {
    state.phase = PHASE_ENDED;
    state.outcome = OUTCOME_FALLEN;
    state.outcomeTitle = state.quest?.settled
      ? 'FALLEN IN THE WHITEOUT — RETURN DESCENT'
      : 'FALLEN ON THE ASCENT';
    state.outcomeCause = `${lastHazard || 'Succumbed to alpine wounds'} in Region ${region.id}/9 (${region.name}).`;
    sfx.hurt();
    return true;
  }
  if (state.player.warmth <= 0) {
    state.phase = PHASE_ENDED;
    state.outcome = OUTCOME_FALLEN;
    state.outcomeTitle = state.quest?.settled
      ? 'FROZEN ON THE DESCENT'
      : 'FROZEN IN THE MOUNTAIN GALE';
    state.outcomeCause = `Lost all body warmth in ${region.name} (${region.id}/9) during ${region.weather}.`;
    sfx.hurt();
    return true;
  }
  return false;
}

/** Advance one world turn and apply passive mountain cold tick. */
function tickCold(state) {
  state.turn += 1;
  const hasCloak = hasGear(state, 'cloak');
  const interval = state.phase === PHASE_RETURN ? (hasCloak ? 19 : 13) : (hasCloak ? 26 : 18);
  if (state.turn > 0 && state.turn % interval === 0) {
    adjustStat(state, 'warmth', -1);
  }
}

/** Rest in place (`E` key) to recover Stamina (+2) at a small Warmth cost (-1 unless near * or +). */
export function restTurn(state) {
  if (state.phase === PHASE_ENDED || state.activeEncounter) return false;
  const region = state.regions[state.regionIndex];
  const tile = region.grid[state.player.y][state.player.x];
  state.turn += 1;
  adjustStat(state, 'stamina', 2);
  if (tile === '*' || tile === '+') {
    adjustStat(state, 'warmth', 2);
    adjustStat(state, 'hp', 1);
    pushLog(state, `Warmed beside ${tile === '*' ? 'brazier (*)' : 'ash vent (+)'} (+1 HP, +2 Warmth, +2 Stamina).`, 'good');
  } else {
    adjustStat(state, 'warmth', -1);
    pushLog(state, 'Caught breath against the wind (+2 Stamina, -1 Warmth).', 'info');
  }
  checkRunEnd(state, 'Exposure while resting');
  return true;
}

/** Attempt one keyboard step `(dx, dy)` for `@`. */
export function stepMove(state, dx, dy) {
  if (state.phase === PHASE_ENDED || state.activeEncounter) return false;
  const region = state.regions[state.regionIndex];
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;

  if (nx < 0 || nx >= MAP_COLS || ny < 0 || ny >= MAP_ROWS) return false;
  const tile = region.grid[ny][nx];

  if (tile === '#' || tile === 'T') {
    pushLog(state, tile === 'T' ? 'Dense alpine pine (T) blocks the wind.' : 'Sheer stone cliff (#) blocks the trail.', 'info');
    return false;
  }
  if (tile === 'v') {
    pushLog(state, 'Bottomless chasm (v)! Look for a Rope (=) or Belay Drop (%).', 'warn');
    return false;
  }

  // Ordinary encounter tile triggers tactical encounter panel before moving onto tile
  if (tile === 'E') {
    const enc = region.encounters.find((e) => !e.resolved && e.x === nx && e.y === ny)
      ?? region.encounters.find((e) => !e.resolved);
    if (enc) {
      state.activeEncounter = enc;
      sfx.encounter();
      pushLog(state, `Encountered ${enc.name}! Choose tactic [1], [2], or [3].`, 'warn');
      return true;
    }
  }

  // Region transitions
  if (tile === '<') {
    if (state.regionIndex === 0) {
      if (state.phase === PHASE_RETURN && state.quest.settled) {
        state.player.x = nx;
        state.player.y = ny;
        state.phase = PHASE_ENDED;
        state.outcome = OUTCOME_VICTORY;
        state.outcomeTitle = 'EXPEDITION VICTORY — MOUNTAIN CONQUERED';
        state.outcomeCause = `${state.quest.verb} and survived the altered Return Descent to Trailhead 1/9!`;
        sfx.victory();
        pushLog(state, 'Reached Trailhead Refuge alive! Quest settled.', 'good');
        return true;
      }
      pushLog(state, 'Trailhead Gate (<): Ascend east (>) to settle the mountain quest first.', 'info');
      return false;
    }
    state.regionIndex -= 1;
    state.player.x = MAP_COLS - 3;
    state.player.y = 5;
    tickCold(state);
    sfx.step();
    const prevReg = state.regions[state.regionIndex];
    pushLog(state, `Descended to Region ${prevReg.id}/9: ${prevReg.name} (${prevReg.weather}).`, state.phase === PHASE_RETURN ? 'warn' : 'info');
    checkRunEnd(state, 'Alpine exposure');
    return true;
  }

  if (tile === '>') {
    if (state.regionIndex < 8) {
      state.regionIndex += 1;
      state.highestRegion = Math.max(state.highestRegion, state.regionIndex);
      state.player.x = 2;
      state.player.y = 5;
      const nextReg = state.regions[state.regionIndex];
      nextReg.visited = true;
      tickCold(state);
      sfx.step();
      pushLog(state, `Entered Region ${nextReg.id}/9: ${nextReg.name} (${nextReg.alt}).`, 'info');
      checkRunEnd(state, 'Alpine exposure');
      return true;
    }
    return false;
  }

  // Commit movement onto walkable/hazard tile
  state.player.x = nx;
  state.player.y = ny;
  tickCold(state);
  sfx.step();

  let hazardLabel = 'Mountain hazard';

  if (tile === '&' && !region.cacheCollected) {
    region.cacheCollected = true;
    region.grid[ny][nx] = '.';
    const granted = grantGear(state, region.cacheGear);
    const gearName = GEAR_CATALOG[region.cacheGear]?.name ?? region.cacheGear;
    if (granted) {
      pushLog(state, `Cache (&): Claimed ${gearName}!`, 'good');
    } else {
      grantGear(state, 'piton', 1);
      adjustStat(state, 'hp', 2);
      pushLog(state, 'Cache (&): Found spare Iron Piton (+1) & dry rations (+2 HP).', 'good');
    }
    sfx.gear();
  } else if (tile === '!' && !region.clueCollected) {
    region.clueCollected = true;
    region.grid[ny][nx] = '.';
    state.clueVerified = true;
    adjustStat(state, 'warmth', 1);
    sfx.clue();
    pushLog(state, 'Cairn (!): True Clue verified! Vault weakness & return risk revealed (+1 Warmth).', 'good');
  } else if (tile === '~') {
    hazardLabel = 'Glazed ice fall';
    if (!hasGear(state, 'crampons')) {
      adjustStat(state, 'hp', -2);
      adjustStat(state, 'stamina', -1);
      sfx.hurt();
      pushLog(state, 'Slipped on glazed ice (~) without Steel Crampons (-2 HP, -1 Stamina)!', 'danger');
    }
  } else if (tile === '^') {
    hazardLabel = 'Steep scree exhaustion';
    if (!hasGear(state, 'crampons')) {
      adjustStat(state, 'stamina', -2);
      pushLog(state, 'Loose scree (^) slows footing without Crampons (-2 Stamina).', 'warn');
    }
  } else if (tile === '%') {
    hazardLabel = 'Collapsed belay fall';
    if (hasGear(state, 'piton')) {
      spendGear(state, 'piton', 1);
      region.grid[ny][nx] = '=';
      sfx.gear();
      pushLog(state, 'Drove Iron Piton into belay drop (%), rigging a permanent Rope (=)!', 'good');
    } else {
      adjustStat(state, 'hp', -4);
      adjustStat(state, 'stamina', -2);
      sfx.hurt();
      pushLog(state, 'No Iron Piton! Free-climbed belay drop (%) (-4 HP, -2 Stamina)!', 'danger');
    }
  } else if (tile === ';') {
    hazardLabel = 'Whiteout chill';
    if (!hasGear(state, 'cloak')) {
      adjustStat(state, 'warmth', -2);
      pushLog(state, 'Whiteout gale (;) bites through jacket (-2 Warmth).', 'warn');
    }
  } else if (tile === '*' && !region.brazierUsed) {
    region.brazierUsed = true;
    adjustStat(state, 'warmth', 3);
    adjustStat(state, 'stamina', 2);
    sfx.clue();
    pushLog(state, 'Warmed by lit brazier (*) (+3 Warmth, +2 Stamina).', 'good');
  } else if (tile === '+' && !region.ventUsed) {
    region.ventUsed = true;
    adjustStat(state, 'warmth', 2);
    pushLog(state, 'Ash fumarole (+) eases the frost (+2 Warmth).', 'good');
  } else if (tile === 'Ω' && !state.quest.settled) {
    hazardLabel = 'Summit Vault guardian';
    const matchGear = state.quest.preferredGear.find((g) => hasGear(state, g));
    if (matchGear) {
      spendGear(state, matchGear, 1);
      adjustStat(state, 'warmth', 2);
      pushLog(state, `Used ${GEAR_CATALOG[matchGear].name} per True Clue: ${state.quest.verb}!`, 'good');
    } else {
      adjustStat(state, 'hp', -3);
      adjustStat(state, 'stamina', -2);
      sfx.hurt();
      pushLog(state, `Forced Summit Vault without True Clue gear (-3 HP): ${state.quest.verb}!`, 'warn');
    }
    region.grid[ny][nx] = '.';
    if (!checkRunEnd(state, hazardLabel)) {
      sfx.collapse();
      transformPassForReturn(state);
    }
  }

  checkRunEnd(state, hazardLabel);
  return true;
}
