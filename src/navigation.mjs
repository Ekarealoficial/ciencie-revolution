import { BLOCKS } from './catalog.mjs';
import { CHUNK, HEIGHT } from './terrain.mjs';

export const CARDINALS = Object.freeze([[1, 0], [0, 1], [-1, 0], [0, -1]]);

const LEVELS = [0, 1, -1];
const CACHE_LIMIT = 96;
const WADE_LIMIT = 7;

export const cellKey = ({ x, y, z }) => `${x},${y},${z}`;
export const sameCell = (a, b) => Boolean(a && b && a.x === b.x && a.y === b.y && a.z === b.z);

const isCell = cell => cell && Number.isInteger(cell.x) && Number.isInteger(cell.y) && Number.isInteger(cell.z);
const volume = liquid => liquid?.amount ?? 0;

function compareNodes(a, b) {
  return a.cost + a.estimate - b.cost - b.estimate || a.estimate - b.estimate;
}

class Frontier {
  elements = [];

  get size() {
    return this.elements.length;
  }

  push(node) {
    const entries = this.elements;
    let index = entries.length;
    entries.push(node);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (compareNodes(entries[parent], node) <= 0) break;
      entries[index] = entries[parent];
      index = parent;
    }
    entries[index] = node;
  }

  pop() {
    const entries = this.elements;
    const first = entries[0];
    const last = entries.pop();
    if (!entries.length) return first;
    let index = 0;
    while (index * 2 + 1 < entries.length) {
      let child = index * 2 + 1;
      if (child + 1 < entries.length && compareNodes(entries[child + 1], entries[child]) < 0) child++;
      if (compareNodes(last, entries[child]) <= 0) break;
      entries[index] = entries[child];
      index = child;
    }
    entries[index] = last;
    return first;
  }
}

function distance(from, to) {
  const horizontal = Math.abs(from.x - to.x) + Math.abs(from.y - to.y);
  return Math.max(horizontal, Math.abs(from.z - to.z));
}

function estimate(cell, goals) {
  let nearest = Infinity;
  for (const goal of goals) nearest = Math.min(nearest, distance(cell, goal));
  return nearest;
}

function tracePath(node) {
  const route = [];
  for (let step = node; step.previous; step = step.previous) route.push(step.cell);
  return route.reverse();
}

export class Navigator {
  constructor(world, liquids) {
    this.world = world;
    this.liquids = liquids;
    this.cache = new Map();
    this.remainingBudget = Infinity;
    this.lastExpanded = 0;
    this.lastSearch = 'unreachable';
    this.worldRevision = world.revision;
    this.fluidRevision = liquids?.revision;
  }

  resetBudget(budget = Infinity) {
    this.remainingBudget = Number.isFinite(budget) ? Math.max(0, Math.floor(budget)) : Infinity;
  }

  solid(x, y, z) {
    if (z < 0 || z >= HEIGHT) return true;
    return BLOCKS[this.world.getBlock(x, y, z)]?.solid === true;
  }

  liquid(x, y, z) {
    return this.liquids?.get(x, y, z) ?? null;
  }

  standable(cell) {
    if (!isCell(cell)) return false;
    const { x, y, z } = cell;
    return z >= 1 && z + 1 < HEIGHT
      && this.solid(x, y, z - 1)
      && !this.solid(x, y, z)
      && !this.solid(x, y, z + 1);
  }

  passable(cell) {
    if (!this.standable(cell)) return false;
    const { x, y, z } = cell;
    const feet = this.liquid(x, y, z);
    return !(feet?.kind === 'lava' && volume(feet) > 0)
      && volume(feet) <= WADE_LIMIT
      && volume(this.liquid(x, y, z + 1)) === 0;
  }

  transition(from, to) {
    if (!this.passable(to)) return false;
    if (from.z === to.z) return true;
    // The lower ledge needs clearance for the body during the vertical part of the step.
    const lower = from.z < to.z ? from : to;
    return !this.solid(lower.x, lower.y, lower.z + 2) && volume(this.liquid(lower.x, lower.y, lower.z + 2)) === 0;
  }

  canStep(from, to) {
    if (!this.standable(from) || !isCell(to)) return false;
    const horizontal = Math.abs(from.x - to.x) + Math.abs(from.y - to.y);
    return horizontal === 1 && Math.abs(from.z - to.z) <= 1 && this.transition(from, to);
  }

  adjacent(target) {
    if (!isCell(target)) return [];
    const positions = [];
    for (const [dx, dy] of [[0, 0], ...CARDINALS]) {
      for (const dz of LEVELS) {
        const candidate = { x: target.x + dx, y: target.y + dy, z: target.z + dz };
        if (this.passable(candidate)) positions.push(candidate);
      }
    }
    return positions;
  }

  landing(cell) {
    if (!isCell(cell) || this.standable(cell)) return null;
    const { x, y } = cell;
    for (let z = cell.z; z >= 1; z--) {
      if (this.solid(x, y, z) || this.solid(x, y, z + 1)) return null;
      if (this.solid(x, y, z - 1)) return { x, y, z };
    }
    return null;
  }

  clearLine(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const samples = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) * 5));
    for (let index = 0; index <= samples; index++) {
      const fraction = index / samples;
      if (this.solid(
        Math.floor(from.x + dx * fraction),
        Math.floor(from.y + dy * fraction),
        Math.floor(from.z + dz * fraction),
      )) return false;
    }
    return true;
  }

  synchronize() {
    const worldRevision = this.world.revision;
    const fluidRevision = this.liquids?.revision;
    if (worldRevision !== this.worldRevision) {
      this.cache.clear();
    } else if (fluidRevision !== this.fluidRevision) {
      if (typeof this.liquids?.revisionForChunk !== 'function') {
        this.cache.clear();
      } else {
        for (const [key, search] of this.cache) {
          for (const { cx, cy, revision } of search.watched.values()) {
            if (this.liquids.revisionForChunk(cx, cy) === revision) continue;
            this.cache.delete(key);
            break;
          }
        }
      }
    }
    this.worldRevision = worldRevision;
    this.fluidRevision = fluidRevision;
  }

  watch(search, cell) {
    if (typeof this.liquids?.revisionForChunk !== 'function') return;
    const cx = Math.floor(cell.x / CHUNK);
    const cy = Math.floor(cell.y / CHUNK);
    const key = cx + ',' + cy;
    if (!search.watched.has(key)) search.watched.set(key, { cx, cy, revision: this.liquids.revisionForChunk(cx, cy) });
  }

  find(start, goals, { budget = 900, maxRange = 64 } = {}) {
    this.lastExpanded = 0;
    this.lastSearch = 'unreachable';
    if (!this.standable(start) || !goals) return null;

    const range = Number.isFinite(maxRange) ? Math.max(0, Math.floor(maxRange)) : 64;
    const limit = Number.isFinite(budget) ? Math.max(0, Math.floor(budget)) : Infinity;
    const targets = new Map();
    for (const goal of Array.isArray(goals) ? goals : [goals]) {
      if (isCell(goal) && distance(start, goal) <= range && this.passable(goal)) targets.set(cellKey(goal), { ...goal });
    }
    if (!targets.size) return null;
    const originKey = cellKey(start);
    if (targets.has(originKey)) {
      this.lastSearch = 'found';
      return [];
    }

    this.synchronize();
    const cacheKey = `${originKey}:${range}:${[...targets.keys()].sort().join('|')}`;
    let search = this.cache.get(cacheKey);
    if (search?.route && !this.routeValid(start, search.route)) {
      this.cache.delete(cacheKey);
      search = null;
    }
    if (search?.route) {
      this.lastSearch = 'found';
      return search.route.map(point => ({ ...point }));
    }
    if (search?.failed) return null;

    let allowance = Math.min(limit, this.remainingBudget);
    if (allowance <= 0) {
      this.lastSearch = 'budget';
      return null;
    }

    if (!search) {
      const points = [...targets.values()];
      const frontier = new Frontier();
      const origin = { cell: { ...start }, key: originKey, cost: 0, estimate: estimate(start, points), previous: null };
      frontier.push(origin);
      search = { targets, points, frontier, costs: new Map([[originKey, 0]]), watched: new Map() };
      this.watch(search, start);
      if (this.cache.size >= CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(cacheKey, search);
    }

    while (allowance > 0 && search.frontier.size) {
      allowance--;
      this.remainingBudget--;
      this.lastExpanded++;
      const current = search.frontier.pop();
      if (search.costs.get(current.key) !== current.cost) continue;
      if (search.targets.has(current.key)) {
        const route = tracePath(current);
        this.cache.set(cacheKey, { route, watched: search.watched });
        this.lastSearch = 'found';
        return route.map(point => ({ ...point }));
      }
      this.expand(search, current, start, range);
    }

    if (search.frontier.size) {
      this.lastSearch = 'budget';
    } else {
      this.cache.set(cacheKey, { failed: true, watched: search.watched });
    }
    return null;
  }

  routeValid(start, route) {
    for (const step of route) {
      if (!this.canStep(start, step)) return false;
      start = step;
    }
    return true;
  }

  expand(search, current, start, range) {
    const { x, y, z } = current.cell;
    for (const [dx, dy] of CARDINALS) {
      for (const dz of LEVELS) {
        const next = { x: x + dx, y: y + dy, z: z + dz };
        if (distance(start, next) > range) continue;
        this.watch(search, next);
        if (!this.transition(current.cell, next)) continue;

        const key = cellKey(next);
        const water = this.liquid(next.x, next.y, next.z);
        let climb = 0;
        if (dz !== 0) {
          const isStair = this.world.getBlock(next.x, next.y, next.z - 1) === 'stair'
            || this.world.getBlock(x, y, z - 1) === 'stair';
          climb = isStair ? 0.1 : 0.35;
        }
        const cost = current.cost + 1 + climb + volume(water) * 0.08;
        if (cost < (search.costs.get(key) ?? Infinity)) {
          search.costs.set(key, cost);
          search.frontier.push({ cell: next, key, cost, estimate: estimate(next, search.points), previous: current });
        }
        break;
      }
    }
  }
}
