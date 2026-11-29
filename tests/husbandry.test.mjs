import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ecology } from '../src/ecosystem.mjs';
import { Husbandry } from '../src/husbandry.mjs';
import { Navigator } from '../src/navigation.mjs';

const cell = (x, y, z = 1) => ({ x, y, z });
const key = (x, y, z) => `${x},${y},${z}`;

function field() {
  const blocks = new Map();
  const world = {
    seed: 'pasture',
    revision: 0,
    column: () => ({ biome: 'grassland' }),
    surface(x, y) {
      return this.getBlock(x, y, 1) === 'fence' ? 2 : 1;
    },
    getBlock(x, y, z) {
      return blocks.get(key(x, y, z)) ?? (z === 0 ? 'grass' : 'air');
    },
    setBlock(x, y, z, id) {
      blocks.set(key(x, y, z), id);
      this.revision++;
    },
  };
  return { world, navigator: new Navigator(world) };
}

function farm(husbandrySnapshot, ecologySnapshot) {
  const { world, navigator } = field();
  const husbandry = new Husbandry(world, husbandrySnapshot);
  const ecology = new Ecology(world, null, navigator, ecologySnapshot, husbandry);
  return { world, husbandry, ecology };
}

function enclose(world, { x, y, z, width, height }, door = true) {
  for (let dx = 0; dx < width; dx++) {
    for (let dy = 0; dy < height; dy++) {
      if (dx === 0 || dy === 0 || dx === width - 1 || dy === height - 1) {
        world.setBlock(x + dx, y + dy, z, 'fence');
      }
    }
  }
  if (door) world.setBlock(x + 1, y, z, 'door');
}

function tameSheep(husbandry, sheep) {
  assert.equal(husbandry.feed(sheep, 'berries', 1).ok, true);
  assert.equal(husbandry.feed(sheep, 'grain', 2).becameDomestic, true);
}

test('only accepted food can complete each animal’s trust requirement', () => {
  const { husbandry, ecology } = farm();
  const sheep = ecology.spawn('sheep', cell(0, 0));
  const cow = ecology.spawn('cow', cell(1, 0));
  const chicken = ecology.spawn('chicken', cell(2, 0));
  const fox = ecology.spawn('fox', cell(3, 0));
  sheep.needs.food = 30;
  assert.equal(husbandry.feed(sheep, 'stone', 0).ok, false);
  assert.equal(sheep.needs.food, 30);
  assert.equal(husbandry.feed(fox, 'berries', 0).ok, false);
  const first = husbandry.feed(sheep, 'berries', 1);
  assert.equal(first.trust, 1);
  assert.equal(first.domesticated, false);
  assert.ok(sheep.needs.food > 30);
  assert.equal(husbandry.feed(sheep, 'grain', 2).becameDomestic, true);
  assert.equal(husbandry.feed(sheep, 'grain', 3).becameDomestic, false);
  assert.equal(husbandry.status(sheep, 3).trust, 2);
  for (let meal = 1; meal <= 3; meal++) {
    assert.equal(husbandry.feed(cow, 'berries', meal).domesticated, meal === 3);
  }
  assert.equal(husbandry.feed(chicken, 'berries', 1).ok, false);
  assert.equal(husbandry.feed(chicken, 'seeds', 2).ok, true);
  assert.equal(husbandry.feed(chicken, 'grain', 3).becameDomestic, true);
  assert.deepEqual(husbandry.harvest(chicken, 4), { item: 'egg', amount: 1 });
});

test('pack animals can join the colony and a llama grows collectible wool', () => {
  const { husbandry, ecology } = farm();
  const donkey = ecology.spawn('donkey', cell(0, 0));
  const llama = ecology.spawn('llama', cell(1, 0));
  for (const animal of [donkey, llama]) {
    for (let meal = 1; meal <= 3; meal++) {
      assert.equal(husbandry.feed(animal, 'berries', meal).domesticated, meal === 3);
    }
  }
  assert.equal(husbandry.harvest(donkey, 4), null);
  assert.deepEqual(husbandry.harvest(llama, 4), { item: 'wool', amount: 1 });
});

test('a registered pen needs a continuous fence and a doorway with clearance', () => {
  const { world, husbandry, ecology } = farm();
  const pen = husbandry.createPen(cell(0, 0), 5, 4, 'Prado');
  assert.equal(husbandry.createPen(cell(3, 3), 4, 4), null);
  const sheep = ecology.spawn('sheep', cell(0, -1));
  tameSheep(husbandry, sheep);
  assert.equal(husbandry.assign(sheep, pen.id), false);
  enclose(world, pen, false);
  assert.equal(husbandry.inspectPen(pen.id).valid, false);
  world.setBlock(0, 0, 1, 'door');
  assert.equal(husbandry.inspectPen(pen.id).valid, false);
  world.setBlock(0, 0, 1, 'fence');
  world.setBlock(1, 0, 1, 'door');
  world.setBlock(1, 0, 2, 'stone');
  assert.equal(husbandry.inspectPen(pen.id).valid, false);
  world.setBlock(1, 0, 2, 'air');
  assert.deepEqual(husbandry.inspectPen(pen.id).gate, cell(1, 0));
  assert.equal(husbandry.assign(sheep, pen.id), true);
  assert.equal(husbandry.updatePen(pen.id, { name: 'Pastura' }).name, 'Pastura');
  assert.equal(husbandry.status(sheep, 2).penName, 'Pastura');
  world.setBlock(2, 0, 1, 'air');
  assert.equal(husbandry.status(sheep, 3).penValid, false);
  assert.equal(husbandry.removePen(pen.id, ecology.creatures), true);
  assert.equal(sheep.penId, null);
});

test('a domestic animal enters through its designated pen door and stays inside', () => {
  const { world, husbandry, ecology } = farm();
  const pen = husbandry.createPen(cell(0, 0), 5, 5);
  enclose(world, pen);
  const sheep = ecology.spawn('sheep', cell(2, 6));
  tameSheep(husbandry, sheep);
  assert.equal(husbandry.assign(sheep, pen.id), true);
  const visited = [];
  for (let tick = 0; tick < 210; tick++) {
    ecology.step(0.15, { clock: { sun: 1 } });
    visited.push({ ...sheep.cell });
  }
  const entry = visited.findIndex(point => point.x > 0 && point.x < 4 && point.y > 0 && point.y < 4);
  assert.ok(entry > 0);
  assert.deepEqual(visited[entry - 1], cell(1, 0));
  assert.ok(visited.every(point => point.z === 1));
  assert.ok(visited.slice(entry).every(point => point.x > 0 && point.x < 4 && point.y > 0 && point.y < 4));
});

test('ecology leaves a handled animal’s path and position to its external controller', () => {
  const { world, navigator } = field();
  const ecology = new Ecology(world, null, navigator);
  const sheep = ecology.spawn('sheep', cell(0, 0));
  sheep.handled = true;
  sheep.path.push(cell(1, 0), cell(2, 0));
  sheep.think = 0;
  ecology.step(2);
  assert.deepEqual(sheep.cell, cell(0, 0));
  assert.deepEqual(sheep.path, [cell(1, 0), cell(2, 0)]);
});

test('after external control, a pack animal parks before using its assigned pen route', () => {
  const { world, husbandry, ecology } = farm();
  const pen = husbandry.createPen(cell(2, 0), 5, 4);
  enclose(world, pen);
  const donkey = ecology.spawn('donkey', cell(0, 0));
  for (let meal = 1; meal <= 3; meal++) husbandry.feed(donkey, 'grain', meal);
  assert.equal(husbandry.assign(donkey, pen.id), true);
  donkey.handled = true;
  donkey.path = [cell(-1, 0)];
  ecology.step(0.2);
  donkey.handled = false;
  donkey.think = 2;
  ecology.step(0.4);
  assert.ok(donkey.think > 1);
  assert.deepEqual(donkey.cell, cell(0, 0));
  assert.deepEqual(donkey.path, []);
  for (let tick = 0; tick < 100; tick++) ecology.step(0.15);
  assert.equal(husbandry.status(donkey, ecology.elapsed).inPen, true);
});

test('a managed herd rests inside its pen and newborns inherit their domestic assignment', () => {
  const { world, husbandry, ecology } = farm();
  const pen = husbandry.createPen(cell(0, 0), 5, 4);
  enclose(world, pen);
  for (const [x, y] of [[1, 1], [2, 1]]) {
    const sheep = ecology.spawn('sheep', cell(x, y));
    tameSheep(husbandry, sheep);
    husbandry.assign(sheep, pen.id);
    sheep.reproductionAt = 0;
    sheep.needs.rest = 100;
  }
  ecology.step(0.02, { clock: { sun: 1 } });
  const child = ecology.creatures[2];
  assert.ok(child);
  assert.equal(child.domesticated, true);
  assert.equal(child.penId, pen.id);
  assert.equal(husbandry.status(child, 2).ready, false);
  assert.equal(husbandry.status(child, 2).inPen, true);
  const [parent] = ecology.creatures;
  parent.needs.rest = 15;
  parent.think = 0;
  ecology.step(1, { clock: { sun: 0 } });
  assert.equal(parent.activity, 'sleep');
  ecology.step(1, { clock: { sun: 0 } });
  assert.ok(parent.needs.rest > 15);
});

test('harvest waits through its cooldown after a save and requires a usable assigned pen', () => {
  const { world, husbandry, ecology } = farm();
  const pen = husbandry.createPen(cell(0, 0), 5, 4);
  enclose(world, pen);
  const sheep = ecology.spawn('sheep', cell(1, 1));
  assert.equal(husbandry.harvest(sheep, 0), null);
  tameSheep(husbandry, sheep);
  husbandry.assign(sheep, pen.id);
  assert.deepEqual(husbandry.harvest(sheep, 10), { item: 'wool', amount: 1 });
  const savedHusbandry = JSON.parse(JSON.stringify(husbandry.snapshot()));
  const savedEcology = JSON.parse(JSON.stringify(ecology.snapshot()));
  const restored = farm(savedHusbandry, savedEcology);
  enclose(restored.world, pen);
  const [loaded] = restored.ecology.creatures;
  assert.equal(restored.husbandry.status(loaded, 11).inPen, true);
  assert.equal(restored.husbandry.harvest(loaded, 11), null);
  restored.world.setBlock(2, 0, 1, 'air');
  assert.equal(restored.husbandry.harvest(loaded, 1000), null);
  restored.world.setBlock(2, 0, 1, 'fence');
  assert.deepEqual(restored.husbandry.harvest(loaded, 1000), { item: 'wool', amount: 1 });
  assert.equal(restored.husbandry.harvest(loaded, 1000), null);
});

test('defeated livestock drops its original cargo lots and equipment once', () => {
  const { world, navigator } = field();
  const ecology = new Ecology(world, null, navigator);
  const sheep = ecology.spawn('sheep', cell(0, 0));
  sheep.inventory.add('berries', 2, { age: 19 });
  sheep.equipment.hands = { id: 'stone_axe', quality: 67, durability: 43 };
  const drops = [];
  const onDrop = (item, amount, _cell, actor, data) => drops.push([item, amount, actor.id, data]);
  assert.equal(ecology.defeat(sheep, { onDrop }), true);
  assert.equal(ecology.defeat(sheep, { onDrop }), false);
  assert.equal(sheep.inventory.count('berries'), 0);
  assert.equal(sheep.equipment.hands, null);
  const berries = drops.find(([item]) => item === 'berries');
  assert.deepEqual(berries?.slice(0, 3), ['berries', 2, sheep.id]);
  assert.equal(berries[3].age, 19);
  assert.deepEqual(drops.filter(([item]) => item === 'stone_axe'), [[
    'stone_axe', 1, sheep.id, { id: 'stone_axe', quality: 67, durability: 43 },
  ]]);
});
