import { BLOCKS } from './catalog.mjs';
import { CHUNK, HEIGHT, VoxelWorld } from './terrain.mjs';
import { CAPACITY, Liquids } from './liquids.mjs';
import {
  applyDamage, createSettler, inheritGenetics, registerDescendant, restoreActor, snapshotActor,
  updateNeeds, updateRelationships,
} from './actors.mjs';
import { Ecology, createCreatureAudio } from './ecosystem.mjs';
import { Navigator } from './navigation.mjs';
import { Inventory, ITEMS, Ledger } from './inventory.mjs';
import { JobBoard } from './jobs.mjs';
import {
  BUILDINGS, RECIPES, STATIONS, TECH, canResearch, makeStation,
  planStockRules, stationSnapshot,
} from './production.mjs';
import { Workers } from './work.mjs';
import {
  JOURNEY, PROFESSIONS, STARTING_SEED, clockAt, distance,
  foundSettlement, locator, makeStore, roundCell, sameCell,
} from './scenario.mjs';
import { WorkshopNetwork } from './networks.mjs';
import { Husbandry, HUSBANDRY } from './husbandry.mjs';
import { foundPackAnimals, isOwnedPack, stepPackAnimal } from './livestock.mjs';
import { CROPS, cropStatus, cropYield, growCrop } from './crops.mjs';
import { RoomSurvey, shelterPlan } from './rooms.mjs';
import { Tutorials } from './tutorials.mjs';

const live = job => job && !['done', 'canceled'].includes(job.state);
const cropJobs = new Set(['sow', 'irrigate', 'harvest']);
const limits = [0, 1, 2, 4];
const validCell = cell => Boolean(cell && [cell.x, cell.y, cell.z].every(Number.isFinite));
const cardinal = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
const placement = {
  east: [1, 0, 0], south: [0, 1, 0], west: [-1, 0, 0],
  north: [0, -1, 0], bottom: [0, 0, -1], top: [0, 0, 1],
};
const equipmentRecord = gear => typeof gear === 'string'
  ? { id: gear, durability: ITEMS[gear]?.durability, quality: 75 } : gear;
const priorityOf = raw => Math.max(1, Math.min(5, Math.floor(Number(raw) || 3)));
const lateralSupport = new Set(['roof', 'bridge', 'platform', 'floor', 'pipe']);

export class Colony {
  constructor({ seed = STARTING_SEED, mode = 'survival', fauna = true, saved = null } = {}) {
    this.seed = String(saved?.seed ?? seed).trim().slice(0, 100) || STARTING_SEED;
    this.mode = (saved?.mode ?? mode) === 'creative' ? 'creative' : 'survival';
    this.tutorials = new Tutorials(this.mode, saved?.tutorials);
    this.fauna = fauna;
    this.audio = createCreatureAudio();
    this.name = this.mode === 'creative' ? 'Laboratorio de Ramaje' : 'Valle de Ramaje';
    this.world = saved ? VoxelWorld.fromSnapshot(saved.world) : new VoxelWorld(this.seed);
    this.liquids = new Liquids(this.world, saved?.liquids ?? null);
    this.navigator = new Navigator(this.world, this.liquids);
    this.rooms = new RoomSurvey(this.world);
    this.husbandry = new Husbandry(this.world, saved?.husbandry);
    this.ecology = new Ecology(this.world, this.liquids, this.navigator, saved?.ecology ?? null, this.husbandry);
    this.workers = new Workers(this);
    this.jobs = new JobBoard(saved?.jobs);
    this.elapsed = saved?.elapsed ?? 0;
    this.hours = saved?.hours ?? 8.4;
    this.clock = clockAt(this.hours);
    this.nextId = saved?.nextId ?? 1;
    this.speed = limits.includes(saved?.speed) ? saved.speed : 1;
    this.stores = (saved?.stores ?? []).map(store => makeStore(store.id, roundCell(store), store));
    this.ledger = new Ledger(this.stores, saved?.reservations ?? []);
    this.stations = (saved?.stations ?? []).map(data => Object.assign(
      makeStation(data.id, data.kind, roundCell(data), data),
      { jobId: data.jobId ?? null, growth: data.growth, watered: data.watered, planted: data.planted },
    ));
    this.units = (saved?.units ?? []).map(restoreActor).filter(Boolean);
    this.drops = saved?.drops ?? [];
    this.rules = saved?.rules ?? {};
    this.technology = new Set(saved?.technology ?? ['survival']);
    this.events = saved?.events ?? [];
    this.completed = new Set(saved?.completed ?? []);
    this.uiPreferences = saved?.uiPreferences ?? {};
    this.alerts = [];
    this.metrics = { fps: 0, updateMs: 0, renderMs: 0, chunks: 0, actors: 0, jobs: 0, memoryKB: 0 };
    this.network = new WorkshopNetwork(saved?.network ?? []);
    this.lastMacro = this.elapsed;
    this.lastFauna = this.elapsed;
    this.lastView = '';
    this.lastFog = '';

    const view = this.uiPreferences.camera ?? { x: 0, y: 0 };
    this.setView(view.x, view.y, true);
    if (!saved) {
      if (this.mode === 'survival') {
        foundSettlement(this);
        this.note('Cuatro habitantes fundaron Ramaje. Selecciónalos y ordena su primer trabajo.');
      } else {
        this.note('Modo creativo. Las herramientas de edición directa están activas.');
      }
      if (this.fauna) {
        this.populateStarter();
        if (this.mode === 'survival') foundPackAnimals(this);
      }
    }
    this.refreshFog();
    this.refreshMetrics();
  }

  static fromSnapshot(data, options = {}) {
    if (data?.version !== 1) throw new Error('La versión de esta partida no es compatible.');
    return new Colony({ ...options, saved: structuredClone(data) });
  }

  get soundEnabled() { return this.audio.enabled; }

  async toggleSound(enabled) {
    if (enabled) await this.audio.enable();
    else this.audio.disable();
    return this.audio.enabled;
  }

  hear(event) {
    const at = event.cell;
    return Boolean(at && this.view && Math.hypot(at.x - this.view.x, at.y - this.view.y) < 18 && this.audio.play(event));
  }

  get creatures() { return this.ecology.creatures; }

  get commandableUnits() { return [...this.units, ...this.creatures.filter(isOwnedPack)]; }
  animal(id) { return this.creatures.find(animal => animal.id === id && animal.health > 0); }

  get objectives() {
    return JOURNEY.map(step => ({ ...step, done: this.completed.has(step.id) }));
  }

  id(prefix) { return prefix + '-' + this.nextId++; }

  getActor(id) { return this.units.find(actor => actor.id === id) ?? this.creatures.find(actor => actor.id === id && isOwnedPack(actor)); }
  store(id) { return this.stores.find(store => store.id === id); }
  station(id) { return this.stations.find(station => station.id === id); }

  note(text, level = 'info') {
    this.events.unshift({ text, level, day: this.clock.day, hour: this.clock.hour });
    if (this.events.length > 48) this.events.pop();
  }

  achievement(id) {
    this.tutorials.record(id + '-done');
    if (this.completed.has(id)) return;
    this.completed.add(id);
    const step = JOURNEY.find(objective => objective.id === id);
    if (step) this.note('Hito completado · ' + step.label, 'success');
  }

  setSpeed(speed) {
    if (limits.includes(speed)) this.speed = speed;
    return this.speed;
  }

  setView(x, y, force = false) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    this.view = { x, y };
    const key = Math.floor(x / CHUNK) + '/' + Math.floor(y / CHUNK);
    if (key === this.lastView && !force) return;
    this.lastView = key;
    const pins = [
      ...this.commandableUnits.filter(unit => unit.health > 0).map(unit => unit.cell),
      ...this.stations.map(station => ({ x: station.x, y: station.y })),
    ];
    this.world.stream(Math.floor(x), Math.floor(y), 2, pins);
    this.refreshFog();
  }

  refreshFog() {
    const points = this.mode === 'creative'
      ? [{ x: Math.floor(this.view?.x ?? 0), y: Math.floor(this.view?.y ?? 0), radius: 53 }]
      : this.commandableUnits.filter(unit => unit.health > 0)
        .map(unit => ({ ...unit.cell, radius: unit.kind === 'settler' ? 20 : 8 }));
    const key = points.map(point => point.x + ':' + point.y).join('|');
    if (this.lastFog === key) return;
    this.lastFog = key;
    this.world.reveal(points);
  }

  populateStarter() {
    this.ecology.seed({ x: 0, y: 0 }, 1);
    this.ecology.spawn('sheep', { x: 5, y: 3, z: this.world.surface(5, 3) });
    this.ecology.spawn('sheep', { x: 5, y: 4, z: this.world.surface(5, 4) });
    const shore = this.nearbyWater({ x: 0, y: 0, z: 26 }, 20);
    if (shore) {
      this.ecology.spawn('dragonfly', shore);
      this.ecology.spawn('fish', shore);
    }
  }

  tick(dt) {
    if (!this.speed || !Number.isFinite(dt) || dt <= 0) return;
    const previousClock = this.clock;
    this.elapsed += dt;
    this.hours += dt * 0.056;
    this.clock = clockAt(this.hours);
    if (this.clock.day !== previousClock.day) this.dawn(this.clock.day - previousClock.day);

    this.navigator.resetBudget?.(1750);
    this.liquids.step(720);
    if (this.mode === 'survival') {
      for (const unit of this.units) {
        if (unit.health <= 0) continue;
        const resting = unit.activity === 'sleep';
        const sheltered = this.stations.some(station => station.kind === 'campfire' && distance(unit.cell, station) <= 6)
          || (resting && this.rooms.inspect(unit.cell).enclosed);
        const privation = updateNeeds(unit, dt, { resting, sheltered });
        if (privation > 0) applyDamage(unit, privation);
        if (unit.health <= 0) this.defeatSettler(unit);
        else this.workers.tick(unit, dt);
      }
      for (const animal of this.creatures) if (isOwnedPack(animal)) stepPackAnimal(this, animal, dt);
      this.workers.tickManual(dt);
    }
    if (this.fauna) {
      this.ecology.step(dt, {
        units: this.units,
        clock: this.clock,
        onDamage: target => {
          if (target.kind === 'settler' && target.health <= 0) this.defeatSettler(target);
        },
        onDrop: (item, amount, cell, source, data) => this.addDrop(item, amount, cell, data),
        onEvent: event => this.note(typeof event === 'string' ? event : event.text ?? 'Actividad de fauna'),
        onSound: event => this.hear(event),
      });
    }
    if (this.elapsed - this.lastMacro >= 1.2) {
      const macroDt = this.elapsed - this.lastMacro;
      this.lastMacro = this.elapsed;
      this.maintain(macroDt);
    }
    this.refreshFog();
  }

  dawn(days) {
    if (this.mode !== 'survival') return;
    const pairs = updateRelationships(this.units.filter(unit => unit.health > 0), days);
    if (!pairs?.length || this.units.length >= 24) return;
    const [first, second] = pairs[0];
    const childId = this.id('colono');
    const genes = inheritGenetics(first, second, this.seed + ':' + childId);
    const child = createSettler(childId, 'Luz de Ramaje ' + this.nextId, { ...first.cell }, this.nextId, genes);
    child.age = 18;
    child.profession = 'all';
    registerDescendant(child, first, second);
    this.units.push(child);
    this.note('La familia de ' + first.name + ' y ' + second.name + ' ha crecido. Un nuevo adulto se incorpora a la colonia.', 'success');
  }

  maintain(dt) {
    this.network.step(this);
    if (this.mode === 'survival') {
      for (const inventory of [
        ...this.stores.map(store => store.inventory), ...this.commandableUnits.map(unit => unit.inventory),
        ...this.stations.flatMap(station => [station.inventory, station.output]),
      ]) inventory.decay?.(dt);
      this.ledger.reconcile?.();
      for (const job of this.jobs.active()) {
        if (!job.data.deliveredLots?.length) continue;
        job.data.deliveredLots = job.data.deliveredLots.filter(lot => {
          const limit = ITEMS[lot.id]?.shelfLife;
          if (!limit) return true;
          lot.age = (lot.age ?? 0) + dt;
          if (lot.age < limit) return true;
          job.data.delivered[lot.id] = Math.max(0, job.data.delivered[lot.id] - lot.amount);
          return false;
        });
      }
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const drop = this.drops[i];
        const shelfLife = ITEMS[drop.item]?.shelfLife;
        if (!shelfLife) continue;
        drop.age = (drop.age ?? 0) + dt;
        if (drop.age >= shelfLife) this.drops.splice(i, 1);
      }
      this.farm(dt);
      this.queueHusbandry();
      for (const node of this.network.maintenance()) this.repairMachine(node);
      this.queueHauls();
      for (const { recipeId, count } of planStockRules(this.rules, this.ledger, this.jobs, this.stations, this.technology, { workers: this.units, packets: this.network.packets })) {
        this.queueCraft(recipeId, count, { automatic: true });
      }
      this.balanceSupplies();
    }
    if (this.fauna && this.elapsed - this.lastFauna >= 6) {
      this.lastFauna = this.elapsed;
      for (const unit of this.units.filter(unit => unit.health > 0)) this.ecology.seed(unit.cell, 1);
      if (this.mode === 'creative') this.ecology.seed(this.view, 1);
    }
    if (this.view) this.setView(this.view.x, this.view.y, true);
    this.prune();
    this.refreshMetrics();
  }

  refreshMetrics() {
    this.metrics.chunks = this.world.chunks.size;
    this.metrics.actors = this.units.filter(unit => unit.health > 0).length + this.creatures.filter(mob => mob.health > 0).length;
    this.metrics.jobs = [...this.jobs.jobs.values()].filter(live).length;
    this.metrics.memoryKB = Math.round(this.world.chunks.size * CHUNK * CHUNK * HEIGHT / 1024);
  }

  prune() {
    if (this.jobs.jobs.size < 260) return;
    for (const [id, job] of this.jobs.jobs) {
      if (!live(job) && (job.data.finishedAt ?? 0) + 55 < this.elapsed) this.jobs.jobs.delete(id);
    }
  }

  storeAccepts(store, item) {
    return !store.filter?.length || store.filter.includes(item) || store.filter.includes(ITEMS[item]?.category);
  }

  storeFilters(storeId, { filter, priority } = {}) {
    const store = this.store(storeId);
    if (!store) return false;
    if (Array.isArray(filter)) store.filter = filter.filter(value => typeof value === 'string').slice(0, 30);
    if (priority !== undefined) store.priority = priorityOf(priority);
    return true;
  }

  setProfession(id, profession) {
    const actor = this.getActor(id);
    if (actor?.kind !== 'settler' || !Object.hasOwn(PROFESSIONS, profession)) return false;
    actor.profession = profession;
    this.note(actor.name + ' se especializa en ' + PROFESSIONS[profession].toLowerCase() + '.');
    return true;
  }

  setJobPriority(id, priority) {
    const job = this.jobs.get(id);
    if (!live(job)) return false;
    job.priority = priorityOf(priority);
    return true;
  }

  changeBlock(x, y, z, id, orientation) {
    if (!Object.hasOwn(BLOCKS, id)) return false;
    if (this.liquids.get(x, y, z)?.amount && !['air', 'channel', 'pipe', 'tank', 'aquatic_plant'].includes(id)) return false;
    if (id !== 'air' && BLOCKS[id].solid && this.commandableUnits.some(actor => actor.health > 0
      && actor.cell.x === x && actor.cell.y === y && (actor.cell.z === z || actor.cell.z + 1 === z))) return false;
    const former = this.world.getBlock(x, y, z);
    if (!this.world.setBlock(x, y, z, id)) return false;
    this.liquids.wake(x, y, z);
    this.network.change({ x, y, z }, id, orientation);
    if (former !== id) this.removeStructure({ x, y, z });
    return true;
  }

  removeStructure(cell) {
    const station = this.stations.find(candidate => sameCell(candidate, cell));
    if (station) {
      for (const job of this.jobs.jobs.values()) {
        if (live(job) && job.data.stationId === station.id) this.cancelJob(job.id);
      }
      for (const inventory of [station.output, station.inventory]) {
        for (const [item, amount] of inventory.entries()) this.dropFrom(inventory, item, amount, cell);
      }
      this.stations.splice(this.stations.indexOf(station), 1);
    }
    const store = this.stores.find(candidate => candidate.block === 'chest' && sameCell(candidate, cell));
    if (store) {
      for (const [item, amount] of store.inventory.entries()) this.dropFrom(store.inventory, item, amount, cell);
      this.stores.splice(this.stores.indexOf(store), 1);
      this.ledger.reconcile?.();
    }
    const floor = this.world.surface(cell.x, cell.y);
    for (const drop of this.drops) {
      if (drop.x === cell.x && drop.y === cell.y && drop.z > floor) drop.z = floor;
    }
  }

  addDrop(item, amount, cell, data = {}) {
    if (!Object.hasOwn(ITEMS, item) || !Number.isInteger(amount) || amount < 1 || !validCell(cell)) return null;
    const location = roundCell(cell);
    const other = this.drops.find(drop => drop.item === item && sameCell(drop, location)
      && drop.quality === data.quality && drop.age === data.age && drop.durability === data.durability);
    if (other) {
      other.amount += amount;
      return other;
    }
    const drop = { id: this.id('recurso'), item, amount, ...location, quality: data.quality, age: data.age, durability: data.durability };
    this.drops.push(drop);
    return drop;
  }

  dropFrom(inventory, item, amount, cell) {
    const metadata = ITEMS[item]?.shelfLife || ITEMS[item]?.durability;
    if (!metadata) return this.addDrop(item, inventory.take(item, amount), cell);
    const count = Math.min(amount, inventory.count(item));
    for (let i = 0; i < count; i++) {
      const instance = inventory.takeWithData(item);
      if (instance) this.addDrop(item, 1, cell, instance);
    }
  }

  destinations(target) {
    if (!validCell(target)) return [];
    if (this.navigator.passable(target)) return [target];
    return this.approach(target);
  }

  approach(target, excludeTarget = false) {
    if (!validCell(target)) return [];
    const cell = roundCell(target);
    return this.navigator.adjacent(cell).filter(candidate => !excludeTarget || !sameCell(candidate, cell));
  }

  constructionApproach(target, block) {
    const goals = this.approach(target, true);
    if (block === 'roof') {
      for (const [dx, dy] of cardinal) {
        const below = { x: target.x + dx, y: target.y + dy, z: target.z - 2 };
        if (this.navigator.passable(below)) goals.push(below);
      }
    }
    return goals;
  }

  storeDestinations(store) {
    if (!store) return [];
    const goals = [];
    for (let dy = 0; dy < store.height; dy++) {
      for (let dx = 0; dx < store.width; dx++) {
        const cell = { x: store.x + dx, y: store.y + dy, z: store.z };
        if (this.navigator.passable(cell)) goals.push(cell);
      }
    }
    return goals.length ? goals : this.approach(store);
  }

  buildCell(target, exact) {
    if (!validCell(target)) return null;
    const cell = roundCell(target);
    if (exact) return cell;
    const [dx, dy, dz] = placement[target.face] ?? placement.top;
    return { x: cell.x + dx, y: cell.y + dy, z: cell.z + dz };
  }

  buildValid(cell, id, provisional = true) {
    if (!cell || cell.z < 1 || cell.z >= HEIGHT || this.world.getBlock(cell.x, cell.y, cell.z) !== 'air') return false;
    const amount = this.liquids.get(cell.x, cell.y, cell.z)?.amount;
    if (amount && !['channel', 'pipe', 'tank'].includes(id)) return false;
    if (BLOCKS[this.world.getBlock(cell.x, cell.y, cell.z - 1)]?.solid) return true;
    const lateral = lateralSupport.has(id);
    if (lateral) {
      if (cardinal.slice(1).some(([dx, dy]) => BLOCKS[this.world.getBlock(cell.x + dx, cell.y + dy, cell.z)]?.solid)) return true;
    }
    return provisional && this.jobs.active().some(job => {
      if (job.type !== 'build' || !BLOCKS[job.data.block]?.solid) return false;
      const spacing = Math.abs(job.target.x - cell.x) + Math.abs(job.target.y - cell.y);
      return (spacing === 0 && job.target.z === cell.z - 1) || (lateral && spacing === 1 && job.target.z === cell.z);
    });
  }

  shelterSite(site, facing = 'south') {
    const plan = shelterPlan(site, facing);
    const fail = reason => ({ ok: false, reason, plan });
    if (this.mode !== 'survival' || !this.technology.has(BUILDINGS.roof.tech)) return fail('Investiga Carpintería para construir refugios.');
    if (!plan.length) return fail('Señala suelo para colocar el refugio.');
    if (this.stores.some(store => this.overlaps({ ...site, width: 3, height: 3 }, store))) return fail('El refugio se superpone a un almacén.');
    const planned = new Set(this.jobs.active().filter(job => job.type === 'build').map(job => locator(job.target)));
    for (let dy = 0; dy < 3; dy++) {
      for (let dx = 0; dx < 3; dx++) {
        const { x, y, z } = { x: site.x + dx, y: site.y + dy, z: site.z };
        if (!this.world.visibility(x, y) || !this.navigator.passable({ x, y, z })) {
          return fail('Se requieren 3 × 3 casillas planas, secas y exploradas.');
        }
        for (let height = z; height <= z + 2; height++) {
          if (this.world.getBlock(x, y, height) !== 'air' || this.liquids.get(x, y, height)?.amount || planned.has(locator({ x, y, z: height }))) {
            return fail('Hay bloques, líquidos o planos en el espacio del refugio.');
          }
        }
      }
    }
    const door = plan.find(tile => tile.building === 'door');
    const outside = { x: door.x + (door.x - site.x - 1), y: door.y + (door.y - site.y - 1) };
    const outsideUsable = [0, -1].some(dz => this.navigator.canStep(door, { ...outside, z: site.z + dz }));
    if (!outsideUsable) return fail('Gira la puerta hacia un terreno transitable.');
    return { ok: true, plan };
  }

  planShelter(site, facing) {
    const result = this.shelterSite(site, facing);
    if (!result.ok) return result;
    for (const { building, ...cell } of result.plan) {
      const job = this.designate('build', cell, { building, exact: true });
      job.data.shelter = true;
    }
    return { ok: true, message: 'Refugio designado · ' + result.plan.length + ' planos' };
  }

  addUnique(type, target, data) {
    const current = [...this.jobs.jobs.values()].find(job => live(job) && job.type === type && sameCell(job.target, target));
    return current ?? this.jobs.add(type, target, data);
  }

  designate(kind, target, options = {}) {
    if (this.mode !== 'survival' || !validCell(target)) return null;
    const cell = roundCell(target);
    const assigned = Array.isArray(options.assigned) ? options.assigned : undefined;
    const priority = priorityOf(options.priority);
    if (kind === 'cancel') {
      const job = this.jobs.get(target.id) ?? [...this.jobs.jobs.values()].find(candidate => live(candidate) && sameCell(candidate.target, cell));
      return job ? this.cancelJob(job.id) : null;
    }
    if (kind === 'pen') return this.addPen(this.buildCell(target, options.exact), options.width, options.height);
    if (kind === 'build' || kind === 'farm' || kind === 'stockpile') {
      const id = (kind === 'build' ? options.building ?? options.block : kind) ?? 'wall';
      const spec = BUILDINGS[id] ?? (STATIONS[id] && { ...STATIONS[id], station: id });
      if (!spec || (spec.tech && !this.technology.has(spec.tech))) return null;
      const site = this.buildCell(target, options.exact);
      if (id === 'stockpile') return this.addStockpile(site, options.width, options.height);
      if (!this.buildValid(site, spec.block)) return null;
      return this.addUnique('build', site, {
        label: spec.label, block: spec.block, buildingId: id, station: spec.station, orientation: options.orientation,
        ...(id === 'farm' && Object.hasOwn(CROPS, options.crop) ? { crop: options.crop } : {}),
        cost: spec.cost ?? {}, delivered: {}, duration: spec.duration ?? (spec.station ? 5 : 2.8),
        assigned, priority,
      });
    }
    if (kind === 'water') {
      if (this.liquids.get(cell.x, cell.y, cell.z)?.kind !== 'water') return null;
      return this.addUnique('water', cell, { label: 'Recoger agua', duration: 1.8, assigned, priority });
    }
    if (kind === 'mine' || kind === 'gather' || kind === 'dig') {
      const block = this.world.getBlock(cell.x, cell.y, cell.z);
      const spec = BLOCKS[block];
      if (!spec?.drop || block === 'bedrock' || block === 'air') return null;
      return this.addUnique('extract', cell, {
        label: spec.label, block, duration: Math.max(0.9, spec.hardness ?? 2),
        assigned, priority,
      });
    }
    return null;
  }

  designateArea(kind, first, last, options = {}) {
    if (!validCell(first) || !validCell(last)) return 0;
    const a = roundCell(first);
    const b = roundCell(last);
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const width = Math.min(14, Math.abs(a.x - b.x) + 1);
    const height = Math.min(14, Math.abs(a.y - b.y) + 1);
    if (kind === 'pen') {
      return this.addPen({ x, y, z: a.z + (options.exact ? 0 : 1) }, width, height) ? 1 : 0;
    }
    if (kind === 'stockpile' || options.building === 'stockpile') {
      return this.addStockpile({ x, y, z: a.z + (options.exact ? 0 : 1) }, width, height) ? 1 : 0;
    }
    let count = 0;
    for (let dy = 0; dy < height; dy++) {
      for (let dx = 0; dx < width; dx++) {
        const cell = { x: x + dx, y: y + dy, z: a.z, face: 'top' };
        if (this.designate(kind, cell, options)) count++;
      }
    }
    return count;
  }

  addStockpile(site, width = 1, height = 1) {
    if (this.mode !== 'survival' || !site) return null;
    const store = makeStore(this.id('almacen'), site, {
      name: 'Zona de almacenamiento', width: Math.max(1, Math.min(14, Math.floor(width))),
      height: Math.max(1, Math.min(14, Math.floor(height))),
    });
    if (!this.storeDestinations(store).length || this.stores.some(other => this.overlaps(other, store))) return null;
    this.stores.push(store);
    this.note('Nueva zona de almacenamiento.');
    return store;
  }

  overlaps(a, b) {
    return a.z === b.z && a.x < b.x + b.width && a.x + a.width > b.x
      && a.y < b.y + b.height && a.y + a.height > b.y;
  }

  command(ids, target, { append = false, kind = 'context' } = {}) {
    if (!Array.isArray(ids)) return 0;
    if (!validCell(target)) {
      if (['eat', 'drink', 'rest'].includes(kind)) target = this.getActor(ids[0])?.cell;
      if (!validCell(target)) return 0;
    }
    let selection = ids.map(id => this.getActor(id)).filter(unit => unit?.health > 0);
    if (!selection.length) return 0;
    const cell = roundCell(target);
    const animal = target.actor ?? this.creatures.find(mob => mob.id === target.id);
    const block = this.world.getBlock(cell.x, cell.y, cell.z);
    if (kind === 'context') {
      if (animal && animal.kind !== 'settler') {
        if (Object.hasOwn(HUSBANDRY, animal.kind)) kind = animal.domesticated ? 'animal-product' : 'tame';
        else kind = animal.kind === 'fish' ? 'fish' : animal.kind === 'dragonfly' || animal.kind === 'spirit' ? 'observe'
          : animal.kind === 'bee' ? 'tend' : 'hunt';
      } else if (target.kind === 'drop') kind = 'haul';
      else if (target.kind === 'liquid' && this.liquids.get(cell.x, cell.y, cell.z)?.kind === 'water') kind = 'water';
      else if (target.kind === 'block' && BLOCKS[block]?.drop && !['grass', 'dirt', 'sand', 'road', 'floor'].includes(block)) kind = 'gather';
      else kind = 'move';
    }

    const moving = ['move', 'patrol'].includes(kind);
    if (!moving) selection = selection.filter(unit => unit.kind === 'settler');
    if (!selection.length) return 0;
    const assigned = selection.map(unit => unit.id);
    const accepted = tutorial => {
      this.tutorials.record(tutorial);
      return selection.length;
    };
    if (!append) this.cancelOrders(assigned);
    if (kind === 'tame' || kind === 'animal-product') {
      const job = kind === 'tame' ? this.tame(animal?.id, { assigned }) : this.animalProduct(animal?.id, assigned);
      if (!job) return 0;
      for (const unit of selection) unit.orders.push({ jobId: job.id });
      return accepted(kind === 'tame' ? 'husbandry' : 'animal-products');
    }
    if (kind === 'hunt' && animal?.domesticated) return 0;
    if (['mine', 'gather', 'water', 'dig'].includes(kind)) {
      const job = this.designate(kind, target, { assigned, priority: 4 });
      if (!job) return 0;
      for (const unit of selection) unit.orders.push({ jobId: job.id });
      return accepted(kind === 'water' ? 'water' : 'gather');
    }
    if (kind === 'haul') {
      const drop = this.drops.find(entry => entry.id === target.id);
      if (!drop) return 0;
      const job = this.addUnique('haul', cell, { dropId: drop.id, assigned, priority: 4, label: 'Recoger ' + ITEMS[drop.item].label });
      if (job) for (const unit of selection) unit.orders.push({ jobId: job.id });
      return job ? accepted('pickup') : 0;
    }
    if (['hunt', 'observe', 'tend', 'fish', 'defend'].includes(kind) && animal?.kind !== 'settler' && animal) {
      for (const unit of selection) unit.orders.push({ type: kind, target: cell, targetId: animal.id });
      return accepted(kind === 'defend' ? 'guard' : 'wildlife');
    }
    if (kind === 'defend') {
      for (const unit of selection) {
        unit.profession = 'guard';
        unit.orders.push({ type: 'move', target: this.moveDestination(target) });
      }
      return accepted('guard');
    }
    if (['eat', 'drink', 'rest'].includes(kind)) {
      for (const unit of selection) unit.orders.push({ type: kind });
      return accepted('needs');
    }
    const destination = this.moveDestination(target);
    const offsets = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1]];
    selection.forEach((unit, index) => {
      const [dx, dy] = offsets[index % offsets.length];
      const spaced = { ...destination, x: destination.x + dx, y: destination.y + dy };
      unit.orders.push({ type: kind === 'patrol' ? 'patrol' : 'move', origin: { ...unit.cell },
        target: this.navigator.passable(spaced) ? spaced : destination });
    });
    return accepted(kind === 'patrol' ? 'guard' : 'explore');
  }

  moveDestination(target) {
    const cell = roundCell(target);
    if (target.kind === 'block') return { ...cell, z: cell.z + 1 };
    return cell;
  }

  cancelOrders(ids) {
    const selected = new Set(ids);
    for (const job of this.jobs.active()) {
      const assigned = job.data.assigned;
      if (!assigned?.some(id => selected.has(id))) continue;
      job.data.assigned = assigned.filter(id => !selected.has(id));
      if (!job.data.assigned.length) this.cancelJob(job.id);
    }
    for (const id of ids) {
      const actor = this.getActor(id);
      if (!actor) continue;
      actor.orders.length = 0;
      this.workers.release(actor);
    }
  }

  cancelJob(id) {
    const job = this.jobs.get(id);
    if (!live(job)) return false;
    this.workers.cancel(job);
    job.data.finishedAt = this.elapsed;
    this.jobs.cancel(id);
    return true;
  }

  queueCraft(recipeId, count = 1, { manual = false, stationId, automatic = false } = {}) {
    const recipe = RECIPES[recipeId];
    if (!recipe || this.mode !== 'survival' || (recipe.tech && !this.technology.has(recipe.tech))) return 0;
    const stations = this.stations.filter(candidate => candidate.kind === recipe.station && (!stationId || candidate.id === stationId));
    if (!stations.length) return 0;
    const quantity = Math.max(1, Math.min(24, Math.floor(Number(count) || 1)));
    const load = station => [...this.jobs.jobs.values()].filter(job => live(job) && job.data.stationId === station.id).length;
    let added = 0;
    for (let index = 0; index < quantity; index++) {
      const station = stations.sort((a, b) => load(a) - load(b))[0];
      const job = this.jobs.add('craft', roundCell(station), {
        recipeId, stationId: station.id, manual, automatic, cost: { ...recipe.inputs },
        label: recipe.label, duration: recipe.duration, priority: 3,
      });
      if (job) added++;
    }
    if (added && !automatic) this.note('Fabricación en cola · ' + recipe.label + ' × ' + added + '.');
    return added;
  }

  setRule(recipeId, min) {
    if (!RECIPES[recipeId] || !Number.isFinite(Number(min))) return false;
    const amount = Math.max(0, Math.min(120, Math.floor(Number(min))));
    if (amount) this.rules[recipeId] = amount;
    else delete this.rules[recipeId];
    return true;
  }

  research(techId) {
    if (!canResearch(techId, this.technology) || [...this.jobs.jobs.values()].some(job => live(job) && job.data.techId === techId)) return null;
    const station = this.stations.find(candidate => candidate.kind === 'research');
    if (!station) return null;
    const tech = TECH[techId];
    return this.jobs.add('research', roundCell(station), {
      techId, stationId: station.id, cost: { ...tech.cost }, label: tech.label,
      duration: tech.duration ?? 6, priority: 3,
    });
  }

  stationAction(id, action, value) {
    const station = this.station(id);
    if (!station || this.mode !== 'survival') return { ok: false, reason: 'Estación no disponible' };
    return this.workers.stationAction(station, action, value);
  }

  transfer(item, amount, actorId) {
    const actor = this.getActor(actorId);
    const quantity = Math.min(99, Math.floor(Number(amount)));
    if (!actor || actor.health <= 0 || !ITEMS[item] || !Number.isInteger(quantity) || quantity < 1) return null;
    return this.jobs.add('transfer', { ...actor.cell }, {
      label: 'Entregar ' + ITEMS[item].label + ' a ' + actor.name,
      recipientId: actor.id, cost: { [item]: quantity }, priority: 4,
    });
  }

  checkSite(job) {
    if (job.type === 'build' && !this.buildValid(job.target, job.data.block, false)) {
      const { x, y, z } = job.target;
      if (this.world.getBlock(x, y, z) !== 'air') this.cancelJob(job.id);
      job.data.status = 'Esperando apoyo o hueco libre';
      return false;
    }
    if (job.type === 'build' && !this.clearConstructionSite(job.target)) {
      job.data.status = 'Esperando que se despeje el plano';
      return false;
    }
    if (job.type === 'extract' && this.world.getBlock(job.target.x, job.target.y, job.target.z) !== job.data.block) {
      this.cancelJob(job.id);
      return false;
    }
    if (job.type === 'repair' && !this.network.status(job.target)) {
      this.cancelJob(job.id);
      return false;
    }
    if (['tame', 'animal-product'].includes(job.type) && !this.animal(job.data.animalId)) {
      this.cancelJob(job.id);
      return false;
    }
    if (job.type === 'research' && (!this.station(job.data.stationId) || !canResearch(job.data.techId, this.technology))) {
      this.cancelJob(job.id);
      return false;
    }
    if (cropJobs.has(job.type)) {
      const farm = this.station(job.data.stationId);
      const state = farm?.kind === 'farm' && this.farmState(farm);
      const allowed = state && (job.data.crop ?? 'grain') === state.crop.id
        && (job.type === 'sow' ? state.canSow : job.type === 'harvest' ? state.ready : state.needsWater);
      if (!allowed) {
        this.cancelJob(job.id);
        return false;
      }
    }
    return true;
  }

  clearConstructionSite(site) {
    if (!BLOCKS[this.world.getBlock(site.x,site.y,site.z)]?.solid) {
      const actors = this.commandableUnits.filter(actor => actor.health > 0);
      const blockers = actors.filter(({cell}) => cell.x === site.x && cell.y === site.y
        && (cell.z === site.z || cell.z + 1 === site.z));
      if (!blockers.length) return true;
      const planned = new Set(this.jobs.active().filter(job => job.type === 'build').map(job => locator(job.target)));
      for (const actor of blockers) {
        if (actor.work || actor.orders.length) continue;
        const exits = this.approach(actor.cell,true).filter(cell => this.navigator.canStep(actor.cell,cell)
          && !actors.some(other => sameCell(cell,other.cell)));
        const target = exits.find(cell => !planned.has(locator(cell))) ?? exits[0];
        if (target) actor.orders.unshift({ type: 'move', target });
      }
    }
    return false;
  }

  finishWork(job) {
    const target = job.target;
    const { x, y, z } = target;
    if (job.type === 'build') {
      if (!this.changeBlock(x, y, z, job.data.block, job.data.orientation)) return null;
      const kind = job.data.station || (STATIONS[job.data.buildingId] && job.data.buildingId);
      if (kind) {
        const farmOptions = kind === 'farm' && job.data.crop ? { crop: job.data.crop } : {};
        this.stations.push(makeStation(this.id('estacion'), kind, target, farmOptions));
      }
      if (job.data.buildingId === 'chest') {
        const chest = makeStore(this.id('almacen'), target, { name: 'Cofre',
          inventory: { slots: 20, maxWeight: 140 } });
        chest.block = 'chest';
        this.stores.push(chest);
      }
      job.data.delivered = {};
      this.achievement('build');
      this.note('Construcción terminada · ' + job.data.label + '.');
    }
    if (job.type === 'repair') {
      if (!this.network.repair(target)) {
        this.cancelJob(job.id);
        return null;
      }
      job.data.delivered = {};
      this.note('Mantenimiento completado · ' + job.data.label + '.');
    }
    if (job.type === 'tame') {
      const animal = this.animal(job.data.animalId);
      const result = this.husbandry.feed(animal, job.data.food, this.elapsed);
      if (!result.ok) {
        this.note(result.reason, 'warning');
        this.cancelJob(job.id);
        return null;
      }
      job.data.delivered = {};
      const trust = result.trust + '/' + result.required;
      if (result.becameDomestic) this.tutorials.record('domestic');
      this.note(result.becameDomestic ? animal.name + ' ya forma parte de la colonia.'
        : 'Alimento entregado a ' + animal.name + ' · confianza ' + trust + '.', 'success');
    }
    if (job.type === 'animal-product') {
      const animal = this.animal(job.data.animalId);
      const product = this.husbandry.harvest(animal, this.elapsed);
      if (!product) {
        this.cancelJob(job.id);
        return null;
      }
      return { [product.item]: product.amount };
    }
    if (job.type === 'extract') {
      if (!this.changeBlock(x, y, z, 'air')) return null;
      const drop = BLOCKS[job.data.block].drop;
      return drop ? { [drop.item]: drop.amount } : {};
    }
    if (job.type === 'water') {
      if ((this.liquids.get(x, y, z)?.amount ?? 0) < 4) return {};
      this.liquids.drain(x, y, z, 4);
      return { water: 1 };
    }
    if (job.type === 'research') {
      this.technology.add(job.data.techId);
      job.data.delivered = {};
      this.achievement('research');
      this.note('Nuevo conocimiento · ' + TECH[job.data.techId].label + '.', 'success');
    }
    if (cropJobs.has(job.type)) {
      const farm = this.station(job.data.stationId);
      if (!farm) return null;
      if (job.type === 'sow') {
        farm.planted = true;
        farm.growth = 0;
      } else if (job.type === 'irrigate') {
        farm.watered = 1;
      } else {
        farm.planted = false;
        farm.growth = 0;
        this.achievement('harvest');
        return cropYield(farm);
      }
      job.data.delivered = {};
    }
    return {};
  }

  farm(dt) {
    for (const farm of this.stations) {
      if (farm.kind !== 'farm') continue;
      const { crop, canSow, needsWater, ready } = growCrop(farm, this.world.column(farm.x, farm.y), this.clock.day, dt);
      const config = { stationId: farm.id, crop: crop.id, duration: 2, priority: 3 };
      const cell = roundCell(farm);
      if (canSow && this.ledger.count(crop.seed) > 0) this.addUnique('sow', cell, {
        ...config, label: 'Sembrar · ' + crop.label, cost: { [crop.seed]: 1 },
      });
      if (needsWater && this.ledger.count('water') > 0) this.addUnique('irrigate', cell, {
        ...config, label: 'Regar · ' + crop.label, cost: { water: 1 },
      });
      if (ready) this.addUnique('harvest', cell, { ...config, label: 'Cosechar · ' + crop.label });
    }
  }

  farmState(farm) {
    return cropStatus(farm, this.world.column(farm.x, farm.y), this.clock.day);
  }

  setCrop(id, crop) {
    const farm = this.station(id);
    if (this.mode !== 'survival' || farm?.kind !== 'farm' || !Object.hasOwn(CROPS, crop) || farm.planted) return false;
    if ((farm.crop ?? 'grain') === crop) return true;
    for (const job of this.jobs.active()) {
      if (job.type === 'sow' && job.data.stationId === id) this.cancelJob(job.id);
    }
    farm.crop = crop;
    return true;
  }

  queueHauls() {
    for (const station of this.stations) {
      if (station.output.entries().length) this.addUnique('output', roundCell(station), {
        label: 'Retirar producción', stationId: station.id, priority: 3,
      });
    }
    for (const drop of this.drops.slice(0, 20)) {
      if (!this.stores.some(store => this.storeAccepts(store, drop.item) && store.inventory.canAdd(drop.item, 1))) continue;
      this.addUnique('haul', roundCell(drop), { label: 'Transportar recurso', dropId: drop.id, priority: 2 });
    }
  }

  nearbyWater(cell, radius = 14) {
    for (let ring = 0; ring <= radius; ring++) {
      for (let dx = -ring; dx <= ring; dx++) {
        const dy = ring - Math.abs(dx);
        for (const delta of dy ? [dy, -dy] : [dy]) {
          const x = cell.x + dx;
          const y = cell.y + delta;
          const surface = this.world.surface(x, y);
          const level = this.world.column(x, y).waterline ?? surface;
          for (const z of new Set([surface, surface + 1, level, level - 1])) {
            const liquid = this.liquids.get(x, y, z);
            if (liquid?.kind === 'water' && liquid.amount >= 8) return { x, y, z };
          }
        }
      }
    }
    return null;
  }

  balanceSupplies() {
    const food = ['meal', 'rations', 'berries', 'grain', 'turnip', 'beans', 'raw_meat', 'fish']
      .reduce((n, id) => n + this.ledger.count(id), 0);
    const water = this.ledger.count('water') + this.ledger.count('clean_water');
    const living = this.units.filter(unit => unit.health > 0).length;
    this.alerts = [];
    if (!living) this.alerts.push('El campamento quedó vacío. Puedes iniciar otra colonia o cargar una partida.');
    if (living && food < living) this.alerts.push('Quedan pocos alimentos para la colonia.');
    if (living && water < living + 1) {
      this.alerts.push('Quedan pocas raciones de agua.');
      if (![...this.jobs.jobs.values()].some(job => live(job) && job.type === 'water')) {
        const origin = this.stores[0] ?? this.units[0]?.cell;
        if (origin) {
          const waterCell = this.nearbyWater(origin);
          if (waterCell) this.designate('water', waterCell, { priority: 4 });
        }
      }
    }
    for (const unit of this.units) {
      if (unit.health > 0 && (unit.needs.food < 17 || unit.needs.water < 17)) this.alerts.push(unit.name + ' necesita suministros.');
    }
  }

  feed(actor, type, item) {
    const stat = type === 'drink' ? 'water' : 'food';
    const amount = type === 'drink' ? (item === 'clean_water' ? 58 : 46) : (['meal', 'rations'].includes(item) ? 54 : 36);
    actor.needs[stat] = Math.min(100, actor.needs[stat] + amount);
    actor.needs.morale = Math.min(100, actor.needs.morale + (amount >= 50 ? 3 : 1));
  }

  equipTool(actor, idOrKind, exact = false) {
    const held = equipmentRecord(actor.equipment.hands);
    const matches = id => id === idOrKind || (!exact && (ITEMS[id]?.tool === idOrKind || id.endsWith('_' + idOrKind)));
    if (held?.id && matches(held.id) && held.durability > 0) {
      actor.equipment.hands = held;
      return held;
    }
    const id = actor.inventory.entries().find(([item]) => matches(item))?.[0];
    if (!id) return null;
    const data = actor.inventory.takeWithData?.(id) ?? (actor.inventory.take(id, 1) ? { id } : null);
    if (!data) return null;
    if (held?.id && held.durability > 0) {
      if (!actor.inventory.add(held.id, 1, held)) this.addDrop(held.id, 1, actor.cell, held);
    }
    actor.equipment.hands = { id, durability: data.durability ?? ITEMS[id].durability ?? 36, quality: data.quality ?? 50 };
    return actor.equipment.hands;
  }

  equip(actorId, itemId) {
    const actor = this.getActor(actorId);
    const spec = ITEMS[itemId];
    if (!actor || !spec?.slot || !Object.hasOwn(actor.equipment, spec.slot)) return false;
    if (spec.slot === 'hands') return Boolean(this.equipTool(actor, itemId, true));
    const oldGear = equipmentRecord(actor.equipment[spec.slot]);
    const item = actor.inventory.takeWithData(itemId);
    if (!item) return false;
    if (oldGear?.id && !actor.inventory.add(oldGear.id, 1, oldGear)) {
      actor.inventory.add(itemId, 1, item);
      return false;
    }
    actor.equipment[spec.slot] = item;
    return true;
  }

  unequip(actorId, slot) {
    const actor = this.getActor(actorId);
    const item = equipmentRecord(actor?.equipment[slot]);
    if (!item?.id || !actor.inventory.add(item.id, 1, item)) return false;
    actor.equipment[slot] = null;
    return true;
  }

  tend(actor, target) {
    if (Object.hasOwn(HUSBANDRY,target.kind)) {
      const assigned = [actor.id];
      const job = target.domesticated ? this.animalProduct(target.id,assigned) : this.tame(target.id,{assigned});
      if (job) actor.orders.unshift({jobId:job.id});
      return;
    }
    if (target.kind !== 'bee') return;
    if ((target.tendedAt ?? -100) + 72 > this.elapsed) {
      this.note(target.name + ' necesita tiempo antes de otra recolección.');
      return;
    }
    const item = 'honey';
    if (!item || !ITEMS[item]) return;
    target.tendedAt = this.elapsed;
    this.addDrop(item, 1, target.cell);
    this.note(actor.name + ' recogió ' + ITEMS[item].label.toLowerCase() + ' cerca de ' + target.name + '.');
  }

  addPen(site, width = 3, height = 3) {
    if (this.mode !== 'survival' || !site) return null;
    const pen = this.husbandry.createPen(site, width, height);
    if (pen) this.note('Corral designado · ' + pen.name + '.');
    return pen;
  }

  planPen(id) {
    const pen = this.husbandry.pen(id);
    if (!pen || this.mode !== 'survival' || !this.technology.has('farm')) return 0;
    const border = [];
    for (let dy = 0; dy < pen.height; dy++) {
      for (let dx = 0; dx < pen.width; dx++) {
        const xEdge = dx === 0 || dx === pen.width - 1;
        const yEdge = dy === 0 || dy === pen.height - 1;
        if (xEdge || yEdge) {
          const cell = { x: pen.x + dx, y: pen.y + dy, z: pen.z };
          border.push({ ...cell, gate: xEdge !== yEdge, block: this.world.getBlock(cell.x,cell.y,cell.z) });
        }
      }
    }
    const planned = this.jobs.active().filter(job => job.type === 'build');
    const door = border.find(tile => tile.gate && (tile.block === 'door'
      || planned.some(job => sameCell(job.target,tile) && job.data.block === 'door')))
      ?? border.find(tile => tile.gate && this.buildValid(tile,'door') && !planned.some(job => sameCell(job.target,tile)));
    if (!door) return 0;
    let count = 0;
    for (const tile of border) {
      if (tile.block !== 'air' || planned.some(job => sameCell(job.target,tile))) continue;
      if (this.designate('build',tile,{building:sameCell(tile,door) ? 'door' : 'fence',exact:true})) count++;
    }
    return count;
  }

  assignPen(animalId, penId) {
    return this.husbandry.assign(this.animal(animalId), penId || null);
  }

  tame(animalId, { assigned, food } = {}) {
    const animal = this.animal(animalId);
    const spec = animal && HUSBANDRY[animal.kind];
    if (this.mode !== 'survival' || !spec) return null;
    const allowed = food && spec.foods.includes(food);
    if (food && !allowed) return null;
    const item = allowed ? food : spec.foods.find(id => this.ledger.available(id) > 0);
    if (!item || this.ledger.available(item) <= 0) return null;
    if (this.jobs.active().some(job => job.type === 'tame' && job.data.animalId === animalId)) return null;
    return this.jobs.add('tame', { ...animal.cell }, {
      label: (animal.domesticated ? 'Alimentar a ' : 'Amansar a ') + animal.name,
      animalId, assigned, food: item, cost: { [item]: 1 }, duration: 1.15, priority: 4,
    });
  }

  animalProduct(animalId, assigned) {
    const animal = this.animal(animalId);
    if (!animal || !this.husbandry.status(animal, this.elapsed).ready) return null;
    if (this.jobs.active().some(job => job.type === 'animal-product' && job.data.animalId === animalId)) return null;
    return this.jobs.add('animal-product', { ...animal.cell }, {
      label: 'Cuidar a ' + animal.name, animalId, assigned, duration: 1.5, priority: 2,
    });
  }

  queueHusbandry() {
    for (const animal of this.creatures) {
      if (animal.health > 0 && animal.domesticated && animal.penId) this.animalProduct(animal.id);
    }
  }

  unload(item, amount, actorId) {
    const animal = this.getActor(actorId);
    const quantity = Math.min(99, Math.floor(Number(amount)), animal?.inventory.count(item) ?? 0);
    if (!isOwnedPack(animal) || !ITEMS[item] || !Number.isSafeInteger(quantity) || quantity < 1) return null;
    if (this.jobs.active().some(job => job.type === 'unload' && job.data.sourceId === actorId && job.data.item === item)) return null;
    return this.jobs.add('unload', { ...animal.cell }, {
      label: 'Descargar ' + ITEMS[item].label + ' de ' + animal.name,
      sourceId: actorId, item, remaining: quantity, priority: 4,
    });
  }

  orientMachine(cell, orientation) {
    return this.network.orient(roundCell(cell), orientation);
  }

  repairMachine(cell) {
    if (this.mode === 'creative') return this.network.repair(cell);
    const machine = this.network.status(cell);
    if (!machine || machine.condition >= 100) return null;
    const material = ['conveyor', 'waterwheel'].includes(machine.block) ? 'wood' : 'stone';
    return this.addUnique('repair', roundCell(cell), {
      label: 'Reparar ' + BLOCKS[machine.block].label.toLowerCase(),
      cost: { [material]: 1 }, delivered: {}, duration: 2, priority: 4,
    });
  }

  defeatCreature(target) {
    target.health = 0;
    this.ecology.defeat(target, {
      onDrop: (item, amount, cell, source, data) => this.addDrop(item, amount, cell, data),
      onEvent: event => this.note(typeof event === 'string' ? event : event.text ?? target.name + ' se retiró.'),
      onSound: event => this.hear(event),
    });
  }

  defeatSettler(actor) {
    if (actor.remembered) return;
    actor.remembered = true;
    this.workers.release(actor);
    for (const [item, amount] of actor.inventory.entries()) this.dropFrom(actor.inventory, item, amount, actor.cell);
    for (const [slot, gear] of Object.entries(actor.equipment)) {
      const item = equipmentRecord(gear);
      if (item?.id) this.addDrop(item.id, 1, actor.cell, item);
      actor.equipment[slot] = null;
    }
    actor.activity = 'dead';
    this.note(actor.name + ' ya no puede trabajar en la colonia.', 'warning');
  }

  powerAt(station) { return this.network.powerAt(station); }

  creativeAction(action, target, options = {}) {
    if (this.mode !== 'creative') return false;
    if (action === 'hour') {
      const hour = Number(options.hour ?? target?.hour);
      if (!Number.isFinite(hour)) return false;
      this.hours = Math.floor(this.hours / 24) * 24 + ((hour % 24) + 24) % 24;
      this.clock = clockAt(this.hours);
      return true;
    }
    if (!validCell(target)) return false;
    const cell = roundCell(target);
    const origin = this.buildCell(target, options.exact);
    if (action === 'creature') {
      return Boolean(this.ecology.spawn(options.species, {
        x: cell.x, y: cell.y, z: this.world.surface(cell.x, cell.y),
      }));
    }
    if (action === 'erase') {
      const mob = this.creatures.find(creature => creature.id === target.id);
      if (mob) {
        this.ecology.defeat(mob);
        return true;
      }
      this.liquids.removeSource?.(cell.x, cell.y, cell.z);
      const drained = this.liquids.drain(cell.x, cell.y, cell.z, CAPACITY);
      return Boolean(drained || this.changeBlock(cell.x, cell.y, cell.z, 'air'));
    }
    if (action === 'liquid') {
      const destination = target.kind === 'liquid' ? cell : origin;
      const wasSource = this.liquids.get(destination.x, destination.y, destination.z)?.source;
      const added = this.liquids.pour(destination.x, destination.y, destination.z, options.kind, CAPACITY, Boolean(options.source));
      return Boolean(added || (!wasSource && this.liquids.get(destination.x, destination.y, destination.z)?.source));
    }
    if (action === 'block') return this.changeBlock(origin.x, origin.y, origin.z, options.block, options.orientation);
    return false;
  }

  snapshot(uiPreferences = this.uiPreferences) {
    const ledger = this.ledger.snapshot();
    return {
      version: 1, seed: this.seed, mode: this.mode, speed: this.speed, nextId: this.nextId,
      elapsed: this.elapsed, hours: this.hours, world: this.world.snapshot(), liquids: this.liquids.snapshot(),
      ecology: this.ecology.snapshot(), husbandry: this.husbandry.snapshot(), network: this.network.snapshot(),
      tutorials: this.tutorials.snapshot(),
      units: this.units.map(snapshotActor),
      stores: this.stores.map(store => ({ ...store, inventory: store.inventory.snapshot() })),
      reservations: Array.isArray(ledger) ? ledger : ledger.reservations,
      stations: this.stations.map(station => ({
        ...stationSnapshot(station), jobId: station.jobId, growth: station.growth,
        watered: station.watered, planted: station.planted,
      })),
      jobs: this.jobs.snapshot(), drops: this.drops, rules: this.rules,
      technology: [...this.technology], completed: [...this.completed], events: this.events, uiPreferences,
    };
  }
}
