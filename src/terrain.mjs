import { BIOMES, BLOCKS } from './catalog.mjs';

export const CHUNK = 16;
export const HEIGHT = 96;

const AREA = CHUNK * CHUNK;
const VOLUME = AREA * HEIGHT;
const SEA_LEVEL = 19;
const WORLD_VERSION = 1;
const RECENT_LIMIT = 12;
const BLOCK_IDS = Object.keys(BLOCKS);
const BLOCK_INDEX = new Map(BLOCK_IDS.map((id, index) => [id, index]));
const SOLIDS = BLOCK_IDS.map((id) => BLOCKS[id].solid);
const BlockArray = BLOCK_IDS.length > 256 ? Uint16Array : Uint8Array;
const WATER = Object.freeze({ kind: 'water', amount: 16, source: false });
const LAVA = Object.freeze({ kind: 'lava', amount: 16, source: false });
const CANOPIES = {
  oak: { min: 4, extra: 2, radius: 2, tiers: [1, 2, 2, 1] },
  pine: { min: 5, extra: 3, radius: 2, tiers: [2, 1, 2, 1, 0] },
  giant: { min: 9, extra: 5, radius: 4, tiers: [2, 4, 4, 3, 2] },
  tropical: { min: 7, extra: 4, radius: 3, tiers: [2, 3, 3, 2] },
  umbrella: { min: 4, extra: 2, radius: 3, tiers: [2, 3, 2] },
  fungal: { min: 5, extra: 3, radius: 3, tiers: [2, 3, 2, 1], stalk: 'mushroom_stem', cap: 'mushroom_cap' },
};
const START_TREES = [[-9, -8], [0, -11], [7, -10], [10, -9], [-10, 8], [-13, 11], [6, 11], [-9, 14]];
const START_BUSHES = new Set(['-7,-3', '7,0', '2,7', '-4,-7', '4,9', '10,8']);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const mix = (a, b, amount) => a + (b - a) * amount;
const curve = (value) => value * value * (3 - 2 * value);
const smooth = (start, end, value) => curve(clamp((value - start) / (end - start), 0, 1));
const chunkAt = (value) => Math.floor(value / CHUNK);
const validColumn = (x, y) => Number.isSafeInteger(x) && Number.isSafeInteger(y);
const validZ = (z) => Number.isInteger(z) && z >= 0 && z < HEIGHT;
const validLocal = (x, y) => validColumn(x, y) && x >= 0 && x < CHUNK && y >= 0 && y < CHUNK;
const localAt = (value) => value - chunkAt(value) * CHUNK;
const chunkKey = (cx, cy) => `${cx},${cy}`;
const columnIndex = (x, y) => y * CHUNK + x;
const blockIndex = (x, y, z) => columnIndex(x, y) * HEIGHT + z;
const clearStart = (x, y) => x >= -5 && x <= 6 && y >= -5 && y <= 6;

function seedNumber(text) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return value;
}

function random(seed, x, y, salt = 0) {
  // Include high coordinate bits so moving 2^32 columns does not repeat a region.
  const upperX = Math.floor(x / 4294967296);
  const upperY = Math.floor(y / 4294967296);
  let value = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263)
    ^ Math.imul(upperX, 1274126177) ^ Math.imul(upperY, 15731) ^ Math.imul(salt + 1, 2246822519);
  value = Math.imul(value ^ (value >>> 13), 3266489917);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

function noise(seed, x, y, scale, salt) {
  const tx = x / scale;
  const ty = y / scale;
  const ix = Math.floor(tx);
  const iy = Math.floor(ty);
  const fx = curve(tx - ix);
  const fy = curve(ty - iy);
  const upper = mix(random(seed, ix, iy, salt), random(seed, ix + 1, iy, salt), fx);
  const lower = mix(random(seed, ix, iy + 1, salt), random(seed, ix + 1, iy + 1, salt), fx);
  return mix(upper, lower, fy) * 2 - 1;
}

function elevation(seed, x, y) {
  const continent = noise(seed, x, y, 172, 11);
  const upland = noise(seed, x, y, 87, 13);
  const ridges = noise(seed, x, y, 36, 15);
  const roughness = noise(seed, x, y, 12, 16);
  const volcanic = smooth(0.42, 0.84, noise(seed, x, y, 97, 24)) * smooth(-0.33, 0.15, continent);
  const alpine = smooth(0.02, 0.76, upland) * smooth(-0.4, 0.36, continent);
  const highlands = alpine * (18 + 21 * (1 - Math.abs(ridges)) + 5 * roughness);
  const natural = 26 + 23 * continent + 6 * upland + 5 * ridges + 1.8 * roughness + highlands + 12 * volcanic;
  const startBlend = 1 - smooth(15, 37, Math.max(Math.abs(x), Math.abs(y)));
  const ridge = 12 * Math.exp(-(((x + 16) / 6.8) ** 2 + ((y + 8) / 10) ** 2));
  const hill = 5 * Math.exp(-(((x + 5) / 9) ** 2 + ((y + 15) / 7) ** 2));
  const lowBanks = -2 * Math.exp(-(((x - 10) / 8) ** 2 + ((y - 12) / 11) ** 2));
  let height = mix(natural, 25.7 + ridge + hill + lowBanks + 0.55 * roughness, startBlend);
  if (clearStart(x, y)) height = 26;
  return { height, continent, volcanic, startBlend, roughness };
}

function hydrology(seed, x, y, relief, humidity) {
  let { height } = relief;
  let kind = null;
  let level = null;
  let shore = 0;
  if (clearStart(x, y)) return { ground: 26, kind, level, shore };

  const landMass = relief.continent > -0.49 || relief.startBlend > 0.25;
  if (landMass) {
    const belt = Math.round(x / 112);
    const starterRiver = belt === 0 ? 1 - smooth(21, 44, Math.abs(y)) : 0;
    const center = belt * 112 + 13 + mix(18 * noise(seed, belt, y, 36, 55), 2.6 * Math.sin(y / 8), starterRiver);
    const distance = Math.abs(x - center);
    const width = mix(1.8 + humidity * 1.35, 2.25, starterRiver);
    // A rock shelf interrupts the upper stretch, leaving a visible cascade on the way to the lake.
    const upstream = 23 + 3 * smooth(12, 13, -y);
    const riverLevel = Math.round(mix(22 + 4.2 * noise(seed, belt * 112, y, 69, 56), upstream, starterRiver));
    const bank = 1 - smooth(width + 0.7, width + 9, distance);
    const riverBed = riverLevel - 2.9 + 5.1 * smooth(width - 0.75, width + 1.25, distance);
    height = mix(height, riverBed, bank);
    shore = Math.max(shore, bank);
    if (bank > 0.9 && Math.round(height) <= riverLevel) {
      kind = 'water';
      level = riverLevel;
    }

    const pond = smooth(0.54, 0.82, noise(seed, x, y, 29, 57))
      * smooth(0.3, 0.53, humidity) * (1 - smooth(0.25, 0.75, relief.startBlend));
    const starterPond = 1 - smooth(0.60, 1.09, Math.hypot((x - 14) / 6, (y - 7) / 6));
    const lake = Math.max(pond, starterPond);
    const lakeLevel = starterPond > pond ? 23 : Math.round(24 + 3 * noise(seed, x, y, 103, 60));
    if (lake > 0.002 && kind === null) {
      const basinBed = lakeLevel + 1.4 - 5.6 * lake;
      height = mix(height, basinBed, smooth(0, 0.85, lake));
      shore = Math.max(shore, lake);
      if (lake > 0.31 && Math.round(height) <= lakeLevel) {
        kind = 'water';
        level = lakeLevel;
      }
    }
  }

  if (height <= SEA_LEVEL + 0.35 && relief.continent < -0.30 && relief.startBlend < 0.48) {
    kind = 'water';
    level = Math.max(level ?? SEA_LEVEL, SEA_LEVEL);
    shore = 1;
  }

  if (kind === null && relief.volcanic > 0.30 && relief.startBlend < 0.2) {
    const crater = smooth(0.38, 0.79, noise(seed, x, y, 21, 58));
    const lavaLevel = Math.round(32 + 5 * noise(seed, x, y, 101, 59));
    height = mix(height, lavaLevel + 2.2 - 6.2 * crater, crater);
    if (crater > 0.63 && Math.round(height) <= lavaLevel) {
      kind = 'lava';
      level = lavaLevel;
    }
  }

  const ground = clamp(Math.round(height), 5, HEIGHT - 20);
  if (level === null || level < ground) return { ground, kind: null, level: null, shore };
  return { ground, kind, level, shore };
}

function chooseBiome(seed, x, y, relief, ground, temperature, humidity, liquidKind, shore) {
  if (clearStart(x, y)) return 'grassland';
  if (relief.startBlend > 0.84) return x < -6 || y < -6 ? 'temperate_forest' : 'grassland';
  if (liquidKind === 'lava' || (relief.volcanic > 0.42 && relief.startBlend < 0.44)) return 'volcanic';
  if (ground < SEA_LEVEL - 1 && relief.continent < -0.30 && liquidKind === 'water') return 'ocean';
  if (ground <= SEA_LEVEL + 3 && relief.continent < -0.25) return 'coast';
  if (temperature < -4 || (ground > 56 && temperature < 7)) return 'snow';
  if (ground > 47) return 'mountains';
  if (temperature < 3) return 'tundra';
  if (temperature < 11.5 && humidity > 0.42) return 'conifer_forest';
  if (temperature > 20 && humidity < 0.29 && shore < 0.5) return 'desert';
  if (temperature > 20 && humidity < 0.44) return 'savanna';
  if (humidity > 0.72 && ground < 30 && shore > 0.40) return 'swamp';
  const magical = noise(seed, x, y, 61, 43);
  if (humidity > 0.55 && magical > 0.57) return 'magical_woods';
  if (humidity > 0.58 && magical < -0.50) return 'mushroom_forest';
  if (temperature > 23 && humidity > 0.63) return 'rainforest';
  if (humidity > 0.64 && noise(seed, x, y, 53, 44) > 0.12) return 'giant_forest';
  return humidity + noise(seed, x, y, 43, 45) * 0.11 > 0.54 ? 'temperate_forest' : 'grassland';
}

function cavesFor(seed, x, y, ground, naturallyWet) {
  const ranges = [];
  if (!naturallyWet && x >= -23 && x <= -8 && Math.abs(y + 5 - (x + 15) * 0.08) < (x > -12 ? 1.75 : 2.8)) {
    const floor = 26 - Math.min(5, Math.floor(Math.max(0, -x - 10) / 2));
    ranges.push({ floor, ceil: x >= -10 ? Math.max(floor + 1, ground - 1) : floor + 2, crystal: x <= -15 });
  }
  if (Math.max(Math.abs(x), Math.abs(y)) < 13) return ranges;
  for (let level = 0; level < 2; level++) {
    const contour = Math.abs(noise(seed, x, y, 31 - level * 6, 64 + level * 6));
    const hollow = noise(seed, x, y, 47, 65 + level * 6);
    const width = 0.085 + 0.075 * smooth(-0.58, 0.48, hollow);
    if (contour >= width || hollow < -0.55) continue;
    const crystal = noise(seed, x, y, 40, 66 + level * 6) > 0.10;
    const center = Math.round(5 + level * 10 + Math.max(0, ground - 25) * 0.24 + 4 * hollow);
    const tall = clamp(Math.floor(2.1 + 2.5 * (1 - contour / width) + hollow), 2, 5);
    const floor = Math.max(2, center - Math.floor(tall / 2));
    const entrance = level === 1 && !naturallyWet && ground > 28 && hollow > 0.64
      && noise(seed, x, y, 14, 73) < -0.53;
    const ceil = entrance ? ground - 1 : Math.min(ground - 3, floor + tall - 1);
    if (ceil >= floor + 1) ranges.push({ floor, ceil, crystal });
  }
  return ranges;
}

function planColumn(seed, x, y) {
  const relief = elevation(seed, x, y);
  const regionalWet = noise(seed, x, y, 133, 33);
  const wetDetail = noise(seed, x, y, 54, 34);
  const inlandHumidity = clamp(0.53 + 0.36 * regionalWet + 0.14 * wetDetail - 0.21 * relief.volcanic, 0.03, 0.98);
  const { ground, kind, level, shore } = hydrology(seed, x, y, relief, inlandHumidity);
  const temperature = mix(15.4 + 19 * noise(seed, x, y, 160, 31) + 4.8 * noise(seed, x, y, 78, 32)
    - (ground - 26) * 0.43 + 12 * relief.volcanic, 18 - (ground - 26) * 0.48, relief.startBlend);
  const humidity = clamp(mix(inlandHumidity, 0.52, relief.startBlend) + 0.12 * shore, 0.02, 1);
  const biome = chooseBiome(seed, x, y, relief, ground, temperature, humidity, kind, shore);
  // Material and vegetation boundaries feather within the same continuous climate fields.
  const transition = 0.65 * noise(seed, x, y, 13, 46) + 0.35 * noise(seed, x, y, 4, 47);
  const profile = relief.startBlend > 0.7 ? BIOMES[biome] : BIOMES[chooseBiome(
    seed, x, y, relief, ground, temperature + transition * 3.8, humidity + transition * 0.10, kind, shore,
  )];
  const frozen = kind === 'water' && temperature < -1.8 && ground >= level - 4;
  const maxZ = (level ?? 0) - (frozen ? 1 : 0);
  const liquid = kind !== null && maxZ >= ground ? Object.freeze({ kind, minZ: ground, maxZ }) : null;
  const caves = cavesFor(seed, x, y, ground, kind !== null);
  const crystalline = caves.find((cave) => cave.crystal);
  const rockExposure = x >= -13 && x <= -8 && y >= 0 && y <= 6;
  const soilRoll = random(seed, x, y, 28);
  let surface = profile.surface;
  let subsoil = profile.subsoil;
  if (clearStart(x, y)) surface = 'grass';
  else if (rockExposure) surface = soilRoll < 0.88 ? 'stone' : 'gravel';
  else if (kind === 'lava') surface = soilRoll < 0.38 ? 'obsidian' : 'basalt';
  else if (kind === 'water' && (biome !== 'swamp' || soilRoll > 0.37)) surface = soilRoll < 0.23 ? 'gravel' : 'sand';
  else if (shore > 0.78 && (biome === 'swamp' || soilRoll > 0.72)) surface = soilRoll < 0.45 ? 'wet_dirt' : 'mud';
  else if (biome === 'mountains' && (soilRoll > 0.75 || relief.roughness > 0.5)) surface = 'granite';
  else if (biome === 'coast' && soilRoll < 0.17) surface = 'clay';
  else if (biome === 'grassland' && soilRoll < 0.015) surface = 'gravel';
  else if (profile.surface === 'moss' && soilRoll > 0.80) surface = 'grass';
  if (kind === 'water' && biome !== 'swamp') subsoil = soilRoll > 0.75 ? 'clay' : 'sand';

  return {
    climate: Object.freeze({
      biome, temperature, humidity, ground,
      waterline: liquid?.kind === 'water' ? liquid.maxZ : null,
      undergroundBiome: crystalline ? 'crystal_caves' : null,
      caveFloor: crystalline?.floor ?? null,
    }),
    profile, surface, subsoil, liquid, caves, ice: frozen ? level : null,
    starter: relief.startBlend > 0.84,
    stratum: noise(seed, x, y, 23, 76),
  };
}

function oreIn(seed, x, y, z, ground, profile, starter) {
  const size = 5;
  const gx = Math.floor(x / size);
  const gy = Math.floor(y / size);
  const layer = Math.floor(z / size);
  const salt = 600 + layer * 12;
  const chance = random(seed, gx, gy, salt);
  if (chance > (profile.id === 'mountains' || profile.id === 'volcanic' ? 0.30 : 0.22)) return null;
  const centerX = gx * size + random(seed, gx, gy, salt + 1) * (size - 1);
  const centerY = gy * size + random(seed, gx, gy, salt + 2) * (size - 1);
  const centerZ = layer * size + random(seed, gx, gy, salt + 3) * (size - 1);
  const distance = (x - centerX) ** 2 + (y - centerY) ** 2 + ((z - centerZ) * 1.25) ** 2;
  if (distance > 4 + 4 * random(seed, gx, gy, salt + 4)) return null;
  const roll = random(seed, gx, gy, salt + 5);
  if (starter && z < ground - 5 && z < 14 && roll < 0.32) return 'iron';
  return profile.minerals[Math.floor(roll * profile.minerals.length)];
}

function buildColumn(seed, x, y, column, blocks, offset) {
  const { climate: { ground }, surface, subsoil, profile, caves, liquid, starter, stratum } = column;
  const soilDepth = 2 + Math.floor(2.5 * random(seed, x, y, 78));
  blocks[offset] = BLOCK_INDEX.get('bedrock');
  for (let z = 1; z < ground; z++) {
    let id;
    const hollow = caves.find((part) => z >= part.floor && z <= part.ceil);
    if (hollow) continue;
    const rim = caves.some((part) => part.crystal && (z === part.floor - 1 || z === part.ceil + 1));
    if (z === ground - 1) id = surface;
    else if (rim) {
      const roll = random(seed, x, y, 83 + z);
      id = roll < 0.22 ? 'crystal' : roll < 0.57 ? 'slate' : 'marble';
    } else if (z >= ground - 1 - soilDepth) {
      id = surface === 'stone' || surface === 'obsidian' ? profile.rocks[0] : subsoil;
      if (starter && x < -7 && x > -17 && y >= -5 && y <= 7 && random(seed, x, y, 200 + z) < 0.13) id = 'copper';
    } else {
      const layer = Math.floor((z + stratum * 4) / 7);
      const rock = profile.rocks[(layer % profile.rocks.length + profile.rocks.length) % profile.rocks.length];
      id = oreIn(seed, x, y, z, ground, profile, starter) ?? rock;
    }
    blocks[offset + z] = BLOCK_INDEX.get(id);
  }
  if (column.ice !== null) blocks[offset + column.ice] = BLOCK_INDEX.get('ice');
  if (clearStart(x, y) || caves.some((part) => part.ceil >= ground - 1)) return;
  const roll = random(seed, x, y, 91);
  const flora = profile.flora;
  if (liquid !== null && liquid.kind === 'water') {
    const reeds = flora.aquatic ?? (starter ? 0.11 : 0.055);
    if (column.ice === null && liquid.maxZ - ground < 3 && roll < reeds) blocks[offset + ground] = BLOCK_INDEX.get('aquatic_plant');
  } else if (column.ice === null && liquid === null) {
    let cover = roll < flora.cover ? flora.ground : null;
    if (START_BUSHES.has(`${x},${y}`)) cover = 'bush';
    else if (!cover && starter && roll > 0.942 && surface !== 'stone') cover = 'flower';
    if (cover) blocks[offset + ground] = BLOCK_INDEX.get(cover);
  }
}

function placeVegetation(seed, originX, originY, blocks, columns) {
  const atColumn = (x, y) => {
    const lx = x - originX;
    const ly = y - originY;
    return validLocal(lx, ly) ? columns[columnIndex(lx, ly)] : planColumn(seed, x, y);
  };
  const grow = (x, y, column, style) => {
    if (!style || column.liquid || column.ice !== null || column.caves.some((cave) => cave.ceil >= column.climate.ground - 1)) return;
    const shape = CANOPIES[style];
    const floor = column.climate.ground;
    const trunk = shape.min + Math.floor(random(seed, x, y, 99) * shape.extra);
    const crown = Math.min(floor + trunk, HEIGHT - 4);
    const stalk = shape.stalk ?? 'log';
    const cap = shape.cap ?? 'leaves';
    const put = (wx, wy, z, id, replace = false) => {
      const lx = wx - originX;
      const ly = wy - originY;
      if (!validLocal(lx, ly) || !validZ(z) || clearStart(wx, wy)) return;
      const liquid = columns[columnIndex(lx, ly)].liquid;
      if (liquid && z >= liquid.minZ && z <= liquid.maxZ) return;
      const index = blockIndex(lx, ly, z);
      if (!SOLIDS[blocks[index]] || (replace && blocks[index] === BLOCK_INDEX.get('leaves'))) blocks[index] = BLOCK_INDEX.get(id);
    };
    for (let z = floor; z < crown; z++) put(x, y, z, stalk, true);
    for (let tier = 0; tier < shape.tiers.length; tier++) {
      const radius = shape.tiers[tier];
      const z = crown - shape.tiers.length + tier + 2;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const rough = random(seed, x + dx, y + dy, z + 901);
          if (dx * dx + dy * dy <= radius * radius + 0.95 + rough) put(x + dx, y + dy, z, cap);
        }
      }
    }
    if (style === 'giant' || style === 'tropical') {
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        put(x + dx, y + dy, floor, 'root');
        for (let z = crown - 6; z < crown - 2; z++) put(x + dx * shape.radius, y + dy * shape.radius, z, 'vine');
      }
    }
  };
  const spacing = 5;
  const margin = 4;
  const within = (x, y) => x >= originX - margin && x < originX + CHUNK + margin
    && y >= originY - margin && y < originY + CHUNK + margin;
  for (let by = Math.floor((originY - margin) / spacing); by <= Math.floor((originY + CHUNK + margin - 1) / spacing); by++) {
    for (let bx = Math.floor((originX - margin) / spacing); bx <= Math.floor((originX + CHUNK + margin - 1) / spacing); bx++) {
      const x = bx * spacing + Math.floor(spacing * random(seed, bx, by, 97));
      const y = by * spacing + Math.floor(spacing * random(seed, bx, by, 98));
      if (!within(x, y) || Math.max(Math.abs(x), Math.abs(y)) < 14) continue;
      const plan = atColumn(x, y);
      if (random(seed, bx, by, 100) < plan.profile.flora.density) grow(x, y, plan, plan.profile.flora.tree);
    }
  }
  for (const [x, y] of START_TREES) {
    if (within(x, y)) grow(x, y, atColumn(x, y), y < -9 ? 'pine' : 'oak');
  }
}

class Chunk {
  constructor(seed, cx, cy, change = null) {
    this.cx = cx;
    this.cy = cy;
    this.revision = change?.revision ?? 0;
    this.edits = change?.blocks ?? null;
    this.base = new BlockArray(VOLUME);
    this.tops = new Uint8Array(AREA);
    this.supports = new Uint8Array(AREA);
    this.columns = Array(AREA);
    const originX = cx * CHUNK;
    const originY = cy * CHUNK;
    for (let y = 0; y < CHUNK; y++) {
      for (let x = 0; x < CHUNK; x++) {
        const index = columnIndex(x, y);
        const wx = originX + x;
        const wy = originY + y;
        const column = planColumn(seed, wx, wy);
        this.columns[index] = column;
        buildColumn(seed, wx, wy, column, this.base, index * HEIGHT);
      }
    }
    placeVegetation(seed, originX, originY, this.base, this.columns);
    for (let index = 0; index < AREA; index++) this.refreshColumn(index);
  }

  blockAt(index) {
    return this.edits?.get(index) ?? this.base[index];
  }

  refreshColumn(index) {
    const offset = index * HEIGHT;
    let top = HEIGHT - 1;
    while (top > 0 && this.blockAt(offset + top) === 0) top--;
    let ground = top;
    while (ground > 0 && !SOLIDS[this.blockAt(offset + ground)]) ground--;
    this.tops[index] = top;
    this.supports[index] = ground;
  }

  getBlock(x, y, z) {
    if (!validLocal(x, y) || !validZ(z)) return 'air';
    return BLOCK_IDS[this.blockAt(blockIndex(x, y, z))];
  }

  top(x, y, ceiling = HEIGHT - 1) {
    if (!validLocal(x, y) || !(ceiling >= 0)) return -1;
    const column = columnIndex(x, y);
    const top = this.tops[column];
    if (top <= ceiling) return top;
    const offset = column * HEIGHT;
    let z = Math.floor(ceiling);
    while (z > 0 && this.blockAt(offset + z) === 0) z--;
    return z;
  }

  surface(x, y, ceiling = HEIGHT - 1) {
    if (!validLocal(x, y) || !(ceiling >= 0)) return 0;
    const column = columnIndex(x, y);
    const ground = this.supports[column];
    if (ground <= ceiling) return ground + 1;
    const offset = column * HEIGHT;
    let z = Math.floor(ceiling);
    while (z > 0 && !SOLIDS[this.blockAt(offset + z)]) z--;
    return z + 1;
  }

  column(x, y) {
    return validLocal(x, y) ? this.columns[columnIndex(x, y)].climate : null;
  }

  liquidSpan(x, y) {
    return validLocal(x, y) ? this.columns[columnIndex(x, y)].liquid : null;
  }

  naturalLiquid(x, y, z) {
    const liquid = this.liquidSpan(x, y);
    if (liquid === null || z < liquid.minZ || z > liquid.maxZ || !validZ(z)) return null;
    return liquid.kind === 'water' ? WATER : LAVA;
  }
}

function sameVisibility(first, next) {
  if (first.size !== next.size) return false;
  for (const [key, rows] of next) {
    const previous = first.get(key);
    if (!previous || rows.some((row, i) => row !== previous[i])) return false;
  }
  return true;
}

export class VoxelWorld {
  constructor(seed = 'ramaje') {
    this.seed = String(seed);
    this.seedValue = seedNumber(this.seed);
    this.chunks = new Map();
    this.revision = 0;
    this.fogRevision = 0;
    this.recent = new Map();
    this.changes = new Map();
    this.explored = new Map();
    this.visible = new Map();
    this.streamSignature = '';
  }

  remember(key, chunk) {
    this.recent.delete(key);
    this.recent.set(key, chunk);
    if (this.recent.size > RECENT_LIMIT) this.recent.delete(this.recent.keys().next().value);
    return chunk;
  }

  getChunk(cx, cy) {
    if (!validColumn(cx, cy)) throw new RangeError('Las coordenadas del chunk deben ser enteros seguros.');
    const key = chunkKey(cx, cy);
    const loaded = this.chunks.get(key);
    if (loaded) return loaded;
    return this.remember(key, this.recent.get(key) ?? new Chunk(this.seedValue, cx, cy, this.changes.get(key)));
  }

  getBlock(x, y, z) {
    if (!validColumn(x, y) || !validZ(z)) return 'air';
    return this.getChunk(chunkAt(x), chunkAt(y)).getBlock(localAt(x), localAt(y), z);
  }

  setBlock(x, y, z, id) {
    if (!validColumn(x, y) || !validZ(z) || z === 0 || !BLOCK_INDEX.has(id)) return false;
    const chunk = this.getChunk(chunkAt(x), chunkAt(y));
    const lx = localAt(x);
    const ly = localAt(y);
    const index = blockIndex(lx, ly, z);
    const value = BLOCK_INDEX.get(id);
    if (chunk.blockAt(index) === value) return false;
    const key = chunkKey(chunk.cx, chunk.cy);
    const edits = chunk.edits ?? new Map();
    if (value === chunk.base[index]) edits.delete(index);
    else edits.set(index, value);
    chunk.edits = edits.size ? edits : null;
    chunk.revision = ++this.revision;
    if (edits.size) this.changes.set(key, { blocks: edits, revision: chunk.revision });
    else this.changes.delete(key);
    chunk.refreshColumn(columnIndex(lx, ly));
    return true;
  }

  surface(x, y, ceiling = HEIGHT - 1) {
    if (!validColumn(x, y)) return 0;
    return this.getChunk(chunkAt(x), chunkAt(y)).surface(localAt(x), localAt(y), ceiling);
  }

  column(x, y) {
    if (!validColumn(x, y)) return null;
    const key = chunkKey(chunkAt(x), chunkAt(y));
    const chunk = this.chunks.get(key) ?? this.recent.get(key);
    return chunk ? chunk.column(localAt(x), localAt(y)) : planColumn(this.seedValue, x, y).climate;
  }

  naturalLiquid(x, y, z) {
    if (!validColumn(x, y) || !validZ(z)) return null;
    const key = chunkKey(chunkAt(x), chunkAt(y));
    const chunk = this.chunks.get(key) ?? this.recent.get(key);
    if (chunk) return chunk.naturalLiquid(localAt(x), localAt(y), z);
    const liquid = planColumn(this.seedValue, x, y).liquid;
    if (liquid === null || z < liquid.minZ || z > liquid.maxZ) return null;
    return liquid.kind === 'water' ? WATER : LAVA;
  }

  stream(x, y, radius = 2, pins = []) {
    if (!validColumn(Math.floor(x), Math.floor(y))) return this.chunks;
    const cx = chunkAt(x);
    const cy = chunkAt(y);
    const range = Number.isFinite(radius) ? Math.max(0, Math.floor(radius)) : 2;
    const pinnedCenters = new Set();
    for (const pin of pins) {
      if (validColumn(Math.floor(pin.x), Math.floor(pin.y))) pinnedCenters.add(chunkKey(chunkAt(pin.x), chunkAt(pin.y)));
    }
    const signature = `${cx},${cy},${range}/${Array.from(pinnedCenters).sort().join('/')}`;
    if (signature === this.streamSignature) return this.chunks;
    this.streamSignature = signature;
    const wanted = new Map();
    const add = (centerX, centerY, count) => {
      for (let ty = centerY - count; ty <= centerY + count; ty++) {
        for (let tx = centerX - count; tx <= centerX + count; tx++) wanted.set(chunkKey(tx, ty), [tx, ty]);
      }
    };
    add(cx, cy, range);
    for (const pin of pinnedCenters) {
      const [px, py] = pin.split(',').map(Number);
      add(px, py, 1);
    }
    for (const [key, [tx, ty]] of wanted) {
      if (this.chunks.has(key)) continue;
      const chunk = this.getChunk(tx, ty);
      this.recent.delete(key);
      this.chunks.set(key, chunk);
    }
    for (const [key, chunk] of this.chunks) {
      if (wanted.has(key)) continue;
      this.chunks.delete(key);
      this.remember(key, chunk);
    }
    return this.chunks;
  }

  reveal(observers = []) {
    const next = new Map();
    for (const observer of observers) {
      const x = Math.floor(observer.x);
      const y = Math.floor(observer.y);
      const radius = observer.radius;
      if (!validColumn(x, y) || !Number.isFinite(radius) || radius < 0) continue;
      const range = Math.floor(radius);
      for (let dy = -range; dy <= range; dy++) {
        const span = Math.floor(Math.sqrt(radius * radius - dy * dy));
        const wy = y + dy;
        const cy = chunkAt(wy);
        const row = localAt(wy);
        for (let cx = chunkAt(x - span); cx <= chunkAt(x + span); cx++) {
          const key = chunkKey(cx, cy);
          const rows = next.get(key) ?? new Uint16Array(CHUNK);
          const start = Math.max(0, x - span - cx * CHUNK);
          const end = Math.min(CHUNK - 1, x + span - cx * CHUNK);
          rows[row] |= ((1 << (end - start + 1)) - 1) << start;
          next.set(key, rows);
        }
      }
    }
    if (sameVisibility(this.visible, next)) return;
    for (const [key, rows] of next) {
      const explored = this.explored.get(key) ?? new Uint16Array(CHUNK);
      for (let i = 0; i < CHUNK; i++) explored[i] |= rows[i];
      this.explored.set(key, explored);
    }
    this.visible = next;
    this.fogRevision++;
  }

  visibility(x, y) {
    if (!validColumn(x, y)) return 0;
    const key = chunkKey(chunkAt(x), chunkAt(y));
    const row = localAt(y);
    const bit = 1 << localAt(x);
    if ((this.visible.get(key)?.[row] & bit) !== 0) return 2;
    return (this.explored.get(key)?.[row] & bit) !== 0 ? 1 : 0;
  }

  snapshot() {
    const edits = Array.from(this.changes, ([key, { blocks }]) => [
      ...key.split(',').map(Number),
      Array.from(blocks, ([i, id]) => [i, BLOCK_IDS[id]]).sort((a, b) => a[0] - b[0]),
    ]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const explored = Array.from(this.explored, ([key, rows]) => [...key.split(',').map(Number), Array.from(rows)])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return { version: WORLD_VERSION, seed: this.seed, edits, explored };
  }

  static fromSnapshot(data) {
    if (!data || data.version !== WORLD_VERSION) throw new Error('La versión del terreno guardado no es compatible.');
    const world = new VoxelWorld(data.seed);
    for (const [cx, cy, entries] of data.edits ?? []) {
      if (!validColumn(cx, cy) || !Array.isArray(entries)) continue;
      const blocks = new Map();
      for (const [index, id] of entries) {
        if (Number.isInteger(index) && index > 0 && index < VOLUME && index % HEIGHT !== 0 && BLOCK_INDEX.has(id)) {
          blocks.set(index, BLOCK_INDEX.get(id));
        }
      }
      if (blocks.size) world.changes.set(chunkKey(cx, cy), { blocks, revision: 1 });
    }
    for (const [cx, cy, rows] of data.explored ?? []) {
      if (validColumn(cx, cy) && Array.isArray(rows) && rows.length === CHUNK) {
        const bits = Uint16Array.from(rows);
        if (bits.some((row) => row !== 0)) world.explored.set(chunkKey(cx, cy), bits);
      }
    }
    world.revision = world.changes.size ? 1 : 0;
    world.fogRevision = world.explored.size ? 1 : 0;
    return world;
  }
}
