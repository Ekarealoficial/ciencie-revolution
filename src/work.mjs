import { BLOCKS } from './catalog.mjs';
import { ITEMS } from './inventory.mjs';
import { attackActor, gainExperience, moveActor, recordActivity, workRate } from './actors.mjs';
import { RECIPES, STATIONS, applyStationAction, cancelProcess, startProcess, stepProcess } from './production.mjs';
import { distance, sameCell } from './scenario.mjs';

const provisions = {
  eat: ['rations', 'meal', 'berries', 'grain', 'turnip', 'beans', 'raw_meat', 'fish'],
  drink: ['clean_water', 'water'],
};
const labor = {
  extract: 'gatherer', water: 'gatherer', build: 'builder', haul: 'hauler', output: 'hauler',
  transfer: 'hauler', craft: 'crafter', research: 'crafter', sow: 'farmer', irrigate: 'farmer',
  harvest: 'farmer', tame: 'farmer', 'animal-product': 'farmer', unload: 'hauler', repair: 'builder',
};
const skillOf = { build: 'construction', research: 'research', sow: 'farming', irrigate: 'farming',
  harvest: 'farming', craft: 'crafting', water: 'hauling', tame: 'farming',
  'animal-product': 'farming', repair: 'construction' };
const actionOf = { pickaxe: 'mine', axe: 'chop', shovel: 'dig', build: 'build', research: 'craft',
  sow: 'sow', irrigate: 'drink', harvest: 'harvest', water: 'drink', craft: 'craft',
  tame: 'tend', 'animal-product': 'tend', repair: 'build' };
const stationAction = { campfire: 'cook', kitchen: 'cook', carpentry: 'saw', forge: 'forge', chemistry: 'mix', alchemy: 'mix' };
const qty = (object, item) => Number(object?.[item] ?? 0);
const workRemains = job => job && ['active', 'queued', 'manual'].includes(job.state);
const matches = (actor, job) => !job.data.assigned?.length || job.data.assigned.includes(actor.id);

export class Workers {
  constructor(game) {
    this.game = game;
  }

  release(actor, { retry = 0, reason = '' } = {}) {
    const { game } = this;
    const work = actor.work;
    if (work?.ticket) game.ledger.release(work.ticket);
    const job = game.jobs.get(work?.jobId);
    if (job && job.owner === actor.id && workRemains(job)) {
      game.ledger.release(job.id);
      if (reason) job.data.status = reason;
      if (retry) job.data.retryAt = game.elapsed + retry;
      for (const [item, count] of Object.entries(work.cargo ?? {})) {
        game.dropFrom(actor.inventory, item, count, actor.cell);
      }
      if (job.data.performed) {
        job.data.finishedAt = game.elapsed;
        game.jobs.complete(job.id);
      } else game.jobs.unclaim(job.id, actor.id);
    }
    actor.work = null;
    actor.path = [];
    actor.progress = null;
    if (actor.health > 0) actor.activity = 'idle';
  }

  takeJob(actor, job) {
    if (!job || !workRemains(job) || job.owner || !matches(actor, job)
      || (job.data.retryAt ?? 0) > this.game.elapsed) return false;
    if (job.type === 'build' && job.data.shelter && !this.game.buildValid(job.target, job.data.block, false)) {
      const { x, y, z } = job.target;
      if (this.game.world.getBlock(x, y, z) !== 'air') this.game.cancelJob(job.id);
      else job.data.status = 'Esperando un bloque de apoyo';
      return false;
    }
    if (job.type === 'craft') {
      const station = this.game.station(job.data.stationId);
      if (!station || (station.jobId && station.jobId !== job.id)) return false;
      const recipe = RECIPES[job.data.recipeId];
      if (!recipe) return false;
      if (!station.process) {
        const skill = Math.max(actor.skills[recipe.skill.id] ?? 0, actor.skills.crafting ?? 0);
        if (skill < recipe.skill.min) {
          job.data.status = 'Esperando un fabricante con experiencia';
          return false;
        }
        const missing = recipe.tools.find(id => !STATIONS[station.kind].tools.includes(id)
          && actor.equipment.hands?.id !== id && !actor.inventory.count(id));
        if (missing) {
          job.data.status = 'Esperando a alguien con ' + ITEMS[missing].label.toLowerCase();
          return false;
        }
      }
    }
    if (!this.game.jobs.claim(job.id, actor.id)) return false;
    actor.work = { jobId: job.id, stage: 'prepare', cargo: {} };
    job.data.status = '';
    return true;
  }

  start(actor, intent, data = {}) {
    actor.path = [];
    actor.work = { intent, ...data };
  }

  travel(actor, goals, dt, activity = 'walk') {
    if (!goals.length) return 'blocked';
    if (goals.some(goal => sameCell(actor.cell, goal)) && !actor.path?.length) {
      return moveActor(actor, [], dt, this.game.navigator);
    }
    const destination = actor.path?.at(-1);
    if (!destination || !goals.some(goal => sameCell(destination, goal))) {
      const path = this.game.navigator.find(actor.cell, goals, { budget: 760, maxRange: 76 });
      actor.path = path ?? [];
      if (!path) return this.game.navigator.lastSearch === 'budget' ? 'wait' : 'blocked';
    }
    const result = moveActor(actor, actor.path, dt, this.game.navigator);
    if (result === 'blocked') {
      actor.path = [];
      return 'wait';
    }
    if (result === 'moving') actor.activity = activity;
    return result;
  }

  next(actor) {
    while (actor.orders.length) {
      const order = actor.orders[0];
      if (!order.jobId) {
        actor.orders.shift();
        this.start(actor, order.type, order);
        return;
      }
      const job = this.game.jobs.get(order.jobId);
      if (job?.state === 'queued') {
        if (this.takeJob(actor, job)) actor.orders.shift();
        return;
      }
      actor.orders.shift();
    }
    const available = [...this.game.jobs.jobs.values()].filter(job => job.state === 'queued'
      && matches(actor, job) && !job.data.personal
      && (actor.profession === 'all' || labor[job.type] === actor.profession)
      && (job.data.retryAt ?? 0) <= this.game.elapsed);
    available.sort((a, b) => b.priority - a.priority || distance(actor.cell, a.target) - distance(actor.cell, b.target));
    for (const job of available) {
      if (this.takeJob(actor, job)) return;
    }
    actor.activity = 'idle';
  }

  needFor(actor, force = false) {
    if (actor.needs.water <= (force ? 13 : 33)) return 'drink';
    if (actor.needs.food <= (force ? 12 : 33)) return 'eat';
    if (actor.needs.rest <= (force ? 9 : 24) || (!force && this.game.clock.phase === 'Noche' && actor.needs.rest < 63)) {
      return 'rest';
    }
    return null;
  }

  tick(actor, dt) {
    if (actor.health <= 0) return;
    if (!this.game.navigator.standable(actor.cell)) {
      moveActor(actor, [], dt, this.game.navigator);
      actor.path = [];
      return;
    }
    const urgent = this.needFor(actor, Boolean(actor.work));
    if (urgent && !['eat', 'drink', 'rest'].includes(actor.work?.intent)
      && (actor.needRetryAt ?? 0) <= this.game.elapsed && (!actor.work || !actor.work.intent || actor.work.intent === 'patrol')) {
      this.release(actor, { retry: 1, reason: 'Descanso o abastecimiento' });
      this.start(actor, urgent);
    }
    if (!actor.work && actor.profession === 'guard') {
      const threat = this.game.creatures.find(mob => mob.health > 0 && (mob.targetId === actor.id || mob.threatId === actor.id || mob.activity === 'attack')
        && distance(actor.cell, mob.cell) <= 8);
      if (threat) this.start(actor, 'hunt', { targetId: threat.id, target: threat.cell });
    }
    if (!actor.work) this.next(actor);
    if (!actor.work) return;
    if (actor.work.jobId) {
      const job = this.game.jobs.get(actor.work.jobId);
      if (!job || job.state !== 'active' || job.owner !== actor.id) {
        this.release(actor);
        return;
      }
      this.stepJob(actor, job, dt);
    } else {
      this.stepIntent(actor, dt);
    }
  }

  stepIntent(actor, dt) {
    const { game } = this;
    const work = actor.work;
    const { intent } = work;
    if (intent === 'eat' || intent === 'drink') return this.meal(actor, dt);
    if (intent === 'rest') {
      actor.activity = 'sleep';
      actor.progress = actor.needs.rest / 100;
      if (actor.needs.rest >= 91) this.release(actor);
      return;
    }
    if (intent === 'hunt' || intent === 'observe' || intent === 'tend' || intent === 'fish' || intent === 'defend') {
      const target = game.creatures.find(mob => mob.id === work.targetId && mob.health > 0);
      if (!target) return this.release(actor);
      const near = Math.hypot(actor.x - target.x, actor.y - target.y, actor.z - target.z);
      if ((intent === 'hunt' || intent === 'defend') && near <= (actor.combat?.range ?? 1.55)) {
        const damage = attackActor(actor, target, game.elapsed, game.navigator);
        if (damage) gainExperience(actor, 'combat', damage * 0.23);
        if (target.health <= 0) {
          game.defeatCreature(target);
          this.release(actor);
        }
        return;
      }
      const ground = game.world.surface(target.cell.x, target.cell.y);
      if (intent === 'fish' || intent === 'observe') {
        if (Math.hypot(actor.x - target.x, actor.y - target.y) <= 2.2) {
          work.time = (work.time ?? 0) + dt;
          actor.activity = intent === 'fish' ? 'fish' : 'idle';
          if (work.time >= 2) {
            if (intent === 'fish') game.defeatCreature(target);
            else game.note(actor.name + ' observó a ' + target.name + ' desde la orilla.');
            this.release(actor);
          }
          return;
        }
      }
      if (intent === 'tend' && near <= 1.7) {
        game.tend(actor, target);
        this.release(actor);
        return;
      }
      const result = this.travel(actor, game.approach({ ...target.cell, z: ground - 1 }), dt, 'run');
      if (result === 'blocked') this.cannotReach(actor);
      else if (result === 'arrived' && near > 2.2) {
        work.waited = (work.waited ?? 0) + dt;
        if (work.waited > 7) this.cannotReach(actor);
      }
      return;
    }
    const goal = work.target;
    const result = this.travel(actor, game.destinations(goal), dt, intent === 'patrol' ? 'walk' : 'run');
    if (result === 'arrived') {
      if (intent === 'patrol') {
        const previous = work.origin;
        work.origin = goal;
        work.target = previous;
      } else this.release(actor);
    }
    if (result === 'blocked') this.cannotReach(actor);
  }

  cannotReach(actor) {
    this.game.note(actor.name + ' no encontró un camino seguro.', 'warning');
    this.release(actor);
  }

  meal(actor, dt) {
    const { game } = this;
    const work = actor.work;
    const choices = provisions[work.intent];
    const item = choices.find(id => actor.inventory.count(id) > 0);
    if (item) {
      actor.activity = work.intent;
      work.time = (work.time ?? 0) + dt;
      if (work.time >= 0.8) {
        actor.inventory.take(item, 1);
        game.feed(actor, work.intent, item);
        this.release(actor);
      }
      return;
    }
    if (!work.ticket && !work.target) {
      const storeItem = choices.find(id => game.ledger.count(id) > game.ledger.reserved(id));
      const owner = 'necesidad-' + actor.id;
      if (storeItem && game.ledger.reserve(owner, { [storeItem]: 1 })) {
        work.ticket = owner;
      } else if (work.intent === 'drink') {
        work.target = game.nearbyWater(actor.cell);
      }
    }
    if (work.ticket) {
      const store = game.store(game.ledger.tickets(work.ticket)[0]?.storeId);
      if (store) {
        const status = this.travel(actor, game.storeDestinations(store), dt);
        if (status === 'arrived' && game.ledger.takeReserved(work.ticket, store.id, actor.inventory)) return;
        if (status === 'moving' || status === 'wait') return;
      }
    } else if (work.target) {
      const status = this.travel(actor, game.approach(work.target), dt);
      if (status === 'arrived' && game.liquids.drain(work.target.x, work.target.y, work.target.z, 4) > 0) {
        game.feed(actor, 'drink', 'water');
        this.release(actor);
        return;
      }
      if (status === 'moving' || status === 'wait') return;
    }
    actor.needRetryAt = game.elapsed + 4;
    this.release(actor);
  }

  stepJob(actor, job, dt) {
    const { game } = this;
    const work = actor.work;
    if (work.stage === 'prepare') {
      const missing = {};
      for (const [item, amount] of Object.entries(job.data.inputLoaded ? {} : job.data.cost ?? {})) {
        const needed = amount - qty(job.data.delivered, item);
        if (needed > 0) missing[item] = needed;
      }
      if (Object.keys(missing).length) {
        game.ledger.release(job.id);
        if (!game.ledger.reserve(job.id, missing)) {
          this.release(actor, { retry: 1.5, reason: 'Esperando materiales' });
          return;
        }
        work.stage = 'pickup';
      } else if (['haul', 'output', 'unload'].includes(job.type)) {
        work.stage = 'collect';
      } else {
        work.stage = 'site';
      }
    }

    if (work.stage === 'pickup') {
      const tickets = game.ledger.tickets(job.id);
      const stores = [...new Set(tickets.map(ticket => ticket.storeId))].map(id => game.store(id)).filter(Boolean);
      stores.sort((a, b) => distance(actor.cell, a) - distance(actor.cell, b));
      const store = stores.find(candidate => candidate.id === work.storeId) ?? stores[0];
      if (!store) return this.release(actor, { retry: 2, reason: 'Materiales reservados no disponibles' });
      work.storeId = store.id;
      const status = this.travel(actor, game.storeDestinations(store), dt);
      if (status === 'blocked') return this.release(actor, { retry: 3, reason: 'Almacén sin camino' });
      if (status !== 'arrived') return;
      const items = [...new Set(tickets.filter(ticket => ticket.storeId === store.id).map(ticket => ticket.item))];
      const before = new Map(items.map(item => [item, actor.inventory.count(item)]));
      if (!game.ledger.takeReserved(job.id, store.id, actor.inventory)) {
        return this.release(actor, { retry: 2, reason: 'El habitante no tiene espacio de carga' });
      }
      for (const item of items) {
        const added = actor.inventory.count(item) - before.get(item);
        if (added) work.cargo[item] = qty(work.cargo, item) + added;
      }
      delete work.storeId;
      work.stage = 'site';
      return;
    }

    if (work.stage === 'collect') return this.collect(actor, job, dt);
    if (work.stage === 'deposit') return this.deposit(actor, job, dt);
    if (work.stage === 'processing') return this.craft(actor, job, dt);

    const target = job.type === 'transfer' ? game.getActor(job.data.recipientId)?.cell
      : job.data.animalId ? game.animal(job.data.animalId)?.cell : job.target;
    if (!target) {
      game.cancelJob(job.id);
      return;
    }
    const goals = job.type === 'build' ? game.constructionApproach(target, job.data.block) : game.approach(target);
    const status = this.travel(actor, goals, dt, Object.keys(work.cargo).length ? 'carry' : 'walk');
    if (status === 'blocked') return this.release(actor, { retry: 3, reason: 'Sitio sin camino seguro' });
    if (status !== 'arrived') return;

    if (job.type === 'transfer') {
      const recipient = game.getActor(job.data.recipientId);
      let acceptedAll = true;
      for (const [item, count] of Object.entries(work.cargo)) {
        const given = actor === recipient ? count : actor.inventory.transferTo(recipient.inventory, item, count);
        job.data.delivered ??= {};
        job.data.delivered[item] = qty(job.data.delivered, item) + given;
        if (given < count) {
          acceptedAll = false;
          game.dropFrom(actor.inventory, item, count - given, actor.cell);
        }
        delete work.cargo[item];
      }
      if (!acceptedAll) {
        game.note('La mochila de ' + recipient.name + ' no admite más carga.', 'warning');
        return this.complete(actor, job);
      }
      if (Object.entries(job.data.cost).every(([item, amount]) => qty(job.data.delivered, item) >= amount)) {
        return this.complete(actor, job);
      }
      if (!Object.keys(job.data.delivered).length) {
        return this.release(actor, { retry: 4, reason: 'El destinatario no tiene capacidad' });
      }
      work.stage = 'prepare';
      return;
    }

    if (Object.keys(work.cargo).length) {
      job.data.delivered ??= {};
      const packed = Object.fromEntries(Object.entries(work.cargo)
        .map(([item, count]) => [item, Math.min(count, actor.inventory.count(item))]));
      const lots = actor.inventory.takeLots(packed) ?? [];
      job.data.deliveredLots ??= [];
      job.data.deliveredLots.push(...lots);
      for (const lot of lots) job.data.delivered[lot.id] = qty(job.data.delivered, lot.id) + lot.amount;
      work.cargo = {};
    }
    if (!job.data.inputLoaded && Object.entries(job.data.cost ?? {}).some(([item, amount]) => qty(job.data.delivered, item) < amount)) {
      work.stage = 'prepare';
      return;
    }

    if (job.type === 'craft') return this.beginCraft(actor, job);
    if (!game.checkSite(job)) return this.release(actor, { retry: 2, reason: job.data.status || 'Sitio ocupado' });
    this.perform(actor, job, dt);
  }

  perform(actor, job, dt) {
    const { game } = this;
    const tool = job.type === 'extract' ? BLOCKS[job.data.block]?.tool : ['build', 'repair'].includes(job.type) ? 'hammer' : null;
    const held = tool && game.equipTool(actor, tool);
    const skill = job.type === 'extract' ? tool === 'axe' ? 'gathering' : 'mining'
      : skillOf[job.type] ?? job.type;
    actor.activity = actionOf[job.type] ?? actionOf[tool] ?? 'harvest';
    const efficiency = held ? (ITEMS[held.id]?.efficiency ?? 1.3) : (tool ? 0.78 : 1);
    job.progress = Math.min(1, job.progress + dt * workRate(actor, skill) * efficiency / (job.data.duration ?? 2));
    actor.progress = job.progress;
    if (job.progress < 1) return;
    const results = game.finishWork(job, actor);
    if (!results) return this.release(actor, { retry: 2, reason: 'El sitio cambió' });
    job.data.performed = true;
    gainExperience(actor, skill, 2);
    recordActivity(actor, job.type, job.data.label ?? '', game.elapsed);
    if (held && --held.durability <= 0) {
      actor.equipment.hands = null;
      game.note('Se gastó la herramienta de ' + actor.name + '.');
    }
    for (const [item, amount] of Object.entries(results)) {
      const packed = actor.inventory.add(item, amount);
      if (packed) workCargo(actor)[item] = qty(workCargo(actor), item) + packed;
      if (packed < amount) game.addDrop(item, amount - packed, actor.cell);
    }
    if (Object.keys(workCargo(actor)).length) {
      actor.work.stage = 'deposit';
      this.finishReservation(job);
    } else this.complete(actor, job);
  }

  collect(actor, job, dt) {
    const { game } = this;
    const source = job.type === 'output' ? game.station(job.data.stationId)
      : job.type === 'unload' ? game.getActor(job.data.sourceId) : game.drops.find(drop => drop.id === job.data.dropId);
    if (!source) return this.complete(actor, job);
    const status = this.travel(actor, game.approach(source.cell ?? source), dt);
    if (status === 'blocked') return this.release(actor, { retry: 4, reason: 'Carga sin camino' });
    if (status !== 'arrived') return;
    if (job.type === 'output') {
      for (const [item, count] of source.output.entries()) {
        const amount = source.output.transferTo(actor.inventory, item, count);
        if (amount) workCargo(actor)[item] = amount;
      }
    } else if (job.type === 'unload') {
      const { item, remaining } = job.data;
      if (!source.inventory.count(item)) return this.complete(actor, job);
      const amount = source.inventory.transferTo(actor.inventory, item, remaining);
      if (amount) {
        workCargo(actor)[item] = amount;
        job.data.remaining -= amount;
      }
    } else {
      const amount = actor.inventory.add(source.item, source.amount, { quality: source.quality, age: source.age, durability: source.durability });
      if (amount) workCargo(actor)[source.item] = amount;
      source.amount -= amount;
      if (source.amount <= 0) game.drops.splice(game.drops.indexOf(source), 1);
    }
    if (Object.keys(workCargo(actor)).length) actor.work.stage = 'deposit';
    else this.release(actor, { retry: 3, reason: 'Mochila llena' });
  }

  deposit(actor, job, dt) {
    const { game } = this;
    const cargo = workCargo(actor);
    const preferred = game.stores
      .filter(store => Object.keys(cargo).some(item => game.storeAccepts(store, item)
        && store.inventory.canAdd(item, 1)))
      .sort((a, b) => b.priority - a.priority || distance(actor.cell, a) - distance(actor.cell, b));
    for (const store of preferred) {
      const status = this.travel(actor, game.storeDestinations(store), dt, 'carry');
      if (status === 'blocked') continue;
      if (status !== 'arrived') return;
      for (const [item, count] of Object.entries(cargo)) {
        if (!game.storeAccepts(store, item)) continue;
        cargo[item] -= actor.inventory.transferTo(store.inventory, item, count);
        if (cargo[item] <= 0 || !actor.inventory.count(item)) delete cargo[item];
      }
      if (!Object.keys(cargo).length) {
        if (job.type === 'extract') game.achievement('gather');
        if (job.type === 'unload' && job.data.remaining > 0) {
          actor.work.stage = 'collect';
          return;
        }
        if (job.type === 'unload') game.tutorials.record('cargo-delivered');
        if (job.type === 'water') game.tutorials.record('water-delivered');
        return this.complete(actor, job);
      }
      return;
    }
    for (const [item, count] of Object.entries(cargo)) {
      game.dropFrom(actor.inventory, item, count, actor.cell);
    }
    game.note('No hay espacio de almacén para toda la carga.', 'warning');
    this.complete(actor, job);
  }

  beginCraft(actor, job) {
    const { game } = this;
    const station = game.station(job.data.stationId);
    if (!station) return game.cancelJob(job.id);
    if (station.jobId && station.jobId !== job.id) {
      return this.release(actor, { retry: 1.5, reason: 'Estación ocupada' });
    }
    if (station.jobId === job.id && station.process) {
      actor.work.stage = 'processing';
      return;
    }
    const recipe = RECIPES[job.data.recipeId];
    const required = typeof recipe.tools === 'string' ? [recipe.tools] : recipe.tools ?? [];
    for (const tool of required) game.equipTool(actor, tool);
    if (!job.data.inputLoaded) {
      if (!station.inventory.canFit(job.data.delivered ?? {})) {
        return this.release(actor, { retry: 2, reason: 'Entrada de estación llena' });
      }
      if (job.data.deliveredLots) station.inventory.addLots(job.data.deliveredLots);
      else station.inventory.addAll(job.data.delivered ?? {});
      job.data.delivered = {};
      job.data.deliveredLots = [];
      job.data.inputLoaded = true;
      station.jobId = job.id;
    }
    const started = startProcess(station, job.data.recipeId, { manual: job.data.manual, technology: game.technology, worker: actor });
    if (!started.ok) {
      return this.release(actor, { retry: 3, reason: started.reason || 'La estación requiere preparación' });
    }
    this.finishReservation(job);
    if (job.data.manual) {
      job.state = 'manual';
      job.owner = null;
      game.note((station.name ?? 'La estación') + ' espera tus instrucciones.');
      this.release(actor);
    } else {
      actor.work.stage = 'processing';
      actor.activity = stationAction[station.kind] ?? 'craft';
    }
  }

  craft(actor, job, dt) {
    const station = this.game.station(job.data.stationId);
    if (!station?.process) return this.complete(actor, job);
    actor.activity = stationAction[station.kind] ?? 'craft';
    this.advanceProcess(station, job, dt, actor);
  }

  advanceProcess(station, job, dt, actor = null) {
    const { game } = this;
    const result = stepProcess(station, dt, { worker: actor, power: game.powerAt(station) });
    job.data.status = result.reason ?? '';
    job.progress = result.progress ?? station.process?.progress ?? job.progress;
    if (actor) actor.progress = job.progress;
    if (result.state !== 'done') return;
    if (actor) {
      const skill = RECIPES[job.data.recipeId].skill.id;
      gainExperience(actor, 'crafting', 3);
      if (skill !== 'crafting') gainExperience(actor, skill, 2);
    }
    station.jobId = null;
    game.achievement('craft');
    game.note('Lote de ' + RECIPES[job.data.recipeId].label.toLowerCase() + ' listo para retirar.');
    this.complete(actor, job);
  }

  tickManual(dt) {
    for (const station of this.game.stations) {
      if (!station.jobId) continue;
      const job = this.game.jobs.get(station.jobId);
      if (job?.state === 'manual') this.advanceProcess(station, job, dt);
    }
  }

  stationAction(station, action, value) {
    return applyStationAction(station, action, value);
  }

  finishReservation(job) {
    this.game.ledger.release(job.id);
  }

  cancel(job) {
    const { game } = this;
    const actor = game.getActor(job.owner);
    if (actor?.work?.jobId === job.id) this.release(actor);
    this.finishReservation(job);
    if (job.data.deliveredLots) {
      for (const lot of job.data.deliveredLots) game.addDrop(lot.id, lot.amount, job.target, lot);
    } else {
      for (const [item, amount] of Object.entries(job.data.delivered ?? {})) game.addDrop(item, amount, job.target);
    }
    job.data.delivered = {};
    job.data.deliveredLots = [];
    const station = game.station(job.data.stationId);
    if (station?.jobId === job.id) {
      if (station.process) {
        const canceled = cancelProcess(station);
        for (const [item, amount] of Object.entries(canceled.outputs ?? {})) {
          game.addDrop(item, amount, station, { quality: canceled.quality });
        }
      }
      for (const [item, amount] of station.inventory.entries()) game.dropFrom(station.inventory, item, amount, station);
      station.jobId = null;
    }
  }

  complete(actor, job) {
    this.finishReservation(job);
    job.data.finishedAt = this.game.elapsed;
    job.data.deliveredLots = [];
    this.game.jobs.complete(job.id);
    if (actor) this.release(actor);
  }
}

function workCargo(actor) {
  return (actor.work.cargo ??= {});
}
