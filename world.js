'use strict';

const VoxelWorld = (() => {
  const SIZE = 24;
  const HEIGHT = 16;
  const AREA = SIZE * SIZE;
  const CAPACITY = 16;
  const BLOCKS = Object.freeze({
    grass: 1, soil: 2, stone: 3, sand: 4, wood: 5, brick: 6, obsidian: 7, bedrock: 8, leaves: 9,
  });
  const LIQUIDS = Object.freeze({ water: 1, lava: 2 });
  const MOBS = Object.freeze({
    sheep: { name: 'Oveja', altitude: 0, speed: 0.95 },
    dragonfly: { name: 'Libélula', altitude: 1.25, speed: 2.45 },
    dragon: { name: 'Dragón', altitude: 4.35, speed: 2.0 },
  });
  const CARDINALS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function hash(x, y, z = 0) {
    let n = Math.imul(x + 41, 374761393) ^ Math.imul(y + 53, 668265263) ^ Math.imul(z + 17, 2246822519);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  class World {
    constructor(demo = false) {
      this.solid = new Uint8Array(AREA * HEIGHT);
      this.liquid = new Uint8Array(this.solid.length);
      this.amount = new Uint8Array(this.solid.length);
      this.sources = new Uint8Array(this.solid.length);
      this.land = new Uint8Array(AREA);
      this.land.fill(1);
      this.surface = new Uint8Array(AREA);
      this.liquidSurface = new Float32Array(AREA);
      this.creatures = [];
      this.tick = 0;
      this.revision = 0;
      this.nextId = 1;
      this.pressureMarks = new Uint32Array(this.solid.length);
      this.pressureQueue = new Int32Array(this.solid.length);
      this.pressureVisit = 0;
      this.solid.fill(BLOCKS.bedrock, 0, AREA);
      this.surface.fill(1);
      if (demo) this.buildDemo();
    }

    inside(x, y) {
      return x >= 0 && x < SIZE && y >= 0 && y < SIZE && this.land[y * SIZE + x] === 1;
    }

    index(x, y, z) {
      if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)
          || z < 0 || z >= HEIGHT || !this.inside(x, y)) return -1;
      return z * AREA + y * SIZE + x;
    }

    top(x, y) {
      return this.inside(x, y) ? this.surface[y * SIZE + x] : 0;
    }

    updateSurface(column) {
      for (let z = HEIGHT - 1; z >= 0; z--) {
        if (this.solid[column + z * AREA]) {
          this.surface[column] = z + 1;
          return;
        }
      }
      this.surface[column] = 0;
    }

    placeBlock(x, y, z, material) {
      const i = this.index(x, y, z);
      if (i < 0 || !material || this.solid[i] || this.amount[i] || this.sources[i]) return false;
      this.solid[i] = material;
      this.surface[i % AREA] = Math.max(this.surface[i % AREA], z + 1);
      this.revision++;
      return true;
    }

    pour(x, y, z, kind, source = false) {
      const i = this.index(x, y, z);
      if (i < 0 || this.solid[i] || (this.liquid[i] && this.liquid[i] !== kind)) return false;
      if (this.amount[i] === CAPACITY && (!source || this.sources[i])) return false;
      this.liquid[i] = kind;
      this.amount[i] = CAPACITY;
      if (source) this.sources[i] = kind;
      this.revision++;
      return true;
    }

    erase(x, y, z) {
      const i = this.index(x, y, z);
      if (i < 0 || this.solid[i] === BLOCKS.bedrock) return false;
      if (!this.solid[i] && !this.amount[i] && !this.sources[i]) return false;
      this.solid[i] = this.liquid[i] = this.amount[i] = this.sources[i] = 0;
      this.updateSurface(i % AREA);
      this.revision++;
      return true;
    }

    total(kind) {
      let volume = 0;
      for (let i = AREA; i < this.amount.length; i++) {
        if (this.liquid[i] === kind) volume += this.amount[i];
      }
      return volume;
    }

    transfer(from, to, units) {
      if (units <= 0) return;
      this.liquid[to] = this.liquid[from];
      this.amount[from] -= units;
      this.amount[to] += units;
      if (!this.amount[from] && !this.sources[from]) this.liquid[from] = 0;
      this.revision++;
    }

    freeCapacity(i, kind) {
      if (i < 0 || this.solid[i] || (this.liquid[i] && this.liquid[i] !== kind)) return 0;
      return CAPACITY - this.amount[i];
    }

    react(i, j) {
      const lava = this.liquid[i] === LIQUIDS.lava ? i : j;
      const water = lava === i ? j : i;
      this.amount[water]--;
      if (!this.amount[water] && !this.sources[water]) this.liquid[water] = 0;
      this.solid[lava] = BLOCKS.obsidian;
      this.amount[lava] = this.liquid[lava] = this.sources[lava] = 0;
      this.updateSurface(lava % AREA);
      this.revision++;
    }

    horizontal(i, j, lavaCanFlow) {
      if (this.amount[i] && this.amount[j] && this.liquid[i] !== this.liquid[j]) {
        this.react(i, j);
        return;
      }
      const difference = this.amount[i] - this.amount[j];
      if (Math.abs(difference) < 2) return;
      const from = difference > 0 ? i : j;
      const to = difference > 0 ? j : i;
      const kind = this.liquid[from];
      if (kind === LIQUIDS.lava && !lavaCanFlow) return;
      const speed = kind === LIQUIDS.water ? 5 : 2;
      const units = Math.min(speed, Math.floor(Math.abs(difference) / 2), this.freeCapacity(to, kind));
      this.transfer(from, to, units);
    }

    stepLiquids() {
      const lavaCanFlow = this.tick % 3 === 2;
      const reverse = this.tick % 2 === 1;
      this.tick++;

      // Traverse from the bottom so a falling packet advances at most one cell per step.
      for (let i = AREA; i < this.amount.length; i++) {
        const below = i - AREA;
        if (!this.amount[i]) continue;
        const kind = this.liquid[i];
        if (this.amount[below] && kind !== this.liquid[below]) {
          this.react(i, below);
          continue;
        }
        if (kind === LIQUIDS.lava && !lavaCanFlow) continue;
        const speed = kind === LIQUIDS.water ? CAPACITY : 5;
        this.transfer(i, below, Math.min(this.amount[i], this.freeCapacity(below, kind), speed));
      }

      // Process each shared side once and reverse the sweep every other step.
      for (let p = AREA; p < this.amount.length; p++) {
        const i = reverse ? this.amount.length + AREA - 1 - p : p;
        const column = i % AREA;
        const x = column % SIZE;
        const y = Math.floor(column / SIZE);
        if (reverse) {
          if (y > 0) this.horizontal(i, i - SIZE, lavaCanFlow);
          if (x > 0) this.horizontal(i, i - 1, lavaCanFlow);
        } else {
          if (x < SIZE - 1) this.horizontal(i, i + 1, lavaCanFlow);
          if (y < SIZE - 1) this.horizontal(i, i + SIZE, lavaCanFlow);
        }
      }

      if (this.tick % 3 === 0) this.equalizePressure();

      this.liquidSurface.fill(0);
      for (let i = AREA; i < this.amount.length; i++) {
        if (this.sources[i] && this.amount[i] !== CAPACITY) {
          this.amount[i] = CAPACITY;
          this.liquid[i] = this.sources[i];
          this.revision++;
        }
        if (this.amount[i]) this.liquidSurface[i % AREA] = Math.floor(i / AREA) + this.amount[i] / CAPACITY;
      }
    }

    equalizePressure() {
      // Find the lowest possible outlet before searching the submerged paths.
      let lowestOutlet = Infinity;
      for (let i = AREA * 2; i < this.amount.length; i++) {
        const below = i - AREA;
        if (this.liquid[below] !== LIQUIDS.water || this.amount[below] < CAPACITY - 2) continue;
        if (!this.freeCapacity(i, LIQUIDS.water)) continue;
        const level = Math.floor(i / AREA) * CAPACITY + this.amount[i];
        lowestOutlet = Math.min(lowestOutlet, level);
      }

      // Water may rise to a lower free surface through a nearly full path.
      for (let start = AREA * 2; start < this.amount.length; start++) {
        if (this.liquid[start] !== LIQUIDS.water || this.amount[start] < 2) continue;
        if (this.amount[start + AREA] || this.solid[start + AREA]) continue;
        if (this.liquid[start - AREA] !== LIQUIDS.water || this.amount[start - AREA] !== CAPACITY) continue;
        const level = Math.floor(start / AREA) * CAPACITY + this.amount[start];
        if (level - lowestOutlet < 2) continue;
        const mark = ++this.pressureVisit;
        let read = 0;
        let write = 1;
        let target = -1;
        let targetLevel = level - 1;
        this.pressureQueue[0] = start - AREA;
        this.pressureMarks[start - AREA] = mark;
        while (read < write) {
          const i = this.pressureQueue[read++];
          const column = i % AREA;
          const x = column % SIZE;
          const y = Math.floor(column / SIZE);
          const z = Math.floor(i / AREA);
          const above = i + AREA;
          const aboveLevel = (z + 1) * CAPACITY + this.amount[above];
          if (above !== start && this.freeCapacity(above, LIQUIDS.water) && aboveLevel < targetLevel) {
            target = above;
            targetLevel = aboveLevel;
          }
          const around = [i - AREA, above];
          if (x > 0) around.push(i - 1);
          if (x < SIZE - 1) around.push(i + 1);
          if (y > 0) around.push(i - SIZE);
          if (y < SIZE - 1) around.push(i + SIZE);
          for (const j of around) {
            if (this.pressureMarks[j] === mark || this.liquid[j] !== LIQUIDS.water || this.amount[j] < CAPACITY - 2) continue;
            this.pressureQueue[write++] = j;
            this.pressureMarks[j] = mark;
          }
        }
        if (target >= 0) {
          const units = Math.min(this.amount[start], this.freeCapacity(target, LIQUIDS.water),
            Math.floor((level - targetLevel) / 2), 4);
          this.transfer(start, target, units);
        }
      }
    }

    canWalk(x, y, z) {
      if (!this.inside(x, y)) return false;
      const ground = this.top(x, y);
      const feet = this.index(x, y, ground);
      return Math.abs(ground - z) <= 1 && this.solid[feet - AREA] !== BLOCKS.leaves
        && this.liquid[feet] !== LIQUIDS.lava && this.amount[feet] < CAPACITY / 3;
    }

    spawn(kind, x, y) {
      const spec = MOBS[kind];
      if (!spec || !this.inside(x, y) || this.creatures.length >= 36) return null;
      const ground = this.top(x, y);
      if (kind === 'sheep' && !this.canWalk(x, y, ground)) return null;
      const id = this.nextId++;
      const mob = {
        id, kind, x: x + 0.5, y: y + 0.5, z: ground + spec.altitude,
        startX: x + 0.5, startY: y + 0.5, targetX: x + 0.5, targetY: y + 0.5,
        age: 0, turnIn: 0, homeX: x + 0.5, homeY: y + 0.5, grazeIn: 2.4 + hash(x, y, id) * 2, phase: hash(id, y) * Math.PI * 2,
        facing: 1, wing: 0, grazeLeft: 0,
      };
      this.creatures.push(mob);
      return mob;
    }

    removeCreature(id) {
      const index = this.creatures.findIndex(mob => mob.id === id);
      if (index < 0) return false;
      this.creatures.splice(index, 1);
      return true;
    }

    chooseSheepPath(mob) {
      const x = Math.floor(mob.x);
      const y = Math.floor(mob.y);
      const offset = Math.floor(hash(mob.id, Math.floor(mob.age * 8)) * 4);
      for (let n = 0; n < CARDINALS.length; n++) {
        const [dx, dy] = CARDINALS[(n + offset) % CARDINALS.length];
        if (!this.canWalk(x + dx, y + dy, this.top(x, y))) continue;
        mob.targetX = x + dx + 0.5;
        mob.targetY = y + dy + 0.5;
        break;
      }
      mob.turnIn = 1.3;
    }

    stepSheep(mob, dt) {
      const x = Math.floor(mob.x);
      const y = Math.floor(mob.y);
      const ground = this.top(x, y);
      const i = this.index(x, y, ground - 1);
      mob.grazeIn -= dt;
      mob.grazeLeft = Math.max(0, mob.grazeLeft - dt);
      if (mob.grazeIn <= 0) {
        if (this.solid[i] === BLOCKS.grass && this.liquid[i + AREA] !== LIQUIDS.lava) {
          this.solid[i] = BLOCKS.soil;
          this.revision++;
          mob.grazeLeft = 0.8;
        }
        mob.grazeIn = 4 + hash(x, y, mob.id) * 3;
      }
      mob.turnIn -= dt;
      if (mob.turnIn <= 0 || !this.canWalk(Math.floor(mob.targetX), Math.floor(mob.targetY), ground)) {
        this.chooseSheepPath(mob);
      }
      if (!mob.grazeLeft) this.moveToward(mob, dt, MOBS.sheep.speed, true);
      mob.z += (ground - mob.z) * Math.min(1, dt * 11);
      if (Math.abs(ground - mob.z) < 0.001) mob.z = ground;
    }

    moveToward(mob, dt, speed, walking = false) {
      const dx = mob.targetX - mob.x;
      const dy = mob.targetY - mob.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 0.015) return;
      const factor = Math.min(1, dt * speed / distance);
      const nextX = mob.x + dx * factor;
      const nextY = mob.y + dy * factor;
      const x = Math.floor(nextX);
      const y = Math.floor(nextY);
      if (!this.inside(x, y) || (walking && !this.canWalk(x, y, this.top(Math.floor(mob.x), Math.floor(mob.y))))) {
        mob.turnIn = 0;
        return;
      }
      mob.x = nextX;
      mob.y = nextY;
      if (Math.abs(dx - dy) > 0.02) mob.facing = dx - dy > 0 ? 1 : -1;
    }

    findWater(mob) {
      let closest = 42;
      mob.homeX = mob.startX;
      mob.homeY = mob.startY;
      for (let column = 0; column < AREA; column++) {
        if (!this.liquidSurface[column]) continue;
        const z = Math.ceil(this.liquidSurface[column]) - 1;
        if (this.liquid[z * AREA + column] !== LIQUIDS.water) continue;
        const x = column % SIZE + 0.5;
        const y = Math.floor(column / SIZE) + 0.5;
        const distance = (x - mob.startX) ** 2 + (y - mob.startY) ** 2;
        if (distance >= closest) continue;
        closest = distance;
        mob.homeX = x;
        mob.homeY = y;
      }
    }

    stepFly(mob, dt) {
      const spec = MOBS[mob.kind];
      const small = mob.kind === 'dragonfly';
      const angle = mob.phase + mob.age * (small ? 1.4 : 0.35);
      if (small && (mob.turnIn -= dt) <= 0) {
        this.findWater(mob);
        mob.turnIn = 1;
      }
      const homeX = small ? mob.homeX : clamp(mob.startX, 6, SIZE - 6);
      const homeY = small ? mob.homeY : clamp(mob.startY, 6, SIZE - 6);
      const radius = small ? 2.2 : 5.2;
      mob.targetX = clamp(homeX + Math.cos(angle) * radius, 2.5, SIZE - 2.5);
      mob.targetY = clamp(homeY + Math.sin(angle) * radius * 0.8, 2.5, SIZE - 2.5);
      this.moveToward(mob, dt, spec.speed);
      const x = Math.floor(mob.x);
      const y = Math.floor(mob.y);
      const surface = Math.max(this.top(x, y), this.liquidSurface[y * SIZE + x]);
      let height = surface + spec.altitude + Math.sin(mob.age * (small ? 6 : 1.6)) * (small ? 0.28 : 0.65);
      if (!small) {
        for (const [dx, dy] of CARDINALS) height = Math.max(height, this.top(x + dx, y + dy) + 2.6);
      }
      mob.z = Math.max(surface + 0.65, mob.z + (height - mob.z) * Math.min(1, dt * 4));
      mob.wing = mob.age * (small ? 27 : 7);
    }

    stepCreatures(dt) {
      for (const mob of this.creatures) {
        mob.age += dt;
        if (mob.kind === 'sheep') this.stepSheep(mob, dt);
        else this.stepFly(mob, dt);
      }
    }

    buildDemo() {
      const { grass, soil, stone, sand, brick, wood, leaves } = BLOCKS;
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const column = y * SIZE + x;
          const notch = Math.max(0, Math.abs(x - 11.5) + Math.abs(y - 11.5) - 18);
          if (notch > 2.2 || (notch > 0 && hash(x, y) < 0.31)) {
            this.land[column] = 0;
            this.solid[column] = 0;
            this.surface[column] = 0;
            continue;
          }

          const hill = Math.max(0, 2.6 - Math.hypot((x - 5.5) * 0.43, (y - 4.0) * 0.53));
          const knoll = Math.max(0, 1.7 - Math.hypot((x - 18) * 0.37, (y - 5.5) * 0.5));
          let h = 2 + Math.floor(hill + knoll + hash(x, y) * 0.64);
          let material = grass;
          const pool = x >= 5 && x <= 9 && y >= 8 && y <= 14;
          const bank = (x === 4 && y >= 7 && y <= 15) || (x >= 5 && x <= 9 && (y === 7 || y === 15));
          const riverY = 12 + Math.floor((x - 11) / 5);
          const river = x >= 11 && Math.abs(y - riverY) <= (x > 15 ? 2 : 0);
          const beach = x >= 11 && Math.abs(y - riverY) <= (x > 15 ? 3 : 1);
          if (pool || river) {
            h = pool ? 2 : 1;
            material = sand;
          } else if (bank || (x === 10 && (y === 7 || y === 15))) {
            h = 4;
            material = grass;
          } else if (beach) {
            material = sand;
          } else if (h >= 4 && hash(x + 8, y) > 0.4) {
            material = stone;
          }
          for (let z = 1; z < h; z++) this.placeBlock(x, y, z, z === h - 1 ? material : soil);
          if (pool) {
            this.pour(x, y, 2, LIQUIDS.water);
            this.pour(x, y, 3, LIQUIDS.water);
          }
          if (river && x >= 16) {
            const i = this.index(x, y, 1);
            this.liquid[i] = LIQUIDS.water;
            this.amount[i] = 7;
          }
        }
      }

      for (let y = 8; y <= 14; y++) {
        this.placeBlock(10, y, 2, brick);
        this.placeBlock(10, y, 3, brick);
        if (y === 8 || y === 14) this.placeBlock(10, y, 4, stone);
      }
      for (const [x, y, height] of [[2, 8, 3], [4, 4, 3], [7, 5, 3], [2, 14, 2], [6, 18, 3],
        [8, 20, 3], [13, 7, 3], [17, 4, 3], [19, 6, 3], [20, 5, 2], [21, 9, 3], [16, 20, 3],
        [19, 19, 2], [15, 3, 2], [3, 17, 2]]) {
        const z = this.top(x, y);
        for (let n = 0; n < height; n++) this.placeBlock(x, y, z + n, wood);
        for (const [dx, dy] of CARDINALS) {
          this.placeBlock(x + dx, y + dy, z + height - 1, leaves);
          if (height === 3 && hash(x + dx, y + dy) > 0.36) this.placeBlock(x + dx, y + dy, z + height - 2, leaves);
        }
        this.placeBlock(x, y, z + height, leaves);
        if (height === 3) this.placeBlock(x, y, z + height + 1, leaves);
      }
      for (const [x, y] of [[13, 17], [14, 16], [14, 17], [22, 5], [10, 4], [7, 22], [8, 22]]) {
        this.placeBlock(x, y, this.top(x, y), stone);
      }
      this.stepLiquids();
      this.spawn('sheep', 10, 17);
      this.spawn('dragonfly', 8, 10);
      this.spawn('dragon', 16, 8);
    }
  }

  return { World, BLOCKS, LIQUIDS, MOBS, SIZE, HEIGHT, AREA, CAPACITY, hash, clamp };
})();

if (typeof module === 'object' && module.exports) module.exports = VoxelWorld;
