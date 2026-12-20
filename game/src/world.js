// world.js — the Cloudridge valley: a meandering canyon, its river,
// golden mail rings, pine slopes, a village and the summit runway.
// Everything is a deterministic function of (x, z), so the course is the
// same on every flight and in every screenshot.

export const COURSE_LENGTH = 5600;

export function valleyCenter(z) {
  return 260 * Math.sin(z * 0.00055) + 120 * Math.sin(z * 0.0013 + 1.7);
}

function ridgeNoise(x, z) {
  return (
    Math.sin(x * 0.011 + z * 0.004) * 26 +
    Math.sin(x * 0.003 - z * 0.009 + 2.1) * 34 +
    Math.sin((x + z) * 0.017) * 12
  );
}

const RUNWAY_Z = 5350;
export const RUNWAY = {
  z: RUNWAY_Z,
  x: valleyCenter(RUNWAY_Z),
  y: 340,
  halfWidth: 34,
  length: 460,
};

function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function terrainHeight(x, z) {
  const d = Math.abs(x - valleyCenter(z));
  const wall = Math.pow(Math.max(0, d - 170) / 400, 1.65) * 430;
  let h = 34 + wall + ridgeNoise(x, z) * Math.min(1, d / 320);
  h += 26 * Math.sin(z * 0.0011 + 0.6);
  // The summit plateau the runway sits on.
  const plateau =
    smoothstep(4550, 5050, z) *
    (1 - smoothstep(240, 520, Math.abs(x - RUNWAY.x)));
  h = h * (1 - plateau) + RUNWAY.y * plateau;
  return h;
}

export function isRiver(x, z, h) {
  return Math.abs(x - valleyCenter(z)) < 58 && h < 96 && z < 4500;
}

// Twelve golden rings thread the canyon; each sits over the valley floor
// at a different height and offset, so the line keeps changing.
export function makeRings() {
  const rings = [];
  for (let i = 0; i < 12; i++) {
    const z = 520 + i * 385;
    rings.push({
      index: i,
      z,
      x: valleyCenter(z) + Math.sin(i * 1.9) * 95,
      y: 235 + Math.sin(i * 1.35 + 0.4) * 78,
      radius: 48,
      taken: false,
      missed: false,
    });
  }
  return rings;
}

// Deterministic scatter: pines on the slopes, houses in the village
// before the plateau, clouds drifting over the ridge.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function pinesNear(zFrom, zTo) {
  const pines = [];
  const row = Math.floor(zFrom / 90);
  for (let r = row; r * 90 < zTo; r++) {
    for (let k = 0; k < 5; k++) {
      const seed = r * 17 + k * 131;
      const side = hash(seed) < 0.5 ? -1 : 1;
      const z = r * 90 + hash(seed + 1) * 80;
      const x = valleyCenter(z) + side * (210 + hash(seed + 2) * 420);
      pines.push({ x, z, y: terrainHeight(x, z), s: 0.8 + hash(seed + 3) * 0.9 });
    }
  }
  return pines;
}

export function villageHouses() {
  const houses = [];
  // Two hamlets: one early in the canyon, one before the plateau,
  // windows lit against the dusk.
  for (const [baseZ, count, seed0] of [[1520, 10, 300], [3980, 14, 0]]) {
    for (let i = 0; i < count; i++) {
      const z = baseZ + i * 34 + hash(seed0 + i * 7) * 18;
      const side = i % 2 === 0 ? -1 : 1;
      const x = valleyCenter(z) + side * (120 + hash(seed0 + i * 13) * 90);
      houses.push({ x, z, y: terrainHeight(x, z), w: 26 + hash(seed0 + i * 3) * 16, lit: hash(seed0 + i * 5) > 0.2 });
    }
  }
  return houses;
}

export function cloudsNear(zFrom, zTo) {
  const clouds = [];
  const row = Math.floor(zFrom / 420);
  for (let r = row; r * 420 < zTo; r++) {
    for (let k = 0; k < 3; k++) {
      const seed = r * 41 + k * 97;
      clouds.push({
        x: valleyCenter(r * 420) + (hash(seed) - 0.5) * 1500,
        z: r * 420 + hash(seed + 1) * 380,
        y: 560 + hash(seed + 2) * 260,
        s: 90 + hash(seed + 3) * 150,
      });
    }
  }
  return clouds;
}

export const MISSIONS = [
  {
    id: 1, name: "Dawn Mail", cn: "晨邮",
    blurb: "12 rings, calm air, full tank. Learn the valley.",
    wind: 0, fuel: 100, ringBonus: 100,
  },
  {
    id: 2, name: "Canyon Rush", cn: "峡谷疾驰",
    blurb: "Same line, lean tank: throttle discipline pays.",
    wind: 0.35, fuel: 68, ringBonus: 160,
  },
  {
    id: 3, name: "Storm Post", cn: "风暴邮路",
    blurb: "Crosswind gusts in the narrows. Double ring pay.",
    wind: 1, fuel: 82, ringBonus: 220,
  },
];
