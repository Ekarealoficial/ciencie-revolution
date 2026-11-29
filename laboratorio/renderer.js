'use strict';

const { SIZE, HEIGHT, AREA, CAPACITY, BLOCKS, LIQUIDS, hash, clamp } = VoxelWorld;
const { SLANT, RISE, BLOCK_HEIGHT, cubeFaces, polygon, paintFace, paintLiquid,
  groundDetail, paintMob } = PixelArt;
const FRONT_FACES = ['left', 'right', 'top'];
const TARGET_DAM = { x: 10, y: 12, z: 3 };
const MOB_BOUNDS = { sheep: [-11, -18, 16, 1], dragonfly: [-11, -9, 11, 3], dragon: [-36, -34, 28, 1] };

function project(x, y, z) {
  return [(x - y) * SLANT, (x + y) * RISE - z * BLOCK_HEIGHT];
}

function tileCenter(x, y, height) {
  return project(x + 0.5, y + 0.5, height);
}

function containsPoint(shape, x, y) {
  let sign = 0;
  for (let i = 0; i < shape.length; i++) {
    const [ax, ay] = shape[i];
    const [bx, by] = shape[(i + 1) % shape.length];
    const side = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (side === 0) continue;
    if (sign && Math.sign(side) !== sign) return false;
    sign = Math.sign(side);
  }
  return sign !== 0;
}

class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.backdrop = document.createElement('canvas');
    this.background = this.backdrop.getContext('2d');
    this.left = this.top = 0;
    this.zoom = 1;
    this.scale = 1;
    this.width = this.height = 0;
    this.revision = -1;
    this.solids = new Map();
    this.geometry = [];
    this.rendered = [];
    this.cameraDirty = true;
    this.setSize();
    new ResizeObserver(() => this.setSize()).observe(canvas);
  }

  setSize() {
    const { width, height } = this.canvas.getBoundingClientRect();
    if (!width || !height) return;
    this.width = this.canvas.width = this.backdrop.width = Math.round(width);
    this.height = this.canvas.height = this.backdrop.height = Math.round(height);
    this.refreshCamera();
  }

  refreshCamera() {
    this.scale = Math.min(this.width / 660, this.height / 382) * this.zoom;
    this.originX = this.width / 2 + this.left;
    this.originY = this.height / 2 - 137 * this.scale + this.top;
    this.cameraDirty = true;
  }

  pan(dx, dy) {
    this.left = clamp(this.left + dx, -this.width, this.width);
    this.top = clamp(this.top + dy, -this.height, this.height);
    this.refreshCamera();
  }

  changeZoom(factor, x = this.width / 2, y = this.height / 2) {
    const [wx, wy] = this.toWorld(x, y);
    this.zoom = clamp(this.zoom * factor, 0.65, 2.75);
    this.refreshCamera();
    this.pan(x - (this.originX + wx * this.scale), y - (this.originY + wy * this.scale));
  }

  center() {
    this.left = this.top = 0;
    this.zoom = 1;
    this.refreshCamera();
  }

  toWorld(x, y) {
    return [(x - this.originX) / this.scale, (y - this.originY) / this.scale];
  }

  drawBackdrop() {
    const ctx = this.background;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.save();
    ctx.translate(this.originX, this.originY);
    ctx.scale(this.scale, this.scale);

    for (let y = -28; y < SIZE + 29; y++) {
      for (let x = -28; x < SIZE + 29; x++) {
        const [px, py] = project(x, y, -2.65);
        const chance = hash(x, y, 77);
        if (chance < 0.22) {
          ctx.fillStyle = chance < 0.05 ? '#b9cba34b' : '#c8daa323';
          ctx.fillRect(px, py, chance < 0.05 ? 5 : 2, 1);
        }
        if (x % 4 === 0 && y % 4 === 0) {
          ctx.fillStyle = '#d0e0bb27';
          ctx.fillRect(px - 2, py, 5, 1);
          ctx.fillRect(px, py - 2, 1, 5);
        }
      }
    }

    const silhouette = [[-1,4],[4,-1],[18,-1],[23,3],[24,18],[20,24],[5,25],[-1,20]];
    for (let layer = 3; layer > 0; layer--) {
      const shape = silhouette.map(([x, y]) => project(
        12 + (x - 12) * (1 + layer * 0.055),
        12 + (y - 12) * (1 + layer * 0.055), -2.45,
      ));
      polygon(ctx, shape, ['#233c3430', '#233c3429', '#233c3420'][layer - 1], '#b0ccb025');
    }
    ctx.restore();
    this.cameraDirty = false;
  }

  solidSprite(material, mask, x, y, z) {
    const variation = Math.floor(hash(x, y, z) * 24);
    const id = material * 192 + mask * 24 + variation;
    if (this.solids.has(id)) return this.solids.get(id);
    const sprite = document.createElement('canvas');
    sprite.width = SLANT * 2 + 2;
    sprite.height = RISE * 2 + BLOCK_HEIGHT + 2;
    const ctx = sprite.getContext('2d');
    const faces = cubeFaces(SLANT + 1, RISE + 1);
    FRONT_FACES.forEach((face, i) => {
      if (mask & (1 << i)) paintFace(ctx, face, faces[face], material, x, y, z);
    });
    this.solids.set(id, sprite);
    return sprite;
  }

  addTile(items, world, x, y, z, material, kind = 0, amount = CAPACITY, source = false) {
    const rightIndex = world.index(x + 1, y, z);
    const leftIndex = world.index(x, y + 1, z);
    const i = world.index(x, y, z);
    const aboveIndex = i + AREA;
    const aboveSolid = z < 0 || world.solid[aboveIndex];
    const aboveLiquid = z >= 0 && world.liquid[aboveIndex] === kind && world.amount[aboveIndex] > 0;
    const depth = kind ? BLOCK_HEIGHT * amount / CAPACITY : BLOCK_HEIGHT;
    const height = z + (kind ? amount / CAPACITY : 1);
    const [cx, cy] = tileCenter(x, y, height);
    const faces = cubeFaces(cx, cy, depth);
    let mask = 0;

    for (const [key, neighbor, n] of [['left', leftIndex, 0], ['right', rightIndex, 1]]) {
      if (world.solid[neighbor]) continue;
      if (z < 0) {
        const edge = key === 'left' ? world.inside(x, y + 1) : world.inside(x + 1, y);
        if (edge) continue;
      }
      if (kind && world.liquid[neighbor] === kind) {
        const side = depth - (world.amount[neighbor] / CAPACITY) * BLOCK_HEIGHT;
        if (side <= 0) continue;
        faces[key] = cubeFaces(cx, cy, side)[key];
      }
      mask |= 1 << n;
    }

    if (!aboveSolid && (!kind || !aboveLiquid)) mask |= 4;
    if (!mask) return;
    items.push({ x, y, z, cx, cy, mask, faces, material, kind, source, depth: x + y + z,
      sprite: !kind && this.solidSprite(material, mask, x, y, z) });
  }

  rebuild(world) {
    const items = [];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (!world.inside(x, y)) continue;
        this.addTile(items, world, x, y, -2, BLOCKS.bedrock);
        this.addTile(items, world, x, y, -1, BLOCKS.stone);
        for (let z = 0; z < HEIGHT; z++) {
          const i = world.index(x, y, z);
          if (world.solid[i]) this.addTile(items, world, x, y, z, world.solid[i]);
          else if (world.amount[i]) {
            this.addTile(items, world, x, y, z, 0, world.liquid[i], world.amount[i], world.sources[i] !== 0);
          }
        }
      }
    }
    items.sort((a, b) => a.depth - b.depth);
    this.geometry = items;
    this.revision = world.revision;
  }

  drawTile(ctx, tile, phase) {
    const { x, y, z, cx, cy, mask, kind, material, faces, source, sprite } = tile;
    if (sprite) {
      ctx.drawImage(sprite, cx - SLANT - 1, cy - RISE - 1);
      if (mask & 4) groundDetail(ctx, cx, cy, x, y, material);
    } else {
      FRONT_FACES.forEach((key, i) => {
        if (mask & (1 << i)) paintLiquid(ctx, key, faces[key], kind, x, y, z, phase, source);
      });
    }
  }

  drawShadow(ctx, world, mob) {
    const column = Math.floor(mob.y) * SIZE + Math.floor(mob.x);
    const ground = Math.max(world.top(Math.floor(mob.x), Math.floor(mob.y)), world.liquidSurface[column]);
    const [x, y] = project(mob.x, mob.y, ground);
    const size = mob.kind === 'dragon' ? 16 : mob.kind === 'sheep' ? 10 : 5;
    const a = mob.kind === 'sheep' ? '#2535276b' : '#243f384c';
    polygon(ctx, [[x - size,y],[x - size * 0.4,y - 3],[x + size * 0.58,y - 3],
      [x + size,y],[x + size * 0.45,y + 3],[x - size * 0.49,y + 3]], a);
  }

  draw(world, time, hint, selection = null) {
    if (this.cameraDirty) this.drawBackdrop();
    if (this.revision !== world.revision) this.rebuild(world);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.drawImage(this.backdrop, 0, 0);
    ctx.setTransform(this.scale, 0, 0, this.scale, this.originX, this.originY);
    ctx.imageSmoothingEnabled = false;
    const entities = world.creatures.flatMap(mob => {
      const ground = world.top(Math.floor(mob.x), Math.floor(mob.y));
      const [cx, cy] = project(mob.x, mob.y, mob.z);
      return [
        { shadow: mob, depth: mob.x + mob.y + ground - 0.9 },
        { mob, cx, cy, depth: mob.x + mob.y + mob.z - 0.8 },
      ];
    }).sort((a, b) => a.depth - b.depth);
    const cycle = Math.floor(time * 5);
    const rendered = [];
    let n = 0;
    for (let i = 0; i <= this.geometry.length; i++) {
      const tile = this.geometry[i];
      while (n < entities.length && (!tile || entities[n].depth <= tile.depth)) {
        const item = entities[n++];
        if (item.shadow) this.drawShadow(ctx, world, item.shadow);
        else {
          paintMob(ctx, item.mob, item.cx, item.cy);
          rendered.push(item);
        }
      }
      if (!tile) break;
      this.drawTile(ctx, tile, cycle);
      rendered.push(tile);
    }
    this.rendered = rendered;
    if (hint && world.solid[world.index(TARGET_DAM.x, TARGET_DAM.y, TARGET_DAM.z)] === BLOCKS.brick) {
      const [cx, cy] = tileCenter(TARGET_DAM.x, TARGET_DAM.y, TARGET_DAM.z + 1);
      const outline = cubeFaces(cx, cy).top;
      ctx.lineWidth = 1.3 / this.scale;
      polygon(ctx, outline, '#ffe19b37', '#ffdf92d0');
    }
    const { cursor, pixel, includeMobs } = selection ?? {};
    const target = cursor ? this.pickColumn(cursor.x, cursor.y) : pixel && this.pick(pixel.x, pixel.y, includeMobs);
    if (target && !target.mob) {
      ctx.lineWidth = 1.6 / this.scale;
      polygon(ctx, target.faces[target.face], '#fff4cd38', '#fff4dc');
    }
    return target;
  }

  pick(px, py, includeMobs = false) {
    const [x, y] = this.toWorld(px, py);
    for (let n = this.rendered.length - 1; n >= 0; n--) {
      const item = this.rendered[n];
      if (item.mob) {
        if (!includeMobs) continue;
        const [left, top, right, bottom] = MOB_BOUNDS[item.mob.kind];
        const dx = (x - item.cx) * item.mob.facing;
        const dy = y - item.cy;
        if (dx >= left && dx <= right && dy >= top && dy <= bottom) return item;
        continue;
      }
      if (item.z < 0 || Math.abs(x - item.cx) > SLANT + 1 || y < item.cy - RISE - 1
        || y > item.cy + BLOCK_HEIGHT + RISE + 1) continue;
      for (let f = FRONT_FACES.length - 1; f >= 0; f--) {
        const face = FRONT_FACES[f];
        if ((item.mask & (1 << f)) && containsPoint(item.faces[face], x, y)) return { ...item, face };
      }
    }
    return null;
  }

  pickColumn(x, y) {
    for (let n = this.geometry.length - 1; n >= 0; n--) {
      const item = this.geometry[n];
      if (item.x === x && item.y === y && (item.mask & 4)) return { ...item, face: 'top' };
    }
    return null;
  }
}
