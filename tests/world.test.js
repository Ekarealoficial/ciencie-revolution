const assert = require('node:assert/strict');
const { test } = require('node:test');
const { World, BLOCKS, LIQUIDS, CAPACITY, SIZE } = require('../laboratorio/world.js');

const { grass, stone, brick, obsidian } = BLOCKS;
const { water, lava } = LIQUIDS;
const steps = (world, count) => {
  for (let i = 0; i < count; i++) world.stepLiquids();
};

test('a placed solid can be removed and the foundation stays in place', () => {
  const world = new World();
  assert.equal(world.placeBlock(5, 5, 1, brick), true);
  assert.equal(world.solid[world.index(5, 5, 1)], brick);
  assert.equal(world.erase(5, 5, 1), true);
  assert.equal(world.erase(5, 5, 0), false);
});

test('water drops, spreads and keeps its finite volume', () => {
  const world = new World();
  assert.ok(world.pour(10, 10, 4, water));
  steps(world, 24);
  assert.equal(world.amount[world.index(10, 10, 4)], 0);
  assert.ok(world.amount[world.index(11, 10, 1)] > 0);
  assert.equal(world.total(water), CAPACITY);
});

test('a dam contains water until a block is removed', () => {
  const world = new World();
  for (const [x, y] of [[9, 10], [11, 10], [10, 9], [10, 11]]) {
    world.placeBlock(x, y, 1, stone);
  }
  world.pour(10, 10, 1, water);
  steps(world, 12);
  assert.equal(world.amount[world.index(10, 10, 1)], CAPACITY);
  world.erase(11, 10, 1);
  steps(world, 4);
  assert.ok(world.amount[world.index(11, 10, 1)] > 0);
  assert.equal(world.total(water), CAPACITY);
});

test('an active source replenishes liquid and disappears when erased', () => {
  const world = new World();
  world.pour(10, 10, 2, water, true);
  steps(world, 8);
  assert.ok(world.total(water) > CAPACITY);
  world.erase(10, 10, 2);
  const remaining = world.total(water);
  steps(world, 35);
  assert.equal(world.total(water), remaining);
});

test('lava flows more slowly and hardens where it meets water', () => {
  const world = new World();
  world.pour(7, 7, 1, lava);
  world.pour(16, 16, 1, water);
  steps(world, 2);
  assert.ok(world.amount[world.index(7, 7, 1)] > world.amount[world.index(16, 16, 1)]);
  const contact = new World();
  contact.pour(10, 10, 1, lava);
  contact.pour(11, 10, 1, water);
  steps(contact, 1);
  assert.equal(contact.solid[contact.index(10, 10, 1)], obsidian);
});

test('pressure lifts water through communicating cells', () => {
  const world = new World();
  for (let x = 8; x <= 12; x++) {
    for (let z = 1; z <= 5; z++) {
      world.placeBlock(x, 9, z, stone);
      world.placeBlock(x, 11, z, stone);
      if (x === 8 || x === 12 || (x === 10 && z > 1)) {
        world.placeBlock(x, 10, z, stone);
      }
    }
  }
  world.pour(9, 10, 4, water, true);
  steps(world, 35);
  assert.ok(world.amount[world.index(11, 10, 2)] > 0);
  assert.ok(world.amount[world.index(11, 10, 3)] > 0);
});

test('three creatures spawn, change position with distinct movement, and can be erased', () => {
  const world = new World();
  const sheep = world.spawn('sheep', 11, 11);
  const fly = world.spawn('dragonfly', 12, 12);
  const dragon = world.spawn('dragon', 13, 13);
  assert.ok(sheep && fly && dragon);
  assert.ok(sheep.z < fly.z && fly.z < dragon.z);
  for (let i = 0; i < 180; i++) world.stepCreatures(1 / 60);
  assert.equal(sheep.z, 1);
  assert.ok(fly.z > 1.4 && dragon.z > fly.z);
  assert.ok([sheep, fly, dragon].every(mob => mob.x !== mob.startX || mob.y !== mob.startY));
  for (const mob of [sheep, fly, dragon]) assert.equal(world.removeCreature(mob.id), true);
  assert.equal(world.creatures.length, 0);
});

test('a sheep avoids lava and eats grass', () => {
  const world = new World();
  world.placeBlock(9, 9, 1, grass);
  world.pour(10, 9, 1, lava);
  assert.ok(world.canWalk(9, 9, 2));
  assert.equal(world.canWalk(10, 9, 2), false);
  const sheep = world.spawn('sheep', 9, 9);
  sheep.grazeIn = 0;
  world.stepCreatures(1 / 60);
  assert.notEqual(world.solid[world.index(9, 9, 1)], grass);
});

test('demo starts with a filled basin, solid dam and all three creatures', () => {
  const world = new World(true);
  assert.ok(SIZE >= 20);
  assert.ok(world.total(water) > CAPACITY * 20);
  assert.equal(world.solid[world.index(10, 12, 3)], brick);
  assert.deepEqual(world.creatures.map(mob => mob.kind), ['sheep', 'dragonfly', 'dragon']);
});
