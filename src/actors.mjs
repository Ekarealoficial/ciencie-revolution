import { Inventory, ITEMS } from './inventory.mjs';
import { sameCell } from './navigation.mjs';

const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const packSlots = Object.freeze(['blanket', 'saddle', 'pack']);
export const EQUIPMENT_SLOTS = Object.freeze({
  settler: Object.freeze(['head', 'torso', 'legs', 'feet', 'hands', 'back', 'accessory']),
  donkey: packSlots,
  llama: packSlots,
});

const PROFILES = [
  { age: 33, personality: 'Metódica', stats: [8, 5, 7, 8, 2.15, 42], colors: ['#b97551', '#3f2927', '#af6a40', '#433b37'], skills: { mining: 2 } },
  { age: 24, personality: 'Sociable', stats: [5, 9, 6, 6, 2.65, 29], colors: ['#e5b183', '#563a23', '#365e62', '#475c65'], skills: { farming: 2 } },
  { age: 42, personality: 'Observador', stats: [6, 6, 9, 7, 2.2, 33], colors: ['#9f654c', '#493435', '#7f6caa', '#434458'], skills: { carpentry: 3 } },
  { age: 29, personality: 'Resuelta', stats: [9, 7, 5, 9, 2.45, 46], colors: ['#d69a72', '#713e31', '#536a43', '#423c32'], skills: { construction: 2 } },
  { age: 36, personality: 'Sereno', stats: [6, 6, 8, 8, 2.25, 36], colors: ['#8f5e49', '#33292a', '#ad8450', '#555353'], skills: { cooking: 3 } },
  { age: 22, personality: 'Curiosa', stats: [5, 8, 9, 6, 2.5, 28], colors: ['#dda37b', '#80523a', '#537c91', '#404f60'], skills: { research: 2 } },
];

const STAT_KEYS = ['strength', 'agility', 'intelligence', 'endurance', 'speed', 'carry'];
const COLOR_KEYS = ['skin', 'hair', 'shirt', 'trousers'];
const GENETIC_KEYS = ['skin', 'hair', 'eyes', 'hairStyle'];
const HUMAN_HAIR = ['crop', 'swept', 'curls'];
const HUMAN_EYES = ['#513328', '#664533', '#424f53', '#685938', '#563634', '#69674a'];
const STRENGTH_SKILLS = new Set(['mining', 'construction', 'hauling', 'smithing']);
const AGILITY_SKILLS = new Set(['fishing', 'hunting', 'gathering', 'farming']);
const SKILL_ALIASES = new Map(Object.entries({
  mine: 'mining', builder: 'construction', build: 'construction', hauler: 'hauling',
  carry: 'hauling', transport: 'hauling', forge: 'smithing', fish: 'fishing',
  hunt: 'hunting', gather: 'gathering', gatherer: 'gathering', harvest: 'farming',
  farmer: 'farming', crafter: 'crafting',
}));

function attributes(keys, values) {
  return Object.fromEntries(keys.map((key, index) => [key, values[index]]));
}

function settlerSpecies(label, looks) {
  const keys = [...COLOR_KEYS, 'hairStyle', 'eyes'];
  return Object.freeze({ label, looks: Object.freeze(looks.map(look => Object.freeze(attributes(keys, look)))) });
}

export const HUMAN_SPECIES = Object.freeze({
  human: settlerSpecies('Humano', PROFILES.map(({ colors }, index) => [
    ...colors, HUMAN_HAIR[index % HUMAN_HAIR.length], HUMAN_EYES[index],
  ])),
  elf: settlerSpecies('Elfo', [
    ['#dfb49a', '#e6d5a8', '#3c7868', '#3c5361', 'braid', '#75a595'],
    ['#b78672', '#60414c', '#548a8f', '#443b58', 'swept', '#a9b79c'],
    ['#9c756a', '#cbaa6a', '#527d55', '#455a46', 'braid', '#809cbb'],
  ]),
  orc: settlerSpecies('Orco', [
    ['#788f52', '#472d35', '#a36047', '#53423c', 'crest', '#d9a268'],
    ['#5e8461', '#afaaa0', '#9b794d', '#4b5053', 'crest', '#d5b97c'],
    ['#70937a', '#5d352b', '#80605b', '#444b42', 'crop', '#dc9c70'],
  ]),
});

function profileNumber(index) {
  return ((Math.trunc(index) % PROFILES.length) + PROFILES.length) % PROFILES.length || 0;
}

function settlerSpeciesId(id) {
  return typeof id === 'string' && Object.hasOwn(HUMAN_SPECIES, id) ? id : 'human';
}

function settlerLook(speciesId, index) {
  const { looks } = HUMAN_SPECIES[speciesId];
  return looks[index % looks.length];
}

function naturalTraits(look, overrides) {
  return Object.fromEntries(GENETIC_KEYS.map(key => {
    const value = overrides?.[key];
    return [key, typeof value === 'string' && value.length ? value : look[key]];
  }));
}

function species(label, definition) {
  return Object.freeze({
    label, name: label, classification: 'passive', movement: 'land', behavior: 'forage',
    health: 24, speed: 1.45, endurance: 5, defense: 1, attack: 5, range: 1.45,
    interval: 1.3, roam: 7, group: 0, rest: 'night', reproduction: 200,
    food: [], prey: [], habitats: [], animation: 'walk', sound: [290, 0.09, 'sine'],
    colors: ['#996d50', '#765138', '#9e805f', '#624e44'],
    ...definition,
  });
}

function packSpecies(label, definition, variants) {
  const coats = Object.freeze(Object.fromEntries(Object.entries(variants).map(([id, colors]) => [id, Object.freeze(colors)])));
  return species(label, {
    behavior: 'graze', animation: 'trot', food: ['grass', 'bush'],
    ...definition, colors: Object.values(coats)[0], variants: coats,
  });
}

export const PACK_SPECIES = Object.freeze({
  donkey: packSpecies('Burro', {
    slots: 20, maxWeight: 96, health: 49, speed: 1.48, endurance: 8, group: 4, reproduction: 210,
    habitats: ['grassland', 'savanna', 'desert'], sound: [190, 0.29, 'triangle'],
    drops: { hide: 2, raw_meat: 3 },
  }, {
    gray: ['#938e85', '#4d4540', '#bcb1a3', '#625a55'],
    bay: ['#a47959', '#513d36', '#c2a182', '#71594e'],
    dun: ['#a69c78', '#625449', '#c4bb96', '#726550'],
  }),
  llama: packSpecies('Llama', {
    slots: 18, maxWeight: 78, health: 44, speed: 1.62, endurance: 7, group: 4, reproduction: 195,
    habitats: ['grassland', 'mountains', 'savanna'], sound: [280, 0.18, 'triangle'],
    drops: { wool: 3, raw_meat: 2 },
  }, {
    cream: ['#dfccaa', '#b09373', '#eee0c4', '#8d7863'],
    russet: ['#b88767', '#875b4a', '#d9ad86', '#74584e'],
    piebald: ['#cfc1a8', '#735849', '#eee2cc', '#70594f'],
  }),
});

export const SPECIES = Object.freeze({
  sheep: species('Oveja', {
    behavior: 'graze', health: 31, speed: 1.35, group: 6, reproduction: 130,
    food: ['grass'], habitats: ['grassland', 'temperate_forest', 'savanna'],
    animation: 'graze', sound: [410, 0.22, 'triangle'], colors: ['#d2cbbc', '#fcf2d8', '#e3d8c0', '#8f7462'],
    drops: { wool: 2, raw_meat: 2 },
  }),
  cow: species('Vaca', {
    behavior: 'graze', health: 54, speed: 1.02, defense: 3, attack: 10, group: 5,
    food: ['grass', 'bush'], habitats: ['grassland', 'temperate_forest', 'savanna'],
    animation: 'graze', sound: [152, 0.38, 'triangle'], colors: ['#e2c0a1', '#684635', '#a8785a', '#513c34'],
    drops: { leather: 2, raw_meat: 4 },
  }),
  rabbit: species('Conejo', {
    behavior: 'flee', health: 16, speed: 2.7, defense: 0, range: 0.75, roam: 6, reproduction: 98,
    food: ['grass', 'bush', 'moss', 'root'], habitats: ['grassland', 'temperate_forest', 'conifer_forest', 'savanna', 'tundra', 'snow', 'desert'],
    animation: 'hop', sound: [470, 0.07, 'sine'], colors: ['#b99a76', '#94785c', '#cfbf9f', '#7d6656'],
    drops: { hide: 1, raw_meat: 1 },
  }),
  deer: species('Ciervo', {
    behavior: 'flee', health: 38, speed: 2.35, endurance: 7, group: 4, roam: 9,
    food: ['bush', 'leaves', 'grass', 'moss'], habitats: ['temperate_forest', 'conifer_forest', 'giant_forest', 'tundra', 'mountains', 'magical_woods'],
    animation: 'trot', sound: [320, 0.13, 'sine'], colors: ['#bf8b57', '#7e4f35', '#a56e47', '#5b4638'],
    drops: { leather: 2, raw_meat: 3, antlers: 1 },
  }),
  chicken: species('Gallina', {
    behavior: 'peck', health: 16, speed: 1.8, defense: 0, group: 4, reproduction: 95,
    food: ['grass', 'bush', 'flower'], habitats: ['grassland', 'temperate_forest', 'rainforest', 'savanna'],
    animation: 'peck', sound: [650, 0.08, 'triangle'], colors: ['#eac98c', '#ae4532', '#ece0c3', '#b68346'],
    drops: { feathers: 2, raw_meat: 1 },
  }),
  boar: species('Jabalí', {
    classification: 'neutral', behavior: 'territorial', health: 42, speed: 1.95, attack: 13, defense: 4, roam: 7, group: 3,
    food: ['grass', 'bush', 'mushroom', 'turf'], habitats: ['temperate_forest', 'conifer_forest', 'giant_forest', 'rainforest', 'swamp', 'mushroom_forest'],
    animation: 'trot', sound: [180, 0.17, 'triangle'], colors: ['#7b6656', '#4a413b', '#a48a72', '#403937'],
    drops: { leather: 2, raw_meat: 3 },
  }),
  wolf: species('Lobo', {
    classification: 'hostile', behavior: 'pack', health: 42, speed: 2.42, attack: 13, defense: 3, interval: 0.95,
    endurance: 8, roam: 10, group: 7, rest: 'day', prey: ['sheep', 'rabbit', 'deer', 'chicken'],
    habitats: ['temperate_forest', 'conifer_forest', 'giant_forest', 'tundra', 'snow', 'mountains'],
    animation: 'trot', sound: [242, 0.28, 'triangle'], colors: ['#7f878a', '#57606b', '#a0a3a0', '#424b54'],
    drops: { fur: 2 },
  }),
  bear: species('Oso', {
    classification: 'neutral', behavior: 'territorial', health: 79, speed: 1.75, attack: 18, defense: 6, range: 1.8, interval: 1.9,
    endurance: 9, roam: 8, food: ['bush', 'grass'], prey: ['rabbit', 'fish'],
    habitats: ['conifer_forest', 'giant_forest', 'temperate_forest', 'snow', 'mountains'],
    animation: 'lumber', sound: [96, 0.32, 'triangle'], colors: ['#8f6c51', '#553f32', '#96664c', '#423631'],
    drops: { fur: 4 },
  }),
  fox: species('Zorro', {
    classification: 'neutral', behavior: 'stalk', health: 29, speed: 2.7, attack: 9, defense: 1, roam: 11, rest: 'day',
    prey: ['rabbit', 'chicken'], food: ['bush', 'root'], habitats: ['grassland', 'temperate_forest', 'conifer_forest', 'desert', 'savanna', 'tundra', 'snow', 'magical_woods'],
    animation: 'trot', sound: [378, 0.18, 'triangle'], colors: ['#bc7044', '#814331', '#e4c8a2', '#4f3d38'],
    drops: { fur: 1 },
  }),
  dragonfly: species('Libélula', {
    movement: 'air', behavior: 'shore', health: 12, speed: 3.1, altitude: 2, attack: 0, defense: 0, roam: 6, group: 4,
    habitats: ['grassland', 'temperate_forest', 'rainforest', 'swamp', 'coast'],
    animation: 'flutter', sound: [810, 0.06, 'sine'], colors: ['#4fa7a1', '#2e7772', '#c0e9dd', '#388986'],
    drops: { delicate_wings: 2 },
  }),
  fish: species('Pez', {
    movement: 'water', behavior: 'school', health: 14, speed: 1.4, defense: 0, attack: 0, roam: 8, group: 6,
    habitats: ['grassland', 'temperate_forest', 'conifer_forest', 'giant_forest', 'rainforest', 'swamp', 'savanna', 'tundra', 'coast', 'ocean', 'magical_woods'],
    animation: 'swim', sound: [560, 0.1, 'sine'], colors: ['#79b2c3', '#4e778a', '#b0d4df', '#426578'],
    drops: { fish: 1 },
  }),
  bee: species('Abeja', {
    movement: 'air', behavior: 'pollinate', health: 10, speed: 2.3, altitude: 1, defense: 0, attack: 0, roam: 5, group: 5,
    food: ['flower', 'bush'], habitats: ['grassland', 'temperate_forest', 'rainforest', 'savanna', 'magical_woods'],
    animation: 'flutter', sound: [505, 0.07, 'triangle'], colors: ['#dfb34e', '#614b36', '#dbc782', '#4d4034'],
    drops: { wax: 1, honey: 1 },
  }),
  slime: species('Slime verde', {
    classification: 'hostile', behavior: 'hop', health: 22, speed: 1.35, defense: 1, attack: 7, roam: 6, group: 3,
    food: ['grass', 'bush', 'mushroom'], habitats: ['grassland', 'temperate_forest', 'rainforest', 'swamp', 'mushroom_forest', 'magical_woods'],
    animation: 'hop', sound: [270, 0.15, 'sine'], colors: ['#68ac52', '#408855', '#9bc879', '#316f47'],
    drops: { gel: 2 },
  }),
  water_slime: species('Slime acuático', {
    classification: 'hostile', behavior: 'hop', health: 28, speed: 1.5, defense: 2, attack: 8, roam: 5,
    habitats: ['rainforest', 'swamp', 'coast'], animation: 'hop', sound: [337, 0.19, 'sine'],
    colors: ['#5e9ac4', '#436ba6', '#92d0d2', '#365784'], drops: { water_gel: 2 },
  }),
  fire_slime: species('Slime de fuego', {
    classification: 'hostile', behavior: 'hop', health: 34, speed: 1.6, defense: 2, attack: 12, roam: 6, rest: 'none',
    habitats: ['volcanic'], animation: 'hop', sound: [294, 0.12, 'triangle'],
    colors: ['#d7743b', '#934837', '#eebc59', '#743f34'], drops: { fire_essence: 1 },
  }),
  crystal_slime: species('Slime cristalino', {
    classification: 'hostile', behavior: 'hop', health: 39, speed: 1.16, defense: 5, attack: 10, rest: 'none', roam: 4,
    habitats: ['crystal_caves'], animation: 'hop', sound: [695, 0.19, 'sine'],
    colors: ['#9475bc', '#654d97', '#c6b0df', '#4c417a'], drops: { crystal_fragment: 2 },
  }),
  golem: species('Gólem de piedra', {
    classification: 'neutral', behavior: 'sentinel', health: 112, speed: 0.87, defense: 9, attack: 21, range: 1.7, interval: 2.2,
    habitats: ['desert', 'tundra', 'snow', 'mountains', 'crystal_caves', 'volcanic'], rest: 'none', roam: 4, reproduction: 0,
    animation: 'lumber', sound: [74, 0.32, 'triangle'], colors: ['#898b7d', '#565e59', '#a9ad97', '#565950'],
    drops: { mineral_fragment: 3 },
  }),
  spirit: species('Espíritu del bosque', {
    movement: 'air', behavior: 'drift', health: 24, speed: 1.35, altitude: 1, attack: 0, defense: 2, rest: 'day', reproduction: 0,
    habitats: ['giant_forest', 'rainforest', 'crystal_caves', 'mushroom_forest', 'magical_woods'], animation: 'drift', sound: [732, 0.26, 'sine'],
    colors: ['#98d8a0', '#73ad8d', '#c2efd8', '#578976'], drops: { nature_essence: 1 },
  }),
  water_elemental: species('Elemental de agua', {
    classification: 'neutral', movement: 'water', behavior: 'sentinel', health: 51, defense: 4, speed: 1.35, attack: 11, range: 2.2,
    habitats: ['swamp', 'coast', 'ocean', 'magical_woods'], rest: 'none', reproduction: 0,
    animation: 'swim', sound: [492, 0.25, 'sine'], colors: ['#549cba', '#406d9c', '#a6d9df', '#3a7299'],
    drops: { water_essence: 2 },
  }),
  fire_elemental: species('Elemental de fuego', {
    classification: 'hostile', behavior: 'sentinel', health: 58, defense: 4, speed: 1.55, attack: 17, range: 2.2, interval: 1.6,
    habitats: ['volcanic'], rest: 'none', reproduction: 0,
    animation: 'drift', sound: [218, 0.22, 'sawtooth'], colors: ['#d06c38', '#a34b33', '#efb44a', '#7f4739'],
    drops: { fire_essence: 3 },
  }),
  dragon: species('Dragón', {
    classification: 'hostile', movement: 'air', behavior: 'territorial', health: 146, defense: 8, speed: 2.65, attack: 23,
    range: 4.75, interval: 2.3, altitude: 4, roam: 13, endurance: 10, reproduction: 0, rest: 'none',
    habitats: ['desert', 'snow', 'mountains', 'volcanic', 'giant_forest', 'magical_woods'], animation: 'glide', sound: [112, 0.45, 'triangle'],
    colors: ['#9472a0', '#665077', '#d39e7e', '#543f64'], drops: { dragon_scale: 3, dragon_essence: 1 },
  }),
  ...PACK_SPECIES,
});

function actorEquipment(kind, saved) {
  const slots = EQUIPMENT_SLOTS[kind] ?? EQUIPMENT_SLOTS.settler;
  return Object.fromEntries(slots.map(slot => [slot, saved?.[slot] ?? null]));
}

function baseActor(id, kind, name, position, stats, appearance, health) {
  const inventorySlots = PACK_SPECIES[kind]?.slots ?? (kind === 'settler' ? 12 : 3);
  return {
    id, kind, name, x: position.x + 0.5, y: position.y + 0.5, z: position.z,
    cell: { ...position }, health, maxHealth: health,
    needs: { food: 92, water: 95, rest: 94, morale: 90 },
    stats, appearance,
    equipment: actorEquipment(kind),
    inventory: new Inventory({ slots: inventorySlots, maxWeight: stats.carry }),
    age: 0, skills: {}, skillExperience: {}, experience: 0, history: [], relations: {},
    orders: [], path: [], activity: 'idle', facing: 0, progress: 0,
    motion: null, fallSpeed: 0, nextAttack: 0, threatId: null, provokedFor: 0, hitTimer: 0,
  };
}

export function createSettler(id, name, position, profileIndex = 0, options = {}) {
  const index = profileNumber(profileIndex);
  const profile = PROFILES[index];
  const speciesId = settlerSpeciesId(options?.species);
  const look = settlerLook(speciesId, index);
  const genetics = naturalTraits(look, options?.genetics);
  const stats = attributes(STAT_KEYS, profile.stats);
  const actor = baseActor(id, 'settler', name, position, stats, { ...look, ...genetics }, 70 + stats.endurance * 4);
  actor.species = speciesId;
  actor.genetics = genetics;
  actor.age = profile.age;
  actor.profileIndex = index;
  actor.personality = profile.personality;
  actor.skills = { ...profile.skills };
  actor.skillExperience = Object.fromEntries(Object.entries(profile.skills).map(([skill, level]) => [skill, level * level * 8]));
  actor.combat = { attack: 5 + stats.strength * 0.75, defense: 1 + stats.endurance * 0.2, range: 1.55, interval: 1.15 };
  actor.familyCooldown = 0;
  return actor;
}

export function inheritGenetics(first, second, seed = 0) {
  const [a, b] = String(first.id) <= String(second.id) ? [first, second] : [second, first];
  const parents = [a, b].map(parent => {
    const speciesId = settlerSpeciesId(parent.species);
    const look = settlerLook(speciesId, profileNumber(parent.profileIndex));
    return { species: speciesId, genetics: naturalTraits(look, parent.genetics ?? parent.appearance) };
  });
  const random = { randomState: actorSeed(`${seed}:${a.id}:${b.id}:herencia`) };
  const chooseParent = () => parents[Math.floor(creatureRandom(random) * parents.length)];
  const species = chooseParent().species;
  const genetics = Object.fromEntries(GENETIC_KEYS.map(key => [key, chooseParent().genetics[key]]));
  return { species, genetics };
}

export function actorSeed(seed) {
  let state = 2166136261;
  for (const char of String(seed)) state = Math.imul(state ^ char.codePointAt(0), 16777619);
  return (state >>> 0) || 1;
}

export function creatureRandom(actor) {
  let state = actor.randomState;
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  actor.randomState = (state >>> 0) || 1;
  return actor.randomState / 4294967296;
}

export function createCreature(id, kind, position, seed = 0) {
  if (!Object.hasOwn(SPECIES, kind)) return null;
  const definition = SPECIES[kind];
  const { attack, defense, range, interval, health, speed, endurance, movement, maxWeight = 5, variants, colors } = definition;
  const randomState = actorSeed(`${seed}:${id}:${kind}`);
  const coats = variants && Object.keys(variants);
  const variant = coats && coats[randomState % coats.length];
  const appearance = attributes(COLOR_KEYS, variants?.[variant] ?? colors);
  if (variant) appearance.variant = variant;
  const stats = { strength: attack, agility: speed * 2, intelligence: 4, endurance, speed, carry: maxWeight };
  const actor = baseActor(id, kind, definition.label, position, stats, appearance, health);
  actor.species = kind;
  actor.flying = movement === 'air';
  if (movement === 'water') actor.z += 0.35;
  actor.combat = { attack, defense, range, interval };
  actor.home = { ...position };
  actor.randomState = randomState;
  actor.age = 1 + creatureRandom(actor) * (kind === 'dragon' ? 150 : 5);
  actor.think = creatureRandom(actor);
  actor.targetId = null;
  actor.destination = null;
  actor.reproductionAt = definition.reproduction + creatureRandom(actor) * 35;
  actor.lootDropped = false;
  return actor;
}

export function faceToward(actor, point) {
  const dx = point.x - actor.x;
  const dy = point.y - actor.y;
  if (!dx && !dy) return;
  actor.facing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
}

function setPositionAlongStep(actor, motion) {
  const from = actor.cell;
  const to = motion.target;
  const rise = Math.max(0, to.z - from.z);
  const fall = Math.max(0, from.z - to.z);
  const horizontal = clamp(motion.covered - rise, 0, 1);
  actor.x = from.x + 0.5 + (to.x - from.x) * horizontal;
  actor.y = from.y + 0.5 + (to.y - from.y) * horizontal;
  actor.z = from.z + Math.min(rise, motion.covered) - Math.min(fall, Math.max(0, motion.covered - 1));
  actor.progress = motion.covered / motion.length;
}

function fallActor(actor, dt, navigator) {
  const landing = navigator.landing(actor.cell);
  if (!landing) return 'blocked';
  const speed = Math.min(18, actor.fallSpeed + 20 * dt);
  actor.z = Math.max(landing.z, actor.z - (actor.fallSpeed + speed) * 0.5 * dt);
  actor.fallSpeed = speed;
  if (actor.z > landing.z) return 'moving';
  actor.cell = landing;
  actor.fallSpeed = 0;
  return 'blocked';
}

export function moveActor(actor, path, dt, navigator) {
  if (!actor || !Array.isArray(path) || actor.health <= 0 || !navigator || !Number.isFinite(dt) || dt < 0) return 'blocked';
  const running = actor.activity === 'run' || actor.activity === 'flee';
  const speed = Math.max(0.1, actor.stats.speed) * (actor.needs.rest < 15 ? 0.78 : 1) * (running ? 1.2 : 1);
  let distance = dt * speed;

  for (;;) {
    while (sameCell(actor.cell, path[0])) path.shift();
    const target = path[0];
    const canGo = target && navigator.canStep(actor.cell, target);

    if (actor.motion && (!sameCell(actor.motion.target, target) || !canGo)) {
      const movement = Math.min(actor.motion.covered, distance);
      actor.motion.covered -= movement;
      distance -= movement;
      setPositionAlongStep(actor, actor.motion);
      if (actor.motion.covered > 0) return 'moving';
      actor.motion = null;
    }

    if (!navigator.standable(actor.cell)) return fallActor(actor, distance / speed, navigator);
    if (!target) {
      if (actor.activity === 'walk') actor.activity = 'idle';
      actor.progress = 0;
      return 'arrived';
    }
    if (!canGo) return 'blocked';
    if (distance <= 0) return 'moving';

    if (!actor.motion) {
      actor.motion = { target: { ...target }, covered: 0, length: 1 + Math.abs(actor.cell.z - target.z) };
      faceToward(actor, { x: target.x + 0.5, y: target.y + 0.5 });
      if (actor.activity === 'idle' || actor.activity === 'hurt') actor.activity = 'walk';
    }

    const motion = actor.motion;
    const movement = Math.min(distance, motion.length - motion.covered);
    motion.covered += movement;
    distance -= movement;
    setPositionAlongStep(actor, motion);
    if (motion.covered < motion.length) return 'moving';

    actor.cell = motion.target;
    actor.motion = null;
    actor.progress = 0;
    path.shift();
  }
}

export function updateNeeds(actor, dt, { resting = false, sheltered = false } = {}) {
  if (actor.health <= 0 || !Number.isFinite(dt) || dt <= 0) return 0;
  const { needs } = actor;
  const active = !resting && actor.activity !== 'idle';
  const endurance = Math.max(0.65, 1 - (actor.stats.endurance - 5) * 0.035);
  needs.food = clamp(needs.food - dt * (active ? 0.16 : 0.1) * endurance);
  needs.water = clamp(needs.water - dt * (active ? 0.22 : 0.14) * endurance);
  needs.rest = clamp(needs.rest + dt * (resting ? (sheltered ? 4.3 : 3.1) : (active ? -0.22 : -0.08)) * endurance);

  const lowest = Math.min(needs.food, needs.water, needs.rest);
  const moraleChange = lowest < 30 ? -0.55 : (sheltered || lowest > 68 ? 0.19 : 0);
  needs.morale = clamp(needs.morale + dt * moraleChange);
  actor.hitTimer = Math.max(0, actor.hitTimer - dt);
  actor.provokedFor = Math.max(0, actor.provokedFor - dt);
  if (resting && lowest > 45) actor.health = Math.min(actor.maxHealth, actor.health + dt * (sheltered ? 0.5 : 0.2));
  return dt * ((needs.food === 0 ? 0.25 : 0) + (needs.water === 0 ? 0.44 : 0) + (needs.rest === 0 ? 0.12 : 0));
}

export function workRate(actor, skill) {
  skill = SKILL_ALIASES.get(skill) ?? skill;
  const attribute = STRENGTH_SKILLS.has(skill) ? 'strength' : AGILITY_SKILLS.has(skill) ? 'agility' : 'intelligence';
  const proficiency = 1 + (actor.stats[attribute] - 6) * 0.055 + (actor.skills[skill] ?? 0) * 0.08;
  const { food, water, rest, morale } = actor.needs;
  const readiness = 0.52 + 0.0012 * (food + water + rest + morale);
  return proficiency * readiness;
}

export function gainExperience(actor, skill, points = 1) {
  if (typeof skill !== 'string' || !skill || !Number.isFinite(points) || points <= 0) return 0;
  skill = SKILL_ALIASES.get(skill) ?? skill;
  actor.experience += points;
  const oldLevel = actor.skills[skill] ?? 0;
  const total = (actor.skillExperience[skill] ?? oldLevel * oldLevel * 8) + points;
  actor.skillExperience[skill] = total;
  const level = Math.max(oldLevel, Math.min(20, Math.floor(Math.sqrt(total / 8))));
  actor.skills[skill] = level;
  return level;
}

export function recordActivity(actor, type, detail = '', at = null) {
  actor.history.push({ type, detail, at });
  if (actor.history.length > 40) actor.history.splice(0, actor.history.length - 40);
}

export function updateRelationships(units, days = 1) {
  if (!Number.isFinite(days) || days <= 0) return [];
  const settled = units.filter(actor => actor.kind === 'settler' && actor.health > 0);
  const candidates = [];
  for (const actor of settled) {
    actor.age += days / 365;
    actor.familyCooldown = Math.max(0, actor.familyCooldown - days);
  }

  for (let a = 0; a < settled.length; a++) {
    const first = settled[a];
    for (let b = a + 1; b < settled.length; b++) {
      const second = settled[b];
      const near = Math.hypot(first.x - second.x, first.y - second.y, first.z - second.z) <= 6;
      const sociable = first.personality === 'Sociable' || second.personality === 'Sociable';
      const change = days * (near ? (sociable ? 5 : 4) : -0.6);
      const bond = clamp(((first.relations[second.id] ?? 0) + (second.relations[first.id] ?? 0)) * 0.5 + change);
      if (bond > 0) {
        first.relations[second.id] = bond;
        second.relations[first.id] = bond;
      } else {
        delete first.relations[second.id];
        delete second.relations[first.id];
      }

      const ready = actor => actor.age >= 18 && actor.age <= 65 && actor.familyCooldown === 0
        && Math.min(actor.needs.food, actor.needs.water, actor.needs.morale) >= 66;
      if (near && bond >= 75 && ready(first) && ready(second)) candidates.push([first, second]);
    }
  }
  return candidates;
}

export function registerDescendant(child, first, second) {
  for (const parent of [first, second]) {
    parent.familyCooldown = 26;
    parent.relations[child.id] = 90;
    child.relations[parent.id] = 90;
  }
}

function equippedItem(value) {
  return ITEMS[typeof value === 'string' ? value : value?.id];
}

export function applyDamage(target, amount, attacker = null) {
  if (!target || target.health <= 0 || !Number.isFinite(amount) || amount <= 0) return 0;
  const armor = Object.values(target.equipment).reduce((value, id) => value + (equippedItem(id)?.defense ?? 0), 0);
  const defense = Math.max(0, (target.combat?.defense ?? 0) + armor);
  const damage = Math.min(target.health, amount / (1 + defense * 0.09));
  target.health -= damage;
  target.hitTimer = 0.4;
  if (attacker) {
    target.threatId = attacker.id;
    target.provokedFor = 9;
  }
  if (target.health <= 0) {
    target.activity = 'dead';
    target.motion = null;
    target.path.length = 0;
    target.progress = 0;
  } else {
    target.activity = 'hurt';
  }
  return damage;
}

export function attackActor(attacker, target, elapsed, navigator = null) {
  if (!attacker || !target || attacker === target || attacker.health <= 0 || target.health <= 0
    || !Number.isFinite(elapsed) || elapsed < attacker.nextAttack) return 0;

  const weapon = equippedItem(attacker.equipment.hands);
  const range = Math.max(attacker.combat.range, weapon?.range ?? 0);
  if (Math.hypot(attacker.x - target.x, attacker.y - target.y, attacker.z - target.z) > range) return 0;
  if (navigator && !navigator.clearLine(
    { x: attacker.x, y: attacker.y, z: attacker.z + 0.38 },
    { x: target.x, y: target.y, z: target.z + 0.38 },
  )) return 0;

  const energy = 0.58 + attacker.needs.rest * 0.0042;
  const damage = applyDamage(target, (attacker.combat.attack + (weapon?.attack ?? 0)) * energy, attacker);
  if (damage > 0) {
    attacker.nextAttack = elapsed + attacker.combat.interval;
    attacker.activity = 'attack';
    faceToward(attacker, target);
  }
  return damage;
}

export function snapshotActor(actor) {
  const { inventory, ...fields } = actor;
  return structuredClone({ ...fields, inventory: inventory.snapshot() });
}

export function restoreActor(data) {
  const { inventory, ...source } = data;
  const { species: speciesId, genetics, appearance, equipment, ...fields } = structuredClone(source);
  const actor = data.kind === 'settler'
    ? createSettler(data.id, data.name, data.cell, data.profileIndex, { species: speciesId, genetics: genetics ?? appearance })
    : createCreature(data.id, data.kind, data.cell);
  if (!actor) return null;
  const inventoryOptions = { slots: actor.inventory.slots, maxWeight: actor.inventory.maxWeight, ...inventory };
  return {
    ...actor, ...fields,
    needs: { ...actor.needs, ...fields.needs },
    stats: { ...actor.stats, ...fields.stats },
    appearance: { ...actor.appearance, ...appearance },
    equipment: actorEquipment(actor.kind, equipment),
    combat: { ...actor.combat, ...fields.combat },
    inventory: inventory ? new Inventory(inventoryOptions) : actor.inventory,
  };
}
