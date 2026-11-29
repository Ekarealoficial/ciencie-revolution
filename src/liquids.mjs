import { CHUNK, HEIGHT } from './terrain.mjs';

export const CAPACITY = 16;

const HOLDERS = new Set(['air', 'channel', 'pipe', 'aquatic_plant', 'tank']);
const CONDUITS = new Set(['channel', 'pipe']);
const SIDES = [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0]];
const NEIGHBORS = [...SIDES, [0, 0, -1], [0, 0, 1]];
const PRESSURE_FILL = CAPACITY - 2;
const PRESSURE_LIMIT = 128;
const VISUAL_CACHE_LIMIT = 48;

const key = (x, y, z) => `${x},${y},${z}`;
const chunkKey = (x, y) => `${x},${y}`;
const chunkOf = (x, y) => chunkKey(Math.floor(x / CHUNK), Math.floor(y / CHUNK));
const point = (id) => id.split(',').map(Number);
const heightInWorld = (z) => Number.isInteger(z) && z >= 0 && z < HEIGHT;
const valid = (x, y, z) => Number.isSafeInteger(x) && Number.isSafeInteger(y) && heightInWorld(z);
const validKind = (kind) => kind === 'water' || kind === 'lava';
const units = (amount) => (typeof amount === 'number' && amount > 0
  ? Math.min(CAPACITY, Math.floor(amount)) : 0);
const modulo = (n, base) => ((n % base) + base) % base;
const indexOf = (x, y, z) => (z * CHUNK + modulo(y, CHUNK)) * CHUNK + modulo(x, CHUNK);
const liquidState = (kind, amount, source) => (amount || source
  ? Object.freeze({ kind, amount, source }) : null);
const sameLiquid = (a, b) => a?.kind === b?.kind && a?.amount === b?.amount && a?.source === b?.source;
const supported = (liquid) => liquid?.kind === 'water' && liquid.amount >= PRESSURE_FILL;
const connected = (a, b) => (a === 'tank' ? CONDUITS.has(b) : b !== 'tank' || CONDUITS.has(a));

export class Liquids {
  #edits = new Map();
  #active = new Set();
  #lava = new Set();
  #pressure = new Set();
  #search = null;
  #visuals = new Map();
  #revisions = new Map();
  #topology = new Map();
  #tick = 0;
  #revision = 0;

  constructor(world, snapshot = null) {
    this.world = world;
    if (snapshot) this.#restore(snapshot);
  }

  get revision() {
    return this.#revision;
  }

  canContain(x, y, z) {
    return valid(x, y, z) && HOLDERS.has(this.world.getBlock(x, y, z));
  }

  #raw(x, y, z) {
    const cells = this.#edits.get(chunkOf(x, y));
    const override = cells?.get(indexOf(x, y, z));
    return override === undefined ? this.world.naturalLiquid(x, y, z) : override;
  }

  #cell(x, y, z, fromBlock) {
    if (!valid(x, y, z)) return null;
    const block = this.world.getBlock(x, y, z);
    if (!HOLDERS.has(block) || (fromBlock && !connected(fromBlock, block))) return null;
    return { x, y, z, block, liquid: this.#raw(x, y, z) };
  }

  get(x, y, z) {
    return this.canContain(x, y, z) ? this.#raw(x, y, z) : null;
  }

  current(x, y, z) {
    const cell = this.#cell(x, y, z);
    return cell?.liquid?.amount ? this.#currentAt(cell, this.#neighbor(cell, 0, 0, -1)) : null;
  }

  pour(x, y, z, kind, amount = CAPACITY, source = false) {
    if (!validKind(kind)) return 0;
    const cell = this.#cell(x, y, z);
    if (!cell || (cell.liquid && cell.liquid.kind !== kind)) return 0;
    const previous = cell.liquid?.amount ?? 0;
    const added = Math.min(units(amount), CAPACITY - previous);
    this.#write(cell, liquidState(kind, previous + added, Boolean(source || cell.liquid?.source)));
    return added;
  }

  drain(x, y, z, amount = CAPACITY) {
    const cell = this.#cell(x, y, z);
    if (!cell?.liquid?.amount) return 0;
    const { kind, amount: previous, source } = cell.liquid;
    const taken = Math.min(previous, units(amount));
    this.#write(cell, liquidState(kind, previous - taken, source));
    return taken;
  }

  removeSource(x, y, z) {
    const cell = this.#cell(x, y, z);
    if (!cell?.liquid?.source) return false;
    this.#write(cell, liquidState(cell.liquid.kind, cell.liquid.amount, false));
    return true;
  }

  wake(x, y, z) {
    if (!valid(x, y, z)) return;
    this.#activateAround(x, y, z);
    this.#markTopology(x, y);
    this.#markVisual(x, y);
    this.#requestPressure(this.#cell(x, y, z));
  }

  #putOverride(x, y, z, state) {
    const id = chunkOf(x, y);
    const i = indexOf(x, y, z);
    let cells = this.#edits.get(id);
    if (sameLiquid(state, this.world.naturalLiquid(x, y, z))) {
      cells?.delete(i);
      if (!cells?.size) this.#edits.delete(id);
    } else {
      if (!cells) this.#edits.set(id, cells = new Map());
      cells.set(i, state);
    }
  }

  #write(cell, state) {
    if (sameLiquid(cell.liquid, state)) return;
    const { x, y, z } = cell;
    this.#putOverride(x, y, z, state);
    if (supported(cell.liquid) !== supported(state)) this.#markTopology(x, y);
    cell.liquid = state;
    this.#activateAround(x, y, z);
    this.#markVisual(x, y);
  }

  #activateAround(x, y, z) {
    this.#activate(x, y, z);
    for (const [dx, dy, dz] of NEIGHBORS) this.#activate(x + dx, y + dy, z + dz);
  }

  #activate(x, y, z) {
    if (!valid(x, y, z)) return;
    const id = key(x, y, z);
    if (!this.#lava.has(id)) this.#active.add(id);
  }

  #markTopology(x, y) {
    const id = chunkOf(x, y);
    this.#topology.set(id, (this.#topology.get(id) ?? 0) + 1);
  }

  #markVisual(x, y) {
    const cx = Math.floor(x / CHUNK);
    const cy = Math.floor(y / CHUNK);
    const lx = modulo(x, CHUNK);
    const ly = modulo(y, CHUNK);
    const revision = ++this.#revision;
    this.#revisions.set(chunkKey(cx, cy), revision);
    if (lx === 0) this.#revisions.set(chunkKey(cx - 1, cy), revision);
    if (lx === CHUNK - 1) this.#revisions.set(chunkKey(cx + 1, cy), revision);
    if (ly === 0) this.#revisions.set(chunkKey(cx, cy - 1), revision);
    if (ly === CHUNK - 1) this.#revisions.set(chunkKey(cx, cy + 1), revision);
  }

  #neighbor(cell, dx, dy, dz) {
    return this.#cell(cell.x + dx, cell.y + dy, cell.z + dz, cell.block);
  }

  #room(cell, kind) {
    if (!cell || !HOLDERS.has(cell.block) || (cell.liquid && cell.liquid.kind !== kind)) return 0;
    return CAPACITY - (cell.liquid?.amount ?? 0);
  }

  #transfer(from, to, amount) {
    if (amount <= 0) return;
    const { kind, amount: previous, source } = from.liquid;
    if (!source) this.#write(from, liquidState(kind, previous - amount, false));
    this.#write(to, liquidState(kind, (to.liquid?.amount ?? 0) + amount, to.liquid?.source ?? false));
  }

  #react(a, b) {
    if (!a.liquid?.amount || !b?.liquid?.amount || a.liquid.kind === b.liquid.kind) return;
    const [lava, water] = a.liquid.kind === 'lava' ? [a, b] : [b, a];
    if (!this.world.setBlock(lava.x, lava.y, lava.z, 'obsidian')) return;
    this.#write(lava, null);
    this.#write(water, liquidState('water', water.liquid.amount - 1, water.liquid.source));
    this.#markTopology(lava.x, lava.y);
    lava.block = 'obsidian';
  }

  #advance(id, lavaCanFlow) {
    const cell = this.#cell(...point(id));
    if (!cell) return;
    if (cell.liquid?.kind === 'lava' && !lavaCanFlow) {
      this.#lava.add(id);
      return;
    }

    if (cell.liquid?.source && cell.liquid.amount < CAPACITY) {
      this.#write(cell, liquidState(cell.liquid.kind, CAPACITY, true));
    }
    const below = this.#neighbor(cell, 0, 0, -1);
    if (!cell.liquid?.amount) {
      this.#schedulePressure(cell, below);
      return;
    }

    const rotation = (cell.x + cell.y + this.#tick) & 3;
    const around = SIDES.map((_, i) => this.#neighbor(cell, ...SIDES[(i + rotation) & 3]));
    for (const other of [below, this.#neighbor(cell, 0, 0, 1), ...around]) this.#react(cell, other);
    if (!cell.liquid?.amount) return;

    const { kind, amount } = cell.liquid;
    const down = Math.min(amount, kind === 'water' ? CAPACITY : 5, this.#room(below, kind));
    this.#transfer(cell, below, down);
    if (!cell.liquid?.amount || (down && this.#room(below, kind))) return;

    for (const other of around) {
      const difference = (cell.liquid?.amount ?? 0) - (other?.liquid?.amount ?? 0);
      const sideways = Math.min(Math.floor(difference / 2), kind === 'water' ? 5 : 2, this.#room(other, kind));
      this.#transfer(cell, other, sideways);
    }
    this.#schedulePressure(cell, below);
  }

  #schedulePressure(cell, below) {
    if (!supported(below?.liquid) || cell.liquid?.kind === 'lava') return;
    if (cell.liquid?.amount === CAPACITY && this.#neighbor(cell, 0, 0, 1)?.liquid?.amount) return;
    this.#requestPressure(below);
  }

  #requestPressure(body) {
    if (!supported(body?.liquid)) return;
    const id = key(body.x, body.y, body.z);
    if (this.#search?.id !== id) this.#pressure.add(id);
  }

  #beginSearch() {
    const id = this.#pressure.values().next().value;
    this.#pressure.delete(id);
    const body = this.#cell(...point(id));
    if (!supported(body?.liquid)) return;
    this.#search = {
      id, queue: [body], read: 0, visited: new Set([id]), topology: new Map(), inlet: null, outlet: null,
    };
  }

  #pressureWork() {
    if (!this.#search) this.#beginSearch();
    const search = this.#search;
    if (!search) return;
    const visit = search.queue[search.read++];
    const body = this.#cell(visit.x, visit.y, visit.z);
    if (supported(body?.liquid)) {
      const region = chunkOf(body.x, body.y);
      if (!search.topology.has(region)) search.topology.set(region, this.#topology.get(region) ?? 0);
      this.#recordPressurePort(search, this.#neighbor(body, 0, 0, 1));
      if (search.inlet && search.outlet && this.#tryPressure(search)) return;

      // Search only through an almost full water path, with one queue visit per work unit.
      for (const delta of NEIGHBORS) {
        if (search.visited.size >= PRESSURE_LIMIT) break;
        const next = this.#neighbor(body, ...delta);
        if (!supported(next?.liquid)) continue;
        const id = key(next.x, next.y, next.z);
        if (search.visited.has(id)) continue;
        search.visited.add(id);
        search.queue.push(next);
      }
    }
    if (search.read === search.queue.length) this.#search = null;
  }

  #recordPressurePort(search, cell) {
    if (!cell || cell.liquid?.kind === 'lava') return;
    const head = cell.z * CAPACITY + (cell.liquid?.amount ?? 0);
    if (this.#room(cell, 'water') && (!search.outlet || search.outlet.head > head)) {
      search.outlet = { cell, head };
    }
    if (cell.liquid?.amount && !this.#neighbor(cell, 0, 0, 1)?.liquid?.amount &&
        (!search.inlet || search.inlet.head < head)) {
      search.inlet = { cell, head };
    }
  }

  #tryPressure(search) {
    if (search.inlet.head - search.outlet.head < 2) return false;
    const inlet = search.inlet.cell;
    const outlet = search.outlet.cell;
    const from = this.#cell(inlet.x, inlet.y, inlet.z);
    const to = this.#cell(outlet.x, outlet.y, outlet.z);
    if (from?.liquid?.kind !== 'water' || !from.liquid.amount || this.#neighbor(from, 0, 0, 1)?.liquid?.amount) {
      search.inlet = null;
      return false;
    }
    if (!this.#room(to, 'water')) {
      search.outlet = null;
      return false;
    }
    const difference = (from.z - to.z) * CAPACITY + from.liquid.amount - (to.liquid?.amount ?? 0);
    search.inlet.head = from.z * CAPACITY + from.liquid.amount;
    search.outlet.head = to.z * CAPACITY + (to.liquid?.amount ?? 0);
    const amount = Math.min(4, from.liquid.amount, this.#room(to, 'water'), Math.floor(difference / 2));
    if (amount <= 0) return false;

    this.#search = null;
    for (const [region, revision] of search.topology) {
      if ((this.#topology.get(region) ?? 0) !== revision) {
        this.#pressure.add(search.id);
        return true;
      }
    }
    this.#transfer(from, to, amount);
    return true;
  }

  step(budget = 384) {
    const limit = Number.isFinite(budget) ? Math.max(0, Math.floor(budget)) : 0;
    if (!limit) return 0;
    this.#tick++;
    const lavaCanFlow = this.#tick % 3 === 0;
    const active = this.#active.values();
    const lava = this.#lava.values();
    let activeLeft = this.#active.size;
    let lavaLeft = lavaCanFlow ? this.#lava.size : 0;
    let work = 0;

    while (work < limit) {
      const pressure = this.#search || this.#pressure.size;
      if (lavaLeft && (work % 3 === 0 || (!activeLeft && !pressure))) {
        const id = lava.next().value;
        this.#lava.delete(id);
        this.#advance(id, true);
        lavaLeft--;
      } else if (pressure && (!activeLeft || (work + this.#tick) % 4 === 0)) {
        this.#pressureWork();
      } else if (activeLeft) {
        const id = active.next().value;
        this.#active.delete(id);
        this.#advance(id, lavaCanFlow);
        activeLeft--;
      } else {
        break;
      }
      work++;
    }
    return work;
  }

  revisionForChunk(cx, cy) {
    return this.#revisions.get(chunkKey(cx, cy)) ?? 0;
  }

  entriesForChunk(cx, cy, ceiling = HEIGHT - 1) {
    const top = Math.min(HEIGHT - 1, Math.floor(ceiling));
    if (!Number.isSafeInteger(cx) || !Number.isSafeInteger(cy) || !(top >= 0)) return [];
    const chunk = this.world.getChunk(cx, cy);
    const id = chunkKey(cx, cy);
    const revision = this.revisionForChunk(cx, cy);
    const terrainRevision = chunk.revision;
    const cached = this.#visuals.get(id);
    this.#visuals.delete(id);
    if (cached?.revision === revision && cached.top === top && cached.terrainRevision === terrainRevision) {
      this.#visuals.set(id, cached);
      return cached.entries;
    }

    const originX = cx * CHUNK;
    const originY = cy * CHUNK;
    const entries = new Map();
    const add = (lx, ly, z) => {
      const cell = this.#cell(originX + lx, originY + ly, z);
      if (cell?.liquid?.amount) entries.set(indexOf(lx, ly, z), this.#visualEntry(cell));
    };
    for (let ly = 0; ly < CHUNK; ly++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const span = typeof chunk.liquidSpan === 'function'
          ? chunk.liquidSpan(lx, ly) : { minZ: 0, maxZ: top };
        if (!span) continue;
        for (let z = span.minZ; z <= Math.min(top, span.maxZ); z++) add(lx, ly, z);
      }
    }
    for (const i of this.#edits.get(id)?.keys() ?? []) {
      const z = Math.floor(i / (CHUNK * CHUNK));
      if (z <= top && !entries.has(i)) add(i % CHUNK, Math.floor(i / CHUNK) % CHUNK, z);
    }
    const result = Object.freeze([...entries.values()]);
    this.#visuals.set(id, { revision, terrainRevision, top, entries: result });
    if (this.#visuals.size > VISUAL_CACHE_LIMIT) this.#visuals.delete(this.#visuals.keys().next().value);
    return result;
  }

  #visualEntry(cell) {
    const { x, y, z, liquid } = cell;
    const fraction = liquid.amount / CAPACITY;
    const below = this.#neighbor(cell, 0, 0, -1);
    let depth = fraction;
    let lower = below;
    while (lower?.liquid?.kind === liquid.kind && lower.liquid.amount === CAPACITY) {
      depth++;
      lower = this.#neighbor(lower, 0, 0, -1);
    }
    return Object.freeze({ x, y, z, ...liquid, depth, height: z + fraction, ...this.#currentAt(cell, below) });
  }

  #currentAt(cell, below) {
    const { kind, amount } = cell.liquid;
    let falling = this.#room(below, kind) > 0;
    const levels = [];
    for (const offset of SIDES) {
      const other = this.#neighbor(cell, ...offset);
      if (!other || (other.liquid && other.liquid.kind !== kind)) {
        levels.push(amount);
        continue;
      }
      const level = other.liquid?.amount ?? 0;
      if (!falling && amount - level >= 2) {
        falling = this.#room(this.#neighbor(other, 0, 0, -1), kind) > 0;
      }
      levels.push(level);
    }
    return {
      falling,
      flowX: (levels[2] - levels[0]) / CAPACITY,
      flowY: (levels[3] - levels[1]) / CAPACITY,
    };
  }

  snapshot() {
    const changes = [];
    for (const [id, cells] of this.#edits) {
      const [cx, cy] = point(id);
      for (const [i, value] of cells) {
        const x = cx * CHUNK + i % CHUNK;
        const y = cy * CHUNK + Math.floor(i / CHUNK) % CHUNK;
        const z = Math.floor(i / (CHUNK * CHUNK));
        changes.push([x, y, z, value?.kind ?? null, value?.amount ?? 0, value?.source ?? false]);
      }
    }
    const pressure = [...this.#pressure];
    if (this.#search) pressure.unshift(this.#search.id);
    return { version: 1, tick: this.#tick, changes, active: [...this.#active], lava: [...this.#lava], pressure };
  }

  #restore(snapshot) {
    if (Number.isSafeInteger(snapshot.tick) && snapshot.tick >= 0) this.#tick = snapshot.tick;
    for (const row of Array.isArray(snapshot.changes) ? snapshot.changes : []) {
      if (!Array.isArray(row)) continue;
      const [x, y, z, kind, amount, source] = row;
      if (!valid(x, y, z) || (kind !== null && !validKind(kind))) continue;
      this.#putOverride(x, y, z, kind === null ? null : liquidState(kind, units(amount), source === true));
      if (!Array.isArray(snapshot.active)) this.#activateAround(x, y, z);
    }
    for (const [items, queue] of [[snapshot.active, this.#active], [snapshot.lava, this.#lava], [snapshot.pressure, this.#pressure]]) {
      if (!Array.isArray(items)) continue;
      for (const id of items) {
        if (typeof id !== 'string') continue;
        const coordinates = point(id);
        if (coordinates.length === 3 && valid(...coordinates)) queue.add(key(...coordinates));
      }
    }
    for (const id of this.#lava) this.#active.delete(id);
  }
}
