// Original, editable actor layers for Ciencie Revolution.
import { EQUIPMENT_SLOTS, HUMAN_SPECIES, PACK_SPECIES } from './actors.mjs';
import { Inventory, ITEMS } from './inventory.mjs';

export const SPRITE_WIDTH = 40;
export const SPRITE_HEIGHT = 48;
export const SPRITE_BASE = 43;

const colors = new Map();
export function rgb(hex) {
  if (Array.isArray(hex)) return hex;
  if (colors.has(hex)) return colors.get(hex);
  const value = Number.parseInt((hex || '#ffffff').slice(1), 16);
  const result = [value >> 16 & 255, value >> 8 & 255, value & 255];
  colors.set(hex, result);
  return result;
}

export function tone(color, offset) {
  return rgb(color).map(channel => Math.max(0, Math.min(255, channel + offset)));
}

export function pixelHash(x, y, seed = 0) {
  const h = Math.imul(x ^ (seed * 0x7f4a7c15), 0x45d9f3b) ^ Math.imul(y, 0x27d4eb2d);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}

export function pixelArt(width, height) {
  const pixels = new Uint8Array(width * height * 4);
  function rect(x, y, w, h, color, alpha = 255) {
    const [r, g, b] = rgb(color);
    x = Math.floor(x);
    y = Math.floor(y);
    const xEnd = Math.min(width, x + w);
    const yEnd = Math.min(height, y + h);
    for (let yy = Math.max(0, y); yy < yEnd; yy++) for (let xx = Math.max(0, x); xx < xEnd; xx++) {
      const offset = (yy * width + xx) * 4;
      pixels[offset] = r;
      pixels[offset + 1] = g;
      pixels[offset + 2] = b;
      pixels[offset + 3] = alpha;
    }
  }
  function poly(points, color) {
    const start = Math.max(0, Math.floor(Math.min(...points.map(point => point[1]))));
    const end = Math.min(height - 1, Math.ceil(Math.max(...points.map(point => point[1]))));
    for (let y = start; y <= end; y++) {
      const values = [];
      const row = y + 0.5;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [x1, y1] = points[i], [x2, y2] = points[j];
        if ((y1 > row) !== (y2 > row)) values.push(x1 + (row - y1) * (x2 - x1) / (y2 - y1));
      }
      values.sort((a, b) => a - b);
      for (let i = 0; i + 1 < values.length; i += 2) {
        const left = Math.ceil(values[i] - 0.5), right = Math.ceil(values[i + 1] - 0.5);
        rect(left, y, right - left, 1, color);
      }
    }
  }
  function line(x1, y1, x2, y2, color, weight = 1) {
    x1 = Math.round(x1); y1 = Math.round(y1); x2 = Math.round(x2); y2 = Math.round(y2);
    const dx = Math.abs(x2 - x1), sx = x1 < x2 ? 1 : -1;
    const dy = -Math.abs(y2 - y1), sy = y1 < y2 ? 1 : -1;
    let error = dx + dy;
    for (;;) {
      rect(x1 - Math.floor(weight / 2), y1 - Math.floor(weight / 2), weight, weight, color);
      if (x1 === x2 && y1 === y2) return;
      const twice = 2 * error;
      if (twice >= dy) { error += dy; x1 += sx; }
      if (twice <= dx) { error += dx; y1 += sy; }
    }
  }
  return { pixels, width, height, rect, poly, line };
}

export const walking = new Set(['walk', 'run', 'graze', 'forage', 'flee', 'roam', 'hunt', 'carry', 'haul', 'move']);
export const working = new Set(['mine', 'dig', 'chop', 'fell', 'build', 'harvest', 'sow', 'craft', 'cook', 'fish', 'attack', 'interact', 'work', 'farm']);

const heldTools = {
  mine: 'stone_pick', dig: 'stone_shovel', chop: 'stone_axe', fell: 'stone_axe', build: 'hammer',
  harvest: 'sickle', sow: 'hoe', cook: 'spoon', craft: 'hammer', fish: 'rod', attack: 'knife',
  farm: 'hoe', work: 'hammer', interact: 'hammer',
};
const LEGACY_STYLES = {
  iron_helmet: ['helm', '#8fa1a0', '#ccd2be'],
  iron_vest: ['armor', '#809897', '#ccd2be'],
};
const SLOT_DEFAULTS = {
  head: ['cap', '#9a8059', '#dbb77a'], torso: ['tunic', '#658e87', '#bad0aa'],
  legs: ['trousers', '#665e64', '#a99b8e'], feet: ['boots', '#72534a', '#af8c66'],
  back: ['pack', '#956b4d', '#d2a36e'], accessory: ['scarf', '#9b5e59', '#e2b876'],
  blanket: ['blanket', '#a35653', '#dfbd78'], saddle: ['saddle', '#805338', '#cd9c66'],
  pack: ['pack', '#ac7950', '#dfb179'],
};
const TOOL_METALS = {
  wood: ['#a17a53', '#e3bf83'], stone: ['#9da39a', '#ccd1b5'],
  copper: ['#c18e61', '#e4bd82'], iron: ['#bcc8c0', '#e6e8ce'],
};
const INK = '#33363d';
const hide = '#56443f';
const footLeather = '#594741';

function color(value, fallback) {
  return typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value) ? value.toLowerCase() : fallback;
}

export function isPaperdoll(kind) {
  return kind === 'settler' || Object.hasOwn(PACK_SPECIES, kind);
}

function humanoidLook(actor, species) {
  const defaults = HUMAN_SPECIES[species].looks[0];
  const appearance = actor.appearance ?? {};
  const inherited = actor.genetics ?? {};
  const style = appearance.hairStyle ?? inherited.hairStyle;
  return {
    skin: color(appearance.skin, color(inherited.skin, defaults.skin)),
    hair: color(appearance.hair, color(inherited.hair, defaults.hair)),
    eyes: color(appearance.eyes, color(inherited.eyes, defaults.eyes)),
    hairStyle: Object.hasOwn(HAIRCUTS, style) ? style : defaults.hairStyle,
    shirt: color(appearance.shirt, defaults.shirt),
    trousers: color(appearance.trousers, defaults.trousers),
  };
}

function packLook(actor) {
  const { variants, colors: defaults } = PACK_SPECIES[actor.kind];
  const appearance = actor.appearance ?? {};
  const variant = Object.hasOwn(variants, appearance.variant) ? appearance.variant : null;
  const [skin, hair, muzzle, hoof] = variants[variant] ?? defaults;
  return {
    variant,
    skin: color(appearance.skin, skin),
    hair: color(appearance.hair, hair),
    muzzle: color(appearance.shirt, muzzle),
    hoof: color(appearance.trousers, hoof),
  };
}

function gearVisual(slot, item) {
  const id = typeof item === 'string' ? item : item?.id;
  if (typeof id !== 'string' || !id) return null;
  const definition = Object.hasOwn(ITEMS, id) ? ITEMS[id] : undefined;
  const configured = item?.visual ?? definition?.visual;
  let fallback = Object.hasOwn(LEGACY_STYLES, id) ? LEGACY_STYLES[id] : SLOT_DEFAULTS[slot];
  if (slot === 'hands') {
    const material = definition?.material ?? id.split('_')[0];
    const metal = Object.hasOwn(TOOL_METALS, material) ? TOOL_METALS[material] : TOOL_METALS.stone;
    fallback = [definition?.tool ?? id.split('_').at(-1), ...metal];
  }
  const [shape, base, accent] = fallback;
  return {
    id, shape: typeof configured?.shape === 'string' ? configured.shape : shape,
    color: color(configured?.color, base), accent: color(configured?.accent, accent),
  };
}

function cargoLevel(actor) {
  const weight = actor.inventory?.weight;
  if (!Number.isFinite(weight) || weight <= 0) return 0;
  const capacity = actor.inventory?.maxWeight;
  const limit = Number.isFinite(capacity) && capacity > 0 ? capacity : PACK_SPECIES[actor.kind].maxWeight;
  return weight >= limit * 2 / 3 ? 3 : weight >= limit / 3 ? 2 : 1;
}

function paperdollState(actor, frame) {
  const humanoid = actor.kind === 'settler';
  const species = humanoid && Object.hasOwn(HUMAN_SPECIES, actor.species) ? actor.species : humanoid ? 'human' : actor.kind;
  const activity = actor.activity ?? 'idle';
  const facing = (actor.facing ?? 0) & 3;
  const gear = {};
  for (const slot of EQUIPMENT_SLOTS[actor.kind]) {
    const item = actor.equipment?.[slot] ?? (slot === 'hands' ? heldTools[activity] : null);
    gear[slot] = gearVisual(slot, item);
  }
  const look = humanoid ? humanoidLook(actor, species) : packLook(actor);
  return { species, activity, facing, frame: frame & 3, gear, look, load: humanoid ? 0 : cargoLevel(actor) };
}

export function paperdollArtKey(actor, frame) {
  const { species, activity, facing, frame: phase, gear, look, load } = paperdollState(actor, frame);
  return JSON.stringify([actor.kind, species, facing, activity, phase, look, gear, load]);
}

function layer(name, paint) {
  const brush = pixelArt(SPRITE_WIDTH, SPRITE_HEIGHT);
  paint(brush);
  return { layer: name, name, pixels: brush.pixels, width: brush.width, height: brush.height };
}

function local(brush, x, y, side = 1) {
  return {
    rect: (dx, dy, width, height, fill) => brush.rect(x + (side > 0 ? dx : 1 - dx - width), y + dy, width, height, fill),
    poly: (points, fill) => brush.poly(points.map(([dx, dy]) => [x + dx * side, y + dy]), fill),
    line: (x1, y1, x2, y2, fill, weight) => brush.line(x + x1 * side, y + y1, x + x2 * side, y + y2, fill, weight),
  };
}

const HAIRCUTS = {
  crop: {
    back: [[-7, 0], [5, 0], [7, 4], [5, 9], [-6, 9], [-8, 5]],
    crown: [[-7, -1], [-5, -4], [-1, -5], [4, -4], [7, -2], [7, 2], [3, 1], [0, 3], [-4, 2], [-6, 5]],
    glints: [[-4, -3, 1, -3], [-6, -1, -5, -2]],
  },
  swept: {
    back: [[-7, -1], [5, 0], [5, 7], [1, 10], [-6, 8], [-9, 6], [-8, 2]],
    crown: [[-7, 4], [-8, 0], [-7, -3], [-2, -5], [3, -5], [8, -7], [7, -2], [5, 0], [0, 1], [-4, 4], [-5, 7]],
    glints: [[-5, -2, 4, -4], [-4, 0, 0, -2], [4, -2, 6, -3]],
  },
  braid: {
    back: [[-7, -1], [5, -1], [7, 4], [4, 9], [1, 10], [-5, 11], [-9, 8], [-9, 3]],
    tail: [[-6, 6], [-3, 9], [-4, 13], [-3, 16], [-5, 21], [-9, 19], [-8, 15], [-10, 11], [-8, 8]],
    crown: [[-8, 4], [-7, -1], [-4, -5], [2, -5], [6, -3], [7, 1], [4, 2], [1, -1], [-1, 0], [-4, 4], [-5, 7]],
    glints: [[-5, -1, -1, -4], [-6, 1, -4, 0], [1, -3, 5, -1]],
  },
  curls: {
    back: [[-8, 0], [-5, -3], [4, -3], [8, 0], [8, 6], [6, 9], [2, 9], [1, 11], [-4, 11], [-8, 8], [-9, 4]],
    crown: [[-8, -2], [-6, -2], [-5, -5], [-2, -6], [0, -5], [2, -6], [5, -5], [6, -3], [8, -2], [8, 2], [5, 3], [3, 1], [1, 3], [-2, 3], [-4, 2], [-5, 6], [-8, 6]],
    glints: [[-6, 0, -4, -1], [-4, -4, -2, -4], [0, -3, 2, -4], [5, -2, 6, -1]],
  },
  crest: {
    back: [[-7, 1], [5, 0], [6, 7], [3, 10], [-3, 10], [-6, 8], [-8, 4]],
    crown: [[-8, 3], [-7, -1], [-6, -6], [-3, -4], [-1, -9], [1, -6], [4, -8], [4, -4], [7, -3], [5, 1], [1, 0], [-3, 2], [-5, 4]],
    glints: [[-3, -2, -1, -6], [0, -2, 3, -5]],
  },
};

function humanPose({ species, facing, frame, activity }) {
  const rear = facing >= 2;
  const side = facing === 0 || facing === 3 ? 1 : -1;
  const work = working.has(activity);
  const rest = activity === 'dead' || activity === 'sleep';
  const step = walking.has(activity) ? [0, 3, 0, -3][frame] : 0;
  const bob = step ? -1 : frame === 2 && activity === 'idle' ? 1 : 0;
  const reach = work ? [10, 12, 11, 10][frame] : 8;
  const lean = activity === 'hurt' ? -side * 2 : work && frame === 2 ? side : 0;
  const x = 20 + lean;
  const y = (species === 'elf' ? 10 : species === 'orc' ? 12 : 11) + bob;
  const breadth = species === 'elf' ? 6 : species === 'orc' ? 9 : 7;
  const armX = x + side * (reach + (breadth - 7));
  const armY = work ? [23, 16, 29, 27][frame] + bob : activity === 'eat' || activity === 'drink' ? 21 + frame % 2 * 4 : 29 + Math.sign(step);
  return { x, y, hx: x + side, breadth, side, rear, rest, step, work, armX, armY, waist: 31 + (step ? -1 : 0) };
}

function paintBody(brush, pose, state) {
  const { x, y, hx, breadth, rear, side } = pose;
  const { look, species } = state;
  const { rect, poly, line } = local(brush, hx, y, side);
  const skin = look.skin;
  const shadow = tone(skin, -32);
  brush.line(x - side * (breadth - 1), y + 13, x - side * (breadth + 1), 27, INK, 5);
  brush.line(x - side * (breadth - 1), y + 13, x - side * (breadth + 1), 27, shadow, 3);
  brush.rect(x - 3, y + 7, 7, 7, INK);
  brush.rect(x - 2, y + 7, 5, 6, shadow);
  if (species === 'elf') {
    poly([[-5, 1], [-11, -1], [-9, 4], [-6, 7], [-4, 5]], INK);
    poly([[-6, 2], [-9, 0], [-8, 4], [-6, 5]], skin);
    poly([[4, 2], [9, -2], [8, 3], [5, 6]], INK);
    line(6, 3, 8, 0, tone(skin, 21));
  } else if (species === 'orc') {
    poly([[-6, 1], [-9, 0], [-8, 6], [-5, 7]], INK);
    poly([[-7, 1], [-6, 2], [-6, 5], [-7, 5]], shadow);
  } else {
    rect(-7, 3, 4, 5, INK);
    rect(-6, 4, 3, 3, shadow);
  }
  const jaw = species === 'orc' ? 2 : 0;
  poly([[-6, -1], [-3, -4], [3, -4], [6, -1], [7, 3], [7 + jaw, 7], [4 + jaw, 11], [-4, 11], [-6, 8], [-7, 4]], INK);
  poly([[-5, -1], [-2, -3], [3, -3], [5, -1], [6, 4], [6 + jaw, 7], [3 + jaw, 10], [-3, 10], [-5, 7], [-6, 4]], shadow);
  poly([[-4, -1], [-2, -3], [3, -3], [5, -1], [5, 4], [6 + jaw, 6], [3 + jaw, 9], [-3, 8], [-5, 5]], rear ? tone(skin, -17) : skin);
  if (rear) {
    rect(-2, 9, 5, 1, tone(skin, 6));
    return;
  }
  rect(-2, 4, 2, 1, tone(skin, 25));
  rect(2, 4, 3, 1, '#e0d5b2');
  rect(3, 4, 1, 1, look.eyes);
  rect(4, 4, 1, 1, tone(look.eyes, -36));
  rect(2, 3, 3, 1, tone(skin, -45));
  rect(-2, 4, 1, 1, tone(look.eyes, -25));
  rect(5, 6, 2, 1, tone(skin, 24));
  rect(-3, 6, 3, 1, tone(skin, 11));
  rect(1, 8, 4 + jaw, 1, tone(skin, -53));
  if (species === 'orc') {
    rect(6, 7, 1, 2, '#e9ddb5');
    rect(1, 7, 1, 2, '#d0c397');
    rect(5, 8, 2, 1, '#e9ddb5');
  }
}

function paintHair(brush, pose, look, part) {
  const { hx, y, side, rear } = pose;
  const { poly, line, rect } = local(brush, hx, y, side);
  const { back, tail, crown, glints } = HAIRCUTS[look.hairStyle];
  const shade = tone(look.hair, -23);
  const light = tone(look.hair, 30);
  if (part === 'back') {
    poly(back, shade);
    if (tail) {
      poly(tail, INK);
      line(-7, 9, -6, 13, look.hair, 3);
      line(-6, 13, -7, 18, look.hair, 3);
      line(-8, 11, -6, 11, light);
      line(-7, 14, -5, 14, light);
      rect(-8, 17, 3, 1, '#c69458');
    }
    return;
  }
  if (rear) {
    poly([[-6, -1], [-3, -4], [4, -3], [6, -1], [7, 4], [4, 8], [0, 9], [-4, 8], [-6, 5]], look.hair);
    line(-4, 7, 2, 8, shade);
  }
  poly(crown, look.hair);
  for (const [x1, y1, x2, y2] of glints) line(x1, y1, x2, y2, light);
}

function legSpots(pose) {
  return [-1, 1].map((depth) => {
    const direction = depth * pose.side;
    const hip = pose.x + direction * 3;
    const toe = hip + direction * pose.step;
    const sole = pose.step && depth === -1 ? SPRITE_BASE - 2 : SPRITE_BASE;
    return { hip, toe, sole, depth };
  });
}

function paintLegs(brush, pose, look, gear) {
  const { line, poly, rect } = brush;
  const cloth = gear?.color ?? look.trousers;
  for (const { hip, toe, sole, depth } of legSpots(pose)) {
    const waist = pose.waist;
    const color = depth > 0 ? cloth : tone(cloth, -18);
    poly([[hip-4,waist-1], [hip+4,waist-1], [toe+3,sole-3], [toe-3,sole-3]], INK);
    line(hip, waist, toe, sole - 4, color, 4);
    line(hip - 1, waist + 1, toe - 1, sole - 5, tone(color, 24));
    if (gear?.shape === 'leggings') rect(toe - 2, sole - 6, 4, 1, gear.accent);
    if (gear?.shape === 'trousers') rect(hip, waist + 3, 2, 3, tone(gear.accent, -24));
  }
}

function paintFeet(brush, pose, gear) {
  const { rect } = brush;
  const boot = gear?.color ?? footLeather;
  for (const { toe, sole, depth } of legSpots(pose)) {
    const x = toe - 3 + (pose.side > 0 ? 1 : 0);
    rect(x, sole - 4, 6, 4, INK);
    rect(x + 1, sole - 4, 4, 2, depth > 0 ? boot : tone(boot, -12));
    rect(x + 1, sole - 4, 3, 1, tone(boot, 23));
    if (gear?.shape === 'boots') rect(x + 1, sole - 5, 4, 1, gear.accent);
    if (gear?.shape === 'sandals') rect(x + 3, sole - 3, 2, 1, gear.accent);
  }
}

function shirtStyle(look, gear) {
  const main = gear?.color ?? look.shirt;
  const shape = gear?.shape ?? 'tunic';
  return {
    main, shape, seam: gear?.accent ?? tone(main, 29),
    sleeve: shape === 'vest' || shape === 'armor' ? look.shirt : main,
  };
}

function paintTorso(brush, pose, look, gear) {
  const { x, y, breadth: w, side, rear, waist } = pose;
  const { main, shape, seam, sleeve } = shirtStyle(look, gear);
  const { rect, poly, line } = local(brush, x, y, side);
  const hem = waist - y + 4 + (shape === 'robe' ? 2 : 0);
  line(-w + 1, 12, -w - 1, 17, INK, 5);
  line(-w + 1, 12, -w - 1, 16, tone(sleeve, -19), 3);
  poly([[-w, 11], [-4, 9], [0, 12], [4, 9], [w, 12], [w+1, hem-3], [w-2, hem], [-w+1, hem-1], [-w-1, hem-3]], INK);
  poly([[-w+1, 12], [-4, 10], [0, 13], [4, 10], [w-1, 13], [w, hem-3], [w-2, hem-1], [-w+1, hem-2], [-w, hem-4]], tone(main, -18));
  poly([[-w+1, 12], [-4, 11], [0, 14], [4, 11], [w-2, 13], [w-2, hem-5], [-w+1, hem-4]], rear ? tone(main, -6) : main);
  line(-w+2, 13, -4, 12, tone(main, 26));
  line(-w+1, 14, -w+1, hem-5, tone(main, 14));
  if (shape === 'armor') {
    poly([[-w+1, 12], [-4, 10], [3, 11], [w-1, 13], [w-2, 16], [2, 17], [-4, 16], [-w+1, 15]], main);
    line(-w+2, 12, -4, 11, seam);
    line(-w+1, 16, w-2, 17, tone(main, -35));
    line(-w+2, 19, w-2, 18, tone(main, 18));
    rect(w-2, 13, 1, 2, seam);
  } else if (shape === 'vest') {
    line(-3, 12, 1, 17, seam);
    line(3, 13, 1, 17, tone(seam, -27));
    rect(1, 17, 1, Math.max(1, hem - 21), tone(main, -32));
    rect(-w+2, hem-7, 3, 2, tone(main, 24));
  } else {
    line(-3, 11, 0, 13, seam);
    line(0, 13, 3, 11, tone(seam, -15));
    rect(w-3, 15, 2, 3, tone(main, -14));
    if (gear) line(-w+1, hem-3, w-2, hem-3, tone(seam, -26));
  }
  rect(-w+1, hem-6, w*2-2, 2, hide);
  if (!rear) rect(1, hem-6, 2, 2, '#d5ac68');
}

function paintSleeve(brush, pose, look, gear) {
  const { x, y, breadth, side, armX, armY } = pose;
  const { sleeve, shape, seam } = shirtStyle(look, gear);
  const ax = x + side * (breadth - 2);
  const ay = y + 14;
  brush.line(ax, ay, armX, armY, INK, 5);
  brush.line(ax, ay - 1, armX, armY - 1, tone(sleeve, -14), 3);
  brush.rect(ax - 1, ay - 2, 3, 1, tone(sleeve, 23));
  if (shape === 'armor') {
    brush.rect(ax - 2, ay - 2, 5, 3, tone(gear.color, 16));
    brush.rect(ax - 2, ay - 2, 4, 1, seam);
  }
}

function paintHand(brush, pose, look) {
  const { armX, armY } = pose;
  brush.rect(armX - 2, armY - 1, 4, 3, tone(look.skin, -30));
  brush.rect(armX - 1, armY - 2, 3, 3, look.skin);
  brush.rect(armX - 1, armY - 2, 2, 1, tone(look.skin, 17));
}

function paintHeadgear(brush, pose, gear) {
  const { rect, poly, line } = local(brush, pose.hx, pose.y, pose.side);
  const { color: main, accent } = gear;
  if (gear.shape === 'hood') {
    poly([[-8,1], [-7,-4], [-3,-7], [1,-8], [5,-6], [8,-2], [7,2], [4,0], [-3,1], [-4,6], [-3,10], [-7,8]], INK);
    poly([[-7,2], [-6,-3], [-3,-6], [1,-7], [5,-5], [7,-2], [6,0], [3,-1], [-3,0], [-5,6], [-5,9], [-6,7]], main);
    line(-6, -2, -2, -5, accent);
    line(-5, 1, -5, 7, tone(accent, -21));
  } else if (gear.shape === 'helm') {
    poly([[-8,1], [-7,-4], [-4,-7], [3,-7], [7,-4], [8,0], [7,4], [6,3], [5,1], [-4,2], [-4,5], [-7,5]], INK);
    poly([[-7,1], [-6,-4], [-3,-6], [3,-6], [6,-4], [7,0], [6,2], [4,0], [-5,1], [-5,4], [-6,4]], main);
    line(-5, -4, -2, -5, accent);
    line(-7, 0, 6, -1, tone(main, -37));
    line(0, -5, 2, -2, tone(main, 25));
    rect(-6, 1, 1, 2, accent);
  } else {
    poly([[-8,1], [-7,-3], [-3,-6], [3,-6], [7,-3], [8,-1], [10,1], [8,3], [-8,2]], INK);
    poly([[-7,1], [-6,-3], [-3,-5], [2,-5], [6,-3], [7,0], [9,1], [7,2], [-7,1]], main);
    line(-5, -3, 2, -4, accent);
    line(-5, 1, 8, 1, tone(main, -29));
  }
}

function paintBack(brush, pose, gear) {
  const { rect, poly, line } = local(brush, pose.x, pose.y, pose.side);
  const { color: main, accent } = gear;
  const w = pose.breadth;
  if (gear.shape === 'cloak') {
    poly([[-w,12], [2,10], [5,14], [w-2,24], [w,28], [-2,29], [-w-3,26], [-w-1,18]], INK);
    poly([[-w+1,13], [1,11], [4,14], [w-3,24], [w-1,27], [-2,28], [-w-2,25], [-w,18]], main);
    line(-w+1, 16, -w-1, 24, tone(main, 27));
    line(-w-1, 26, w-2, 27, accent);
    line(-1, 15, -3, 25, tone(main, -28));
    return;
  }
  const a = pose.rear ? -6 : -w-4;
  const pack = local(brush, pose.x + a * pose.side, pose.y + 11, pose.side);
  pack.poly([[-1,3], [1,0], [9,0], [12,3], [12,11], [9,15], [1,14], [-2,11]], INK);
  pack.poly([[0,3], [2,1], [9,1], [11,3], [11,11], [8,14], [2,13], [-1,10]], main);
  pack.line(0, 6, 10, 6, tone(main, -36), 2);
  pack.rect(6, 5, 2, 3, accent);
  pack.line(2, 2, 8, 2, accent);
  pack.rect(1, 9, 3, 3, tone(main, 17));
  if (pose.rear) {
    line(5, 12, 6, 23, hide);
    rect(6, 22, 2, 2, accent);
  }
}

function paintAccessory(brush, pose, gear) {
  const { rect, poly, line } = local(brush, pose.x, pose.y, pose.side);
  const { color: main, accent } = gear;
  if (gear.shape === 'flask') {
    const x = -pose.breadth;
    poly([[x-2, 17], [x+1, 17], [x+1, 19], [x+3, 21], [x+2, 25], [x, 26], [x-3, 24], [x-3, 21], [x-2, 19]], INK);
    rect(x - 2, 20, 4, 4, main);
    rect(x - 1, 18, 2, 1, accent);
    rect(x - 1, 21, 2, 1, accent);
  } else {
    line(-5, 10, 4, 11, tone(main, -24), 3);
    line(-5, 10, 4, 11, main, 2);
    poly([[1, 10], [5, 11], [5, 17], [3, 19], [1, 17]], main);
    line(2, 16, 4, 17, accent);
    rect(-3, 10, 3, 1, accent);
  }
}

const TOOL_HEADS = {
  pick({ line, rect }, main, light) {
    line(-5, 2, -2, -1, main, 2);
    line(-2, -1, 1, -1, light, 2);
    line(1, -1, 4, 1, main, 2);
    rect(-5, 3, 1, 1, '#758682');
  },
  axe({ poly, line }, main, light) {
    poly([[-3,-2], [3,-3], [5,-1], [4,2], [-2,3]], INK);
    poly([[-2,-1], [3,-2], [4,-1], [3,2], [-2,2]], main);
    line(4, -1, 3, 2, light);
  },
  shovel({ poly, line }, main, light) {
    poly([[-3,-3], [-1,-6], [2,-5], [4,-3], [2,1], [-2,2]], INK);
    poly([[-2,-3], [0,-5], [3,-3], [1,0], [-2,1]], main);
    line(0, -4, 2, -3, light);
  },
  hoe({ rect, line }, main, light) {
    line(-3, -1, 3, -1, main, 2);
    rect(3, -2, 2, 5, main);
    rect(3, 2, 2, 1, light);
  },
  sickle({ poly, line }, main, light) {
    poly([[-2,1], [-4,-2], [-3,-5], [1,-6], [4,-3], [4,0], [2,-2], [0,-3], [-1,-2], [0,1]], main);
    line(-3, -4, 1, -5, light);
  },
  knife({ poly, line }, main, light) {
    poly([[-3,2], [-1,-2], [4,-5], [3,-1], [-1,3]], main);
    line(-1, 0, 3, -3, light);
  },
  saw({ poly, line, rect }, main, light) {
    poly([[-5,4], [-1,-1], [3,-3], [5,-1], [0,4]], main);
    line(-3, 3, 3, -2, light);
    rect(0, 3, 2, 1, light);
  },
  rod({ line, rect }, main, light) {
    line(0, 0, 3, 13, light);
    rect(2, 12, 2, 3, '#c47e61');
    rect(2, 12, 1, 1, main);
  },
  spoon({ rect }, main, light) {
    rect(-2, -3, 4, 4, main);
    rect(-1, -3, 2, 1, light);
  },
  hammer({ rect }, main, light) {
    rect(-3, -3, 7, 5, INK);
    rect(-2, -3, 5, 4, main);
    rect(-2, -3, 4, 1, light);
  },
};
const TOOL_ALIASES = { pickaxe: 'pick', adze: 'axe', sword: 'knife', chisel: 'knife' };

function paintTool(brush, pose, state) {
  const { x, side, armX, armY, work } = pose;
  const { activity, frame, gear } = state;
  const { rect, poly } = local(brush, x, 0, side);
  if (activity === 'carry' || activity === 'haul') {
    const y = 24 + (pose.step ? -1 : 0);
    poly([[2, y], [11, y], [14, y+3], [13, y+9], [3, y+9], [1, y+6]], hide);
    rect(3, y+1, 8, 3, '#d5ad76');
    rect(3, y+4, 10, 4, '#a57b54');
    rect(5, y+3, 1, 5, '#725642');
    rect(11, y+3, 1, 5, '#725642');
  } else if (activity === 'eat' || activity === 'drink') {
    brush.rect(armX - 1, armY - 5, 4, 5, activity === 'drink' ? '#619d91' : '#c79b65');
    brush.rect(armX - 1, armY - 5, 4, 1, activity === 'drink' ? '#c1cfb5' : '#e5c583');
  } else {
    const tool = gear.hands;
    const dx = side * (work ? [4, 3, 5, 4][frame] : 4);
    const dy = work ? [10, 11, 2, 7][frame] : 8;
    const tipX = Math.max(5, Math.min(34, armX + dx));
    const tipY = Math.max(6, armY - dy);
    const kind = TOOL_ALIASES[tool.shape] ?? tool.shape;
    const paintHead = Object.hasOwn(TOOL_HEADS, kind) ? TOOL_HEADS[kind] : TOOL_HEADS.hammer;
    brush.line(armX, armY, tipX, tipY, hide, 3);
    brush.line(armX, armY, tipX, tipY, '#a7825b');
    paintHead(local(brush, tipX, tipY, side), tool.color, tool.accent);
  }
}

function lieDown(part) {
  return layer(part.layer, brush => {
    for (let y = 31; y < SPRITE_BASE; y++) for (let x = 5; x < 37; x++) {
      const sourceX = 20 + Math.round((y - 37) / 0.43);
      const sourceY = Math.round((x - 5) / 0.75);
      const index = (sourceY * SPRITE_WIDTH + sourceX) * 4;
      if (part.pixels[index + 3]) brush.pixels.set(part.pixels.subarray(index, index + 4), (y * SPRITE_WIDTH + x) * 4);
    }
  });
}

function humanoidLayers(state) {
  const { gear, look, activity, frame } = state;
  const pose = humanPose(state);
  const layers = [];
  const add = (name, paint) => layers.push(layer(name, paint));
  add('hair-back', brush => paintHair(brush, pose, look, 'back'));
  if (gear.back && !pose.rear) add('back', brush => paintBack(brush, pose, gear.back));
  add('body', brush => paintBody(brush, pose, state));
  add('legs', brush => paintLegs(brush, pose, look, gear.legs));
  add('feet', brush => paintFeet(brush, pose, gear.feet));
  add('torso', brush => paintTorso(brush, pose, look, gear.torso));
  if (gear.back && pose.rear) add('back', brush => paintBack(brush, pose, gear.back));
  if (gear.accessory) add('accessory', brush => paintAccessory(brush, pose, gear.accessory));
  add('sleeve', brush => paintSleeve(brush, pose, look, gear.torso));
  if (!pose.rest && (gear.hands || ['carry', 'haul', 'eat', 'drink'].includes(activity))) {
    add('tool', brush => paintTool(brush, pose, state));
  }
  add('hand', brush => paintHand(brush, pose, look));
  add('hair-front', brush => paintHair(brush, pose, look, 'front'));
  if (gear.head) add('head', brush => paintHeadgear(brush, pose, gear.head));
  if (pose.rest) {
    const lying = layers.map(lieDown);
    if (activity === 'sleep' && frame % 2) lying.push(layer('effect', brush => {
      brush.rect(9, 27, 4, 1, '#f0ddac');
      brush.line(12, 27, 9, 30, '#f0ddac');
      brush.rect(9, 30, 4, 1, '#f0ddac');
    }));
    return lying;
  }
  if (activity === 'hurt') add('effect', brush => {
    brush.rect(pose.x + 9, pose.y - 6, 4, 1, '#f1b786');
    brush.rect(pose.x + 10, pose.y - 7, 1, 3, '#f1b786');
  });
  return layers;
}

function packPose({ species, facing, frame, activity }) {
  const llama = species === 'llama';
  const rear = facing >= 2;
  const side = facing === 0 || facing === 3 ? 1 : -1;
  const rest = activity === 'dead' || activity === 'sleep';
  const step = walking.has(activity) ? [0, 2, 0, -2][frame] : 0;
  const graze = activity === 'graze' && frame !== 1;
  const x = 19;
  const y = rest ? 37 : 31 - Math.abs(Math.sign(step));
  const hx = llama ? rear ? 8 : 10 : rear ? 10 : 12;
  const hy = (llama ? -18 : -10) + (rest ? llama ? 8 : 4 : graze ? llama ? 6 : 4 : 0);
  return { x, y, hx, hy, side, rear, rest, step, llama };
}

function paintPackBody(brush, pose, look) {
  const { llama, x, y, hx, hy, side, rear, rest, step } = pose;
  const { rect, poly, line } = local(brush, x, y, side);
  const { skin, hair, variant, muzzle, hoof } = look;
  const shade = tone(skin, -25);
  const lit = tone(skin, 25);
  const shoulder = llama ? 7 : 9;
  const rump = llama ? -10 : -11;
  const limb = (px, lift, near) => {
    const direction = (px < 0 ? -1 : 1) * (near ? 1 : -1);
    const toe = px + direction * step;
    const sole = SPRITE_BASE - y - lift;
    const inside = near ? skin : shade;
    line(px, 1, px - direction, 5, INK, llama ? 3 : 4);
    line(px - direction, 5, toe, sole - 2, INK, 3);
    line(px, 1, px - direction, 5, inside, 2);
    line(px - direction, 5, toe, sole - 3, inside);
    rect(toe - 1, sole - 2, 3, 2, INK);
    rect(toe - 1, sole - 2, 2, 1, hoof);
  };
  if (!rest) {
    limb(rump + 2, 2, false);
    limb(shoulder - 3, 2, false);
  }
  if (llama) {
    poly([[-11, -5], [-17, -8], [-16, -4], [-13, -1], [-10, -1]], INK);
    poly([[-12, -4], [-16, -7], [-15, -3], [-12, -2]], shade);
  } else {
    line(rump, -4, -16, -1, INK, 3);
    line(-16, -1, -16 - Math.sign(step), 4, hair, 2);
    line(-16, 3, -17 - Math.sign(step), 5, INK, 3);
  }
  poly([[rump-3,-2], [rump-2,-6], [rump+3,-8], [2,-8], [shoulder,-9], [shoulder+3,-5],
    [shoulder+3,0], [shoulder,4], [1,5], [rump+1,5], [rump-3,2]], INK);
  poly([[rump-2,-2], [rump-1,-6], [rump+3,-7], [2,-7], [shoulder,-8], [shoulder+2,-5],
    [shoulder+2,0], [shoulder,3], [1,4], [rump+1,4], [rump-2,2]], shade);
  poly([[rump-2,-2], [rump,-5], [rump+4,-7], [shoulder,-8], [shoulder+2,-5], [shoulder+1,0],
    [2,2], [rump+3,3], [rump-1,1]], rear ? tone(skin, -8) : skin);
  line(rump + 2, -6, 1, -7, lit);
  if (llama) {
    const wool = variant === 'piebald' ? hair : lit;
    poly([[rump-1,-2], [rump+3,-5], [rump+6,-5], [rump+8,-1], [rump+6,2], [rump+2,3], [rump,1]], wool);
    for (const [dx, dy] of [[-6, -2], [-1, 0], [2, -3], [5, 1]]) {
      rect(dx, dy, 2, 1, lit);
      rect(dx + 1, dy + 1, 2, 1, tone(skin, -14));
    }
  } else {
    line(rump + 2, -7, 5, -7, tone(hair, 25));
    line(rump - 1, 0, rump + 1, 2, lit, 2);
    line(1, 3, 5, 3, tone(muzzle, -19));
  }
  if (!rest) {
    limb(rump, 0, true);
    limb(shoulder, step ? 1 : 0, true);
  } else {
    line(rump + 1, 3, 0, 5, INK, 2);
    line(2, 3, shoulder + 3, 5, INK, 2);
  }

  // The donkey has a short, sloping neck and the llama has an upright one.
  const neckLeft = llama ? hx - 3 : hx - 7;
  const neck = [[shoulder-4,1], [neckLeft,hy+4], [hx-4,hy-2], [hx+1,hy-4],
    [hx+4,hy], [hx+2,hy+7], [shoulder+4,-3], [shoulder+3,1], [shoulder+1,3]];
  poly(neck, INK);
  poly([[shoulder-3,0], [neckLeft+1,hy+4], [hx-3,hy-1], [hx,hy-3],
    [hx+3,hy], [hx+1,hy+7], [shoulder+3,-3], [shoulder+2,1], [shoulder+1,2]], rear ? shade : skin);
  line(hx - 1, hy + 4, shoulder - 1, -3, llama ? lit : shade, 2);
  if (!llama) line(hx-4, hy+2, shoulder-4, -6, hair, 2);

  const head = local(brush, x + hx * side, y + hy, side);
  if (llama) {
    head.poly([[-4,-3], [-6,-9], [-5,-12], [-3,-11], [-1,-7], [-1,-3], [2,-3],
      [2,-8], [4,-11], [6,-12], [6,-8], [4,-3]], INK);
    head.line(-4, -10, -3, -5, shade, 2);
    head.line(5, -10, 3, -5, lit, 2);
    head.poly([[-5,-2], [-4,-5], [0,-6], [4,-5], [4,-2], [7,0], [7,3], [4,5], [-2,5], [-5,3]], INK);
    head.poly([[-4,-2], [-3,-4], [1,-5], [3,-4], [3,-2], [6,0], [6,3], [3,4], [-2,4], [-4,2]], rear ? shade : skin);
    head.rect(-3, -4, 3, 2, lit);
    head.rect(-1, -5, 3, 1, lit);
    if (!rear) {
      head.rect(3, 1, 3, 2, muzzle);
      head.rect(1, -1, 2, 1, INK);
      head.rect(5, 1, 1, 1, hair);
    }
  } else {
    head.poly([[-5,-3], [-7,-10], [-6,-14], [-3,-13], [-1,-5], [1,-4],
      [0,-12], [2,-15], [4,-13], [4,-5], [2,-2]], INK);
    head.line(-5, -12, -3, -6, skin, 2);
    head.line(2, -13, 2, -6, rear ? shade : lit, 2);
    head.poly([[-6,-1], [-4,-5], [1,-6], [4,-3], [5,-1], [8,2], [8,5], [5,7], [1,6], [-3,4]], INK);
    head.poly([[-5,-1], [-3,-4], [1,-5], [3,-3], [4,-1], [7,2], [7,5], [4,6], [1,5], [-3,3]], rear ? shade : skin);
    head.line(-3, -4, 0, -5, hair, 2);
    if (!rear) {
      head.poly([[3,0], [7,2], [7,5], [4,6], [2,4]], muzzle);
      head.rect(5, 3, 2, 1, hair);
      head.rect(0, -1, 2, 1, INK);
    }
  }
}

function paintBlanket(brush, gear, { rest, rear }) {
  const { poly, rect, line } = brush;
  const { color: cloth, accent } = gear;
  const skirt = rest ? 4 : 6;
  const edge = rear ? 2 : 4;
  poly([[-9,-7], [-6,-9], [1,-9], [edge,-7], [edge,skirt-2], [1,skirt], [-8,skirt-1], [-10,skirt-4]], INK);
  poly([[-8,-7], [-5,-8], [0,-8], [edge-1,-6], [edge-1,skirt-2], [0,skirt-1], [-8,skirt-2], [-9,skirt-4]], cloth);
  line(-8, -6, 1, -7, tone(cloth, 31));
  line(-8, skirt - 3, edge - 1, skirt - 3, accent);
  line(-8, -5, -8, skirt - 4, tone(accent, -23));
  const gap = gear.shape === 'quilted' ? 2 : 4;
  for (let x = -7; x <= edge - 3; x += gap) {
    rect(x, skirt - 6, 2, 1, tone(cloth, 31));
    rect(x + 1, skirt - 7, 1, 3, accent);
  }
}

function paintSaddle(brush, gear) {
  const { poly, rect, line } = brush;
  const { color: leather, accent } = gear;
  line(1, -6, 2, 4, hide, 3);
  line(1, -6, 2, 4, tone(leather, 19));
  rect(1, 1, 3, 2, accent);
  poly([[-8,-8], [-8,-12], [-5,-13], [-4,-10], [1,-10], [3,-13], [5,-12], [5,-7], [2,-5], [-5,-5]], INK);
  poly([[-7,-8], [-7,-11], [-5,-12], [-4,-9], [1,-9], [3,-12], [4,-11], [4,-7], [1,-6], [-5,-6]], leather);
  line(-6, -10, -5, -11, accent);
  line(-4, -8, 1, -8, tone(leather, 30));
  rect(2, -11, 2, 1, accent);
}

function paintPack(brush, gear, { rear }) {
  const { poly, rect, line } = brush;
  const shift = rear ? -2 : 0;
  const { color: leather, accent } = gear;
  const pair = [[-9,-5], [-1,-5], [1,-2], [1,5], [-2,7], [-9,6], [-11,2]];
  poly(pair.map(([x, y]) => [x + shift, y]), INK);
  poly([[-9,-4], [-2,-4], [0,-2], [0,4], [-2,6], [-9,5], [-10,2]].map(([x, y]) => [x + shift, y]), leather);
  line(-9 + shift, -3, -2 + shift, -3, accent);
  line(-10 + shift, 0, shift, 0, tone(leather, -28));
  rect(-6 + shift, -1, 2, 3, accent);
  rect(-7 + shift, 4, 5, 1, tone(leather, 21));
}

function paintCargo(brush, load, far) {
  const { rect, poly, line } = brush;
  if (far) {
    poly([[-9,-5], [-11,-10], [-8,-13], [0,-13], [3,-10], [2,-6], [-2,-4]], INK);
    poly([[-9,-7], [-10,-10], [-8,-12], [0,-12], [2,-10], [1,-7], [-2,-5]], '#ac926d');
    line(-8, -11, -1, -11, '#d6b986');
    line(-6, -12, -5, -7, '#685147', 2);
    if (load === 3) {
      poly([[-9,-12], [-9,-17], [-6,-20], [2,-19], [6,-16], [6,-12], [0,-10]], INK);
      poly([[-8,-13], [-8,-16], [-5,-19], [2,-18], [5,-16], [5,-13], [0,-11]], '#966d4e');
      line(-7, -16, 4, -15, '#c99c65', 2);
      line(-3, -19, -3, -12, '#624a42', 2);
      rect(2, -17, 1, 4, '#6e5240');
    }
    return;
  }
  const x = load === 1 ? -9 : -12;
  poly([[x,-4], [x+3,-6], [x+7,-4], [x+8,-1], [x+7,4], [x+4,7], [x,6], [x-2,2]], INK);
  poly([[x,-3], [x+3,-5], [x+6,-4], [x+7,-1], [x+6,4], [x+4,6], [x,5], [x-1,2]], '#b18d63');
  line(x, -2, x + 5, -3, '#d5b587');
  line(x + 1, 1, x + 6, 2, '#745a49', 2);
  rect(x+2, 1, 2, 2, '#e0ba7a');
  if (load >= 2) {
    poly([[-4,-6], [3,-7], [6,-4], [6,2], [4,5], [-2,5], [-5,2]], INK);
    poly([[-3,-5], [3,-6], [5,-4], [5,2], [3,4], [-2,4], [-4,1]], '#87917b');
    line(-3, -4, 3, -5, '#b8ad83');
    line(-1, -5, -1, 4, '#684f42', 2);
  }
}

function packLayers(state) {
  const { gear, look, load } = state;
  const pose = packPose(state);
  const layers = [];
  const add = (name, paint) => layers.push(layer(name, brush => paint(local(brush, pose.x, pose.y, pose.side))));
  if (load >= 2) add('cargo-far', brush => paintCargo(brush, load, true));
  layers.push(layer('body', brush => paintPackBody(brush, pose, look)));
  if (gear.blanket) add('blanket', brush => paintBlanket(brush, gear.blanket, pose));
  if (gear.saddle) add('saddle', brush => paintSaddle(brush, gear.saddle));
  if (gear.pack) add('pack', brush => paintPack(brush, gear.pack, pose));
  if (load > 0) add('cargo', brush => paintCargo(brush, load, false));
  return layers;
}

export function paperdollLayers(actor, frame) {
  const state = paperdollState(actor, frame);
  return actor.kind === 'settler' ? humanoidLayers(state) : packLayers(state);
}

export function composeLayers(layers) {
  const pixels = new Uint8Array(SPRITE_WIDTH * SPRITE_HEIGHT * 4);
  const target = new Uint32Array(pixels.buffer);
  for (const layer of layers) {
    const source = new Uint32Array(layer.pixels.buffer, layer.pixels.byteOffset, target.length);
    for (let i = 0; i < source.length; i++) {
      // Sprite layers use binary alpha, so an opaque pixel replaces the previous one.
      if (layer.pixels[i * 4 + 3]) target[i] = source[i];
    }
  }
  return { width: SPRITE_WIDTH, height: SPRITE_HEIGHT, pixels };
}

function sheetSamples() {
  const samples = [];
  function add(actor, variant, frames, wanted) {
    for (const frame of frames) for (let facing = 0; facing < 4; facing++) {
      const { kind, species, activity } = actor;
      paperdollLayers({ ...actor, facing }, frame).forEach(({ layer, pixels, width, height }, order) => {
        if (wanted && !wanted.includes(layer)) return;
        if (!pixels.some((value, index) => index % 4 === 3 && value !== 0)) return;
        samples.push({ kind, species, activity, facing, frame, layer, variant, order, width, height, pixels });
      });
    }
  }
  const gear = Object.values(ITEMS).filter(item => item.slot);
  const motion = [0, 1, 2, 3];
  const wornLayers = { torso: ['torso', 'sleeve'], hands: ['tool'] };
  for (const species of Object.keys(HUMAN_SPECIES)) {
    const actor = { kind: 'settler', species, activity: 'idle' };
    add(actor, 'default', [0]);
    add({ ...actor, activity: 'walk' }, 'default', motion);
    add({ ...actor, activity: 'mine' }, 'stone_pick', motion);
    for (const hairStyle of Object.keys(HAIRCUTS)) {
      add({ ...actor, appearance: { hairStyle } }, hairStyle, [0], ['hair-front', 'hair-back']);
    }
    for (const { id, slot } of gear) {
      if (EQUIPMENT_SLOTS.settler.includes(slot)) {
        add({ ...actor, equipment: { [slot]: id } }, id, [0], wornLayers[slot] ?? [slot]);
      }
    }
  }
  for (const [species, { maxWeight, variants }] of Object.entries(PACK_SPECIES)) {
    const actor = { kind: species, species, activity: 'idle' };
    add(actor, 'default', [0]);
    add({ ...actor, activity: 'walk' }, 'default', motion);
    for (const variant of Object.keys(variants)) {
      add({ ...actor, appearance: { variant } }, variant, [0], ['body']);
    }
    for (const { id, slot } of gear) {
      if (EQUIPMENT_SLOTS[species].includes(slot)) add({ ...actor, equipment: { [slot]: id } }, id, [0], [slot]);
    }
    for (const [load, ratio] of [[1, 0.16], [2, 0.50], [3, 0.82]]) {
      const inventory = new Inventory({ maxWeight, items: { wood: Math.floor(maxWeight * ratio) } });
      add({ ...actor, inventory }, `load-${load}`, [0], ['cargo-far', 'cargo']);
    }
  }
  return samples;
}

export function samplePaperdollSheet() {
  const samples = sheetSamples();
  const columns = Math.ceil(Math.sqrt(samples.length * SPRITE_HEIGHT / SPRITE_WIDTH));
  const width = columns * SPRITE_WIDTH;
  const height = Math.ceil(samples.length / columns) * SPRITE_HEIGHT;
  const pixels = new Uint8Array(width * height * 4);
  const entries = samples.map(({ pixels: sprite, ...entry }, index) => {
    const x = (index % columns) * SPRITE_WIDTH;
    const y = Math.floor(index / columns) * SPRITE_HEIGHT;
    const rowBytes = SPRITE_WIDTH * 4;
    for (let row = 0; row < SPRITE_HEIGHT; row++) {
      pixels.set(sprite.subarray(row * rowBytes, (row + 1) * rowBytes), ((y + row) * width + x) * 4);
    }
    return { ...entry, x, y };
  });
  return { width, height, pixels, entries, anchor: { x: SPRITE_WIDTH / 2, y: SPRITE_BASE } };
}
