/**
 * Ordinary pass encounters and multi-system tactical choice resolution.
 * Every encounter presents 3 distinct tactical options gated or upgraded by carried gear,
 * trading gear charges, vitals, permanent map tile alterations (=, *, ,, .), and Return Pass Echo.
 */

import { adjustStat, pushLog } from './state.js';
import { GEAR_CATALOG, grantGear, hasGear, spendGear } from './gear.js';

const ASCENT_ENCOUNTERS = [
  {
    id: 'ibex_pack',
    name: 'Rime-Clawed Ibex Pack',
    glyph: 'E',
    regionMatch: [3, 1, 5],
    prompt: 'Horned cliff-ibex block the glazed shelf ahead, lowering their frost-plated skulls.',
    options: [
      {
        id: 'piton_belay',
        key: '1',
        label: 'Drive Iron Piton & Belay Ledge',
        gear: 'piton',
        gearCost: 1,
        effect: '0 dmg · Places fixed Rope (=) above shelf',
        tradeoff: 'Consumes 1 Piton; triggers loose scree on descent',
        apply(state, region, enc) {
          spendGear(state, 'piton', 1);
          region.grid[enc.y][enc.x] = '=';
          if (enc.y > 2) region.grid[enc.y - 1][enc.x] = '=';
          region.altered = true;
          pushLog(state, 'Belayed above the Ibex pack and anchored permanent rope (=).', 'good');
        },
      },
      {
        id: 'lantern_flare',
        key: '2',
        label: 'Sweep Storm Oil Lantern at Lichen',
        gear: 'lantern',
        gearCost: 1,
        effect: '+3 Warmth · Ignites permanent Brazier (*)',
        tradeoff: 'Consumes 1 Oil; pack flees & warms your Return Pass',
        apply(state, region, enc) {
          spendGear(state, 'lantern', 1);
          adjustStat(state, 'warmth', 3);
          region.grid[enc.y][enc.x] = '*';
          pushLog(state, 'Lantern flare scattered the pack and left a lit brazier (*) (+3 Warmth).', 'good');
        },
      },
      {
        id: 'crampon_hold',
        key: '3',
        label: 'Brace Steel Crampons & Sidestep',
        gear: null,
        preferGear: 'crampons',
        effect: 'Saves Piton & Oil · -1 Stamina (or -4 HP slip)',
        tradeoff: 'Pack stays prowling this ridge during Return Descent',
        apply(state, region, enc) {
          const gripped = hasGear(state, 'crampons');
          if (gripped) {
            adjustStat(state, 'stamina', -1);
            pushLog(state, 'Crampons bit into glazed ice; sidestepped pack (-1 Stamina).', 'warn');
          } else {
            adjustStat(state, 'hp', -4);
            pushLog(state, 'Slipped without Crampons dodging horns (-4 HP)!', 'danger');
          }
          region.grid[enc.y][enc.x] = '.';
          state.alertness += 1;
        },
      },
    ],
  },
  {
    id: 'rope_sentry',
    name: 'Frost-Bound Hermit on the Span',
    glyph: 'E',
    regionMatch: [2, 4],
    prompt: 'A frost-blind hermit grips the frayed cables, muttering of waking mountain echoes.',
    options: [
      {
        id: 'bell_calm',
        key: '1',
        label: 'Toll Bronze Shepherd Bell',
        gear: 'bell',
        gearCost: 1,
        effect: 'Verifies True Clue · Grants +1 Piton',
        tradeoff: 'Consumes 1 Bell; echoes raise Return Alert (+1)',
        apply(state, region, enc) {
          spendGear(state, 'bell', 1);
          state.clueVerified = true;
          grantGear(state, 'piton', 1);
          state.alertness += 1;
          region.grid[enc.y][enc.x] = '=';
          pushLog(state, 'Hermit recognized the Bronze Bell: True Clue verified & +1 Piton!', 'good');
        },
      },
      {
        id: 'lantern_share',
        key: '2',
        label: 'Share Warmth from Oil Lantern',
        gear: 'lantern',
        gearCost: 1,
        effect: 'Safe crossing · +2 HP & Calm Echo',
        tradeoff: 'Consumes 1 Oil; saves your Bell & Pitons',
        apply(state, region, enc) {
          spendGear(state, 'lantern', 1);
          adjustStat(state, 'hp', 2);
          region.grid[enc.y][enc.x] = '*';
          pushLog(state, 'Shared lantern warmth; hermit steadied the planks (+2 HP).', 'good');
        },
      },
      {
        id: 'plank_dash',
        key: '3',
        label: 'Sprint Past Over Loose Planks',
        gear: null,
        effect: '0 Gear spent · -2 Stamina',
        tradeoff: 'Snaps a plank behind you; weakens Bridge on Return',
        apply(state, region, enc) {
          adjustStat(state, 'stamina', -2);
          region.grid[enc.y][enc.x] = '=';
          if (enc.x - 2 >= 10) region.grid[enc.y][enc.x - 2] = '%';
          region.altered = true;
          pushLog(state, 'Dashed past the hermit; frayed cables snapped behind (-2 Stamina).', 'warn');
        },
      },
    ],
  },
  {
    id: 'crevasse_stalker',
    name: 'Glacier Crevasse Stalker',
    glyph: 'E',
    regionMatch: [1, 3, 5, 6],
    prompt: 'A pale ridge-lynx crouches along an overhanging ice cornice above the drop.',
    options: [
      {
        id: 'wedge_cornice',
        key: '1',
        label: 'Split Cornice with Obsidian Wedge',
        gear: 'wedge',
        gearCost: 1,
        effect: 'Crushes foe · Clears ice into safe rubble (,)',
        tradeoff: 'Consumes 1 Wedge; carves safer descent footing',
        apply(state, region, enc) {
          spendGear(state, 'wedge', 1);
          region.grid[enc.y][enc.x] = ',';
          for (let dx = -1; dx <= 1; dx++) {
            if (region.grid[enc.y]?.[enc.x + dx] === '~') region.grid[enc.y][enc.x + dx] = ',';
          }
          pushLog(state, 'Obsidian Wedge dropped the cornice; safe rubble trail opened (,).', 'good');
        },
      },
      {
        id: 'cloak_mask',
        key: '2',
        label: 'Mask Scent Inside Wolf-Pelt Cloak',
        gear: 'cloak',
        gearCost: 0,
        effect: '0 Dmg & 0 Charges spent · Stealth bypass',
        tradeoff: 'Requires Wolf-Pelt Cloak; stalker lingers for Return',
        apply(state, region, enc) {
          region.grid[enc.y][enc.x] = '.';
          state.alertness += 1;
          pushLog(state, 'Hunkered motionless under Wolf-Pelt Cloak; stalker padded past.', 'good');
        },
      },
      {
        id: 'bait_leap',
        key: '3',
        label: 'Bait Lunge & Vault Across Ice',
        gear: null,
        preferGear: 'crampons',
        effect: '0 Gear spent · -2 Stamina (else -4 HP)',
        tradeoff: 'Leaves slippery ice glaze (~) across trail',
        apply(state, region, enc) {
          if (hasGear(state, 'crampons')) {
            adjustStat(state, 'stamina', -2);
            pushLog(state, 'Baited stalker into chasm with Crampon pivot (-2 Stamina).', 'warn');
          } else {
            adjustStat(state, 'hp', -4);
            pushLog(state, 'Skidded across cornice escaping claws (-4 HP).', 'danger');
          }
          region.grid[enc.y][enc.x] = '~';
        },
      },
    ],
  },
  {
    id: 'cairn_wraith',
    name: 'Ash-Choked Cairn Sentinel',
    glyph: 'E',
    regionMatch: [4, 6, 7],
    prompt: 'A frost-bound sentinel bars the stone threshold, guarding a sealed pass switchback.',
    options: [
      {
        id: 'bell_resonate',
        key: '1',
        label: 'Resonate Ward with Shepherd Bell',
        gear: 'bell',
        gearCost: 1,
        effect: 'Disarms ward cleanly · +3 Warmth & -1 Echo',
        tradeoff: 'Consumes 1 Bell; calms Return Pass guardians',
        apply(state, region, enc) {
          spendGear(state, 'bell', 1);
          adjustStat(state, 'warmth', 3);
          state.alertness = Math.max(0, state.alertness - 1);
          region.grid[enc.y][enc.x] = '*';
          pushLog(state, 'Bronze chime quieted the sentinel; Echo fell and warmth returned (+3 Warmth).', 'good');
        },
      },
      {
        id: 'piton_vault',
        key: '2',
        label: 'Anchor Iron Piton & Swing Around Gate',
        gear: 'piton',
        gearCost: 1,
        effect: 'Bypass unscathed · Leaves Rope (=) shortcut',
        tradeoff: 'Consumes 1 Piton; sentinel remains on main gate',
        apply(state, region, enc) {
          spendGear(state, 'piton', 1);
          region.grid[enc.y][enc.x] = '=';
          if (enc.y + 1 < MAP_ROWS_SAFE) region.grid[enc.y + 1][enc.x] = '=';
          pushLog(state, 'Pitoned past the stone lintel, leaving a bypass rope (=).', 'good');
        },
      },
      {
        id: 'rush_mist',
        key: '3',
        label: 'Shoulder Through Rime Mist',
        gear: null,
        effect: '0 Gear spent · -3 Warmth & -2 HP',
        tradeoff: 'High toll; keeps all gear charges for Summit Vault',
        apply(state, region, enc) {
          adjustStat(state, 'warmth', -3);
          adjustStat(state, 'hp', -2);
          region.grid[enc.y][enc.x] = ';';
          state.alertness += 1;
          pushLog(state, 'Forced past the sentinel through bitter rime (-2 HP, -3 Warmth).', 'danger');
        },
      },
    ],
  },
];

const MAP_ROWS_SAFE = 10;

const RETURN_ENCOUNTER = {
  id: 'whiteout_remnant',
  name: 'Whiteout Remnant (Awakened Pass)',
  glyph: 'E',
  prompt: 'The settled mountain howls back: shifting frost-hounds prowl across the shattered ledge.',
  options: [
    {
      id: 'lantern_beacon',
      key: '1',
      label: 'Ignite Flare with Storm Oil Lantern',
      gear: 'lantern',
      gearCost: 1,
      effect: 'Clears Whiteout (;) · +3 Warmth Beacon (*)',
      tradeoff: 'Consumes 1 Oil; melts clear lane back to Trailhead',
      apply(state, region, enc) {
        spendGear(state, 'lantern', 1);
        adjustStat(state, 'warmth', 3);
        region.grid[enc.y][enc.x] = '*';
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (region.grid[enc.y + dy]?.[enc.x + dx] === ';') region.grid[enc.y + dy][enc.x + dx] = '.';
          }
        }
        pushLog(state, 'Lantern flare burned back the whiteout and lit a beacon (*) (+3 Warmth).', 'good');
      },
    },
    {
      id: 'wedge_avalanche',
      key: '2',
      label: 'Trigger Controlled Slide with Wedge',
      gear: 'wedge',
      gearCost: 1,
      effect: 'Pins hounds · Carves passable rubble (,)',
      tradeoff: 'Consumes 1 Wedge; alters ridge permanently',
      apply(state, region, enc) {
        spendGear(state, 'wedge', 1);
        region.grid[enc.y][enc.x] = ',';
        pushLog(state, 'Obsidian Wedge loosed a slide that buried the hounds (,).', 'good');
      },
    },
    {
      id: 'grit_retreat',
      key: '3',
      label: 'Lower Head & Fight Through Gale',
      gear: null,
      preferGear: 'cloak',
      effect: '0 Gear spent · -3 HP (Pelt Cloak saves Warmth)',
      tradeoff: 'Brutal toll; keep pushing toward Trailhead 1/9',
      apply(state, region, enc) {
        adjustStat(state, 'hp', -3);
        if (!hasGear(state, 'cloak')) adjustStat(state, 'warmth', -2);
        region.grid[enc.y][enc.x] = '.';
        pushLog(state, 'Fought straight through the Whiteout Remnant (-3 HP).', 'danger');
      },
    },
  ],
};

/** Pick a deterministic ordinary encounter matching the region biome. */
export function createEncounterForRegion(regionIdx, x, y, rng, _quest, isReturn) {
  if (isReturn) {
    return { ...RETURN_ENCOUNTER, x, y, resolved: false };
  }
  const matches = ASCENT_ENCOUNTERS.filter((e) => e.regionMatch.includes(regionIdx));
  const template = matches.length > 0 ? matches[0] : rng.pick(ASCENT_ENCOUNTERS);
  return {
    ...template,
    x,
    y,
    resolved: false,
  };
}

/** Check whether a tactical choice option is currently available to `@`. */
export function canUseOption(state, option) {
  if (!option.gear) return { ok: true, reason: '' };
  if (hasGear(state, option.gear, option.gearCost || 1)) return { ok: true, reason: '' };
  const name = GEAR_CATALOG[option.gear]?.name ?? option.gear;
  return { ok: false, reason: `Requires ${name}` };
}

/** Execute one of the 3 encounter tactical options and clear the encounter state. */
export function resolveEncounterChoice(state, optionIndex) {
  const enc = state.activeEncounter;
  if (!enc) return false;
  const option = enc.options[optionIndex];
  if (!option) return false;
  const check = canUseOption(state, option);
  if (!check.ok) return false;

  const region = state.regions[state.regionIndex];
  option.apply(state, region, enc);
  enc.resolved = true;
  state.encountersResolved += 1;
  state.tacticalChoices.push(`${region.name}: ${option.label}`);
  state.activeEncounter = null;
  state.player.x = enc.x;
  state.player.y = enc.y;
  return true;
}
