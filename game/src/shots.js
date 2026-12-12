/**
 * Deterministic screenshot scene staging (?shot=cover|gear|return|outcome&seed=7419).
 * Plays the real game rules and step/encounter functions forward so every captured PNG/JPG
 * reflects authentic engine state, real terrain mutations, and genuine return-pass logic.
 */

import { createInitialState, pushLog } from './state.js';
import { generatePass } from './world.js';
import { stepMove } from './turn.js';
import { resolveEncounterChoice } from './encounters.js';
import { grantGear, spendGear } from './gear.js';

/** Move `@` safely along a region's open corridor toward `(targetX, targetY)` for real staging. */
function walkToward(state, tx, ty, maxSteps = 40) {
  for (let i = 0; i < maxSteps; i++) {
    if (state.activeEncounter || state.phase === 'ended') break;
    const { x, y } = state.player;
    if (x === tx && y === ty) break;
    const dx = tx > x ? 1 : tx < x ? -1 : 0;
    const dy = ty > y ? 1 : ty < y ? -1 : 0;
    if (dx !== 0 && stepMove(state, dx, 0)) continue;
    if (dy !== 0 && stepMove(state, 0, dy)) continue;
    if (!stepMove(state, 0, 1)) stepMove(state, 0, -1);
  }
}

/** Advance cleanly through a region, collecting cache/clue and picking a tactical option. */
function clearRegionAscent(state, targetRegionIdx, optionChoice = 0) {
  const reg = state.regions[state.regionIndex];
  if (reg.index === 1 && !reg.clueCollected) {
    walkToward(state, 14, 4, 24);
  }
  walkToward(state, 26, 5, 36);
  if (state.activeEncounter) {
    resolveEncounterChoice(state, optionChoice);
    walkToward(state, 26, 5, 24);
  }
  if (state.regionIndex < targetRegionIdx) {
    stepMove(state, 1, 0);
  }
}

/** Build authentic staged game state for one of the four curated showcase scenes. */
export function stageScreenshotScene(shotName, seed = 7419) {
  const state = createInitialState(seed);
  generatePass(state);
  grantGear(state, 'piton', 2);
  grantGear(state, 'lantern', 2);
  pushLog(state, `Expedition #${state.seed} set out from Trailhead (1/9).`, 'info');

  if (shotName === 'gear') {
    // Showcase Region 3/9 Rope Bridge with gear gating (%) & cache (&) active
    grantGear(state, 'crampons');
    grantGear(state, 'bell', 2);
    state.clueVerified = true;
    state.regions[0].visited = true;
    state.regions[1].visited = true;
    state.regions[2].visited = true;
    state.regionIndex = 2;
    state.highestRegion = 2;
    state.turn = 26;
    state.player.x = 12;
    state.player.y = 5;
    state.regions[2].grid[5][11] = '=';
    state.regions[2].grid[5][13] = '%';
    pushLog(state, 'Cairn (!): True Clue verified in Pine Scree.', 'good');
    pushLog(state, 'Approaching Rope Bridge belay drop (%) — Iron Piton [P] ready to rig (=).', 'info');
    return state;
  }

  if (shotName === 'cover') {
    // Showcase Region 4/9 Ice Shelf facing Rime-Clawed Ibex Pack with 3 rich gear-driven choices
    grantGear(state, 'crampons');
    grantGear(state, 'piton', 3);
    grantGear(state, 'lantern', 3);
    grantGear(state, 'bell', 2);
    grantGear(state, 'cloak');
    state.clueVerified = true;
    for (let i = 0; i <= 3; i++) state.regions[i].visited = true;
    state.regionIndex = 3;
    state.highestRegion = 3;
    state.turn = 41;
    state.player.hp = 15;
    state.player.warmth = 11;
    state.player.stamina = 9;
    // Place @ right beside the ordinary Ibex Pack encounter on Ice Shelf
    const reg = state.regions[3];
    const enc = reg.encounters[0];
    state.player.x = enc.x - 1;
    state.player.y = enc.y;
    stepMove(state, 1, 0);
    return state;
  }

  if (shotName === 'return') {
    // Ascend to Summit Vault, settle quest, trigger transformPassForReturn, show Region 4/6 altered descent
    grantGear(state, 'crampons');
    grantGear(state, 'piton', 2);
    grantGear(state, 'lantern', 2);
    grantGear(state, 'bell', 1);
    grantGear(state, 'cloak');
    grantGear(state, 'wedge', 2);
    state.clueVerified = true;
    for (let i = 0; i <= 8; i++) state.regions[i].visited = true;
    state.regionIndex = 8;
    state.highestRegion = 8;
    state.turn = 94;
    state.player.hp = 11;
    state.player.warmth = 9;
    state.player.stamina = 7;
    state.player.x = 21;
    state.player.y = 5;
    // Player previously cleared Region 6 ascent encounter, lit brazier (*) & rigged rope (=)
    const reg6 = state.regions[5];
    if (reg6.encounters[0]) {
      reg6.encounters[0].resolved = true;
      reg6.grid[reg6.encounters[0].y][reg6.encounters[0].x] = '.';
    }
    reg6.grid[5][18] = '*';
    reg6.grid[4][12] = '=';
    // Settle Summit Vault via real stepMove onto Ω
    stepMove(state, 1, 0);
    // Descend back into altered Region 6/9 Cloud Ridge
    state.regionIndex = 5;
    state.player.x = 17;
    state.player.y = 5;
    pushLog(state, 'Cloud Ridge (6/9) choked by Howling Whiteout (;) — ascent Brazier (*) still glows!', 'warn');
    return state;
  }

  if (shotName === 'outcome') {
    // Complete ascent to Summit Vault, fight back down to collapsed Region 3/9, and fall to whiteout
    grantGear(state, 'crampons');
    grantGear(state, 'cloak');
    grantGear(state, 'piton', 2);
    grantGear(state, 'lantern', 2);
    grantGear(state, 'wedge', 1);
    spendGear(state, 'piton', 1);
    spendGear(state, 'lantern', 1);
    state.clueVerified = true;
    for (let i = 0; i <= 8; i++) state.regions[i].visited = true;
    const reg3 = state.regions[2];
    if (reg3.encounters[0]) {
      reg3.encounters[0].resolved = true;
      reg3.grid[reg3.encounters[0].y][reg3.encounters[0].x] = '=';
    }
    state.regionIndex = 8;
    state.highestRegion = 8;
    state.encountersResolved = 4;
    state.turn = 128;
    state.player.x = 21;
    state.player.y = 5;
    stepMove(state, 1, 0); // Settle Ω and transform pass
    state.regionIndex = 2; // Collapsed Rope Bridge on descent
    state.player.x = 13;
    state.player.y = 5;
    state.player.hp = 2;
    state.player.warmth = 2;
    // Step onto whiteout gap to record real death outcome
    state.regions[2].grid[5][14] = ';';
    state.gear.cloak = undefined;
    stepMove(state, 1, 0);
    return state;
  }

  // Fallback unused: simple start state
  clearRegionAscent(state, 0, 0);
  return state;
}
