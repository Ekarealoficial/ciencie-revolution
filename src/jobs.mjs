const OPEN = new Set(['queued', 'active', 'manual']);
const UNIQUE_TARGET_TYPES = new Set(['mine', 'extract', 'build', 'farm', 'sow', 'harvest', 'fish', 'water', 'irrigate', 'stockpile', 'tend', 'repair']);
const JOB_PROFESSIONS = {
  mine: ['miner', 'gatherer', 'minero', 'recolector'],
  extract: ['miner', 'gatherer', 'minero', 'recolector'], water: ['gatherer', 'recolector'],
  build: ['builder', 'constructor'],
  farm: ['farmer', 'agricultor'], sow: ['farmer', 'agricultor'], harvest: ['farmer', 'agricultor'],
  haul: ['hauler', 'transportista'], deliver: ['hauler', 'transportista'], collect: ['hauler', 'transportista'],
  output: ['hauler', 'transportista'], transfer: ['hauler', 'transportista'], irrigate: ['farmer', 'agricultor'],
  craft: ['crafter', 'artisan', 'artesano', 'cocinero', 'cook'],
  research: ['researcher', 'investigador'], hunt: ['hunter', 'cazador'], fish: ['hunter', 'fisher', 'pescador'],
  tend: ['herder', 'ganadero'], repair: ['mechanic', 'mecánico'],
};

const positionKey = (type, { x, y, z }) => `${type}/${x}/${y}/${z}`;
const clampPriority = (value, fallback = 3) => Number.isFinite(value) ? Math.round(Math.min(5, Math.max(1, value))) : fallback;
const isPosition = point => point && Number.isSafeInteger(point.x) && Number.isSafeInteger(point.y) && Number.isSafeInteger(point.z);

function preference(actor, job) {
  if (!actor) return 1;
  const configured = actor.workPriorities?.[job.type];
  if (Number.isFinite(configured)) return configured;
  return (JOB_PROFESSIONS[job.type] ?? []).includes(actor.profession) ? 2 : 1;
}

function distance(point, target) {
  if (!point) return 0;
  return Math.abs(point.x - target.x) + Math.abs(point.y - target.y) + Math.abs(point.z - target.z);
}

export class JobBoard {
  jobs = new Map();
  #byTarget = new Map();
  #nextId = 1;

  constructor(snapshot = null) {
    for (const entry of Array.isArray(snapshot) ? snapshot : (snapshot?.jobs ?? [])) {
      if (!entry || typeof entry.id !== 'string' || typeof entry.type !== 'string' || !isPosition(entry.target)) continue;
      const job = {
        id: entry.id,
        type: entry.type,
        target: { ...entry.target },
        data: structuredClone(entry.data ?? {}),
        priority: clampPriority(entry.priority),
        state: entry.state === 'done' || entry.state === 'canceled' || OPEN.has(entry.state) ? entry.state : 'queued',
        owner: entry.owner ?? null,
        progress: Number.isFinite(entry.progress) ? Math.min(1, Math.max(0, entry.progress)) : 0,
      };
      this.jobs.set(job.id, job);
      this.#index(job);
      const serial = Number(job.id.slice(1));
      if (Number.isSafeInteger(serial)) this.#nextId = Math.max(this.#nextId, serial + 1);
    }
    if (Number.isSafeInteger(snapshot?.nextId)) this.#nextId = Math.max(this.#nextId, snapshot.nextId);
  }

  #index(job) {
    if (OPEN.has(job.state) && UNIQUE_TARGET_TYPES.has(job.type)) this.#byTarget.set(positionKey(job.type, job.target), job.id);
  }

  findOpen(type, target) {
    if (!isPosition(target)) return null;
    const key = positionKey(type, target);
    const indexed = this.jobs.get(this.#byTarget.get(key));
    if (indexed && OPEN.has(indexed.state)) return indexed;
    if (UNIQUE_TARGET_TYPES.has(type)) return null;
    for (const job of this.jobs.values()) {
      if (job.type === type && OPEN.has(job.state) && positionKey(type, job.target) === key) return job;
    }
    return null;
  }

  add(type, target, data = {}) {
    if (typeof type !== 'string' || !type || !isPosition(target)) return null;
    if (UNIQUE_TARGET_TYPES.has(type) && this.findOpen(type, target)) return null;
    const { x, y, z } = target;
    let id;
    do { id = `j${this.#nextId++}`; } while (this.jobs.has(id));
    const job = {
      id, type, target: { x, y, z }, data: { ...(data ?? {}) }, priority: clampPriority(data?.priority),
      state: 'queued', owner: null, progress: 0,
    };
    this.jobs.set(id, job);
    this.#index(job);
    return job;
  }

  get(id) { return this.jobs.get(id) ?? null; }

  active() { return [...this.jobs.values()].filter(job => OPEN.has(job.state)); }

  ordered(actor = null) {
    const point = actor?.cell ?? (isPosition(actor) ? actor : null);
    return this.active().filter(job => job.state === 'queued' && preference(actor, job) > 0).sort((a, b) =>
      b.priority - a.priority || preference(actor, b) - preference(actor, a) || distance(point, a.target) - distance(point, b.target));
  }

  setPriority(id, priority) {
    const job = this.get(id);
    if (!job || !OPEN.has(job.state) || !Number.isFinite(priority)) return false;
    job.priority = clampPriority(priority);
    return true;
  }

  claim(id, actorId) {
    const job = this.get(id);
    if (!job || job.state !== 'queued' || actorId === null || actorId === undefined || actorId === '') return false;
    job.state = 'active';
    job.owner = actorId;
    return true;
  }

  unclaim(id, actorId) {
    const job = this.get(id);
    if (!job || job.state !== 'active' || job.owner !== actorId) return false;
    job.state = 'queued';
    job.owner = null;
    return true;
  }

  #close(id, state) {
    const job = this.get(id);
    if (!job || !OPEN.has(job.state)) return false;
    job.state = state;
    job.owner = null;
    const key = positionKey(job.type, job.target);
    if (this.#byTarget.get(key) === id) this.#byTarget.delete(key);
    return true;
  }

  complete(id) {
    if (!this.#close(id, 'done')) return false;
    this.get(id).progress = 1;
    return true;
  }

  cancel(id) { return this.#close(id, 'canceled'); }

  prune(retain = 128) {
    const closed = [...this.jobs.values()].filter(job => !OPEN.has(job.state));
    const removals = Math.max(0, closed.length - retain);
    for (let index = 0; index < removals; index++) this.jobs.delete(closed[index].id);
    return removals;
  }

  snapshot() { return { nextId: this.#nextId, jobs: structuredClone([...this.jobs.values()]) }; }
}
