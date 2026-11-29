// Original material textures and composed actor sprites for Ciencie Revolution.
import { Inventory } from './inventory.mjs';
import {
  composeLayers, isPaperdoll, paperdollArtKey, paperdollLayers, pixelArt, pixelHash, rgb,
  SPRITE_BASE, SPRITE_HEIGHT, SPRITE_WIDTH, tone, walking, working,
} from './paperdoll.mjs';

export { pixelHash, rgb, SPRITE_BASE, SPRITE_HEIGHT, SPRITE_WIDTH };
export { samplePaperdollSheet } from './paperdoll.mjs';

const TILE = 32;
const SPACING = 34;

const TILE_COLORS = {
  grass: ['#81936a', '#687d50', '#a0ab77'], grassEdge: ['#8a6952', '#705144', '#997b61'],
  dryGrass: ['#ab9860', '#907743', '#c6af76'], frostGrass: ['#a9b3a3', '#829c9c', '#d2ddd6'],
  dirt: ['#8d6b51', '#6d5043', '#aa865d'], sand: ['#c4ac77', '#a79168', '#e0cc97'],
  clay: ['#ac7762', '#925d54', '#c58b70'], stone: ['#858885', '#666e75', '#a6a398'],
  deep: ['#5d626a', '#434b59', '#72787e'], bedrock: ['#666264', '#4c494e', '#777178'],
  coal: ['#778187', '#505963', '#a4a49a'], copper: ['#8b8a77', '#6e735e', '#b2a68c'],
  iron: ['#7f7a78', '#605d63', '#a39b88'], obsidian: ['#5e506d', '#453a59', '#83728d'],
  bark: ['#8a654a', '#634c40', '#b1875b'], barkTop: ['#a97d4f', '#7d5c45', '#c79a65'],
  leaves: ['#587e5c', '#395f57', '#789966'], pine: ['#557b72', '#365d5d', '#739380'],
  amberLeaf: ['#a68451', '#77643d', '#c5a364'], bush: ['#6f8655', '#4b6b55', '#98a660'],
  planks: ['#b6925e', '#906848', '#d2ae74'], woodDark: ['#8a654f', '#594841', '#ae8963'],
  bricks: ['#b77460', '#825753', '#ca9071'], masonry: ['#8e8d84', '#666b6a', '#aaa799'],
  tileRoof: ['#a76755', '#754950', '#c18564'], thatch: ['#b1995d', '#8d733e', '#c9af71'],
  furrow: ['#8b684e', '#644b42', '#a47d56'], metal: ['#7b8d8b', '#596d72', '#a2ada3'],
  glass: ['#a7c4bc', '#679da0', '#d0d9c1'], cloth: ['#c6ab76', '#9a865f', '#ddc895'],
  tealCloth: ['#698f83', '#4f6f6e', '#9db19c'], white: ['#ffffff', '#ffffff', '#ffffff'],
  water: ['#6ea5a1', '#568c93', '#a3c3b5'], lava: ['#de9651', '#ab633c', '#ffcb74'],
  embers: ['#b36e43', '#704946', '#ffc37f'], copperMetal: ['#b4875f', '#876b53', '#d2a578'],
  gravel: ['#aaa187', '#867e72', '#c1baa0'], charcoal: ['#5f635f', '#444c4f', '#85877a'],
};

function grit(brush, base, dark, light, seed) {
  const variation = rgb(base);
  brush.rect(0, 0, TILE, TILE, base);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const patch = pixelHash(x >> 2, y >> 2, seed) - 0.5;
    const fine = pixelHash(x, y, seed + 1);
    if (fine < 0.07) brush.rect(x, y, fine < 0.025 ? 2 : 1, 1, fine < 0.038 ? dark : light);
    else if (patch > 0.22 || patch < -0.25 || fine > 0.85) brush.rect(x, y, 1, 1, tone(variation, Math.round(patch * 15 + (fine - 0.5) * 5)));
  }
}

function paintTile(name, variant = 0) {
  const brush = pixelArt(TILE, TILE);
  const { rect, poly, line } = brush;
  if (name === 'sprout' || name === 'crop' || name === 'flower' || name === 'reed') {
    const stems = name === 'crop' ? [8, 13, 17, 22, 26] : [10, 15, 18, 22];
    for (let i = 0; i < stems.length; i++) {
      const x = stems[i], rise = name === 'reed' ? 16 - i * 2 : 7 + Math.floor(pixelHash(x, variant, 46) * 12);
      const lean = i % 2 ? 4 : -3;
      line(16 + i % 3, 29, x + lean, 28 - rise, i % 2 ? '#547458' : '#45634e', 2);
      line(x + lean, 28 - rise, x + lean + (i > 1 ? 3 : -3), 26 - rise, '#a0ac6a', 2);
      if (name === 'crop') rect(x + lean - 1, 26 - rise, 3, 4, '#c9ac65');
      if (name === 'flower') {
        const bloom = variant % 2 ? '#e6a76a' : '#d9b6aa';
        rect(x + lean - 1, 25 - rise, 3, 4, bloom);
        rect(x + lean - 2, 26 - rise, 5, 2, bloom);
        rect(x + lean, 26 - rise, 1, 1, '#fff0b4');
      }
      if (name === 'reed') rect(x + lean - 1, 24 - rise, 2, 5, '#9b765b');
    }
    return brush;
  }
  if (name === 'flame' || name === 'smoke' || name === 'crack') {
    if (name === 'flame') {
      poly([[6,30],[5,23],[9,17],[11,21],[15,9],[18,5],[19,14],[22,12],[23,20],[26,18],[28,25],[25,30],[20,32],[12,32]], '#b7603e');
      poly([[9,30],[9,25],[14,22],[16 + variant,14],[20,20],[23,19],[26,27],[22,31]], '#f2a555');
      poly([[13,30],[14,25],[18,22],[17,18],[21,23],[23,28],[21,31]], '#ffdc85');
      rect(17, 28, 3, 2, '#fff1ba');
    } else if (name === 'smoke') {
      poly([[7,20],[11,16],[9,11],[13,7],[21,8],[24,12],[23,15],[26,18],[23,23],[16,25],[10,24]], '#cbc9ac');
      poly([[10,21],[14,16],[13,13],[17,11],[23,15],[24,20],[20,23],[15,22]], '#a2a99a');
    } else {
      const paths = [[[4,2],[10,8],[9,13],[17,17],[13,22],[17,29]],[[26,1],[25,7],[20,9],[21,13],[17,17]],[[30,17],[24,18],[20,22],[13,22],[9,27],[2,29]],[[10,8],[4,11],[1,10]],[[20,22],[23,26],[22,31]]];
      for (let i = 0; i <= Math.min(paths.length - 1, variant + 1); i++) {
        const points = paths[i];
        for (let n = 1; n < points.length; n++) {
          const [x1,y1] = points[n-1], [x2,y2] = points[n];
          line(x1 + 1, y1 + 1, x2 + 1, y2 + 1, '#d9c5a4');
          line(x1, y1, x2, y2, '#342e31');
        }
      }
    }
    return brush;
  }
  const [base, dark, light] = TILE_COLORS[name];
  if (name === 'white') { rect(0, 0, TILE, TILE, '#ffffff'); return brush; }
  grit(brush, base, dark, light, 14 + variant * 11 + name.length * 3);
  if (['grass','dryGrass','frostGrass','leaves','pine','amberLeaf','bush'].includes(name)) {
    for (let i = 0; i < 24; i++) {
      const x = Math.floor(pixelHash(i, 26, variant + 5) * 30);
      const y = Math.floor(pixelHash(i, 59, variant + 17) * 30);
      const bushy = ['leaves','pine','amberLeaf','bush'].includes(name);
      if (bushy) {
        rect(x, y + 1, 4 + i % 3, 2, dark);
        rect(x + 1, y, 4, 2, tone(base, -4));
        rect(x + 1, y - 1, 3, 2, light);
        if (name === 'bush' && i % 5 === 0) { rect(x+3, y, 2, 2, '#b95c60'); rect(x+3, y, 1, 1, '#e2938a'); }
      } else {
        const color = i % 3 ? light : dark;
        rect(x, y, i % 3 + 1, 1, color);
        rect(x + 1, y - 1, 1, 1, color);
      }
    }
  } else if (name === 'grassEdge') {
    for (let x = 0; x < TILE; x++) {
      const depth = 4 + Math.floor(pixelHash(x >> 1, 25, variant) * 4);
      rect(x, 0, 1, depth, x % 3 ? '#708251' : '#7b8d5b');
      rect(x, depth, 1, 1, '#5d694c');
    }
  } else if (name === 'stone' || name === 'deep' || name === 'masonry' || ['iron','coal','copper','bedrock','obsidian','gravel'].includes(name)) {
    for (let i = 0; i < 8; i++) {
      const x = Math.floor(pixelHash(i, 13, variant + 8) * 31);
      const y = Math.floor(pixelHash(i, 47, variant + 2) * 31);
      const p = 4 + i % 6;
      poly([[x-2,y+3],[x+2,y-1],[x+p,y],[x+p+3,y+3],[x+p,y+5],[x,y+6]], tone(base, i % 2 ? 8 : -8));
      line(x + 1, y + 5, x + p, y + 4, dark);
      if (name !== 'bedrock') line(x + 1, y, x + p - 2, y, light);
      if (name === 'iron' || name === 'coal' || name === 'copper') {
        const ore = name === 'iron' ? ['#a4745c','#cfab85'] : name === 'coal' ? ['#434858','#626b74'] : ['#5f887c','#98b29a'];
        rect(x + 3, y + 1, 3 + i % 2, 3, ore[0]);
        rect(x + 3, y + 1, 2, 1, ore[1]);
      }
    }
  } else if (name === 'bark') {
    for (let x = 0; x < TILE; x += 4) {
      const shift = Math.floor(pixelHash(x, 31, variant) * 4);
      line(x, -2, x + shift, 36, dark);
      line(x + 1, 3, x + 1 + shift, 28, light);
    }
    poly([[15,12],[18,14],[18,20],[15,23],[12,20],[12,16]], '#5c4a43');
    rect(15, 16, 1, 4, '#ae8054');
  } else if (name === 'barkTop') {
    for (let r = 4; r < 27; r += 5) {
      const a = r * 0.72;
      const p = [[16-r,16],[16-a,16-a],[16,16-r],[16+a,16-a],[16+r,16],[16+a,16+a],[16,16+r],[16-a,16+a]];
      p.forEach(([x, y], i) => line(x, y, ...p[(i + 1) % p.length], i < 4 ? light : dark));
    }
  } else if (['planks','woodDark','bricks','tileRoof','straw','thatch','furrow','metal','copperMetal','cloth','tealCloth'].includes(name)) {
    const plank = name === 'planks' || name === 'woodDark';
    const stride = plank ? 8 : name === 'bricks' || name === 'tileRoof' ? 8 : 4;
    for (let y = 0; y < TILE; y += stride) {
      rect(0, y, TILE, 1, dark);
      rect(0, y + 1, TILE, 1, light);
      if (['tileRoof','bricks'].includes(name)) for (let x = y % 16 ? 5 : -2; x < TILE; x += 11) {
        rect(x, y, 1, stride, dark); rect(x + 1, y + 2, 1, stride - 3, light);
      }
      if (plank) {
        rect(5, y + 3, 8, 1, tone(dark, 13)); rect(16, y + 4, 8, 1, tone(light, -8));
        rect(3, y + 4, 1, 2, dark); rect(28, y + 4, 1, 2, dark);
      }
    }
    if (name === 'metal' || name === 'copperMetal') for (const x of [3, 27]) for (const y of [3, 27]) {
      rect(x, y, 3, 3, dark); rect(x, y, 2, 1, light);
    }
  } else if (name === 'glass') {
    rect(0, 0, 32, 32, base, 100);
    for (const s of [0,31]) { rect(s, 0, 1, 32, dark); rect(0, s, 32, 1, dark); }
    for (let s = 0; s < 32; s++) {
      const k = 22 - s;
      if (k > 0) { rect(k, s, 2, 1, light, 150); rect(k + 11, s, 1, 1, light, 125); }
    }
  } else if (name === 'water' || name === 'lava' || name === 'embers') {
    for (let i = 0; i < 13; i++) {
      const x = Math.floor(pixelHash(i, 32, variant + 31) * 31);
      const y = Math.floor(pixelHash(i, 48, variant + 27) * 31);
      const p = 3 + i % 9;
      rect(x, y, p, 1, i % 3 === 0 ? light : dark);
      if (name !== 'water') { rect(x + 1, y - 1, p - 2, 1, light); rect(x + p - 1, y - 2, 2, 2, light); }
      else rect(x + p, y - 1, 2, 1, i % 3 === 0 ? light : dark);
    }
  }
  return brush;
}

const SURFACES = {
  grass: ['grass','grassEdge'], dryGrass: ['dryGrass','dirt'], frostGrass: ['frostGrass','stone'],
  bedrock: ['bedrock'], dirt: ['dirt'], stone: ['stone'], deep: ['deep'], log: ['barkTop','bark'],
  leaves: ['leaves'], pine: ['pine'], amberLeaf: ['amberLeaf'], bush: ['bush'], sand: ['sand'], clay: ['clay'],
  coal: ['coal'], copper: ['copper'], iron: ['iron'], obsidian: ['obsidian'], planks: ['planks'], brick: ['bricks'],
  wall: ['masonry'], floor: ['planks','woodDark'], door: ['woodDark'], stair: ['planks','woodDark'], glass: ['glass'],
  roof: ['tileRoof','woodDark'], bridge: ['planks','woodDark'], channel: ['masonry'], pipe: ['copperMetal'],
  conveyor: ['metal','woodDark'], tank: ['metal'], gear: ['copperMetal'], axle: ['woodDark'], waterwheel: ['planks','woodDark'],
  chest: ['planks','woodDark'], torch: ['embers','woodDark'], farm: ['furrow','dirt'], path: ['gravel','dirt'],
  workbench: ['planks','woodDark'], campfire: ['embers','masonry'], kitchen: ['masonry'], carpentry: ['planks','woodDark'],
  kiln: ['bricks'], forge: ['charcoal','masonry'], chemistry: ['glass','woodDark'], research: ['cloth','woodDark'],
  mill: ['masonry','woodDark'], loom: ['cloth','woodDark'], tannery: ['cloth','woodDark'], pottery: ['clay'],
  stonecut: ['stone'], alchemy: ['tealCloth','woodDark'], assembly: ['metal','woodDark'], purifier: ['metal'],
  stockpile: ['gravel'], water: ['water'], lava: ['lava'], sprite: ['white'], white: ['white'],
};

export function makeMaterialAtlas() {
  const definitions = [...Object.keys(TILE_COLORS).flatMap(key => Array.from({length: key === 'white' ? 1 : 3}, (_, i) => [key,i])),
    ...['sprout','crop','reed','flower','flame','smoke','crack'].flatMap(key => Array.from({length: 3}, (_, i) => [key,i]))];
  const width = 512, height = 512, stride = Math.floor(width / SPACING);
  const pixels = new Uint8Array(width * height * 4);
  const locations = new Map();
  for (let i = 0; i < definitions.length; i++) {
    const [key, variant] = definitions[i];
    const tile = paintTile(key, variant).pixels;
    const left = i % stride * SPACING + 1, top = Math.floor(i / stride) * SPACING + 1;
    for (let y = -1; y <= TILE; y++) for (let x = -1; x <= TILE; x++) {
      const s = (Math.max(0, Math.min(y, TILE - 1)) * TILE + Math.max(0, Math.min(x, TILE - 1))) * 4;
      const d = ((top + y) * width + left + x) * 4;
      pixels.set(tile.subarray(s, s + 4), d);
    }
    const rect = [(left + 0.5) / width, (top + 0.5) / height, (left + TILE - 0.5) / width, (top + TILE - 0.5) / height];
    locations.set(`${key}:${variant}`, rect);
  }
  function rect(material, face = 'top', variant = 0) {
    const entry = SURFACES[material] ?? [material];
    const name = face === 'top' ? entry[0] : entry[1] || entry[0];
    return locations.get(`${name}:${Math.abs(variant) % 3}`) || locations.get(`${name}:0`) || locations.get('stone:0');
  }
  return { width, height, pixels, rect, locations };
}

export function actorFrame(actor, elapsed) {
  if (['dead','sleep'].includes(actor.activity)) return actor.activity === 'dead' ? 0 : Math.floor(elapsed * 1.4) % 2;
  if (walking.has(actor.activity) || working.has(actor.activity) || ['fly','swim','hurt','eat','drink'].includes(actor.activity)) {
    return Math.floor(elapsed * (actor.activity === 'run' || actor.activity === 'flee' ? 11 : actor.activity === 'fly' ? 12 : walking.has(actor.activity) ? 7 : 5)) % 4;
  }
  return Math.floor(elapsed * 2) % 4;
}

export function actorArtKey(actor, frame) {
  return isPaperdoll(actor.kind)
    ? paperdollArtKey(actor, frame)
    : [actor.kind, (actor.facing ?? 0) & 3, actor.activity ?? 'idle', frame & 3].join('|');
}

const ANIMAL = {
  sheep: ['#d9d3b3','#a9a991','#535c5a',12,9], cow: ['#a97e64','#806154','#684f49',15,11],
  rabbit: ['#ba9c81','#927d77','#6d6565',8,5], deer: ['#b68461','#8a664f','#604e49',13,7],
  chicken: ['#e0cb9d','#b29778','#937251',7,5], boar: ['#79615b','#5f5356','#534a51',13,8],
  wolf: ['#9b9d99','#727e80','#535d66',13,7], bear: ['#9b796a','#745d55','#554b52',15,11],
  fox: ['#d48b53','#a4674a','#714f48',12,6], water_slime: ['#76adb0','#568b9a','#4c7282',10,9],
  slime: ['#a4b36d','#7f965f','#5d7960',10,9], fire_slime: ['#e8a363','#b87653','#865957',10,9],
  crystal_slime: ['#ac9fcb','#857cab','#686681',11,10], golem: ['#a7a794','#7e8a81','#5c6a69',13,12],
  spirit: ['#c6d0b5','#9babac','#747f93',10,10], water_elemental: ['#8ac0be','#699fac','#527789',12,11],
  fire_elemental: ['#efad6e','#c47d5a','#985c56',12,11], dragon: ['#af8e65','#85715d','#655965',14,9],
};

function smallWildlife(brush, kind, side, frame) {
  const { rect, poly, line } = brush;
  const y = 37 + (frame % 2);
  if (kind === 'fish') {
    poly([[9,y],[17,y-4],[23,y-3],[27,y],[31,y-4],[30,y+4],[25,y+2],[20,y+4],[14,y+3]], '#5f7982');
    rect(13,y-2,10,3,'#a6b3a5'); rect(14,y-2,2,1,'#465965'); rect(23,y+2,5,1,'#81a5a9');
  } else if (kind === 'dragonfly') {
    line(15,y+2,25,y-2,'#5c6b65',3); line(15,y+1,25,y-3,'#b4bc86',1);
    const wing = frame % 2 ? 7 : 3;
    poly([[20,y],[14,y-wing],[8,y-wing-1],[9,y-3],[17,y+1]], '#b8cebb');
    poly([[21,y],[25,y-wing],[33,y-wing-1],[31,y-2],[24,y+1]], '#88b7b1');
    rect(23,y-4,4,2,'#d1cf90'); rect(25,y-3,2,1,'#647368');
  } else {
    const flap = frame % 2 ? 5 : 2;
    poly([[13,y-2],[15,y-4],[23,y-4],[26,y-1],[25,y+2],[17,y+3],[12,y+1]], '#504a49');
    rect(16,y-3,3,5,'#cda063'); rect(20,y-3,3,4,'#ddba71'); rect(24,y-2,2,2,'#766448');
    poly([[20,y-2],[14,y-flap],[10,y-flap-1],[9,y-flap+1],[13,y-1]], '#d3cdb4');
    poly([[22,y-3],[22,y-flap-3],[25,y-flap-5],[28,y-flap-3],[26,y-4]], '#a8c9bc');
    rect(26 + side, y-1, 1, 1, '#d4ba71');
  }
}

function magical(brush, kind, palette, frame, activity) {
  const { rect, poly, line } = brush;
  const [main, shade, ink, w, h] = palette;
  const bounce = activity === 'dead' ? 6 : [0,2,0,-2][frame];
  const y = 32 + bounce;
  poly([[20-w,y+5],[20-w+2,y-2],[14,y-h],[21,y-h-1],[27,y-h+2],[20+w,y-1],[20+w,y+6],[25,42],[15,43]], ink);
  poly([[22-w,y+5],[22-w,y],[15,y-h+2],[21,y-h],[26,y-h+3],[18+w,y],[19+w,y+5],[25,40],[15,41]], shade);
  poly([[23-w,y+1],[22-w,y-1],[16,y-h+2],[22,y-h+1],[25,y-h+4],[17+w,y],[26,y+3],[16,y+4]], main);
  rect(15,y-h+4,5,1,tone(main,25)); rect(24,y-h+5,2,2,tone(main,22));
  rect(16,y+1,2,2,'#424750'); rect(23,y+1,2,2,'#424750');
  rect(19,y+4,3,1,tone(shade,-18));
  if (/fire|water_elemental|spirit|crystal/.test(kind)) {
    const glow = kind.includes('fire') ? '#f8d693' : '#cfdece';
    poly([[20,y-h+3],[17,y-h-4],[22,y-h-9+(frame%2)*3],[22,y-h-4],[25,y-h-3],[26,y-h+4]], main);
    poly([[20,y-h+3],[19,y-h-3],[22,y-h-5],[23,y-h+1]], glow);
    rect(10, y-8 + frame, 2, 2, glow);
  }
  if (kind === 'golem') {
    line(10,y,13,y+2,ink); line(24,y-5,28,y-1,ink); rect(12,32,5,5,'#829875'); rect(25,38,4,2,'#b0a17b');
  }
}

function quadruped(brush, kind, palette, side, rear, frame, act) {
  const { rect, poly, line } = brush;
  const [main, shade, ink, width, height] = palette;
  const y = (act === 'dead' ? 14 : 31) + (act === 'dead' ? 24 : walking.has(act) ? frame % 2 : 0);
  const step = act === 'sleep' || act === 'dead' ? 0 : walking.has(act) ? [0,2,0,-2][frame] : 0;
  const x = 19, b = width / 2;
  const neck = kind === 'deer' ? 8 : kind === 'rabbit' || kind === 'chicken' ? 6 : 4;
  const tr = (coords, hx = x, hy = y) => coords.map(([a,c]) => [hx+a*side,hy+c]);
  if (act !== 'dead' && act !== 'sleep') for (const [a, leg] of [[-b,-1],[-b+3,1],[b-3,-1],[b+1,1]]) {
    const xx = x + a * side;
    const foot = xx + step * leg;
    line(xx, y+2, foot, 41 - (leg === 1 ? 1 : 0), ink, kind === 'cow' || kind === 'bear' ? 3 : 2);
    rect(foot-1, 41 - (leg === 1 ? 1 : 0), 3, 2, ink);
  }
  if (['fox','wolf','dragon','cow'].includes(kind)) {
    const tailWidth = kind === 'cow' ? 2 : 4;
    const tail = x - (b + 8) * side;
    line(x-b*side, y, tail, y-5 - frame % 2, ink, tailWidth + 2);
    line(x-b*side, y-1, tail, y-5 - frame % 2, main, tailWidth);
    rect(tail-1,y-6-frame%2,3,3, kind === 'fox' ? '#e4c99d' : shade);
  }
  poly(tr([[-b-4,1],[-b-3,-height+3],[-b+1,-height],[b+1,-height-1],[b+5,-height+3],[b+6,3],[b+1,7],[-b-1,6]]), ink);
  poly(tr([[-b-3,1],[-b-2,-height+3],[-b+1,-height+1],[b+1,-height],[b+4,-height+3],[b+5,3],[b+1,6],[-b-1,5]]), shade);
  poly(tr([[-b-2,-1],[-b,-height+3],[-b+1,-height+1],[b+1,-height],[b+4,-height+3],[b+3,1],[-3,4],[-b-2,2]]), main);
  if (kind === 'sheep') {
    for (const [a, v] of [[-8,-3],[-5,-7],[-3,-2],[0,-6],[2,-2],[6,-5]]) {
      const u = x+a*side;
      rect(u-1,y+v,4,3,tone(main,15)); rect(u,y+v+3,3,1,tone(shade,10));
    }
  } else if (kind === 'cow' || kind === 'boar' || kind === 'wolf' || kind === 'bear') {
    poly(tr([[-b,-height+2],[-3,-height+2],[-1,-3],[-4,2],[-b-2,-2]]), tone(shade, kind === 'cow' ? -19 : 10));
    rect(x+side*1,y-height+2,5,2,tone(main,14));
  } else if (kind === 'chicken') {
    rect(x-side*6,y-height-3,3,7,'#b8a889'); rect(x-side*9,y-height-1,3,6,'#c2ad8c');
    rect(x-4,y-1,6,2,tone(shade,15));
  } else if (kind === 'deer') {
    rect(x-4,y-height+1,6,1,'#dcaa70'); rect(x-7,y-height+4,2,1,'#dfac77');
  }
  if (kind === 'dragon') {
    const fly = frame % 2 ? 12 : 6;
    poly(tr([[-6,-4],[-8,-fly],[-5,-fly-12],[1,-fly-9],[5,-fly-6],[11,-fly-3],[8,-4],[2,0]]), '#5f565b');
    poly(tr([[-4,-6],[-6,-fly],[-4,-fly-10],[2,-fly-7],[7,-fly-4],[5,-6],[1,-2]]), '#b28b69');
    line(x-4*side,y-fly-8,x+side,y-3,'#d0a579');
  }
  const hx = Math.round(x + (b + 4) * side);
  const hy = Math.round(y - neck + (act === 'graze' ? 6 : 0));
  if (kind === 'rabbit') {
    for (const m of [-1,1]) {
      line(hx+m*2, hy-3, hx+(m*2-1)*side, hy-12, ink, 4);
      line(hx+m*2, hy-4, hx+(m*2-1)*side, hy-12, main, 2);
    }
    rect(x-side*9,y-1,3,4,'#d7c4a6');
  } else if (kind === 'deer' || kind === 'cow') {
    for (const m of [-1,1]) {
      line(hx+m*2,hy-4,hx+m*4,hy-10,'#86674d',2);
      line(hx+m*4,hy-9,hx+m*5,hy-13,'#d9b883');
      if (kind === 'deer') line(hx+m*3,hy-8,hx+m*6,hy-11,'#caa679');
    }
  } else if (kind === 'fox' || kind === 'wolf' || kind === 'boar') {
    poly(tr([[-5,-4],[-4,-10],[-1,-5],[1,-4],[2,-9],[5,-4]], hx,hy), ink);
    poly(tr([[-4,-5],[-4,-8],[-2,-5],[2,-5],[2,-7],[4,-5]], hx,hy), main);
  }
  poly(tr([[-6,-4],[-3,-6],[3,-5],[5,-2],[7,2],[4,5],[-4,4]],hx,hy), ink);
  poly(tr([[-5,-3],[-2,-5],[3,-4],[4,-1],[6,2],[3,4],[-3,3]],hx,hy), kind === 'sheep' ? '#777e73' : rear ? shade : main);
  if (kind !== 'chicken') rect(hx+side*3,hy+1,4,2, kind === 'fox' || kind === 'deer' ? '#dec29b' : tone(shade,13));
  if (!rear) rect(hx+side*2,hy-2,2,1,'#353b40');
  if (kind === 'chicken') { rect(hx-1,hy-7,3,3,'#b96551'); rect(hx+side*5,hy-1,3,2,'#cf9c62'); }
  if (kind === 'boar') rect(hx+side*5,hy+3,1,2,'#d9c29c');
  if (kind === 'dragon') rect(hx+side*2,hy-2,2,1,'#f1b66f');
}

function wildlifeLayer(actor, frame) {
  const brush = pixelArt(SPRITE_WIDTH, SPRITE_HEIGHT);
  const direction = (actor.facing ?? 0) & 3;
  const side = direction === 0 || direction === 3 ? 1 : -1;
  const { kind, activity } = actor;
  const phase = frame & 3;
  const palette = Object.hasOwn(ANIMAL, kind) ? ANIMAL[kind] : ANIMAL.rabbit;
  if (['bee', 'fish', 'dragonfly'].includes(kind)) smallWildlife(brush, kind, side, phase);
  else if (kind?.includes('slime') || ['golem', 'spirit', 'fire_elemental', 'water_elemental'].includes(kind)) {
    magical(brush, kind, palette, phase, activity);
  } else {
    quadruped(brush, kind, palette, side, direction >= 2, phase, activity);
  }
  return { layer: 'body', name: 'body', pixels: brush.pixels, width: brush.width, height: brush.height };
}

export function actorLayers(actor, frame) {
  return isPaperdoll(actor.kind) ? paperdollLayers(actor, frame) : [wildlifeLayer(actor, frame)];
}

export function actorPixels(actor, frame) {
  const layers = actorLayers(actor, frame);
  if (layers.length > 1) return composeLayers(layers);
  const { pixels, width, height } = layers[0];
  return { pixels, width, height };
}

export function sampleSpriteSheet() {
  const tack = { blanket: 'animal_blanket', saddle: 'pack_saddle', pack: 'saddlebags' };
  const rows = [
    ['settler','idle'], ['settler','walk'], ['settler','mine'], ['settler','carry'],
    ['settler','sleep'], ['settler','build'], ['settler','eat'], ['settler','attack'],
    ...Object.keys(ANIMAL).map(kind => [kind,'roam']), ['dragonfly','fly'], ['bee','fly'], ['fish','swim'],
    ['settler', 'walk', { species: 'elf', equipment: { back: 'traveler_cloak' } }],
    ['settler', 'walk', { species: 'orc', equipment: { torso: 'leather_vest' } }],
    ['donkey', 'walk', { species: 'donkey', equipment: tack, inventory: new Inventory({ maxWeight: 96, items: { wood: 78 } }) }],
    ['llama', 'walk', { species: 'llama', equipment: tack, inventory: new Inventory({ maxWeight: 78, items: { wood: 34 } }) }],
  ];
  const width = SPRITE_WIDTH * 8;
  const height = SPRITE_HEIGHT * rows.length;
  const pixels = new Uint8Array(width * height * 4);
  const entries = [];
  for (let n = 0; n < rows.length; n++) for (let c = 0; c < 8; c++) {
    const [kind, activity, variant] = rows[n];
    const sx = c * SPRITE_WIDTH, sy = n * SPRITE_HEIGHT;
    const facing = Math.floor(c / 2), frame = (c % 2) * (variant ? 1 : 2);
    const actor = { kind, activity, facing, ...variant };
    if (n === 7) actor.equipment = { head: 'iron_helm', torso: 'iron_armor', hands: 'iron_sword' };
    const sample = actorPixels(actor, frame);
    for (let y = 0; y < SPRITE_HEIGHT; y++) {
      const row = SPRITE_WIDTH * 4;
      pixels.set(sample.pixels.subarray(y * row,(y+1)*row), ((sy + y) * width + sx) * 4);
    }
    entries.push({kind, species: actor.species ?? (kind === 'settler' ? 'human' : kind), activity, facing, frame,
      x:sx, y:sy, width:SPRITE_WIDTH, height:SPRITE_HEIGHT});
  }
  return { width, height, pixels, entries };
}
