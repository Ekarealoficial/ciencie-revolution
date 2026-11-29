import { BIOMES } from './catalog.mjs';
import { CHUNK, HEIGHT } from './terrain.mjs';
import {
  SPECIES, actorSeed, attackActor, createCreature, creatureRandom, faceToward,
  moveActor, restoreActor, snapshotActor,
} from './actors.mjs';
import { Husbandry, HUSBANDRY, insidePen } from './husbandry.mjs';
import { CARDINALS, Navigator, sameCell } from './navigation.mjs';

const MAX_PER_REGION = 10;
const EARLY_SAFE_RADIUS = 15;
const MAX_SEED_RADIUS = 4;
const around = [[0, 0], ...CARDINALS, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const regionKey = (x, y) => `${x},${y}`;
const regionOf = point => regionKey(Math.floor(point.x / CHUNK), Math.floor(point.y / CHUNK));
const planarDistance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);
const distance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y, first.z - second.z);

function nearest(actor, pool, match, range) {
  let best = null;
  for (const candidate of pool) {
    if (candidate === actor || candidate.health <= 0 || !match(candidate)) continue;
    const separation = distance(actor, candidate);
    if (separation <= range) {
      range = separation;
      best = candidate;
    }
  }
  return best;
}

function randomIndex(actor, size) {
  return Math.floor(creatureRandom(actor) * size);
}

function dayPhase(clock) {
  if (clock?.sun !== undefined) return clock.sun > 0.15 ? 'day' : 'night';
  if (clock?.hour !== undefined) return clock.hour >= 6 && clock.hour < 20 ? 'day' : 'night';
  return clock?.phase === 'night' ? 'night' : 'day';
}

class PenNavigator extends Navigator {
  constructor(navigator, pen) {
    super(navigator.world, navigator.liquids);
    this.pen = pen;
  }

  isGate(cell) {
    return cell.z === this.pen.z && this.world.getBlock(cell.x, cell.y, cell.z) === 'door';
  }

  passable(cell) {
    if (!super.passable(cell)) return false;
    const { x, y, width, height } = this.pen;
    if (cell.x < x || cell.x >= x + width || cell.y < y || cell.y >= y + height) return true;
    // Generic routes can climb fences as ledges. Herd routes enter at the door instead.
    return insidePen(this.pen, cell) || this.isGate(cell);
  }

  transition(from, to) {
    if (insidePen(this.pen, to) && !insidePen(this.pen, from) && !this.isGate(from)) return false;
    return super.transition(from, to);
  }
}

export function createCreatureAudio({ volume = 0.21 } = {}) {
  const level = Number.isFinite(volume) ? Math.max(0, Math.min(0.5, volume)) : 0.21;
  let context = null;
  let output = null;
  let enabled = false;
  let generation = 0;
  let availableAt = 0;

  return {
    get enabled() { return enabled; },
    async enable() {
      const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Audio) return false;
      const request = ++generation;
      try {
        if (!context) {
          context = new Audio();
          output = context.createGain();
          output.gain.value = 0;
          output.connect(context.destination);
        }
        if (context.state !== 'running') await context.resume();
        if (request !== generation) return enabled;
        enabled = context.state === 'running';
        if (enabled) output.gain.setTargetAtTime(level, context.currentTime, 0.02);
      } catch {
        if (request === generation) enabled = false;
      }
      return enabled;
    },
    disable() {
      generation++;
      enabled = false;
      if (output) output.gain.setTargetAtTime(0, context.currentTime, 0.02);
    },
    play(event) {
      const animal = SPECIES[event?.kind];
      if (!animal || !enabled || context.state !== 'running' || context.currentTime < availableAt) return false;
      const [frequency, length, wave] = animal.sound;
      const now = context.currentTime;
      const duration = Math.max(0.06, length * (event.cue === 'defeat' ? 1.23 : 1));
      const pitch = event.cue === 'attack' ? 0.77 : 1;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(frequency * pitch, now);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * pitch * (event.cue === 'defeat' ? 0.58 : 1.15), now + duration);
      envelope.gain.setValueAtTime(0.001, now);
      envelope.gain.exponentialRampToValueAtTime(event.cue === 'call' ? 0.13 : 0.18, now + duration * 0.25);
      envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);
      oscillator.connect(envelope);
      envelope.connect(output);
      oscillator.onended = () => {
        oscillator.disconnect();
        envelope.disconnect();
      };
      oscillator.start(now);
      oscillator.stop(now + duration + 0.01);
      availableAt = now + duration + 0.25;
      return true;
    },
  };
}

export class Ecology {
  constructor(world, liquids, navigator, snapshot = null, husbandry = new Husbandry(world)) {
    this.world = world;
    this.liquids = liquids;
    this.navigator = navigator;
    this.husbandry = husbandry;
    this.penNavigators = new WeakMap();
    this.externallyHandled = new WeakSet();
    this.creatures = (snapshot?.creatures ?? []).map(restoreActor).filter(Boolean);
    for (const actor of this.creatures) {
      if (actor.handled) this.externallyHandled.add(actor);
    }
    this.populated = new Set(snapshot?.populated ?? []);
    this.elapsed = snapshot?.elapsed ?? 0;
    this.nextId = snapshot?.nextId ?? 1;
    this.activeRegions = null;
    this.activeKey = '';
    this.nextSound = 0;
    this.nextCall = this.elapsed + 5;
    this.soundCursor = 0;
  }

  seed(position, radius = 2) {
    const centerX = Math.floor(position.x / CHUNK);
    const centerY = Math.floor(position.y / CHUNK);
    radius = Math.min(MAX_SEED_RADIUS, Math.max(0, Math.floor(radius)));
    const key = `${centerX},${centerY},${radius}`;
    if (key === this.activeKey) return;
    this.activeKey = key;
    this.activeRegions = new Set();
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const cx = centerX + dx;
        const cy = centerY + dy;
        const region = regionKey(cx, cy);
        this.activeRegions.add(region);
        if (this.populated.has(region)) continue;
        this.populated.add(region);
        this.populateRegion(cx, cy);
      }
    }
  }

  populateRegion(cx, cy) {
    const rng = { randomState: actorSeed(`${this.world.seed}:fauna:${cx},${cy}`) };
    const groups = 1 + randomIndex(rng, 2);
    let count = 0;
    for (let tries = 0; tries < 16 && count < groups; tries++) {
      const x = cx * CHUNK + 2 + randomIndex(rng, CHUNK - 4);
      const y = cy * CHUNK + 2 + randomIndex(rng, CHUNK - 4);
      const column = this.world.column(x, y);
      if (!column) continue;
      const biome = column.undergroundBiome && randomIndex(rng, 3) === 0 ? column.undergroundBiome : column.biome;
      const relevant = BIOMES[biome]?.fauna ?? [];
      const friendly = Math.hypot(x, y) < EARLY_SAFE_RADIUS;
      const candidates = Object.entries(SPECIES).filter(([id, data]) => (
        data.habitats.includes(biome) && (!friendly || data.classification !== 'hostile')
        && (!relevant.length || relevant.includes(id))
      ));
      if (!candidates.length) continue;
      const start = randomIndex(rng, candidates.length);
      for (let index = 0; index < candidates.length; index++) {
        const [kind, data] = candidates[(start + index) % candidates.length];
        if (kind === 'dragon' && randomIndex(rng, 4) !== 0) continue;
        const position = this.habitatCell(kind, { x, y }, biome);
        if (!position) continue;
        const id = `wild-${cx}_${cy}_${count}`;
        this.addCreature(id, kind, position, biome);
        const herd = data.group > 0 ? 1 + randomIndex(rng, 3) : 1;
        const direction = randomIndex(rng, CARDINALS.length);
        for (let member = 1; member < herd; member++) {
          const [dx, dy] = CARDINALS[(direction + member) % CARDINALS.length];
          if (data.classification === 'hostile' && Math.hypot(x + dx, y + dy) < EARLY_SAFE_RADIUS) continue;
          const next = this.habitatCell(kind, { x: x + dx, y: y + dy }, biome);
          if (next) this.addCreature(`${id}-${member}`, kind, next, biome);
        }
        count++;
        break;
      }
    }
  }

  addCreature(id, species, position, biome) {
    const actor = createCreature(id, species, position, this.world.seed);
    actor.habitat = biome;
    actor.reproductionAt += this.elapsed;
    this.creatures.push(actor);
    return actor;
  }

  spawn(species, position) {
    if (!SPECIES[species] || !Number.isInteger(position?.x) || !Number.isInteger(position?.y)) return null;
    const column = this.world.column(position.x, position.y);
    const underground = column?.undergroundBiome && SPECIES[species].habitats.includes(column.undergroundBiome);
    const biome = underground ? column.undergroundBiome : column?.biome;
    const habitat = this.habitatCell(species, position, biome, true);
    return habitat ? this.addCreature(`animal-${this.nextId++}`, species, habitat, biome) : null;
  }

  habitatCell(kind, position, biome, manual = false) {
    const { x, y } = position;
    const definition = SPECIES[kind];
    const column = this.world.column(x, y);
    if (!column) return null;
    if (!manual && (!definition.habitats.includes(biome) || (column.biome !== biome && column.undergroundBiome !== biome))) return null;

    if (definition.movement === 'water') return this.waterCell(x, y, position.z);
    if (definition.movement === 'air') {
      if (definition.behavior === 'shore' && !manual && !this.nearWater(x, y)) return null;
      const ground = biome === 'crystal_caves' ? column.caveFloor : this.world.surface(x, y);
      if (!Number.isInteger(ground)) return null;
      const water = definition.behavior === 'shore' ? this.waterCell(x, y) : null;
      const base = Math.max(ground, water ? water.z + 1 : 0);
      const z = Math.min(HEIGHT - 2, base + definition.altitude);
      return !this.navigator.solid(x, y, z) ? { x, y, z } : null;
    }

    if (manual && Number.isInteger(position.z) && this.navigator.passable(position)) return { ...position };
    const z = biome === 'crystal_caves' ? column.caveFloor : this.world.surface(x, y);
    const point = { x, y, z };
    return this.navigator.passable(point) ? point : null;
  }

  swimmable(x, y, z) {
    const liquid = this.liquids?.get(x, y, z);
    return liquid?.kind === 'water' && liquid.amount >= 7 && !this.navigator.solid(x, y, z);
  }

  waterCell(x, y, preferred = null) {
    if (Number.isInteger(preferred) && this.swimmable(x, y, preferred)) return { x, y, z: preferred };
    const ground = this.world.surface(x, y);
    const line = this.world.column(x, y)?.waterline;
    const top = Math.min(HEIGHT - 2, Math.max(ground + 4, Number.isInteger(line) ? line + 1 : 0));
    for (let z = top; z >= ground; z--) {
      if (this.swimmable(x, y, z)) return { x, y, z };
    }
    return null;
  }

  nearWater(x, y) {
    return around.some(([dx, dy]) => Boolean(this.waterCell(x + dx, y + dy)));
  }

  step(dt, { units = [], clock, onDamage, onDrop, onEvent, onSound } = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.elapsed += dt;
    const hotRegions = this.activeRegions && new Set(this.activeRegions);
    if (hotRegions) {
      for (const unit of units) {
        if (unit.health <= 0) continue;
        const cx = Math.floor(unit.cell.x / CHUNK);
        const cy = Math.floor(unit.cell.y / CHUNK);
        for (const [dx, dy] of around) hotRegions.add(regionKey(cx + dx, cy + dy));
      }
    }
    const active = this.creatures.filter(actor => actor.health > 0 && (
      actor.domesticated || actor.handled || !hotRegions || hotRegions.has(regionOf(actor.cell))
    ));
    const actors = new Map([...units, ...active].map(actor => [actor.id, actor]));
    const phase = dayPhase(clock);

    for (const actor of active) {
      if (actor.health <= 0) continue;
      const definition = SPECIES[actor.kind];
      actor.provokedFor = Math.max(0, actor.provokedFor - dt);
      actor.hitTimer = Math.max(0, actor.hitTimer - dt);
      actor.age += dt / 24000;
      this.metabolize(actor, definition, dt);
      if (actor.handled) {
        this.externallyHandled.add(actor);
        continue;
      }

      const layout = actor.domesticated && actor.penId ? this.husbandry.inspectPen(actor.penId) : null;
      const enclosure = layout?.valid ? layout : null;
      const pen = enclosure?.pen;
      if (layout && !layout.pen) this.husbandry.assign(actor, null);
      const released = this.externallyHandled.delete(actor);
      if (released || (pen && insidePen(pen, actor.cell) && actor.path.some(point => !insidePen(pen, point)))) {
        actor.path.length = 0;
        actor.destination = null;
        actor.targetId = null;
        actor.think = released ? Math.max(actor.think, 0.8) : 0;
      }
      actor.think -= dt;
      if (actor.think <= 0) {
        actor.think = 0.48 + creatureRandom(actor) * 0.78;
        this.decide(actor, definition, units, active, actors, phase, onEvent, enclosure);
      }
      this.advance(actor, definition, dt, pen);
      const target = actors.get(actor.targetId);
      if (!target || target.health <= 0 || this.shelteredFrom(target, actor)) continue;
      const damage = attackActor(actor, target, this.elapsed, this.navigator);
      if (damage > 0) {
        onDamage?.(target, damage, actor);
        this.call(actor, 'attack', onSound);
        if (target.health <= 0 && definition.prey.includes(target.kind)) {
          actor.needs.food = Math.min(100, actor.needs.food + 35);
        }
      }
    }

    for (let index = this.creatures.length - 1; index >= 0; index--) {
      const actor = this.creatures[index];
      if (actor.health > 0) continue;
      if (!actor.lootDropped) this.defeat(actor, { onDrop, onEvent, onSound });
      actor.fade -= dt;
      if (actor.fade <= 0) this.creatures.splice(index, 1);
    }

    if (onSound && active.length && this.elapsed >= this.nextCall) {
      let played = false;
      for (let choice = 0; choice < Math.min(6, active.length); choice++) {
        const actor = active[this.soundCursor++ % active.length];
        if (actor.activity !== 'sleep' && actor.health > 0 && this.call(actor, 'call', onSound)) {
          played = true;
          break;
        }
      }
      this.nextCall = this.elapsed + (played ? 8 : 1.5);
    }
  }

  call(actor, cue, onSound) {
    if (!onSound || this.elapsed < this.nextSound) return false;
    const { x, y } = actor.cell;
    const audible = onSound({
      kind: actor.kind, cue, cell: { ...actor.cell }, actorId: actor.id,
      chunk: { cx: Math.floor(x / CHUNK), cy: Math.floor(y / CHUNK) },
    });
    if (audible === false) return false;
    this.nextSound = this.elapsed + (cue === 'call' ? 1.8 : 0.7);
    return true;
  }

  metabolize(actor, definition, dt) {
    const feeding = ['graze', 'forage', 'peck', 'pollinate'].includes(actor.activity);
    const resting = actor.activity === 'sleep';
    actor.needs.food = Math.max(0, Math.min(100, actor.needs.food + dt * (feeding ? 7 : -0.08)));
    actor.needs.rest = Math.max(0, Math.min(100, actor.needs.rest + dt * (resting ? 8 : -0.12)));
    if (feeding && definition.movement === 'water') actor.needs.water = 100;
  }

  shelteredFrom(target, threat) {
    if (!target.domesticated || !target.penId) return false;
    const layout = this.husbandry.inspectPen(target.penId);
    return layout.valid && insidePen(layout.pen, target.cell) && !insidePen(layout.pen, threat.cell);
  }

  decide(actor, definition, units, active, actors, phase, onEvent, enclosure = null) {
    const pen = enclosure?.pen;
    const inPen = pen && insidePen(pen, actor.cell);
    const provoked = actor.provokedFor > 0 ? actors.get(actor.threatId) : null;
    const predator = nearest(actor, active, candidate => (
      SPECIES[candidate.kind].prey.includes(actor.kind) && (!inPen || insidePen(pen, candidate.cell))
    ), 6.2);

    if (definition.classification === 'passive' && (predator || provoked?.health > 0)) {
      const threat = predator ?? provoked;
      actor.targetId = null;
      actor.activity = 'flee';
      if (inPen) this.wanderInPen(actor, pen, threat);
      else this.flee(actor, definition, threat);
      return;
    }

    const prey = nearest(actor, active, candidate => (
      definition.prey.includes(candidate.kind) && !this.shelteredFrom(candidate, actor)
    ), definition.behavior === 'pack' ? 8 : 5.5);
    const ally = definition.behavior === 'pack' && nearest(actor, active, candidate => (
      candidate.kind === actor.kind && actors.get(candidate.targetId)?.health > 0
    ), definition.group);
    const territorial = definition.classification !== 'passive'
      && (definition.classification === 'hostile' || ['territorial', 'sentinel'].includes(definition.behavior));
    const intruder = territorial && nearest(actor, units, candidate => {
      const homeLimit = definition.classification === 'hostile' ? definition.roam + 2 : 2.8;
      return planarDistance(actor.home, candidate.cell) <= homeLimit
        && (definition.classification !== 'hostile' || Math.hypot(candidate.cell.x, candidate.cell.y) >= EARLY_SAFE_RADIUS);
    }, definition.classification === 'hostile' ? 8.5 : 4);
    const threat = provoked?.health > 0 ? provoked : (prey || (ally && actors.get(ally.targetId)) || intruder || null);

    if (threat && definition.attack > 0) {
      actor.targetId = threat.id;
      actor.activity = 'hunt';
      this.pursue(actor, definition, threat);
      return;
    }

    actor.targetId = null;
    if (enclosure && !inPen && this.returnToPen(actor, enclosure)) return;

    const stillResting = actor.domesticated && actor.activity === 'sleep' && actor.needs.rest < 90;
    if (stillResting || actor.needs.rest < 24 || (definition.rest === phase && actor.needs.rest < 64)) {
      actor.activity = 'sleep';
      actor.path.length = 0;
      actor.destination = null;
      return;
    }

    if (actor.needs.food < 87 && this.canFeed(actor, definition, inPen ? pen : null)) {
      actor.activity = definition.behavior === 'pollinate' || definition.behavior === 'peck' || definition.behavior === 'graze'
        ? definition.behavior : 'forage';
      actor.path.length = 0;
      actor.destination = null;
      return;
    }

    this.reproduce(actor, definition, active, onEvent, enclosure);
    if (actor.path.length || actor.destination) return;

    if (pen) {
      actor.activity = inPen ? 'roam' : 'idle';
      if (inPen) this.wanderInPen(actor, pen);
      return;
    }

    const relative = definition.group > 0 && nearest(actor, active, candidate => (
      candidate.kind === actor.kind && Boolean(candidate.domesticated) === Boolean(actor.domesticated)
      && !candidate.penId
    ), definition.group * 2);
    const anchor = relative && planarDistance(actor, relative) > definition.group * 0.7 ? relative.cell : actor.home;
    actor.activity = definition.movement === 'air' ? 'fly' : definition.movement === 'water' ? 'swim' : 'roam';
    this.wander(actor, definition, anchor);
  }

  canFeed(actor, definition, pen = null) {
    if (definition.movement === 'water') return this.swimmable(actor.cell.x, actor.cell.y, actor.cell.z);
    if (!definition.food.length) return false;
    const { x, y, z } = actor.cell;
    const surface = definition.movement === 'air' ? this.world.surface(x, y) : z;
    for (const [dx, dy] of [[0, 0], ...CARDINALS]) {
      if (pen && !insidePen(pen, { x: x + dx, y: y + dy, z })) continue;
      if (definition.food.includes(this.world.getBlock(x + dx, y + dy, surface - 1))
        || definition.food.includes(this.world.getBlock(x + dx, y + dy, surface))) return true;
    }
    return false;
  }

  pursue(actor, definition, target) {
    const range = Math.min(definition.range * 0.75, definition.movement === 'air' ? 1.85 : 1.25);
    if (distance(actor, target) <= range) {
      actor.path.length = 0;
      actor.destination = null;
      return;
    }

    if (definition.movement === 'air') {
      const { x, y } = target.cell;
      const floor = this.world.surface(x, y);
      const z = Math.max(floor + 1, target.cell.z + 1);
      this.direct(actor, definition, { x, y, z });
    } else if (definition.movement === 'water') {
      this.swimToward(actor, target);
    } else {
      const goals = this.navigator.adjacent(target.cell).filter(point => !sameCell(point, target.cell));
      this.navigate(actor, goals);
    }
  }

  flee(actor, definition, threat) {
    if (definition.movement === 'water') {
      this.swimToward(actor, {
        x: actor.x * 2 - threat.x, y: actor.y * 2 - threat.y, z: actor.z,
      });
      return;
    }
    const separation = Math.max(0.1, planarDistance(actor, threat));
    const x = Math.round(actor.cell.x + (actor.x - threat.x) / separation * 4);
    const y = Math.round(actor.cell.y + (actor.y - threat.y) / separation * 4);
    this.wander(actor, definition, { x, y, z: actor.cell.z }, 2);
  }

  wander(actor, definition, anchor, spread = Math.ceil(definition.roam * 0.6)) {
    if (definition.movement === 'water') {
      const home = planarDistance(actor.cell, actor.home) >= definition.roam ? actor.home : null;
      this.swimToward(actor, home);
      return;
    }

    const choices = [];
    for (let attempt = 0; attempt < 10; attempt++) {
      const x = anchor.x + randomIndex(actor, spread * 2 + 1) - spread;
      const y = anchor.y + randomIndex(actor, spread * 2 + 1) - spread;
      if (x === actor.cell.x && y === actor.cell.y) continue;
      const biome = actor.habitat === 'crystal_caves' ? actor.habitat : this.world.column(x, y)?.biome;
      const destination = this.habitatCell(actor.kind, { x, y }, biome, actor.activity === 'flee');
      if (!destination) continue;
      if (definition.movement === 'air') {
        if (this.direct(actor, definition, destination)) return;
      } else {
        choices.push(destination);
        if (choices.length >= 3) break;
      }
    }
    if (choices.length) this.navigate(actor, choices);
  }

  penNavigator(pen) {
    if (!this.penNavigators.has(pen)) this.penNavigators.set(pen, new PenNavigator(this.navigator, pen));
    return this.penNavigators.get(pen);
  }

  returnToPen(actor, { pen, entries }) {
    if (actor.activity === 'return' && entries.some(entry => sameCell(entry, actor.path.at(-1)))) return true;
    actor.path.length = 0;
    actor.destination = null;
    const navigator = this.penNavigator(pen);
    const toDoor = Math.min(...entries.map(cell => Math.abs(cell.x - actor.cell.x) + Math.abs(cell.y - actor.cell.y)));
    navigator.resetBudget(this.navigator.remainingBudget);
    const route = navigator.find(actor.cell, entries, { budget: 110, maxRange: Math.max(40, toDoor + 24) });
    this.navigator.remainingBudget = navigator.remainingBudget;
    if (!route && navigator.lastSearch !== 'budget') return false;
    if (route) actor.path = route;
    else actor.think = Math.min(actor.think, 0.2);
    actor.activity = 'return';
    return true;
  }

  wanderInPen(actor, pen, threat = null) {
    const { x, y, z } = actor.cell;
    const choices = CARDINALS.map(([dx, dy]) => ({ x: x + dx, y: y + dy, z })).filter(next => (
      insidePen(pen, next) && this.navigator.canStep(actor.cell, next)
    ));
    if (threat) choices.sort((a, b) => planarDistance(b, threat) - planarDistance(a, threat));
    const next = threat ? choices[0] : choices[randomIndex(actor, choices.length)];
    actor.path.length = 0;
    if (next) actor.path.push(next);
  }

  navigate(actor, goals) {
    if (!goals.length || goals.some(goal => sameCell(goal, actor.path.at(-1)))) return;
    const route = this.navigator.find(actor.cell, goals, { budget: 110, maxRange: 18 });
    if (route) actor.path = route;
    else if (this.navigator.lastSearch === 'budget') actor.think = Math.min(actor.think, 0.2);
  }

  swimToward(actor, target) {
    const options = [];
    for (const [dx, dy] of CARDINALS) {
      const { x, y, z } = actor.cell;
      const next = this.waterCell(x + dx, y + dy, z);
      if (next && Math.abs(next.z - z) <= 1) options.push(next);
    }
    if (target) options.sort((a, b) => planarDistance(a, target) - planarDistance(b, target));
    else if (options.length > 1) options.unshift(...options.splice(randomIndex(actor, options.length), 1));
    for (const next of options) {
      if (this.direct(actor, SPECIES[actor.kind], next)) return;
    }
  }

  center(point, definition) {
    return { x: point.x + 0.5, y: point.y + 0.5, z: point.z + (definition.movement === 'water' ? 0.35 : 0) };
  }

  mediumClear(from, to, definition) {
    if (definition.movement === 'air') return this.navigator.clearLine(from, to);
    const steps = Math.max(1, Math.ceil(distance(from, to) * 5));
    for (let index = 0; index <= steps; index++) {
      const t = index / steps;
      if (!this.swimmable(
        Math.floor(from.x + (to.x - from.x) * t),
        Math.floor(from.y + (to.y - from.y) * t),
        Math.floor(from.z + (to.z - from.z) * t),
      )) return false;
    }
    return true;
  }

  direct(actor, definition, destination) {
    if (!this.mediumClear(actor, this.center(destination, definition), definition)) return false;
    actor.destination = destination;
    return true;
  }

  advance(actor, definition, dt, pen = null) {
    if (definition.movement === 'land') {
      const result = moveActor(actor, actor.path, dt, pen ? this.penNavigator(pen) : this.navigator);
      if (result === 'blocked') {
        actor.path.length = 0;
        actor.think = 0;
      }
      return;
    }
    if (!actor.destination) return;
    const target = this.center(actor.destination, definition);
    const remaining = distance(actor, target);
    const pace = definition.speed * (actor.activity === 'flee' ? 1.45 : 1);
    const fraction = remaining > 0 ? Math.min(1, dt * pace / remaining) : 1;
    const next = {
      x: actor.x + (target.x - actor.x) * fraction,
      y: actor.y + (target.y - actor.y) * fraction,
      z: actor.z + (target.z - actor.z) * fraction,
    };
    if (!this.mediumClear(actor, next, definition)) {
      actor.destination = null;
      actor.think = 0;
      return;
    }
    faceToward(actor, next);
    Object.assign(actor, next);
    actor.cell = { x: Math.floor(actor.x), y: Math.floor(actor.y), z: Math.floor(actor.z) };
    if (fraction === 1) actor.destination = null;
  }

  reproduce(actor, definition, population, onEvent, enclosure = null) {
    if (!definition.reproduction || actor.reproductionAt > this.elapsed
      || Math.min(actor.needs.food, actor.needs.rest) < 60) return;
    const domestic = Boolean(actor.domesticated);
    const pen = enclosure?.pen;
    if (domestic && actor.penId && (!pen || !insidePen(pen, actor.cell))) return;
    const mate = nearest(actor, population, member => (
      member.kind === actor.kind && member.reproductionAt <= this.elapsed
      && Boolean(member.domesticated) === domestic && !member.handled
      && (member.penId ?? null) === (actor.penId ?? null)
      && Math.min(member.needs.food, member.needs.rest) >= 60
      && (pen ? insidePen(pen, member.cell) : planarDistance(member.home, actor.home) < 8)
    ), 3.8);
    if (!mate) return;
    const local = regionOf(actor.cell);
    const count = this.creatures.filter(member => member.health > 0 && regionOf(member.cell) === local).length;
    if (count >= MAX_PER_REGION) return;
    const direction = randomIndex(actor, CARDINALS.length);
    const { x, y, z } = actor.cell;
    let cell = null;
    if (domestic) {
      const candidates = CARDINALS.map((_, index) => CARDINALS[(direction + index) % CARDINALS.length]);
      candidates.push([0, 0]);
      for (const [dx, dy] of candidates) {
        const next = { x: x + dx, y: y + dy, z };
        if (pen && !insidePen(pen, next)) continue;
        if (this.navigator.passable(next)) {
          cell = next;
          break;
        }
      }
    } else {
      const [dx, dy] = CARDINALS[direction];
      cell = this.habitatCell(actor.kind, { x: x + dx, y: y + dy, z }, actor.habitat);
    }
    if (!cell) return;
    const child = this.addCreature(`animal-${this.nextId++}`, actor.kind, cell, actor.habitat);
    child.age = 0.1;
    child.reproductionAt += definition.reproduction;
    if (domestic) {
      child.domesticated = true;
      child.trust = HUSBANDRY[actor.kind].meals;
      child.penId = pen?.id ?? null;
      child.maturesAt = this.elapsed + definition.reproduction;
    }
    actor.reproductionAt = this.elapsed + definition.reproduction;
    mate.reproductionAt = actor.reproductionAt;
    onEvent?.({
      type: 'creature-born', kind: actor.kind, name: actor.name, actorId: child.id, cell: { ...cell },
      text: 'Apareció una cría de ' + actor.name.toLowerCase() + '.',
    });
  }

  dropLocation(actor) {
    if (this.navigator.passable(actor.cell)) return { ...actor.cell };
    const { x, y, z } = actor.cell;
    for (let radius = 0; radius <= 4; radius++) {
      for (const [dx, dy] of around) {
        const columnX = x + dx * radius;
        const columnY = y + dy * radius;
        const surface = this.world.surface(columnX, columnY, z);
        const location = { x: columnX, y: columnY, z: surface };
        if (this.navigator.passable(location)) return location;
      }
    }
    return { ...actor.cell };
  }

  defeat(creature, { onDrop, onEvent, onSound } = {}) {
    const definition = SPECIES[creature?.kind];
    if (!definition || creature.lootDropped) return false;
    creature.health = 0;
    creature.activity = 'dead';
    creature.path.length = 0;
    creature.destination = null;
    creature.handled = false;
    creature.lootDropped = true;
    creature.fade = 1.05;
    const cell = this.dropLocation(creature);
    for (const [item, amount] of Object.entries(definition.drops)) onDrop?.(item, amount, { ...cell }, creature);
    const cargo = Object.fromEntries(creature.inventory.entries());
    for (const lot of creature.inventory.takeLots(cargo) ?? []) {
      const { id, amount, ...data } = lot;
      onDrop?.(id, amount, { ...cell }, creature, data);
    }
    for (const [slot, gear] of Object.entries(creature.equipment)) {
      const data = typeof gear === 'string' ? { id: gear } : gear;
      if (data?.id) onDrop?.(data.id, 1, { ...cell }, creature, data);
      creature.equipment[slot] = null;
    }
    this.call(creature, 'defeat', onSound);
    onEvent?.({
      type: 'creature-defeated', kind: creature.kind, name: creature.name, actorId: creature.id, cell,
      text: creature.name + ' dejó recursos en el terreno.',
    });
    return true;
  }

  snapshot() {
    return {
      populated: [...this.populated],
      creatures: this.creatures.map(snapshotActor),
      elapsed: this.elapsed,
      nextId: this.nextId,
    };
  }
}
