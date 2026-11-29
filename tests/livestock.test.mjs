import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Colony } from '../src/game.mjs';

const seed = 'ramaje';
function advance(game, ready, limit = 1400) {
  for (let i = 0; i < limit; i++) {
    if (ready()) return;
    game.tick(0.1);
  }
  assert.fail('La colonia no completó la orden.');
}

test('un campamento nuevo tiene humanoides distintos y animales de carga equipables', () => {
  const game = new Colony({ seed });
  assert.deepEqual(new Set(game.units.map(unit => unit.species)), new Set(['human', 'elf', 'orc']));
  const donkey = game.commandableUnits.find(unit => unit.kind === 'donkey');
  const llama = game.commandableUnits.find(unit => unit.kind === 'llama');
  assert.ok(donkey && llama);
  assert.ok(donkey.inventory.weight > 0);
  assert.equal(llama.equipment.blanket.id, 'animal_blanket');
  assert.equal(llama.equipment.saddle.id, 'pack_saddle');
  assert.equal(game.unequip(llama.id, 'blanket'), true);
  assert.equal(llama.inventory.count('animal_blanket'), 1);
  assert.equal(game.equip(llama.id, 'animal_blanket'), true);
  assert.equal(llama.inventory.count('animal_blanket'), 0);
});

test('un burro controlable camina y mueve bienes físicos entre su carga y el almacén', () => {
  const game = new Colony({ seed });
  const donkey = game.commandableUnits.find(unit => unit.kind === 'donkey');
  const site = { x: -4, y: 1, z: game.world.surface(-4, 1) };
  assert.equal(game.command([donkey.id], site, {kind:'move'}), 1);
  advance(game, () => donkey.cell.x === site.x && donkey.cell.y === site.y);
  const stock = game.ledger.count('stone');
  const cargo = donkey.inventory.count('stone');
  const deliver = game.transfer('stone', 1, donkey.id);
  advance(game, () => deliver.state === 'done');
  assert.equal(donkey.inventory.count('stone'), cargo + 1);
  assert.equal(game.ledger.count('stone'), stock - 1);
  const unload = game.unload('stone', 1, donkey.id);
  advance(game, () => unload.state === 'done');
  assert.equal(donkey.inventory.count('stone'), cargo);
  assert.equal(game.ledger.count('stone'), stock);
});

test('domesticar envía alimento desde un depósito y conserva la confianza al cargar', () => {
  const game = new Colony({ seed, fauna:false });
  const sheep = game.ecology.spawn('sheep', { x: 3, y: 2, z: game.world.surface(3, 2) });
  assert.ok(sheep);
  const before = game.ledger.count('berries');
  let meals = 0;
  for (; meals < 4 && !sheep.domesticated; meals++) {
    const job = game.tame(sheep.id, {food:'berries'});
    assert.ok(job);
    advance(game, () => job.state === 'done');
  }
  assert.ok(sheep.domesticated && meals >= 2);
  assert.equal(game.ledger.count('berries'), before - meals);
  const loaded = Colony.fromSnapshot(JSON.parse(JSON.stringify(game.snapshot())), {fauna:false});
  const restored = loaded.creatures.find(animal => animal.id === sheep.id);
  assert.equal(restored.domesticated, true);
  assert.equal(restored.trust, sheep.trust);
});

test('los animales de carga mantienen su aspecto, equipo y carga en las partidas v1', () => {
  const game = new Colony({seed});
  const llama = game.commandableUnits.find(unit => unit.kind === 'llama');
  const load = Colony.fromSnapshot(JSON.parse(JSON.stringify(game.snapshot())));
  const saved = load.getActor(llama.id);
  assert.ok(saved);
  assert.deepEqual(saved.equipment, llama.equipment);
  assert.deepEqual(saved.appearance, llama.appearance);
  assert.deepEqual(saved.inventory.entries(), llama.inventory.entries());
});

test('un trabajo de mantenimiento recoge y consume la pieza antes de reparar', () => {
  const game = new Colony({seed,fauna:false});
  const site = {x:4,y:2,z:game.world.surface(4,2)};
  assert.ok(game.changeBlock(site.x,site.y,site.z,'conveyor'));
  assert.ok(game.orientMachine(site,'east'));
  const node = [...game.network.nodes.values()].find(machine => machine.x === site.x && machine.y === site.y);
  node.condition = 19;
  const wood = game.ledger.count('wood');
  const repair = game.repairMachine(site);
  assert.ok(repair);
  assert.equal(game.network.status(site).condition,19);
  advance(game, () => repair.state === 'done');
  assert.equal(game.network.status(site).condition,100);
  assert.equal(game.network.status(site).orientation,'east');
  assert.equal(game.ledger.count('wood'),wood - 1);
});

test('las prendas de una partida previa guardadas como id pueden quitarse sin perderlas', () => {
  const game = new Colony({ seed, fauna:false });
  const player = game.units[0];
  player.equipment.head = 'leather_cap';
  const restored = Colony.fromSnapshot(JSON.parse(JSON.stringify(game.snapshot())),{fauna:false});
  assert.equal(restored.unequip(player.id,'head'),true);
  assert.equal(restored.getActor(player.id).inventory.count('leather_cap'),1);
  assert.equal(restored.equip(player.id,'leather_cap'),true);
  assert.equal(restored.getActor(player.id).equipment.head.id,'leather_cap');
});

test('la plantilla del corral crea planos físicos para cercas y puerta y se valida al terminar', () => {
  const game = new Colony({seed,fauna:false});
  game.technology.add('farm');
  const ground = {x:3,y:-4,z:game.world.surface(3,-4)};
  const pen = game.addPen(ground,3,3);
  assert.ok(pen);
  assert.equal(game.husbandry.inspectPen(pen.id).valid,false);
  game.stores[0].inventory.add('planks',12);
  assert.equal(game.planPen(pen.id),8);
  assert.equal(game.world.getBlock(ground.x,ground.y,ground.z),'air');
  assert.equal(game.planPen(pen.id),0);
  advance(game, () => game.husbandry.inspectPen(pen.id).valid);
  assert.equal(game.husbandry.inspectPen(pen.id).interior.length,1);
});
