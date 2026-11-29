import { BLOCKS } from './catalog.mjs';
import { CARDINALS } from './navigation.mjs';
import { HEIGHT } from './terrain.mjs';

function care(foods, meals, product, interval = 0) {
  return Object.freeze({ foods: Object.freeze(foods), meals, product, interval });
}

export const HUSBANDRY = Object.freeze({
  sheep: care(['grain', 'seeds', 'berries'], 2, 'wool', 72),
  cow: care(['grain', 'berries'], 3, 'milk', 84),
  chicken: care(['seeds', 'grain'], 2, 'egg', 58),
  donkey: care(['grain', 'berries'], 3, null),
  llama: care(['grain', 'berries'], 3, 'wool', 102),
});

const NO_FOOD = Object.freeze([]);
const MAX_PEN_SIZE = 14;
const FOOD_PER_MEAL = 22;

function definitionOf(creature) {
  return creature?.health > 0 && Object.hasOwn(HUSBANDRY, creature.kind) ? HUSBANDRY[creature.kind] : null;
}

function trustOf(creature, care) {
  if (!care) return 0;
  if (creature.domesticated) return care.meals;
  const trust = Number.isFinite(creature.trust) ? Math.floor(creature.trust) : 0;
  return Math.max(0, Math.min(care.meals, trust));
}

function makePen({ id, x, y, z, width, height, name }) {
  if (typeof id !== 'string' || !id || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)
    || !Number.isInteger(z) || z < 1 || z + 1 >= HEIGHT
    || !Number.isInteger(width) || width < 3 || width > MAX_PEN_SIZE
    || !Number.isInteger(height) || height < 3 || height > MAX_PEN_SIZE
    || !Number.isSafeInteger(x + width) || !Number.isSafeInteger(y + height)) return null;
  const label = typeof name === 'string' ? name.trim().slice(0, 60) : '';
  return Object.freeze({ id, x, y, z, width, height, name: label || 'Corral' });
}

function overlaps(first, second) {
  return first.z === second.z
    && first.x < second.x + second.width && first.x + first.width > second.x
    && first.y < second.y + second.height && first.y + first.height > second.y;
}

export function insidePen(pen, cell) {
  return cell?.z === pen.z && cell.x > pen.x && cell.x < pen.x + pen.width - 1
    && cell.y > pen.y && cell.y < pen.y + pen.height - 1;
}

function offset(cell, dx, dy, dz = 0) {
  return { x: cell.x + dx, y: cell.y + dy, z: cell.z + dz };
}

function solid(world, { x, y, z }) {
  return z < 0 || z >= HEIGHT || BLOCKS[world.getBlock(x, y, z)]?.solid === true;
}

function standable(world, cell) {
  return cell.z >= 1 && solid(world, offset(cell, 0, 0, -1))
    && !solid(world, cell) && !solid(world, offset(cell, 0, 0, 1));
}

function usableExit(world, gate, dx, dy) {
  for (const dz of [0, -1, 1]) {
    const exit = offset(gate, -dx, -dy, dz);
    const lower = dz < 0 ? exit : gate;
    if (standable(world, exit) && (dz === 0 || !solid(world, offset(lower, 0, 0, 2)))) return true;
  }
  return false;
}

function invalidPen(pen, reason) {
  return { pen, valid: false, reason, gate: null, gates: [], entries: [], interior: [] };
}

function inspect(world, pen) {
  const { x, y, z, width, height } = pen;
  const gates = [];
  const entries = [];
  const interior = [];
  let doors = 0;
  let fences = 0;

  for (let dx = 0; dx < width; dx++) {
    for (let dy = 0; dy < height; dy++) {
      const cell = offset({ x, y, z }, dx, dy);
      if (insidePen(pen, cell)) {
        if (standable(world, cell)) interior.push(cell);
        continue;
      }

      const block = world.getBlock(cell.x, cell.y, z);
      if ((block !== 'fence' && block !== 'door') || !solid(world, offset(cell, 0, 0, -1))) {
        return invalidPen(pen, 'Completa el perímetro con cercas y una puerta.');
      }
      if (block === 'fence') {
        fences++;
        continue;
      }
      doors++;
      if (!standable(world, cell)) continue;
      for (const [inX, inY] of CARDINALS) {
        const entry = offset(cell, inX, inY);
        if (!insidePen(pen, entry) || !standable(world, entry) || !usableExit(world, cell, inX, inY)) continue;
        gates.push(cell);
        entries.push(entry);
      }
    }
  }

  if (!fences || !doors) return invalidPen(pen, 'El corral necesita cercas y una puerta.');
  if (!gates.length) return invalidPen(pen, 'Deja paso libre a ambos lados de una puerta.');
  return { pen, valid: true, reason: null, gate: gates[0], gates, entries, interior };
}

function interruptRoutine(creature) {
  if (creature.handled) return;
  creature.path.length = 0;
  creature.destination = null;
  creature.think = 0;
}

export class Husbandry {
  constructor(world, snapshot = null) {
    this.world = world;
    this.pens = [];
    this.layouts = new WeakMap();
    this.nextId = Number.isSafeInteger(snapshot?.nextId) && snapshot.nextId > 0 ? snapshot.nextId : 1;
    if (!Array.isArray(snapshot?.pens)) return;
    for (const data of snapshot.pens) {
      const pen = data && makePen(data);
      if (pen && !this.pen(pen.id) && !this.pens.some(other => overlaps(other, pen))) this.pens.push(pen);
    }
  }

  pen(id) { return this.pens.find(entry => entry.id === id) ?? null; }

  createPen(site, width, height, name) {
    if (!site) return null;
    let id = `corral-${this.nextId}`;
    while (this.pen(id)) id = `corral-${++this.nextId}`;
    const pen = makePen({ ...site, id, width, height, name: name ?? `Corral ${this.nextId}` });
    if (!pen || this.pens.some(other => overlaps(other, pen))) return null;
    this.nextId++;
    this.pens.push(pen);
    return pen;
  }

  updatePen(id, changes) {
    const index = this.pens.findIndex(pen => pen.id === id);
    if (index < 0) return null;
    const pen = makePen({ ...this.pens[index], ...changes, id });
    if (!pen || this.pens.some(other => other.id !== id && overlaps(other, pen))) return null;
    this.pens[index] = pen;
    return pen;
  }

  removePen(id, creatures = []) {
    const index = this.pens.findIndex(pen => pen.id === id);
    if (index < 0) return false;
    this.pens.splice(index, 1);
    for (const creature of creatures) {
      if (creature.penId !== id) continue;
      creature.penId = null;
      interruptRoutine(creature);
    }
    return true;
  }

  inspectPen(id) {
    const pen = this.pen(id);
    if (!pen) return invalidPen(null, 'El corral ya no existe.');
    const revision = this.world.revision;
    const saved = this.layouts.get(pen);
    if (revision !== undefined && saved?.revision === revision) return saved.layout;
    const layout = inspect(this.world, pen);
    this.layouts.set(pen, { revision, layout });
    return layout;
  }

  assign(creature, id = null) {
    if (!definitionOf(creature) || !creature.domesticated) return false;
    if (id !== null && !this.inspectPen(id).valid) return false;
    if (creature.penId === id) return true;
    creature.penId = id;
    if (id === null) creature.home = { ...creature.cell };
    interruptRoutine(creature);
    return true;
  }

  feed(creature, item, elapsed = 0) {
    const care = definitionOf(creature);
    const trust = trustOf(creature, care);
    const required = care?.meals ?? 0;
    const domesticated = Boolean(care && creature.domesticated);
    const reason = !care ? 'Este animal no puede domesticarse.'
      : !care.foods.includes(item) ? 'Ese alimento no sirve para este animal.'
        : !Number.isFinite(elapsed) ? 'La alimentación no se pudo registrar.' : null;
    if (reason) return { ok: false, reason, domesticated, becameDomestic: false, trust, required };

    creature.needs.food = Math.min(100, creature.needs.food + FOOD_PER_MEAL);
    creature.trust = Math.min(required, trust + 1);
    const becameDomestic = !domesticated && creature.trust >= required;
    if (becameDomestic) {
      creature.domesticated = true;
      creature.home = { ...creature.cell };
      interruptRoutine(creature);
    }
    return { ok: true, reason: null, domesticated: domesticated || becameDomestic, becameDomestic, trust: creature.trust, required };
  }

  status(creature, elapsed = 0) {
    const care = definitionOf(creature);
    const domesticated = Boolean(care && creature.domesticated);
    const pen = domesticated ? this.pen(creature.penId) : null;
    const layout = pen && this.inspectPen(pen.id);
    const penValid = Boolean(layout?.valid);
    const inPen = penValid && insidePen(pen, creature.cell);
    const product = care?.product ?? null;
    const readyAt = Math.max(creature?.productAt ?? 0, creature?.maturesAt ?? 0, (creature?.tendedAt ?? -72) + 72);
    const readyIn = product && Number.isFinite(elapsed) ? Math.max(0, readyAt - elapsed) : 0;
    let reason = null;
    if (!care) reason = 'Este animal no puede domesticarse.';
    else if (!domesticated) reason = 'Necesita alimento para ganar confianza.';
    else if (pen && !penValid) reason = layout.reason;
    else if (pen && !inPen) reason = 'El animal está fuera del corral.';
    else if (!product) reason = 'Este animal se usa para transportar carga.';
    else if (!Number.isFinite(elapsed)) reason = 'La recolección no se pudo registrar.';
    else if (elapsed < (creature.maturesAt ?? 0)) reason = 'La cría todavía está creciendo.';
    else if (creature.needs.food < 55) reason = 'El animal necesita alimento.';
    else if (creature.needs.rest < 40) reason = 'El animal necesita descansar.';
    else if (readyIn > 0) reason = 'El producto aún se está recuperando.';

    return {
      eligible: Boolean(care), domesticated, trust: trustOf(creature, care), required: care?.meals ?? 0,
      foods: care?.foods ?? NO_FOOD, penId: pen?.id ?? null, penName: pen?.name ?? null, penValid, inPen,
      product, ready: reason === null, readyIn, reason,
    };
  }

  harvest(creature, elapsed = 0) {
    const status = this.status(creature, elapsed);
    if (!status.ready) return null;
    creature.productAt = elapsed + HUSBANDRY[creature.kind].interval;
    return { item: status.product, amount: 1 };
  }

  snapshot() {
    return { nextId: this.nextId, pens: this.pens.map(pen => ({ ...pen })) };
  }
}
