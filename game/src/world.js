// Starlight Prospector — the star system itself.
// One job: build one fixed, seeded system (sun, station, planets,
// relic sites, asteroid belt) and answer "what is near the ship?".

import { CONFIG } from './config.js';
import { mulberry32, hashSeed, range, rangeInt, pick, chance, distance } from './random.js';

const PLANET_KINDS = [
  { kind: 'rocky', label: 'Rocky world', colours: ['#b08968', '#7f6a55', '#d9b48f'], ore: [28, 46] },
  { kind: 'ice', label: 'Ice world', colours: ['#bfe6ff', '#7fb8d9', '#e8f6ff'], ore: [18, 34] },
  { kind: 'desert', label: 'Desert world', colours: ['#e0a458', '#b57a3a', '#f2c078'], ore: [24, 42] },
  { kind: 'ocean', label: 'Ocean world', colours: ['#3f7fd0', '#2a5a9e', '#7fb8e8'], ore: [14, 26] },
  { kind: 'volcanic', label: 'Volcanic world', colours: ['#c94f38', '#7a2d20', '#ff9a5c'], ore: [34, 52] },
  { kind: 'gas', label: 'Gas giant', colours: ['#d8b58a', '#a8845e', '#f0d0a0'], ore: [10, 20] },
];

const PLANET_NAMES = [
  'Ember', 'Kestrel\u2019s Rest', 'Vell', 'Tarn', 'Ilyra', 'Solm',
  'Bracken', 'Nerys', 'Ostran', 'Pell', 'Vey', 'Halcyon',
];

const SITE_NAMES = [
  'Derelict Ark “Sable Wren”', 'Anomaly: the Hollow Signal',
  'Old Survey Cache', 'Wreck of the Meridian',
];

export function generateSystem(seedText) {
  const rng = mulberry32(hashSeed(seedText));
  const planets = [];
  const usedNames = new Set();
  const orbitSlots = [560, 820, 1080, 1360, 1680, 2000, 2320, 2640, 2960];
  const kindOrder = [0, 2, 1, 4, 3, 5, 0, 2, 1];

  for (let i = 0; i < orbitSlots.length; i += 1) {
    const kindDef = PLANET_KINDS[kindOrder[i]];
    let name = pick(rng, PLANET_NAMES);
    while (usedNames.has(name)) name = pick(rng, PLANET_NAMES);
    usedNames.add(name);
    const angle = rng() * Math.PI * 2;
    const orbit = orbitSlots[i] + range(rng, -60, 60);
    const ore = rangeInt(rng, kindDef.ore[0], kindDef.ore[1]);
    planets.push({
      id: `planet-${i}`,
      name,
      kind: kindDef.kind,
      label: kindDef.label,
      colours: kindDef.colours,
      x: Math.cos(angle) * orbit,
      y: Math.sin(angle) * orbit,
      radius: kindDef.kind === 'gas' ? rangeInt(rng, 64, 84) : rangeInt(rng, 34, 56),
      orbit,
      ore,
      oreMax: ore,
      relic: false,
      scanned: false,
      visited: false,
      depleted: false,
      craters: buildCraters(rng),
      ringed: kindDef.kind === 'gas' || chance(rng, 0.18),
    });
  }

  // The three relics hide on the three farthest worlds.
  const far = [...planets].sort((a, b) => b.orbit - a.orbit).slice(0, 3);
  far.forEach((planet) => {
    planet.relic = true;
  });

  const sites = [];
  for (let i = 0; i < 4; i += 1) {
    const angle = rng() * Math.PI * 2;
    const orbit = range(rng, 700, 2900);
    sites.push({
      id: `site-${i}`,
      name: SITE_NAMES[i],
      x: Math.cos(angle) * orbit,
      y: Math.sin(angle) * orbit,
      radius: 16,
      scanned: false,
      found: false,
      bonus: 40 + i * 15,
    });
  }

  const asteroids = [];
  for (let i = 0; i < CONFIG.asteroidCount; i += 1) {
    const angle = rng() * Math.PI * 2;
    const orbit = range(rng, 1450, 1900);
    asteroids.push({
      id: `rock-${i}`,
      x: Math.cos(angle) * orbit,
      y: Math.sin(angle) * orbit,
      radius: range(rng, 9, 26),
      vx: range(rng, -14, 14),
      vy: range(rng, -14, 14),
      rot: rng() * Math.PI * 2,
      spin: range(rng, -0.4, 0.4),
      verts: buildRockVerts(rng),
    });
  }

  return {
    seed: seedText,
    sun: { x: 0, y: 0, radius: CONFIG.sunRadius },
    station: { x: 0, y: -CONFIG.stationOrbit, radius: 34, name: 'Haven Station' },
    planets,
    sites,
    asteroids,
  };
}

function buildCraters(rng) {
  const craters = [];
  const count = rangeInt(rng, 4, 8);
  for (let i = 0; i < count; i += 1) {
    craters.push({
      dx: range(rng, -0.55, 0.55),
      dy: range(rng, -0.55, 0.55),
      r: range(rng, 0.08, 0.22),
    });
  }
  return craters;
}

function buildRockVerts(rng) {
  const verts = [];
  const count = rangeInt(rng, 7, 10);
  for (let i = 0; i < count; i += 1) {
    verts.push(range(rng, 0.72, 1.08));
  }
  return verts;
}

export function nearestPlanet(system, x, y, maxDistance) {
  let best = null;
  let bestD = maxDistance;
  for (const planet of system.planets) {
    const d = distance(x, y, planet.x, planet.y) - planet.radius;
    if (d < bestD) {
      bestD = d;
      best = planet;
    }
  }
  return best ? { planet: best, edgeDistance: bestD } : null;
}

export function nearestSite(system, x, y, maxDistance) {
  let best = null;
  let bestD = maxDistance;
  for (const site of system.sites) {
    const d = distance(x, y, site.x, site.y) - site.radius;
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best ? { site: best, edgeDistance: bestD } : null;
}

export function nearestBody(system, x, y) {
  const planetHit = nearestPlanet(system, x, y, 1e9);
  const siteHit = nearestSite(system, x, y, 1e9);
  const stationD = distance(x, y, system.station.x, system.station.y) - system.station.radius;
  let best = { kind: 'station', body: system.station, edgeDistance: stationD };
  if (planetHit && planetHit.edgeDistance < best.edgeDistance) {
    best = { kind: 'planet', body: planetHit.planet, edgeDistance: planetHit.edgeDistance };
  }
  if (siteHit && siteHit.edgeDistance < best.edgeDistance) {
    best = { kind: 'site', body: siteHit.site, edgeDistance: siteHit.edgeDistance };
  }
  return best;
}
