/**
 * Return-pass transformation engine triggered once the Summit Vault quest settles.
 * Visually and mechanically alters Regions 8 -> 1 with collapsed bridge planks,
 * scree slides, expanding whiteout gales (;), glazed ice (~), and awakened Return encounters,
 * while preserving player-built Piton ropes (=), rubble shortcuts (,), and lit Braziers (*).
 */

import { MAP_COLS, MAP_ROWS, PHASE_RETURN, pushLog } from './state.js';
import { createEncounterForRegion } from './encounters.js';

/** Transform regions 1..8 upon settling the Summit Vault objective in Region 9. */
export function transformPassForReturn(state) {
  state.phase = PHASE_RETURN;
  state.quest.settled = true;

  for (let idx = 0; idx < 8; idx++) {
    const region = state.regions[idx];
    region.altered = true;
    // Lit braziers (*) and ash vents (+) re-offer warmth on the altered Return Descent
    region.brazierUsed = false;
    region.ventUsed = false;

    // Region 3 (Rope Bridge): unreinforced outer planks crack into belay drops (%) or gaps
    if (idx === 2) {
      region.collapsed = true;
      for (let x = 11; x <= 16; x += 2) {
        if (region.grid[5][x] === '=' && state.regions[idx].grid[4][x] !== '=') {
          region.grid[5][x] = x === 13 ? '%' : '~';
        }
      }
      // Keep southern detour walkable so the region is never soft-locked
      for (let x = 10; x <= 17; x++) {
        if (region.grid[6][x] === 'v') region.grid[6][x] = ',';
      }
      region.weather = 'Snapped Cables';
    }

    // Region 4 (Ice Shelf): fractures into steeper glaze & scree if Beast/Curse triggered
    if (idx === 3) {
      region.weather = 'Cracked Shelf';
      for (let x = 7; x <= 21; x += 3) {
        if (region.grid[5][x] === '.') region.grid[5][x] = '~';
        if (region.grid[3][x] === '.') region.grid[3][x] = '#';
      }
    }

    // Region 6 (Cloud Ridge): blinding whiteout mist spreads along central ridge
    if (idx === 5) {
      region.weather = 'Howling Whiteout';
      for (let x = 6; x <= 22; x += 2) {
        if (region.grid[5][x] === '.') region.grid[5][x] = ';';
        if (region.grid[6][x] === '.') region.grid[6][x] = ';';
      }
    }

    // Region 8 (Obsidian Gate) & Region 7 (Ash Shrine): volcanic tremors drop rockfalls
    if (idx === 6 || idx === 7) {
      region.weather = 'Tremor & Ashfall';
      for (let x = 8; x <= 20; x += 4) {
        if (region.grid[4][x] === '.') region.grid[4][x] = '#';
        if (region.grid[6][x] === '.') region.grid[6][x] = '^';
      }
    }

    // Spawn awakened Return Encounters on high-altitude or high-echo regions (if no active E remains)
    const hasUnresolved = region.encounters.some((e) => !e.resolved);
    const spawnReturnFoe = !hasUnresolved && (idx === 5 || idx === 3 || (state.alertness >= 1 && idx === 6));
    if (spawnReturnFoe) {
      const rx = idx === 5 ? 14 : idx === 3 ? 13 : 16;
      const ry = 5;
      const placeX = region.grid[ry][rx] === '*' ? rx - 1 : rx;
      if (placeX > 2 && placeX < MAP_COLS - 3) {
        region.grid[ry][placeX] = 'E';
        region.encounters.push(createEncounterForRegion(idx, placeX, ry, state.rng, state.quest, true));
      }
    }
  }

  // Ensure every region preserves a valid route between west (<) and east (>) exits
  for (let idx = 0; idx < 8; idx++) {
    ensureCorridorOpen(state.regions[idx]);
  }

  pushLog(state, `${state.quest.verb}! The mountain shudders behind you — descend to Trailhead 1/9!`, 'warn');
}

/** Breadth-first connectivity guard guaranteeing no region is sealed off after collapse. */
function ensureCorridorOpen(region) {
  const start = { x: 2, y: 5 };
  const targetX = MAP_COLS - 3;
  const visited = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(false));
  const queue = [start];
  visited[start.y][start.x] = true;

  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === targetX && cur.y === 5) return;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 1 || nx >= MAP_COLS - 1 || ny < 1 || ny >= MAP_ROWS - 1) continue;
      if (visited[ny][nx]) continue;
      const ch = region.grid[ny][nx];
      if (ch === '#' || ch === 'T' || ch === 'v') continue;
      visited[ny][nx] = true;
      queue.push({ x: nx, y: ny });
    }
  }

  // Carve emergency rubble bypass along row 7 if collapse sealed all routes
  for (let x = 2; x <= targetX; x++) {
    if (region.grid[7][x] === '#' || region.grid[7][x] === 'v') {
      region.grid[7][x] = ',';
    }
  }
  region.grid[6][2] = ',';
  region.grid[6][targetX] = ',';
}
