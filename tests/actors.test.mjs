import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Navigator } from '../src/navigation.mjs';
import {
  applyDamage, attackActor, createSettler, gainExperience, moveActor,
  recordActivity, registerDescendant, restoreActor, snapshotActor, SPECIES,
  updateNeeds, updateRelationships, workRate,
} from '../src/actors.mjs';
import { Ecology } from '../src/ecosystem.mjs';

const cell = (x, y, z = 1) => ({ x, y, z });
const key = (x, y, z) => `${x},${y},${z}`;

function terrain({ minX = 0, maxX = 5, minY = 0, maxY = 3, biome = 'grassland' } = {}) {
  const changes = new Map();
  const fluids = new Map();
  const fluidRegions = new Map();
  const world = {
    seed: 'fixture',
    revision: 0,
    getBlock(x, y, z) {
      const grass = z === 0 && x >= minX && x <= maxX && y >= minY && y <= maxY;
      return changes.get(key(x, y, z)) ?? (grass ? 'grass' : 'air');
    },
    setBlock(x, y, z, id) {
      changes.set(key(x, y, z), id);
      this.revision++;
    },
    surface(x, y, ceiling = 12) {
      for (let z = Math.min(12, ceiling); z >= 0; z--) {
        const id = this.getBlock(x, y, z);
        if (id !== 'air' && id !== 'door' && id !== 'bush') return z + 1;
      }
      return 0;
    },
    column(x, y) {
      return { biome: typeof biome === 'function' ? biome(x, y) : biome, humidity: 0.4, temperature: 18, waterline: 3 };
    },
  };
  const liquids = {
    revision: 0,
    revisionForChunk(cx, cy) {
      return fluidRegions.get(key(cx, cy, 0)) ?? 0;
    },
    get(x, y, z) {
      return fluids.get(key(x, y, z)) ?? null;
    },
    fill(x, y, z, kind, amount) {
      fluids.set(key(x, y, z), { kind, amount, source: false });
      this.revision++;
      fluidRegions.set(key(Math.floor(x / 16), Math.floor(y / 16), 0), this.revision);
    },
  };
  return { world, liquids, navigator: new Navigator(world, liquids) };
}

test('a tunnel route passes a door, gains a level on stairs, and crosses a bridge', () => {
  const { world, navigator } = terrain({ maxX: 4, maxY: 0 });
  for (let x = 0; x < 5; x++) world.setBlock(x, 0, 4, 'stone');
  world.setBlock(1, 0, 1, 'door');
  world.setBlock(2, 0, 1, 'stair');
  world.setBlock(3, 0, 0, 'air');
  world.setBlock(3, 0, 1, 'bridge');
  world.setBlock(4, 0, 1, 'bridge');
  assert.deepEqual(navigator.find(cell(0, 0), [cell(4, 0, 2)]), [
    cell(1, 0), cell(2, 0, 2), cell(3, 0, 2), cell(4, 0, 2),
  ]);
});

test('a rising step requires clearance above the source', () => {
  const { world, navigator } = terrain({ maxX: 3, maxY: 0 });
  world.setBlock(1, 0, 1, 'stair');
  world.setBlock(0, 0, 3, 'stone');
  assert.equal(navigator.canStep(cell(0, 0), cell(1, 0, 2)), false);
  assert.equal(navigator.find(cell(0, 0), [cell(1, 0, 2)]), null);
});

test('one expansion per tick is enough to resume the same search', () => {
  const { navigator } = terrain({ maxX: 5, maxY: 0 });
  let path;
  for (let attempt = 0; attempt < 6; attempt++) {
    navigator.resetBudget(1);
    path = navigator.find(cell(0, 0), [cell(5, 0)]);
    assert.ok(navigator.lastExpanded <= 1);
    if (attempt < 5) {
      assert.equal(path, null);
      assert.equal(navigator.lastSearch, 'budget');
      assert.equal(navigator.find(cell(1, 0), [cell(4, 0)]), null);
      assert.equal(navigator.lastExpanded, 0);
    }
  }
  assert.deepEqual(path, [cell(1, 0), cell(2, 0), cell(3, 0), cell(4, 0), cell(5, 0)]);
  path.shift();
  assert.equal(navigator.find(cell(0, 0), [cell(5, 0)]).length, 5);
});

test('an old route avoids new deep water and lava', () => {
  const { liquids, navigator } = terrain({ maxX: 4, maxY: 2 });
  assert.equal(navigator.find(cell(0, 1), [cell(4, 1)]).length, 4);
  liquids.fill(2, 1, 1, 'water', 16);
  liquids.fill(2, 0, 1, 'lava', 1);
  const rerouted = navigator.find(cell(0, 1), [cell(4, 1)]);
  assert.ok(rerouted.some(point => point.x === 2 && point.y === 2));
  assert.equal(rerouted.length, 6);
});

test('fluid activity in an unrelated chunk leaves unfinished searches intact', () => {
  const { liquids, navigator } = terrain({ maxX: 5, maxY: 0 });
  let path;
  for (let tick = 0; tick < 6; tick++) {
    liquids.fill(32, 0, 1, 'water', tick + 1);
    navigator.resetBudget(1);
    path = navigator.find(cell(0, 0), cell(5, 0));
  }
  assert.equal(path?.length, 5);
});

test('movement interpolates and returns to its cell smoothly when a path is blocked', () => {
  const { world, navigator } = terrain({ maxX: 4 });
  const actor = createSettler('s1', 'Iria', cell(0, 0));
  const path = [cell(1, 0), cell(2, 0)];
  assert.equal(moveActor(actor, path, 0.15, navigator), 'moving');
  assert.ok(actor.x > 0.5 && actor.x < 1.5);
  assert.deepEqual(actor.cell, cell(0, 0));
  const advanced = actor.x;
  world.setBlock(1, 0, 1, 'wall');
  assert.equal(moveActor(actor, path, 0.05, navigator), 'moving');
  assert.ok(actor.x < advanced && actor.x > 0.5);
  assert.equal(moveActor(actor, path, 0.5, navigator), 'blocked');
  assert.equal(actor.x, 0.5);
  assert.equal(path.length, 2);
  const alternative = navigator.find(actor.cell, [cell(2, 0)]);
  assert.equal(moveActor(actor, alternative, 8, navigator), 'arrived');
  assert.equal(alternative.length, 0);
  assert.deepEqual(actor.cell, cell(2, 0));
});

test('falling after support removal stays in the same column and settles over time', () => {
  const { world, navigator } = terrain();
  world.setBlock(0, 0, 2, 'stone');
  const actor = createSettler('s1', 'Iria', cell(0, 0, 3));
  world.setBlock(0, 0, 2, 'air');
  assert.equal(moveActor(actor, [], 0.1, navigator), 'moving');
  assert.ok(actor.z < 3 && actor.z > 1);
  assert.equal(actor.x, 0.5);
  assert.equal(moveActor(actor, [], 1, navigator), 'blocked');
  assert.deepEqual(actor.cell, cell(0, 0));
});

test('settler traits, practice, inventory and task history survive JSON serialization', () => {
  const first = createSettler('s1', 'Iria', cell(0, 0));
  const second = createSettler('s2', 'Sol', cell(1, 0), 1);
  assert.notEqual(first.stats.carry, second.stats.carry);
  assert.notEqual(first.personality, second.personality);
  const initialRate = workRate(first, 'carpentry');
  gainExperience(first, 'carpentry', 40);
  assert.ok(workRate(first, 'carpentry') > initialRate);
  assert.equal(first.inventory.add('wood', 2), 2);
  first.equipment.hands = 'saw';
  first.orders.push({ type: 'move', target: cell(3, 1) });
  recordActivity(first, 'craft', 'Tablones', 24);
  const restored = restoreActor(JSON.parse(JSON.stringify(snapshotActor(first))));
  assert.equal(restored.inventory.count('wood'), 2);
  assert.equal(restored.experience, 40);
  assert.deepEqual(restored.skills, first.skills);
  assert.deepEqual(restored.history, first.history);
  assert.deepEqual(restored.orders, first.orders);
  assert.equal(restored.equipment.hands, 'saw');
  restored.orders.length = 0;
  assert.equal(first.orders.length, 1);
});

test('needs affect work and sustained rest replenishes energy', () => {
  const actor = createSettler('s1', 'Iria', cell(0, 0));
  actor.activity = 'mine';
  const efficiency = workRate(actor, 'mining');
  const start = { ...actor.needs };
  for (let i = 0; i < 120; i++) updateNeeds(actor, 1);
  assert.ok(actor.needs.food < start.food);
  assert.ok(actor.needs.water < start.water);
  assert.ok(actor.needs.rest < start.rest);
  assert.ok(workRate(actor, 'mining') < efficiency);
  const beforeRest = actor.needs.rest;
  for (let i = 0; i < 8; i++) updateNeeds(actor, 1, { resting: true, sheltered: true });
  assert.ok(actor.needs.rest > beforeRest);
  actor.needs.food = 0;
  assert.ok(updateNeeds(actor, 1) > 0);
});

test('the builder profession uses and improves construction skill', () => {
  const actor = createSettler('s4', 'Luna', cell(2, 0), 3);
  assert.equal(workRate(actor, 'builder'), workRate(actor, 'construction'));
  const startingSkill = actor.skills.construction;
  gainExperience(actor, 'builder', 60);
  assert.ok(actor.skills.construction > startingSkill);
});

test('nearby colonists build mutual relationships and abstract family growth has a cooldown', () => {
  const a = createSettler('s1', 'Iria', cell(0, 0));
  const b = createSettler('s2', 'Sol', cell(0, 1), 1);
  const age = a.age;
  let parents = [];
  for (let day = 0; day < 30; day++) parents = updateRelationships([a, b], 1);
  assert.ok(a.age > age);
  assert.ok(a.relations.s2 > 0 && b.relations.s1 > 0);
  assert.deepEqual(parents, [[a, b]]);
  const child = createSettler('s3', 'Luz', cell(1, 0), 2);
  registerDescendant(child, a, b);
  assert.ok(child.relations.s1 > 0 && child.relations.s2 > 0);
  assert.equal(updateRelationships([a, b], 1).length, 0);
});

test('an intervening wall and attack cooldown prevent repeated damage', () => {
  const { world, navigator } = terrain();
  const a = createSettler('s1', 'Iria', cell(0, 0));
  const b = createSettler('s2', 'Sol', cell(1, 0), 1);
  world.setBlock(1, 0, 1, 'wall');
  assert.equal(attackActor(a, b, 0, navigator), 0);
  world.setBlock(1, 0, 1, 'air');
  const damage = attackActor(a, b, 0, navigator);
  assert.ok(damage > 0);
  assert.equal(b.health, b.maxHealth - damage);
  assert.equal(attackActor(a, b, 0.1, navigator), 0);
  assert.ok(attackActor(a, b, 2, navigator) > 0);
  assert.ok(applyDamage(b, 1000, a) > 0);
  assert.equal(b.activity, 'dead');
  assert.equal(attackActor(a, b, 4, navigator), 0);
});

test('fauna tables include every requested species with differentiated behaviors', () => {
  const ids = [
    'sheep', 'cow', 'rabbit', 'deer', 'chicken', 'boar', 'wolf', 'bear', 'fox',
    'dragonfly', 'fish', 'bee', 'slime', 'water_slime', 'fire_slime', 'crystal_slime',
    'golem', 'spirit', 'water_elemental', 'fire_elemental', 'dragon', 'donkey', 'llama',
  ];
  assert.deepEqual(Object.keys(SPECIES).sort(), ids.sort());
  assert.equal(SPECIES.sheep.drops.wool, 2);
  assert.equal(SPECIES.dragonfly.movement, 'air');
  assert.equal(SPECIES.fish.movement, 'water');
  assert.notEqual(SPECIES.bear.behavior, SPECIES.wolf.behavior);
});

test('regional fauna seeding persists and excludes early hostile encounters', () => {
  const { world, liquids, navigator } = terrain({
    minX: -60, maxX: 60, minY: -60, maxY: 60,
    biome: (x, y) => Math.hypot(x, y) < 17 ? 'grassland' : 'mountains',
  });
  const ecology = new Ecology(world, liquids, navigator);
  ecology.seed({ x: 0, y: 0 }, 2);
  assert.ok(ecology.creatures.length > 0);
  assert.ok(ecology.creatures.every(actor => (
    SPECIES[actor.kind].classification !== 'hostile' || Math.hypot(actor.cell.x, actor.cell.y) >= 15
  )));
  for (const actor of ecology.creatures) {
    assert.ok(SPECIES[actor.kind].habitats.includes(world.column(actor.cell.x, actor.cell.y).biome));
  }
  const data = JSON.parse(JSON.stringify(ecology.snapshot()));
  const restored = new Ecology(world, liquids, navigator, data);
  restored.seed({ x: 0, y: 0 }, 2);
  assert.deepEqual(restored.snapshot(), data);
});

test('desert regions seed inhabitants adapted to desert terrain', () => {
  const { world, liquids, navigator } = terrain({ minX: 16, maxX: 31, maxY: 15, biome: 'desert' });
  const ecology = new Ecology(world, liquids, navigator);
  ecology.seed({ x: 20, y: 6 }, 0);
  assert.ok(ecology.creatures.length > 0);
  assert.ok(ecology.creatures.every(actor => SPECIES[actor.kind].habitats.includes('desert')));
});

test('healthy nearby wildlife creates an offspring and respects the breeding cooldown', () => {
  const { world, liquids, navigator } = terrain({ minX: -6, maxX: 6, minY: -6, maxY: 6 });
  const ecology = new Ecology(world, liquids, navigator);
  const first = ecology.spawn('sheep', cell(1, 1));
  const second = ecology.spawn('sheep', cell(2, 1));
  for (const actor of [first, second]) actor.think = actor.reproductionAt = 0;
  ecology.step(0.01);
  ecology.step(0.01);
  assert.equal(ecology.creatures.length, 3);
  assert.equal(ecology.creatures[2].kind, 'sheep');
  assert.ok(first.reproductionAt > ecology.elapsed && second.reproductionAt > ecology.elapsed);
});

test('ground predators pursue nearby prey and a defeated creature drops resources once', () => {
  const { world, liquids, navigator } = terrain({ maxX: 9 });
  const ecology = new Ecology(world, liquids, navigator);
  const sheep = ecology.spawn('sheep', cell(4, 1));
  const wolf = ecology.spawn('wolf', cell(1, 1));
  assert.ok(sheep && wolf);
  for (let i = 0; i < 20; i++) ecology.step(0.2, { clock: { day: 1, phase: 'day' } });
  assert.ok(wolf.x > 1.5);
  const drops = [];
  const onDrop = (id, qty, where) => drops.push([id, qty, where]);
  ecology.defeat(sheep, { onDrop });
  ecology.defeat(sheep, { onDrop });
  assert.deepEqual(drops.map(([id, qty]) => [id, qty]), [['wool', 2], ['raw_meat', 2]]);
  assert.ok(drops.every(([, , where]) => navigator.passable(where)));
});

test('flying fauna spawns above terrain and fish remain in water', () => {
  const { world, liquids, navigator } = terrain();
  liquids.fill(1, 1, 1, 'water', 16);
  liquids.fill(2, 1, 1, 'water', 16);
  const ecology = new Ecology(world, liquids, navigator);
  const dragonfly = ecology.spawn('dragonfly', cell(1, 1));
  const fish = ecology.spawn('fish', cell(1, 1));
  assert.ok(dragonfly.z > 1 && dragonfly.flying);
  assert.ok(fish.z > 1 && fish.z < 2);
  for (let i = 0; i < 35; i++) ecology.step(0.2, { clock: { day: 1, phase: 'day' } });
  assert.equal(liquids.get(fish.cell.x, fish.cell.y, fish.cell.z)?.kind, 'water');
});
