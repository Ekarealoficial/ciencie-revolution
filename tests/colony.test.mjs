import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Colony } from '../src/game.mjs';

const options = { fauna: false };
const ticks = (game, n) => { for (let i = 0; i < n; i++) game.tick(0.1); };
const advanceUntil = (game, ready, limit = 1500) => {
  for (let i = 0; i < limit; i++) {
    if (ready()) return;
    game.tick(0.1);
  }
  return assert.fail('No se cumplió la condición dentro del tiempo de simulación.');
};

test('una orden RTS lleva a un colono al destino y puede pausar el reloj', () => {
  const game = new Colony({ seed: 'ramaje', ...options });
  const unit = game.units[0];
  const goal = { x: 4, y: 2, z: game.world.surface(4, 2) };
  game.command([unit.id], goal, { kind: 'move' });
  game.setSpeed(0);
  ticks(game, 15);
  assert.notDeepEqual(unit.cell, goal);
  const hour = game.clock.hour;
  ticks(game, 5);
  assert.equal(game.clock.hour, hour);
  game.setSpeed(1);
  advanceUntil(game, () => unit.cell.x === goal.x && unit.cell.y === goal.y);
});

test('un plano espera al trabajador y consume sus materiales una sola vez', () => {
  const game = new Colony({ seed: 'ramaje', ...options });
  const z = game.world.surface(3, 2);
  const before = game.ledger.count('wood');
  const job = game.designate('build', { x: 3, y: 2, z }, { building: 'torch', exact: true });
  assert.ok(job);
  assert.equal(game.world.getBlock(3, 2, z), 'air');
  const cost = job.data.cost.wood;
  assert.ok(cost > 0);
  advanceUntil(game, () => job.state === 'done');
  assert.equal(game.world.getBlock(3, 2, z), 'torch');
  assert.equal(game.ledger.count('wood'), before - cost);
  assert.equal(game.ledger.reserved('wood'), 0);
});

test('extracción encomendada viaja al recurso y termina en un almacén', () => {
  const game = new Colony({ seed: 'ramaje', ...options });
  const target = { x: 3, y: 3, z: game.world.surface(3, 3) };
  const before = game.ledger.count('wood');
  assert.ok(game.changeBlock(target.x, target.y, target.z, 'log'));
  const job = game.designate('gather', target);
  assert.ok(job);
  assert.equal(game.world.getBlock(target.x, target.y, target.z), 'log');
  advanceUntil(game, () => game.ledger.count('wood') > before);
  assert.equal(game.world.getBlock(target.x, target.y, target.z), 'air');
  assert.equal(job.state, 'done');
});

test('fabricar tablones transporta madera y recoge el resultado', () => {
  const game = new Colony({ seed: 'ramaje', ...options });
  const before = game.ledger.count('planks');
  const wood = game.ledger.count('wood');
  assert.equal(game.queueCraft('planks', 1), 1);
  assert.equal(game.ledger.count('planks'), before);
  advanceUntil(game, () => game.ledger.count('planks') >= before + 4);
  assert.equal(game.ledger.count('wood'), wood - 2);
});

test('una partida conserva terreno, unidades, órdenes e inventarios', () => {
  const game = new Colony({ seed: 'ramaje', ...options });
  const unit = game.units[0];
  game.command([unit.id], { x: -4, y: 0, z: game.world.surface(-4, 0) }, { kind: 'move' });
  const z = game.world.surface(3, 2);
  const plan = game.designate('build', { x: 3, y: 2, z }, { building: 'torch', exact: true });
  assert.ok(game.changeBlock(-17, -2, 70, 'stone'));
  ticks(game, 8);
  const save = JSON.parse(JSON.stringify(game.snapshot({ quality: 'low', ceiling: 40 })));
  const loaded = Colony.fromSnapshot(save, options);
  assert.equal(loaded.world.getBlock(-17, -2, 70), 'stone');
  assert.equal(loaded.units[0].id, unit.id);
  assert.equal(loaded.jobs.get(plan.id).data.block, 'torch');
  assert.equal(loaded.uiPreferences.quality, 'low');
  advanceUntil(loaded, () => loaded.jobs.get(plan.id).state === 'done');
  assert.equal(loaded.world.getBlock(3, 2, z), 'torch');
});

test('el editor directo se reserva al modo creativo', () => {
  const goal = { x: 4, y: 4, z: 70 };
  const campaign = new Colony({ ...options });
  assert.equal(campaign.creativeAction('block', goal, { block: 'stone', exact: true }), false);
  const lab = new Colony({ ...options, mode: 'creative' });
  assert.equal(lab.creativeAction('block', goal, { block: 'stone', exact: true }), true);
  assert.equal(lab.world.getBlock(goal.x, goal.y, goal.z), 'stone');
});

test('un colono sediento toma una ración física y se recupera', () => {
  const game = new Colony({ seed: 'ramaje', ...options });
  const unit = game.units[0];
  const before = game.ledger.count('water');
  unit.needs.water = 18;
  advanceUntil(game, () => unit.needs.water > 40);
  assert.equal(game.ledger.count('water'), before - 1);
});

test('cancelar un plano después de la entrega devuelve la madera al mundo una sola vez', () => {
  const game = new Colony(options);
  const before = game.ledger.count('wood');
  const job = game.designate('build', {x: 3, y: 2, z: game.world.surface(3, 2)}, {building: 'torch', exact: true});
  advanceUntil(game, () => job.data.delivered.wood > 0 && job.state === 'active');
  assert.equal(game.cancelJob(job.id), true);
  assert.equal(game.cancelJob(job.id), false);
  assert.equal(game.world.getBlock(job.target.x, job.target.y, job.target.z), 'air');
  assert.equal(game.ledger.count('wood') + game.drops.filter(drop => drop.item === 'wood').reduce((sum, drop) => sum + drop.amount, 0), before);
  advanceUntil(game, () => game.ledger.count('wood') === before);
});

test('un lote automático interrumpido y guardado se reanuda sin volver a gastar madera', () => {
  const game = new Colony(options);
  const before = game.ledger.count('wood');
  game.queueCraft('planks', 1);
  const station = game.stations.find(candidate => candidate.kind === 'workbench');
  advanceUntil(game, () => station.process?.progress > 0.2);
  const id = station.jobId;
  const owner = game.jobs.get(id).owner;
  game.cancelOrders([owner]);
  assert.equal(game.jobs.get(id).state, 'queued');
  const recovered = Colony.fromSnapshot(JSON.parse(JSON.stringify(game.snapshot())), options);
  advanceUntil(recovered, () => recovered.ledger.count('planks') === 8);
  assert.equal(recovered.ledger.count('wood'), before - 2);
  assert.equal(recovered.jobs.get(id).state, 'done');
});

test('reglas de existencias contabilizan el lote de salida y no fabrican de más', () => {
  const game = new Colony(options);
  const before = game.ledger.count('wood');
  assert.ok(game.setRule('planks', 8));
  advanceUntil(game, () => game.ledger.count('planks') === 8);
  ticks(game, 200);
  assert.equal(game.ledger.count('wood'), before - 2);
  assert.equal(game.ledger.count('planks'), 8);
  assert.equal([...game.jobs.jobs.values()].filter(job => job.data.recipeId === 'planks').length, 1);
});

test('la agricultura requiere investigación, semillas y trabajo físico', () => {
  const game = new Colony(options);
  const tile = { x: 3, y: 2, z: game.world.surface(3, 2) };
  assert.equal(game.designate('farm', tile, {exact: true}), null);
  const research = game.research('farm');
  assert.ok(research);
  advanceUntil(game, () => game.technology.has('farm'));
  assert.ok(game.designate('farm', tile, {exact: true}));
  advanceUntil(game, () => game.ledger.count('grain') > 0, 2500);
  assert.equal(game.ledger.count('grain'), 3);
  assert.equal(game.objectives.find(goal => goal.id === 'harvest').done, true);
  assert.ok(game.ledger.count('seeds') < 6);
});

test('ordenar una entrega cambia inventarios físicos y permite equipar y quitar la herramienta', () => {
  const game = new Colony(options);
  const unit = game.units[0];
  const before = game.ledger.count('hammer');
  const job = game.transfer('hammer', 1, unit.id);
  assert.ok(job);
  assert.equal(unit.inventory.count('hammer'), 0);
  advanceUntil(game, () => job.state === 'done');
  assert.equal(game.ledger.count('hammer'), before - 1);
  assert.equal(unit.inventory.count('hammer'), 1);
  assert.equal(game.equip(unit.id, 'hammer'), true);
  assert.equal(unit.equipment.hands.id, 'hammer');
  assert.equal(unit.inventory.count('hammer'), 0);
  assert.equal(game.unequip(unit.id, 'hands'), true);
  assert.equal(unit.inventory.count('hammer'), 1);
});
