import { BLOCKS } from './catalog.mjs';
import { pixelHash, rgb } from './art.mjs';

export const ISOMETRIC_PROJECTION = Object.freeze({ halfWidth: 22, halfDepth: 11, rise: 20 });
const { halfWidth, halfDepth, rise } = ISOMETRIC_PROJECTION;
const TILE_WIDTH = halfWidth * 2;
const TILE_HEIGHT = halfDepth * 2 + rise;
const VARIANTS = 3;
const GUTTER = 2;

const FACES = Object.freeze({
  top: [[halfWidth, 0], [TILE_WIDTH, halfDepth], [halfWidth, halfDepth * 2], [0, halfDepth]],
  east: [[TILE_WIDTH, halfDepth], [halfWidth, halfDepth * 2], [halfWidth, TILE_HEIGHT], [TILE_WIDTH, halfDepth + rise]],
  south: [[halfWidth, halfDepth * 2], [0, halfDepth], [0, halfDepth + rise], [halfWidth, TILE_HEIGHT]],
});
for (const points of Object.values(FACES)) {
  for (const point of points) Object.freeze(point);
  Object.freeze(points);
}

const DIRT = ['#947552', '#795e48', '#584437', '#b59469'];
const PALE_SOIL = ['#a39881', '#867c6b', '#5d5d5c', '#b9ac92'];
const recipe = (source, top, side = top, ground = null) => ({
  palette: typeof source === 'string' ? BLOCKS[source].palette : source,
  top, side, ground,
});

const FAMILIES = {
  grass: recipe(['#899f64', '#667d50', '#4b6742', '#b3c485'], 'grass', 'sod', DIRT),
  dryGrass: recipe(['#b2a166', '#8a774c', '#69583b', '#d1bb7e'], 'grass', 'sod', DIRT),
  frostGrass: recipe(['#a7b8a3', '#708f85', '#556c6d', '#d8e5d5'], 'grass', 'sod', PALE_SOIL),
  moss: recipe('moss', 'grass', 'sod', DIRT),
  snow: recipe('snow', 'powder', 'sod', PALE_SOIL),
  dirt: recipe(DIRT, 'loam'),
  wet_dirt: recipe('wet_dirt', 'loam'),
  mud: recipe('mud', 'loam'),
  turf: recipe('turf', 'loam'),
  clay: recipe('clay', 'loam'),
  sand: recipe('sand', 'sediment'),
  sandstone: recipe('sandstone', 'sediment'),
  limestone: recipe('limestone', 'sediment'),
  slate: recipe('slate', 'sediment'),
  gravel: recipe('gravel', 'gravel'),
  stone: recipe(['#8c9693', '#6a797d', '#555c69', '#aeb8ac'], 'rock'),
  deep: recipe(['#626d78', '#4d5667', '#383f51', '#85929c'], 'rock'),
  bedrock: recipe('bedrock', 'rock'),
  granite: recipe('granite', 'rock'),
  basalt: recipe('basalt', 'rock'),
  marble: recipe('marble', 'vein'),
  obsidian: recipe('obsidian', 'facet'),
  crystal: recipe('crystal', 'facet'),
  quartz: recipe('quartz', 'facet'),
  salt: recipe('salt', 'facet'),
  coal: recipe('coal', 'ore'),
  copper: recipe('copper', 'ore'),
  tin: recipe('tin', 'ore'),
  iron: recipe('iron', 'ore'),
  silver: recipe('silver', 'ore'),
  gold: recipe('gold', 'ore'),
  ice: recipe('ice', 'ice'),
  log: recipe('log', 'rings', 'bark', ['#8e6b4e', '#69503c', '#4b3b35', '#b58b60']),
  leaves: recipe(['#668754', '#446942', '#365144', '#9bb677'], 'leaves'),
  pine: recipe(['#527b69', '#375c54', '#294841', '#80a686'], 'pine'),
  amberLeaf: recipe(['#b29056', '#806742', '#614a38', '#e5b96b'], 'leaves'),
  bush: recipe('bush', 'bush'),
  flower: recipe(['#789960', '#4e7350', '#3b5942', '#b5c77c'], 'flowers'),
  vine: recipe('vine', 'vines'),
  aquatic_plant: recipe('aquatic_plant', 'reeds'),
  mushroom: recipe('mushroom', 'mushrooms'),
  mushroom_cap: recipe('mushroom_cap', 'powder'),
  mushroom_stem: recipe('mushroom_stem', 'powder', 'bark'),
  planks: recipe('planks', 'boards'),
  door: recipe('door', 'boards', 'bark'),
  brick: recipe('brick', 'brick'),
  adobe: recipe('adobe', 'brick'),
  wall: recipe('wall', 'masonry'),
  roof: recipe('roof', 'shingles'),
  glass: recipe('glass', 'glass'),
  farm: recipe('farm', 'furrows', 'loam'),
  stockpile: recipe('stockpile', 'gravel'),
  cloth: recipe(['#c5ad7b', '#a39169', '#796d55', '#e7d6a3'], 'weave'),
  alchemy: recipe(['#86a696', '#57877c', '#465e66', '#c1d7af'], 'weave'),
  tank: recipe('tank', 'metal'),
  pipe: recipe(['#a47c57', '#775b4d', '#5c5048', '#cca174'], 'metal'),
  embers: recipe(['#b97548', '#925244', '#693d41', '#ffcb76'], 'embers'),
};

const ALIASES = {
  root: 'log',
  beam: 'door', floor: 'planks', stair: 'planks', fence: 'door', gate: 'door', pen_gate: 'door',
  platform: 'planks', bridge: 'planks', window: 'glass', chest: 'planks',
  tile: 'roof', cut_stone: 'wall', road: 'gravel', path: 'gravel',
  channel: 'wall', waterwheel: 'door', axle: 'door', gear: 'pipe', conveyor: 'tank', pump: 'pipe',
  torch: 'embers', campfire: 'embers', charcoal: 'coal', forge: 'wall', kiln: 'brick',
  workbench: 'planks', carpentry: 'planks', kitchen: 'wall', chemistry: 'glass',
  research: 'cloth', mill: 'wall', loom: 'cloth', tannery: 'cloth', pottery: 'clay',
  stonecut: 'wall', assembly: 'tank', components: 'tank', purifier: 'tank',
};

const mix = (a, b, ratio) => a.map((channel, i) => channel + (b[i] - channel) * ratio);

function pigments(palette, lightness) {
  const [base, shadow, deep, highlight] = palette.map(hex => rgb(hex).map(channel => channel * lightness));
  return {
    base,
    dark: mix(shadow, deep, 0.43),
    shade: mix(base, shadow, 0.6),
    sheen: mix(base, highlight, 0.67),
    light: highlight,
  };
}

function faceRaster() {
  const mask = new Uint8Array(TILE_WIDTH * TILE_HEIGHT);
  const faces = Object.entries(FACES).map(([face, [a,b,,d]], index) => {
    const [ax,ay] = a;
    const u = [b[0]-ax,b[1]-ay], v = [d[0]-ax,d[1]-ay];
    const determinant = u[0] * v[1] - u[1] * v[0];
    const samples = [];
    for (let y = 0; y < TILE_HEIGHT; y++) for (let x = 0; x < TILE_WIDTH; x++) {
      const dx = x + 0.5 - ax, dy = y + 0.5 - ay;
      const s = (dx * v[1] - dy * v[0]) / determinant;
      const t = (dy * u[0] - dx * u[1]) / determinant;
      if (s < 0 || s > 1 || t < 0 || t > 1) continue;
      mask[y * TILE_WIDTH + x] = index + 1;
      samples.push({ x, y, t });
    }
    const point = (s,t) => [ax + u[0] * s + v[0] * t, ay + u[1] * s + v[1] * t];
    return { face, id: index + 1, samples, point };
  });
  return { mask, faces };
}

const RASTER = faceRaster();

function brush(pixels, width, entry, face) {
  function plot(x,y,color,alpha = 255,variation = 0) {
    if (x < 0 || y < 0 || x >= TILE_WIDTH || y >= TILE_HEIGHT || RASTER.mask[y * TILE_WIDTH + x] !== face.id) return;
    const offset = ((entry.y + y) * width + entry.x + x) * 4;
    for (let c = 0; c < 3; c++) pixels[offset + c] = Math.round(Math.max(0, Math.min(255, color[c] + variation)));
    pixels[offset + 3] = alpha;
  }
  function line(a,b,color,alpha) {
    let x = Math.floor(a[0]), y = Math.floor(a[1]);
    const endX = Math.floor(b[0]), endY = Math.floor(b[1]);
    const dx = Math.abs(endX - x), dy = -Math.abs(endY - y);
    const stepX = x < endX ? 1 : -1, stepY = y < endY ? 1 : -1;
    let error = dx + dy;
    for (;;) {
      plot(x,y,color,alpha);
      if (x === endX && y === endY) return;
      const step = 2 * error;
      if (step >= dy) { error += dy; x += stepX; }
      if (step <= dx) { error += dx; y += stepY; }
    }
  }
  function polygon(points,color,alpha) {
    const ys = points.map(point => point[1]);
    for (let y = Math.floor(Math.min(...ys)); y < Math.ceil(Math.max(...ys)); y++) {
      const edges = [];
      const row = y + 0.5;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [x0,y0] = points[j], [x1,y1] = points[i];
        if ((y0 > row) !== (y1 > row)) edges.push(x0 + (row - y0) * (x1 - x0) / (y1 - y0));
      }
      edges.sort((a,b) => a-b);
      for (let i = 0; i + 1 < edges.length; i += 2) {
        for (let x = Math.ceil(edges[i] - 0.5); x < Math.ceil(edges[i + 1] - 0.5); x++) plot(x,y,color,alpha);
      }
    }
  }
  function stroke(u0,v0,u1,v1,color,alpha) {
    line(face.point(u0,v0), face.point(u1,v1), color, alpha);
  }
  return { plot, line, polygon, stroke, point: face.point };
}

function scatter(b, count, seed, visit) {
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  for (let i = 0; i < count; i++) {
    const s = (i % columns + 0.12 + pixelHash(i,18,seed) * 0.76) / columns;
    const t = (Math.floor(i / columns) + 0.12 + pixelHash(i,79,seed) * 0.76) / rows;
    const [x,y] = b.point(s,t).map(Math.floor);
    visit(x,y,i,pixelHash(i,31,seed));
  }
}

function grass(b,p,seed) {
  scatter(b,18,seed,(x,y,i,random) => {
    b.line([x-1,y],[x+1,y],p.shade);
    b.line([x,y],[x+(i%2 ? 1 : -1),y-1-Math.floor(random*1.6)],p.sheen);
    if (i % 6 === 0) b.plot(x+2,y-1,p.light);
  });
}

function loam(b,p,seed) {
  scatter(b,19,seed,(x,y,i,random) => {
    const length = i % 3 + 1;
    b.line([x,y],[x+length,y+(random < 0.3 ? 1 : 0)],p.shade);
    if (i % 3 === 0) b.plot(x+1,y-1,p.sheen);
  });
}

function sod(b,p,seed,cap) {
  loam(b,p,seed);
  const rim = Array.from({ length: 10 }, (_,i) => {
    const s = i / 9;
    return [s, 0.14 + pixelHash(i,34,seed) * 0.17];
  }).reverse();
  b.polygon([[0,0],[1,0],...rim].map(([s,t]) => b.point(s,t+0.025)), p.shade);
  b.polygon([[0,0],[1,0],...rim].map(([s,t]) => b.point(s,t)), cap.base);
  for (const [s,t] of rim) b.stroke(s-0.025,0.09,s+0.047,Math.min(t-0.02,0.18),cap.sheen);
}

function powder(b,p,seed) {
  scatter(b,17,seed,(x,y,i) => {
    b.line([x-1,y],[x+1+(i%3),y],i%3 === 0 ? p.shade : p.sheen);
    if (i % 5 === 0) b.plot(x,y-1,p.light);
  });
}

function gravel(b,p,seed) {
  scatter(b,22,seed,(x,y,i) => {
    const w = i%3 + 1;
    b.polygon([[x-w,y],[x,y-2],[x+w+1,y-1],[x+w,y+1],[x-1,y+2]],i%4 ? p.shade : p.dark);
    b.line([x-w+1,y-1],[x+1,y-1],p.sheen);
  });
}

function rock(b,p,seed) {
  const shadow = mix(p.base,p.shade,0.7), sheen = mix(p.base,p.sheen,0.7);
  scatter(b,11,seed,(x,y,i,random) => {
    const w = 2 + Math.floor(random * 4), h = 1 + i%3;
    const chip = [[x-w,y],[x-w+2,y-h],[x+1,y-h-1],[x+w,y],[x+w-2,y+1],[x-1,y+2]];
    b.polygon(chip,i%2 ? shadow : sheen);
    b.line(chip[0],chip[1],sheen);
    b.line(chip[4],chip[5],shadow);
    if (i%4 === 1) b.line(chip[3],chip[4],p.shade);
  });
}

function ore(b,p,seed) {
  rock(b,p,seed);
  scatter(b,7,seed+19,(x,y,i) => {
    const color = i%3 === 0 ? p.dark : p.base;
    b.polygon([[x-2,y],[x,y-2],[x+3,y-1],[x+2,y+2],[x,y+2]],color);
    b.line([x-1,y],[x+1,y-1],p.light);
    b.plot(x+1,y,p.sheen);
  });
}

function facets(b,p,seed) {
  scatter(b,8,seed,(x,y,i,random) => {
    const h = 2+Math.floor(random*3), lean = i%3-1;
    const tip = [x+lean,y-h], lower = [x,y+2], right = [x+2,y-h+2];
    b.polygon([[x-3,y],[x-2,y-h+2],tip,right,[x+2,y+1],lower],p.shade);
    b.polygon([tip,right,[x+2,y+1],lower],i%4 ? p.sheen : p.light);
    b.line([x-2,y-h+2],tip,p.light);
  });
}

function sediment(b,p,seed) {
  const count = 4;
  for (let n = 0; n < count; n++) {
    const v = (n + 0.75 + pixelHash(n,9,seed)*0.28) / (count + 0.7);
    const bend = (pixelHash(n,13,seed)-0.5)*0.15;
    const start = 0.04 + pixelHash(n,16,seed)*0.16;
    const stop = 0.86 + pixelHash(n,10,seed)*0.22;
    b.stroke(start,v,0.53,v+bend,p.shade);
    b.stroke(0.53,v+bend,stop,v+bend/2,p.shade);
    if (n % 2 === 0) b.stroke(0.53,v+bend+0.06,stop-0.1,v+bend/2+0.06,p.sheen);
  }
}

function vein(b,p,seed) {
  const offset = pixelHash(0,20,seed)*0.15;
  for (const [u,v] of [[-0.1,0.11],[0.13,0.55],[0.32,0.83]]) {
    const a = b.point(u,v), m = b.point(u+0.38,v-0.18+offset), z = b.point(u+0.68,v-0.23);
    b.line(a,m,p.shade);
    b.line(m,z,p.shade);
    b.line([m[0],m[1]+1],[z[0],z[1]+1],p.sheen);
  }
}

function foliage(b,p,seed,mode) {
  const needles = mode === 'pine';
  const shade = mix(p.base,p.shade,0.78), sheen = mix(p.base,p.sheen,0.76);
  scatter(b,18,seed,(x,y,i,random) => {
    const width = 2 + i%3;
    if (needles) {
      b.line([x-width,y-1],[x+1,y+1],shade);
      b.line([x-width+1,y-1],[x+2,y],sheen);
      b.plot(x+1,y-1,p.light);
    } else {
      b.polygon([[x-width,y+1],[x-2,y-2],[x+1,y-2],[x+width,y],[x+2,y+2]],shade);
      b.line([x-width+1,y],[x-1,y-1],sheen);
      b.line([x-1,y-1],[x+2,y],i%4 ? sheen : p.sheen);
    }
    if (mode === 'bush' && random > 0.77) {
      b.line([x,y-2],[x+1,y-2],rgb('#cd6873'));
      b.plot(x,y-3,rgb('#edcb9a'));
    }
  });
}

function sprigs(b,p,seed,mode) {
  const flowers = mode === 'flowers';
  for (let i=0; i<6; i++) {
    const u = 0.24 + i*0.10, v = 0.64 + pixelHash(i,18,seed)*0.24;
    const [x,y] = b.point(u,v).map(Math.floor);
    const h = (flowers ? 4 : 7) + Math.floor(pixelHash(i,12,seed)*5);
    const tip = x + (i%2 ? 2 : -2), top = y-h;
    b.line([x,y],[tip,top],p.shade);
    b.line([x,y-2],[x+(i%2 ? -2 : 2),y-5],p.base);
    if (flowers) {
      const petal = rgb(i%2 ? '#e7a6a9' : '#ebce92');
      b.line([tip-1,top],[tip+1,top],petal);
      b.plot(tip,top-1,rgb('#f2dda6'));
    } else {
      b.line([tip,top+1],[tip,top-1],p.light);
    }
  }
}

function vines(b,p,seed) {
  for (let i=0; i<4; i++) {
    let last = b.point(0.18+i*0.22,0);
    for (let n=1; n<=6; n++) {
      const s = 0.18 + i*0.22 + (pixelHash(i,n,seed)-0.5)*0.18;
      const point = b.point(s,n/6);
      b.line(last,point,p.shade);
      b.line(point,[point[0]+(n%2 ? 2 : -2),point[1]-1],p.sheen);
      last = point;
    }
  }
}

function mushrooms(b,p,seed) {
  scatter(b,5,seed,(x,y) => {
    b.line([x,y+1],[x,y-2],rgb('#c7b38e'));
    b.polygon([[x-3,y-1],[x-2,y-3],[x+1,y-4],[x+3,y-2],[x+3,y-1]],p.base);
    b.line([x-3,y-1],[x+2,y-1],p.shade);
    b.plot(x,y-3,p.light);
  });
}

function rings(b,p,seed) {
  const center = 0.43+pixelHash(0,16,seed)*0.13;
  for (const r of [0.12,0.24,0.36,0.47,0.60]) {
    const loop = Array.from({ length: 17 }, (_,i) => {
      const t = Math.PI * i / 8;
      return b.point(center+Math.cos(t)*r,0.51+Math.sin(t)*r*0.93);
    });
    for (let i=0; i<16; i++) b.line(loop[i],loop[i+1],i<7 ? p.shade : p.sheen);
  }
  b.stroke(center,0.52,center+0.16,0.65,p.dark);
}

function bark(b,p,seed) {
  for (let i=0; i<7; i++) {
    const x = i/6, bend = (pixelHash(i,81,seed)-0.5)*0.14;
    b.stroke(x,-0.05,x+bend,0.52,p.shade);
    b.stroke(x+bend,0.52,x+0.04,1.03,p.shade);
    b.stroke(x+bend+0.055,0.52,x+0.08,0.98,p.sheen);
  }
  const [x,y] = b.point(0.28+pixelHash(0,45,seed)*0.38,0.53).map(Math.floor);
  b.polygon([[x-2,y-1],[x,y-3],[x+2,y-1],[x+2,y+1],[x,y+3],[x-1,y+1]],p.dark);
  b.line([x,y-1],[x+1,y+1],p.sheen);
}

function boards(b,p,seed) {
  for (let i=0; i<4; i++) {
    const v = i/4;
    b.stroke(0,v,1,v,p.dark);
    b.stroke(0,v+0.055,1,v+0.055,p.sheen);
    const grain = 0.10+pixelHash(i,12,seed)*0.50;
    b.stroke(grain,v+0.15,grain+0.28,v+0.17,p.shade);
    for (const x of [0.11,0.87]) {
      const spot = b.point(x,v+0.12).map(Math.floor);
      b.plot(...spot,p.dark);
    }
  }
}

function brickwork(b,p,seed,mode) {
  const courses = mode === 'masonry' ? 3 : 4;
  const row = 1/courses;
  for (let i=0; i<courses; i++) {
    const v = i*row;
    b.stroke(0,v,1,v,p.shade);
    b.stroke(0,v+0.055,1,v+0.055,p.sheen);
    const shift = (i%2 ? 0.15 : 0) + (pixelHash(i,42,seed)-0.5)*0.10;
    for (let x=shift; x<1; x+=0.32) {
      const bend = mode === 'shingles' ? 0.035 : 0;
      b.stroke(x,v,x-bend,v+row,p.shade);
      b.stroke(x+0.05,v+0.10,x-bend+0.05,v+row-0.026,p.sheen);
    }
  }
}

function furrows(b,p,seed) {
  for (let i=0; i<6; i++) {
    const v = i/6;
    b.stroke(0,v,1,v,p.dark);
    b.stroke(0,v+0.08,1,v+0.08,p.sheen);
    const x = pixelHash(i,22,seed)*0.80;
    b.stroke(x,v+0.045,x+0.12,v+0.041,p.light);
  }
}

function fabric(b,p,seed) {
  for (let i=0; i<10; i++) {
    const v = i/10;
    b.stroke(0,v,1,v,i%2 ? p.shade : p.sheen);
    b.stroke(v+0.066,0,v+0.066,1,p.base);
  }
  scatter(b,13,seed,(x,y,i) => b.plot(x,y,i%4 === 0 ? p.sheen : p.shade));
}

function metal(b,p,seed) {
  for (const [a,c] of [[0.08,0.17],[0.84,0.91]]) {
    b.stroke(0,a,1,a,p.shade);
    b.stroke(0,c,1,c,p.sheen);
    b.stroke(a,0,a,1,p.shade);
    b.stroke(c,0,c,1,p.sheen);
  }
  for (const u of [0.17,0.84]) for (const v of [0.17,0.84]) {
    const [x,y] = b.point(u,v).map(Math.floor);
    b.line([x-1,y],[x+1,y],p.dark);
    b.plot(x,y-1,p.light);
  }
  const shine = 0.38 + pixelHash(1,27,seed)*0.13;
  b.stroke(0.19,0.60,0.71,shine,p.sheen);
}

function glass(b,p,seed,motif) {
  const frame = motif === 'ice' ? 154 : 232;
  for (const n of [0.06,0.15,0.85,0.94]) {
    const edge = n < 0.10 || n > 0.90;
    b.stroke(n,0,n,1,edge ? p.sheen : p.shade,edge ? frame : frame - 32);
    b.stroke(0,n,1,n,edge ? p.sheen : p.shade,edge ? frame : frame - 32);
  }
  const tilt = 0.38 + pixelHash(0,9,seed)*0.18;
  b.stroke(0.14,0.58,0.86,0.58-tilt,p.sheen,152);
  b.stroke(0.21,0.72,0.55,0.72-tilt*0.49,p.light,177);
}

function embers(b,p,seed) {
  scatter(b,13,seed,(x,y,i) => {
    b.line([x-1,y],[x+2,y],i%2 ? p.shade : p.sheen);
    if (i%3 === 0) b.line([x,y-1],[x+1,y-1],p.light);
  });
}

const PAINTERS = {
  grass, sod, loam, powder, sediment, gravel, rock, vein, ore, facet: facets,
  leaves: foliage, pine: foliage, bush: foliage, flowers: sprigs, reeds: sprigs, vines, mushrooms, rings, bark, boards,
  brick: brickwork, masonry: brickwork, shingles: brickwork, metal, glass, ice: glass,
  furrows, weave: fabric, embers,
};
const THIN_PLANTS = new Set(['flowers', 'reeds', 'vines', 'mushrooms']);

function drawStamp(pixels,width,entry,style,seed) {
  for (const face of RASTER.faces) {
    const top = face.face === 'top';
    const factor = top ? 1 : face.face === 'east' ? 0.97 : 0.91;
    const cap = pigments(style.palette,factor);
    const p = !top && style.ground ? pigments(style.ground,factor) : cap;
    const motif = top ? style.top : style.side;
    const alpha = motif === 'glass' ? 106 : motif === 'ice' ? 168 : 255;
    const b = brush(pixels,width,entry,face);
    const ink = seed + face.id * 177;
    const shadeShift = (pixelHash(0,35,seed)-0.5)*4;
    if (!THIN_PLANTS.has(motif)) {
      for (const {x,y,t} of face.samples) {
        const fine = pixelHash(x,y,ink) - 0.5;
        const patch = pixelHash(x >> 2,y >> 2,ink + 1) - 0.5;
        const grain = fine*8 + patch*11 + shadeShift - t*3;
        b.plot(x,y,p.base,alpha,grain);
      }
    }
    PAINTERS[motif](b,p,ink,motif === 'sod' ? cap : motif);
  }
}

function textureCoordinates(entry, width, height) {
  // Keep each sample inside its own face as nearest-neighbor filtering rounds to pixel centers.
  const inset = 0.10;
  return Object.fromEntries(Object.entries(entry.faces).map(([face,corners]) => {
    const cx = (corners[0][0] + corners[2][0]) / 2;
    const cy = (corners[0][1] + corners[2][1]) / 2;
    const points = corners.map(([x,y]) => Object.freeze([
      (entry.x + x + (cx-x)*inset) / width,
      (entry.y + y + (cy-y)*inset) / height,
    ]));
    return [face,Object.freeze(points)];
  }));
}

let generated;

export function makeIsometricTileset() {
  if (generated) return generated;
  const families = { ...FAMILIES };
  for (const id of Object.keys(BLOCKS)) {
    if (id !== 'air' && !Object.hasOwn(families,id) && !Object.hasOwn(ALIASES,id)) families[id] = recipe(id,'rock');
  }
  const materials = Object.freeze({
    ...Object.fromEntries(Object.keys(families).map(id => [id,id])),
    ...ALIASES,
  });
  const stride = 16, pitchX = TILE_WIDTH + GUTTER * 2, pitchY = TILE_HEIGHT + GUTTER * 2;
  const width = stride * pitchX;
  const height = Math.ceil(Object.keys(families).length * VARIANTS / stride) * pitchY;
  const pixels = new Uint8Array(width * height * 4);
  const entries = [];
  const locations = new Map();
  for (const [family,style] of Object.entries(families)) {
    const variants = [];
    for (let variant = 0; variant < VARIANTS; variant++) {
      const slot = entries.length;
      const entry = Object.freeze({
        family, variant, x: slot % stride * pitchX + GUTTER, y: Math.floor(slot / stride) * pitchY + GUTTER,
        width: TILE_WIDTH, height: TILE_HEIGHT, faces: FACES,
      });
      drawStamp(pixels,width,entry,style,Math.floor(slot / VARIANTS) * 317 + variant * 67);
      entries.push(entry);
      variants.push(textureCoordinates(entry,width,height));
    }
    locations.set(family,variants);
  }
  function coords(material,face = 'top',variant = 0) {
    const variants = locations.get(materials[material]) ?? locations.get('stone');
    const tile = variants[Math.abs(Math.trunc(variant) || 0) % VARIANTS];
    return tile[face] ?? tile.top;
  }
  generated = Object.freeze({ width,height,pixels,entries:Object.freeze(entries),materials,coords });
  return generated;
}
