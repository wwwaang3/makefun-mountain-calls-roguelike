/**
 * Seeded 9-region alpine mountain pass generator, quest/clue selector, and connectivity guard.
 * Generates Regions 1..9 (Trailhead to Summit Vault) as 28x11 ASCII grids with distinct
 * terrain silhouettes, gear caches (&), true clue cairns (!), ordinary encounters (E), and hazards.
 */

import { MAP_COLS, MAP_ROWS } from './state.js';
import { createEncounterForRegion } from './encounters.js';

export const REGION_TEMPLATES = [
  { id: 1, name: 'Trailhead', alt: '2,140 m', weather: 'Crisp Dusk', biome: 'pine', cacheGear: 'crampons', hasClue: false },
  { id: 2, name: 'Pine Scree', alt: '2,680 m', weather: 'Gusting Needle', biome: 'scree', cacheGear: 'bell', hasClue: true },
  { id: 3, name: 'Rope Bridge', alt: '3,120 m', weather: 'Canyon Crosswind', biome: 'bridge', cacheGear: 'cloak', hasClue: false },
  { id: 4, name: 'Ice Shelf', alt: '3,850 m', weather: 'Glazed Wind', biome: 'ice', cacheGear: 'wedge', hasClue: false },
  { id: 5, name: 'Cairn Hollow', alt: '4,290 m', weather: 'Rime Mist', biome: 'cairn', cacheGear: 'piton', hasClue: true },
  { id: 6, name: 'Cloud Ridge', alt: '4,760 m', weather: 'Thin Gale', biome: 'ridge', cacheGear: 'lantern', hasClue: false },
  { id: 7, name: 'Ash Shrine', alt: '5,190 m', weather: 'Warm Fumaroles', biome: 'ash', cacheGear: 'wedge', hasClue: false },
  { id: 8, name: 'Obsidian Gate', alt: '5,640 m', weather: 'Black Frost', biome: 'gate', cacheGear: 'bell', hasClue: false },
  { id: 9, name: 'Summit Vault', alt: '6,080 m', weather: 'Apex Stillness', biome: 'vault', cacheGear: null, hasClue: false },
];

const QUEST_SPECS = [
  {
    type: 'relic',
    title: 'Recover the Sun-Glass Relic',
    verb: 'Claimed Sun-Glass Relic',
    rumor: 'Rumor: The Sun-Glass Relic sleeps in Summit Vault. Reach Cairn (!) to learn its seal.',
    trueClue: 'True Clue: Sun-Glass rests behind the Vault false slate — Storm Oil Lantern opens it unharmed; Region 3 planks weaken on descent.',
    preferredGear: ['lantern', 'piton'],
  },
  {
    type: 'curse',
    title: 'Break the Rime-Bell Curse',
    verb: 'Shattered Rime-Bell Curse',
    rumor: 'Rumor: A frozen chime locks Summit Vault. Reach Cairn (!) to learn how to break the Curse.',
    trueClue: 'True Clue: Strike the Vault altar with Obsidian Wedge or Bronze Bell — shattering it wakes echoes across Regions 6 & 4 on descent.',
    preferredGear: ['wedge', 'bell'],
  },
  {
    type: 'beast',
    title: 'Drive Out the Ash-Crown Beast',
    verb: 'Drove Out Ash-Crown Beast',
    rumor: 'Rumor: An Ash-Crown Beast dens inside Summit Vault. Reach Cairn (!) for the True Clue.',
    trueClue: 'True Clue: Corner the Beast at the Vault spire with Oil Lantern fire or Iron Piton snare; its flight cracks Ice Shelf behind you.',
    preferredGear: ['lantern', 'piton'],
  },
];

/** Select the seed's single binding quest and True Clue. */
export function buildSeedQuest(rng) {
  const spec = rng.pick(QUEST_SPECS);
  return {
    type: spec.type,
    title: spec.title,
    verb: spec.verb,
    rumor: spec.rumor,
    trueClue: spec.trueClue,
    preferredGear: [...spec.preferredGear],
    settled: false,
  };
}

/** Create empty 28x11 grid filled with `fill`. */
function makeGrid(fill = '.') {
  return Array.from({ length: MAP_ROWS }, () => Array.from({ length: MAP_COLS }, () => fill));
}

function inBounds(x, y) {
  return x >= 0 && x < MAP_COLS && y >= 0 && y < MAP_ROWS;
}

function setTile(grid, x, y, ch) {
  if (inBounds(x, y)) grid[y][x] = ch;
}

/** Carve a wandering alpine trail across the region to guarantee end-to-end connectivity. */
function carveGuaranteedTrail(grid, rng, startX, endX, baseRow) {
  let y = baseRow;
  const path = [];
  for (let x = startX; x <= endX; x++) {
    setTile(grid, x, y, '.');
    path.push({ x, y });
    if (x > 3 && x < endX - 2 && rng.next() < 0.42) {
      const dy = rng.next() < 0.5 ? -1 : 1;
      const ny = Math.max(2, Math.min(MAP_ROWS - 3, y + dy));
      if (ny !== y) {
        y = ny;
        setTile(grid, x, y, '.');
        path.push({ x, y });
      }
    }
  }
  return path;
}

/** Generate all 9 connected regions deterministically from `state.rng`. */
export function generatePass(state) {
  const rng = state.rng;
  state.quest = buildSeedQuest(rng);
  state.regions = REGION_TEMPLATES.map((tpl, idx) => buildRegion(tpl, idx, rng, state.quest));
}

function buildRegion(tpl, idx, rng, quest) {
  const grid = makeGrid('.');

  // Perimeter stone ridges
  for (let x = 0; x < MAP_COLS; x++) {
    setTile(grid, x, 0, '#');
    setTile(grid, x, MAP_ROWS - 1, '#');
  }
  for (let y = 0; y < MAP_ROWS; y++) {
    setTile(grid, 0, y, '#');
    setTile(grid, MAP_COLS - 1, y, '#');
  }

  // Interior rocky outcrops & biome walls before carving main trail
  for (let y = 1; y < MAP_ROWS - 1; y++) {
    for (let x = 2; x < MAP_COLS - 2; x++) {
      const r = rng.next();
      if (tpl.biome === 'pine' && r < 0.22) grid[y][x] = r < 0.14 ? 'T' : '#';
      else if (tpl.biome === 'scree' && r < 0.24) grid[y][x] = r < 0.12 ? '#' : '^';
      else if (tpl.biome === 'bridge') {
        if (x >= 10 && x <= 17) grid[y][x] = 'v';
        else if (r < 0.18) grid[y][x] = '#';
      } else if (tpl.biome === 'ice') {
        if (r < 0.14) grid[y][x] = '#';
        else if (r < 0.34) grid[y][x] = '~';
      } else if (tpl.biome === 'cairn') {
        if (r < 0.17) grid[y][x] = '#';
        else if (r < 0.3) grid[y][x] = ';';
      } else if (tpl.biome === 'ridge') {
        if (y <= 2 || y >= MAP_ROWS - 3) grid[y][x] = r < 0.65 ? 'v' : '#';
        else if (r < 0.15) grid[y][x] = '#';
      } else if (tpl.biome === 'ash') {
        if (r < 0.15) grid[y][x] = '#';
        else if (r < 0.25) grid[y][x] = '+';
      } else if (tpl.biome === 'gate') {
        if (x === 14 && y !== 5) grid[y][x] = '#';
        else if (r < 0.18) grid[y][x] = '#';
      } else if (tpl.biome === 'vault') {
        if (x >= 19 && (y <= 2 || y >= MAP_ROWS - 3)) grid[y][x] = '#';
        else if (r < 0.16) grid[y][x] = '#';
      }
    }
  }

  // Carve primary walkable trail & secondary upper/lower detour loop
  const mainPath = carveGuaranteedTrail(grid, rng, 1, MAP_COLS - 2, 5);
  carveGuaranteedTrail(grid, rng, 5, 22, rng.next() < 0.5 ? 3 : 7);

  // Restore bridge spans explicitly in Region 3 (Rope Bridge)
  if (tpl.biome === 'bridge') {
    for (let x = 10; x <= 17; x++) {
      for (let y = 1; y < MAP_ROWS - 1; y++) {
        if (grid[y][x] === '.') grid[y][x] = '=';
      }
    }
    setTile(grid, 10, 5, '=');
    for (let x = 11; x <= 17; x++) setTile(grid, x, 5, '=');
    // Secondary southern fragile ledge across chasm
    for (let x = 10; x <= 17; x++) setTile(grid, x, 8, x === 13 ? '%' : '^');
  }

  // Add signature biome hazards along branches without blocking all tiles
  if (tpl.biome === 'ice') {
    for (let x = 8; x <= 20; x += 2) {
      setTile(grid, x, 5, '~');
      setTile(grid, x, 4, '~');
    }
    setTile(grid, 11, 3, '%');
  } else if (tpl.biome === 'ridge') {
    setTile(grid, 12, 5, '%');
    setTile(grid, 16, 5, ';');
    setTile(grid, 18, 5, '~');
  } else if (tpl.biome === 'cairn') {
    setTile(grid, 9, 5, ';');
    setTile(grid, 15, 5, '*');
  } else if (tpl.biome === 'ash') {
    setTile(grid, 11, 5, '+');
    setTile(grid, 19, 5, '+');
    setTile(grid, 15, 6, ';');
  } else if (tpl.biome === 'gate') {
    setTile(grid, 14, 5, '%');
    setTile(grid, 14, 4, ';');
    setTile(grid, 18, 5, '~');
  }

  // Entry & exit markers
  setTile(grid, 1, 5, '<');
  setTile(grid, 2, 5, '.');
  if (idx < 8) {
    setTile(grid, MAP_COLS - 2, 5, '>');
    setTile(grid, MAP_COLS - 3, 5, '.');
  } else {
    // Region 9 Summit Vault objective tile
    setTile(grid, 22, 5, 'Ω');
    setTile(grid, 21, 5, '.');
    setTile(grid, 20, 5, '+');
  }

  // Place Gear Cache (&) along a reachable tile near mid-left or upper ledge
  if (tpl.cacheGear) {
    const cachePos = mainPath[Math.min(mainPath.length - 4, 8)] ?? { x: 8, y: 4 };
    const cy = Math.max(2, Math.min(MAP_ROWS - 3, cachePos.y - 1));
    setTile(grid, cachePos.x, cy, '&');
    setTile(grid, cachePos.x, cachePos.y, '.');
  }

  // Place True Clue Cairn (!) in Regions 2 and 5
  if (tpl.hasClue) {
    const clueX = idx === 1 ? 14 : 13;
    setTile(grid, clueX, 4, '!');
    setTile(grid, clueX, 5, '.');
  }

  // Place campfire/brazier in Trailhead and Cairn Hollow
  if (idx === 0) setTile(grid, 6, 4, '*');

  // Place 1 ordinary encounter (E) in Regions 2..8 (and a Summit Sentinel in 8)
  const encounters = [];
  if (idx >= 1 && idx <= 7) {
    const ex = idx === 3 ? 15 : idx === 2 ? 19 : 16;
    const ey = 5;
    setTile(grid, ex, ey, 'E');
    encounters.push(createEncounterForRegion(idx, ex, ey, rng, quest, false));
  }

  return {
    index: idx,
    id: tpl.id,
    name: tpl.name,
    alt: tpl.alt,
    weather: tpl.weather,
    biome: tpl.biome,
    cacheGear: tpl.cacheGear,
    cacheCollected: false,
    clueCollected: false,
    visited: idx === 0,
    altered: false,
    collapsed: false,
    grid,
    encounters,
  };
}
