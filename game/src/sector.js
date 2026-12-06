// sector.js — sector generation for Stardrift Survey: builds the whole chart from one seed —
// nine star systems on the map, their planets in local flight space, and the hidden cargo of
// discoveries (data cores, fuel crystals, hazards and the three ancient beacon fragments).

import { mulberry32, hashSeed, range, intRange, pick, shuffled } from './rng.js';
import { systemName, planetName, PLANET_TYPES } from './names.js';

export const WORLD_SIZE = 2600; // each system's local flight space is a square this wide
export const MAP_W = 1000; // star-map coordinate space
export const MAP_H = 620;

// Star classes carry their own colour, so an A-type blue-white star never renders green.
const STAR_CLASSES = [
  { label: 'G 型黄矮星', hue: 46 },
  { label: 'K 型橙矮星', hue: 30 },
  { label: 'M 型红矮星', hue: 6 },
  { label: 'F 型黄白星', hue: 52 },
  { label: 'A 型蓝白星', hue: 216 },
  { label: 'B 型蓝巨星', hue: 230 },
];

const TYPE_WEIGHTS = [
  ['ocean', 18], ['ice', 18], ['barren', 20], ['gas', 16], ['lava', 14], ['crystal', 14],
];

function pickType(rng) {
  let total = 0;
  for (const [, w] of TYPE_WEIGHTS) total += w;
  let roll = rng() * total;
  for (const [type, w] of TYPE_WEIGHTS) {
    roll -= w;
    if (roll <= 0) return type;
  }
  return 'barren';
}

// discoveryFor rolls what a planet hides; fragment/fuel placements are forced elsewhere.
function discoveryFor(rng, kind) {
  switch (kind) {
    case 'fragment':
      return { kind, cores: 4 };
    case 'fuel':
      return { kind, fuel: intRange(rng, 16, 26) };
    case 'cache':
      return { kind, cores: intRange(rng, 8, 15) };
    case 'ruins':
      return { kind, cores: intRange(rng, 10, 18) };
    case 'derelict':
      return { kind, cores: intRange(rng, 5, 12), risk: rng() < 0.35, hull: intRange(rng, 4, 9) };
    case 'hazard':
      return { kind, cores: intRange(rng, 3, 7), hull: intRange(rng, 7, 13) };
    default:
      return { kind: 'empty', cores: intRange(rng, 1, 3) };
  }
}

function rollKind(rng) {
  const roll = rng();
  if (roll < 0.26) return 'cache';
  if (roll < 0.44) return 'ruins';
  if (roll < 0.58) return 'derelict';
  if (roll < 0.72) return 'hazard';
  return 'empty';
}

export function generateSector(seed) {
  const rng = mulberry32(seed);
  const systems = [];

  // Map layout: a jittered 3×3 lattice so routes always read like a hand-drawn chart.
  const cells = shuffled(rng, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const positions = [];
  for (let i = 0; i < 9; i++) {
    const cell = cells[i];
    const cx = (cell % 3) * (MAP_W / 3) + MAP_W / 6;
    const cy = Math.floor(cell / 3) * (MAP_H / 3) + MAP_H / 6;
    positions.push({
      x: cx + range(rng, -70, 70),
      y: cy + range(rng, -46, 46),
    });
  }
  // The survey starts at the leftmost system so the first route reads left-to-right.
  positions.sort((a, b) => a.x - b.x);

  // Fragment hosts: three systems away from home, never the same one twice.
  const hosts = shuffled(rng, [2, 3, 4, 5, 6, 7, 8]).slice(0, 3);
  // Fuel hosts: three other systems keep a stranded ending avoidable but not free.
  const fuelHosts = shuffled(rng, [1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !hosts.includes(i))).slice(0, 3);

  for (let i = 0; i < 9; i++) {
    const name = systemName(rng, i);
    const planetCount = intRange(rng, 2, 5);
    const planets = [];
    const needsFragment = hosts.includes(i);
    const needsFuel = fuelHosts.includes(i);
    const specialSlots = [];
    if (needsFragment) specialSlots.push('fragment');
    if (needsFuel) specialSlots.push('fuel');

    for (let j = 0; j < planetCount; j++) {
      const type = pickType(rng);
      const orbit = 320 + j * 185 + range(rng, -40, 40);
      const angle = range(rng, 0, Math.PI * 2);
      let kind;
      if (j === 0 && specialSlots.length > 0) kind = specialSlots.shift();
      else if (j === planetCount - 1 && specialSlots.length > 0) kind = specialSlots.shift();
      else kind = rollKind(rng);
      planets.push({
        id: `${i}-${j}`,
        name: planetName(rng, name),
        type,
        typeLabel: PLANET_TYPES[type].label,
        radius: type === 'gas' ? range(rng, 52, 68) : range(rng, 26, 46),
        ring: type === 'gas' && rng() < 0.55,
        orbit,
        angle,
        x: WORLD_SIZE / 2 + Math.cos(angle) * orbit,
        y: WORLD_SIZE / 2 + Math.sin(angle) * orbit,
        decorSeed: hashSeed(`${seed}:${i}:${j}`),
        scanned: false,
        perfect: false,
        discovery: discoveryFor(rng, kind),
      });
    }

    const star = pick(rng, STAR_CLASSES);
    systems.push({
      id: i,
      name,
      short: name.slice(0, -1),
      x: positions[i].x,
      y: positions[i].y,
      hue: Math.round(star.hue + range(rng, -6, 6)),
      starClass: star.label,
      starRadius: range(rng, 54, 74),
      planets,
      visited: i === 0,
    });
  }

  // The hidden tenth system: the Return Gate, revealed once all fragments sing together.
  const gate = {
    id: 9,
    name: '归航之门 · The Return Gate',
    short: '归航之门',
    x: MAP_W - 70,
    y: 64,
    hue: 265,
    starClass: '信标构造体',
    starRadius: 40,
    planets: [],
    visited: false,
    gate: true,
  };

  return { systems, gate, seed };
}

// warpCost prices a jump by map distance; the gate jump is free (the fragments pay for it).
export function warpCost(from, to) {
  if (to.gate) return 0;
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  return Math.max(5, Math.round(Math.hypot(dx, dy) / 34));
}

export function totalPlanets(sector) {
  return sector.systems.reduce((sum, s) => sum + s.planets.length, 0);
}

export function chartedPlanets(sector) {
  return sector.systems.reduce((sum, s) => sum + s.planets.filter((p) => p.scanned).length, 0);
}
