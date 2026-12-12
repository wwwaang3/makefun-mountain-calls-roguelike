/**
 * Mountaineering & relic-hunting gear catalog, charge accounting, and hazard gating rules.
 * Every piece of gear both gates physical mountain pass hazards (glazed ice, belay drops,
 * fissures, blizzard corridors, sealed alcoves) and unlocks distinct tactical encounter choices.
 */

export const GEAR_CATALOG = {
  crampons: {
    id: 'crampons',
    name: 'Steel Crampons',
    code: '[C]',
    maxCharges: null, // durable passive equipment
    gates: 'Glazed Ice (~) & Scree (^)',
    tactics: 'Hold narrow ledges & kick ice hazards',
  },
  piton: {
    id: 'piton',
    name: 'Iron Pitons',
    code: '[P]',
    maxCharges: 3,
    gates: 'Cliff Belay Drops (%)',
    tactics: 'Anchor permanent ropes (=) & rig snares',
  },
  lantern: {
    id: 'lantern',
    name: 'Storm Oil Lantern',
    code: '[L]',
    maxCharges: 3,
    gates: 'Dark Alcoves & Mist (;)',
    tactics: 'Scatter beasts & light lasting braziers (*)',
  },
  bell: {
    id: 'bell',
    name: 'Bronze Shepherd Bell',
    code: '[B]',
    maxCharges: 3,
    gates: 'Resonance Wards & Wraiths',
    tactics: 'Calm spirits or drive packs (raises Echo)',
  },
  cloak: {
    id: 'cloak',
    name: 'Wolf-Pelt Cloak',
    code: '[K]',
    maxCharges: null,
    gates: 'Whiteout Gales (;)',
    tactics: 'Cut blizzard chill & mask scent from beasts',
  },
  wedge: {
    id: 'wedge',
    name: 'Obsidian Wedge',
    code: '[W]',
    maxCharges: 2,
    gates: 'Sealed Basalt Cracks (&)',
    tactics: 'Shatter ice overhangs & open shortcuts (,)',
  },
};

export const GEAR_ORDER = ['crampons', 'piton', 'lantern', 'bell', 'cloak', 'wedge'];

/** Grant or refill a gear item in the adventurer's pack. */
export function grantGear(state, gearId, amount = null) {
  const def = GEAR_CATALOG[gearId];
  if (!def) return false;
  const existing = state.gear[gearId];
  if (def.maxCharges === null) {
    if (existing) return false;
    state.gear[gearId] = { id: gearId, charges: null };
    state.gearLog.push(`Found ${def.name}`);
    return true;
  }
  const add = amount ?? def.maxCharges;
  if (!existing) {
    state.gear[gearId] = { id: gearId, charges: Math.min(def.maxCharges, add) };
    state.gearLog.push(`Found ${def.name} (${state.gear[gearId].charges})`);
  } else {
    const before = existing.charges;
    existing.charges = Math.min(def.maxCharges, existing.charges + add);
    if (existing.charges > before) {
      state.gearLog.push(`Refilled ${def.name} (+${existing.charges - before})`);
    }
  }
  return true;
}

/** Check whether the adventurer currently carries usable charges of `gearId`. */
export function hasGear(state, gearId, minCharges = 1) {
  const item = state.gear[gearId];
  if (!item) return false;
  if (item.charges === null) return true;
  return item.charges >= minCharges;
}

/** Consume `count` charges from consumable gear (no-op for durable gear). */
export function spendGear(state, gearId, count = 1) {
  const item = state.gear[gearId];
  if (!item || item.charges === null) return true;
  if (item.charges < count) return false;
  item.charges -= count;
  const def = GEAR_CATALOG[gearId];
  state.gearLog.push(`Spent ${def.name} (-${count})`);
  return true;
}
