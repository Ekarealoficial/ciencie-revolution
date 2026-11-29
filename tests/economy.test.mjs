import assert from 'node:assert/strict';
import test from 'node:test';

test('a transfer leaves the uncarried part of a stack at the source', async () => {
  const { Inventory } = await import('../src/inventory.mjs');
  const source = new Inventory({ items: { wood: 5 } });
  const carrier = new Inventory({ slots: 1, maxWeight: 2.5 });

  assert.equal(source.transferTo(carrier, 'wood', 5), 2);
  assert.equal(source.count('wood'), 3);
  assert.equal(carrier.count('wood'), 2);
  assert.equal(carrier.add('stone', 1), 0);
  assert.equal(carrier.transferTo(carrier, 'wood', 1), 0);
});

test('a multi-item withdrawal or deposit checks every amount before mutating stock', async () => {
  const { Inventory } = await import('../src/inventory.mjs');
  const inventory = new Inventory({ slots: 2, items: { wood: 2 } });

  assert.equal(inventory.consume({ wood: 1, stone: 1 }), false);
  assert.equal(inventory.addAll({ stone: 1, berries: 1 }), false);
  assert.deepEqual(inventory.entries(), [['wood', 2]]);
});

test('rival jobs cannot reserve the same materials or claim them from a different store', async () => {
  const { Inventory, Ledger } = await import('../src/inventory.mjs');
  const east = { id: 'east', priority: 4, inventory: new Inventory({ items: { wood: 3 } }) };
  const west = { id: 'west', priority: 1, inventory: new Inventory({ items: { wood: 2, stone: 1 } }) };
  const ledger = new Ledger([west, east]);
  const carrier = new Inventory({ maxWeight: 2 });

  assert.equal(ledger.reserve('build', { wood: 4, stone: 1 }), true);
  assert.equal(ledger.reserve('craft', { wood: 2 }), false);
  assert.equal(ledger.available('wood'), 1);
  assert.equal(ledger.withdrawFrom('east', carrier, 'wood', 3), 0);
  assert.equal(ledger.takeReserved('build', 'east', carrier), 2);
  assert.equal(ledger.reserved('wood'), 2);
  assert.equal(ledger.available('wood'), 1);
  assert.equal(ledger.takeReserved('build', 'east', carrier), 0);
  ledger.release('build');
  assert.equal(ledger.reserve('craft', { wood: 2 }), true);
  assert.equal(ledger.count('wood') + carrier.count('wood'), 5);
});

test('aging follows food through hauling and reloads and releases spoiled reservations', async () => {
  const { Inventory, Ledger, ITEMS } = await import('../src/inventory.mjs');
  const inventory = new Inventory({ items: { berries: 2 } });
  const old = ITEMS.berries.shelfLife - 1;
  inventory.decay(old);
  const destination = new Inventory();
  inventory.transferTo(destination, 'berries', 1);
  destination.add('berries', 1);
  const restored = new Inventory(JSON.parse(JSON.stringify(destination.snapshot())));
  const ledger = new Ledger([{ id: 'pantry', inventory: restored }]);
  assert.equal(ledger.reserve('cook-first', { berries: 1 }), true);
  assert.equal(ledger.reserve('cook-second', { berries: 1 }), true);

  assert.deepEqual(restored.decay(1), [{ id: 'berries', amount: 1 }]);
  assert.deepEqual(ledger.reconcile(), ['cook-second']);
  assert.equal(ledger.reserved('berries'), 1);
  assert.equal(ledger.available('berries'), 0);
});

test('store filters route accepted deposits in descending priority', async () => {
  const { Inventory, Ledger } = await import('../src/inventory.mjs');
  const material = { id: 'material', priority: 5, filter: ['wood'], inventory: new Inventory() };
  const pantry = { id: 'pantry', priority: 9, filter: ['Alimentos'], inventory: new Inventory() };
  const general = { id: 'general', priority: 3, inventory: new Inventory() };
  const ledger = new Ledger([general, material, pantry]);
  const carrier = new Inventory({ items: { wood: 1, berries: 1 } });

  assert.equal(ledger.deposit(carrier, 'wood', 1), 1);
  assert.equal(ledger.deposit(carrier, 'berries', 1), 1);
  assert.equal(material.inventory.count('wood'), 1);
  assert.equal(pantry.inventory.count('berries'), 1);
  assert.deepEqual(general.inventory.entries(), []);
});

test('a saved reservation still excludes rival withdrawals from the original piles', async () => {
  const { Inventory, Ledger } = await import('../src/inventory.mjs');
  const stores = [{ id: 'pile', priority: 1, inventory: new Inventory({ items: { wood: 2 } }) }];
  const ledger = new Ledger(stores);
  ledger.reserve('build', { wood: 1 });

  const saved = JSON.parse(JSON.stringify(ledger.snapshot()));
  const restored = new Ledger(saved.stores, saved.reservations);
  const worker = new Inventory();
  assert.equal(restored.withdrawFrom('pile', worker, 'wood', 2), 1);
  assert.equal(restored.available('wood'), 0);
  assert.equal(restored.takeReserved('build', 'pile', worker), 1);
  assert.equal(worker.count('wood'), 2);
  assert.equal(restored.count('wood'), 0);
});

test('a shortage in one pile cannot hide supplies or let a later job take earlier reservations', async () => {
  const { Inventory, Ledger } = await import('../src/inventory.mjs');
  const first = { id: 'first', priority: 4, inventory: new Inventory({ items: { wood: 2 } }) };
  const second = { id: 'second', priority: 1, inventory: new Inventory({ items: { wood: 2 } }) };
  const ledger = new Ledger([first, second]);
  ledger.reserve('earlier', { wood: 1 });
  ledger.reserve('later', { wood: 1 });
  first.inventory.take('wood', 1);
  const carrier = new Inventory();

  assert.equal(ledger.available('wood'), 2);
  assert.equal(ledger.summary()[0].available, 2);
  assert.equal(ledger.takeReserved('later', 'first', carrier), 0);
  assert.equal(ledger.takeReserved('earlier', 'first', carrier), 1);
  assert.deepEqual(ledger.reconcile(), ['later']);
});

test('only one colonist can hold a job and a second plan does not duplicate its work', async () => {
  const { JobBoard } = await import('../src/jobs.mjs');
  const board = new JobBoard();
  const target = { x: 5, y: -2, z: 26 };
  const plan = board.add('build', target, { block: 'wall' });

  assert.equal(board.add('build', target, { block: 'wall' }), null);
  assert.equal(board.claim(plan.id, 'ina'), true);
  assert.equal(board.claim(plan.id, 'leo'), false);
  assert.equal(board.unclaim(plan.id, 'leo'), false);
  assert.equal(board.unclaim(plan.id, 'ina'), true);
  assert.equal(board.claim(plan.id, 'leo'), true);
  board.complete(plan.id);
  assert.equal(board.claim(plan.id, 'ina'), false);
  assert.ok(board.add('build', target, { block: 'floor' }));
});

test('job priorities and ownership survive serialization', async () => {
  const { JobBoard } = await import('../src/jobs.mjs');
  const board = new JobBoard();
  const work = board.add('mine', { x: 0, y: 1, z: 2 });
  const rescue = board.add('haul', { x: 1, y: 0, z: 2 }, { priority: 5 });

  assert.equal(board.ordered()[0].id, rescue.id);
  assert.equal(board.claim(rescue.id, 'eli'), true);
  const restored = new JobBoard(JSON.parse(JSON.stringify(board.snapshot())));
  assert.equal(restored.get(rescue.id).owner, 'eli');
  assert.deepEqual(restored.ordered().map(job => job.id), [work.id]);
  assert.equal(restored.cancel(rescue.id), true);
  assert.equal(restored.get(rescue.id).state, 'canceled');
});

const cell = { x: 1, y: 0, z: 26 };
const learned = new Set(['survival', 'farm', 'carpentry', 'metalworking', 'mechanics', 'chemistry', 'industry']);

test('a recipe commits the complete batch once and waits for a manual assembly', async () => {
  const { makeStation, startProcess, stepProcess, applyStationAction } = await import('../src/production.mjs');
  const station = makeStation('bench', 'workbench', cell);
  station.inventory.add('wood', 1);
  assert.equal(startProcess(station, 'planks', { manual: true }).ok, false);
  assert.equal(station.inventory.count('wood'), 1);
  station.inventory.add('wood', 1);
  assert.equal(startProcess(station, 'planks', { manual: true }).ok, true);
  assert.equal(startProcess(station, 'planks', { manual: true }).ok, false);
  assert.equal(station.inventory.count('wood'), 0);
  assert.equal(stepProcess(station, 30).state, 'working');
  assert.equal(station.output.count('planks'), 0);
  assert.equal(applyStationAction(station, 'assemble').ok, false);
  assert.equal(applyStationAction(station, 'place').ok, true);
  stepProcess(station, 5);
  assert.equal(applyStationAction(station, 'assemble').ok, true);
  assert.equal(stepProcess(station, 8).state, 'done');
  assert.equal(station.output.count('planks'), 4);
  assert.equal(stepProcess(station, 10).state, 'idle');
  assert.equal(station.output.count('planks'), 4);
});

test('kiln draft raises heat before firing and must fall again for unloading', async () => {
  const { makeStation, startProcess, stepProcess, applyStationAction, stationStatus } = await import('../src/production.mjs');
  const station = makeStation('kiln', 'kiln', cell);
  station.inventory.addAll({ clay: 2, wood: 1 });
  assert.equal(startProcess(station, 'fired_bricks', { manual: true, technology: learned }).ok, true);
  for (const action of ['load', 'fuel', 'ignite']) assert.equal(applyStationAction(station, action).ok, true);
  stepProcess(station, 4);
  assert.equal(stationStatus(station).stage, 'Cocción');
  assert.equal(applyStationAction(station, 'unload').ok, false);
  assert.equal(applyStationAction(station, 'draft', 57).ok, true);
  stepProcess(station, 8);
  assert.ok(stationStatus(station).meters.find(meter => meter.id === 'heat').value > 55);
  assert.equal(stationStatus(station).stage, 'Enfriado');
  assert.equal(applyStationAction(station, 'unload').ok, false);
  assert.equal(applyStationAction(station, 'open_flue').ok, true);
  stepProcess(station, 4);
  assert.equal(applyStationAction(station, 'unload').ok, true);
  assert.equal(stepProcess(station, 4).state, 'done');
  assert.equal(station.output.count('brick'), 3);
  assert.equal(station.output.count('ash'), 1);
});

test('carpentry requires measurement, cutting and finish in order', async () => {
  const { makeStation, startProcess, stepProcess, applyStationAction } = await import('../src/production.mjs');
  const station = makeStation('bench', 'carpentry', cell);
  station.inventory.addAll({ wood: 2 });
  assert.equal(startProcess(station, 'planed_planks', { manual: true, technology: learned }).ok, true);
  assert.equal(applyStationAction(station, 'measure_piece').ok, false);
  assert.equal(applyStationAction(station, 'gauge', 50).ok, true);
  assert.equal(applyStationAction(station, 'measure_piece').ok, true);
  stepProcess(station, 3);
  assert.equal(applyStationAction(station, 'chisel_edge').ok, false);
  assert.equal(applyStationAction(station, 'saw_board').ok, true);
  stepProcess(station, 4);
  assert.equal(applyStationAction(station, 'chisel_edge').ok, true);
  assert.equal(stepProcess(station, 4).state, 'done');
  assert.equal(station.output.count('planks'), 6);
});

test('the virtual chemistry table accepts only measured pours, mixing and filtration', async () => {
  const { makeStation, startProcess, stepProcess, applyStationAction } = await import('../src/production.mjs');
  const station = makeStation('lab', 'chemistry', cell);
  station.inventory.addAll({ crystal: 1, clean_water: 1, ash: 1 });
  assert.equal(startProcess(station, 'aether_solution', { manual: true, technology: learned }).ok, true);
  assert.equal(applyStationAction(station, 'pour').ok, false);
  assert.equal(applyStationAction(station, 'measure', 55).ok, true);
  assert.equal(applyStationAction(station, 'pour').ok, true);
  stepProcess(station, 3);
  assert.equal(applyStationAction(station, 'filter').ok, false);
  assert.equal(applyStationAction(station, 'stir').ok, true);
  stepProcess(station, 5);
  assert.equal(applyStationAction(station, 'filter').ok, true);
  assert.equal(stepProcess(station, 4).state, 'done');
  assert.equal(station.output.count('aether_solution'), 2);
  assert.equal(station.output.count('spectral_sample'), 1);
});

test('the forge needs repeated strikes and poorly aimed strikes shorten tool life', async () => {
  const { makeStation, startProcess, stepProcess, applyStationAction } = await import('../src/production.mjs');
  const auto = makeStation('auto', 'forge', cell);
  const manual = makeStation('manual', 'forge', cell);
  for (const station of [auto, manual]) station.inventory.addAll({ copper_ingot: 1, wood: 1, charcoal: 1 });
  assert.equal(startProcess(auto, 'copper_pick', { technology: learned }).ok, true);
  assert.equal(stepProcess(auto, 30).state, 'done');
  assert.equal(startProcess(manual, 'copper_pick', { manual: true, technology: learned }).ok, true);
  assert.equal(applyStationAction(manual, 'feed_ember').ok, true);
  applyStationAction(manual, 'bellows', 57);
  stepProcess(manual, 6);
  assert.equal(applyStationAction(manual, 'force', 85).ok, true);
  assert.equal(applyStationAction(manual, 'strike').ok, true);
  stepProcess(manual, 5);
  assert.equal(applyStationAction(manual, 'settle').ok, false);
  assert.equal(applyStationAction(manual, 'strike').ok, true);
  assert.equal(applyStationAction(manual, 'strike').ok, true);
  stepProcess(manual, 5);
  assert.equal(applyStationAction(manual, 'settle').ok, true);
  assert.equal(stepProcess(manual, 6).state, 'done');
  const good = auto.output.takeWithData('copper_pick');
  const rough = manual.output.takeWithData('copper_pick');
  assert.ok(good.durability > rough.durability);
});

test('a blocked station keeps a single completed batch across a save and a retry', async () => {
  const { Inventory } = await import('../src/inventory.mjs');
  const { makeStation, startProcess, stepProcess, stationSnapshot } = await import('../src/production.mjs');
  const station = makeStation('bench', 'workbench', cell);
  station.output = new Inventory({ slots: 1, items: { stone: 1 } });
  station.inventory.add('wood', 2);

  assert.equal(startProcess(station, 'planks').ok, true);
  assert.equal(stepProcess(station, 20).state, 'blocked');
  const saved = JSON.parse(JSON.stringify(stationSnapshot(station)));
  const restored = makeStation(saved.id, saved.kind, saved, saved);
  assert.equal(stepProcess(restored, 20).state, 'blocked');
  restored.output.take('stone', 1);
  assert.equal(stepProcess(restored, 0.1).state, 'done');
  assert.equal(stepProcess(restored, 0.1).state, 'idle');
  assert.equal(restored.output.count('planks'), 4);
  assert.equal(restored.inventory.count('wood'), 0);
});

test('canceling an untouched batch returns the original ingredients with their ages', async () => {
  const { ITEMS } = await import('../src/inventory.mjs');
  const { makeStation, startProcess, cancelProcess } = await import('../src/production.mjs');
  const campfire = makeStation('hearth', 'campfire', cell);
  campfire.inventory.add('berries', 2, { age: ITEMS.berries.shelfLife - 1 });
  campfire.inventory.add('wood', 1);
  assert.equal(startProcess(campfire, 'cooked_meal', { manual: true }).ok, true);
  assert.equal(cancelProcess(campfire).ok, true);
  assert.equal(campfire.inventory.count('wood'), 1);
  assert.deepEqual(campfire.inventory.decay(1), [{ id: 'berries', amount: 2 }]);
});

test('canceling a blocked finished batch releases its products exactly once', async () => {
  const { Inventory } = await import('../src/inventory.mjs');
  const { makeStation, startProcess, stepProcess, cancelProcess } = await import('../src/production.mjs');
  const station = makeStation('bench', 'workbench', cell);
  station.output = new Inventory({ slots: 1, items: { stone: 1 } });
  station.inventory.add('wood', 2);
  assert.equal(startProcess(station, 'planks').ok, true);
  assert.equal(stepProcess(station, 20).state, 'blocked');

  assert.deepEqual(cancelProcess(station).outputs, { planks: 4 });
  assert.equal(cancelProcess(station).ok, false);
  assert.deepEqual(station.output.entries(), [['stone', 1]]);
});

test('a manufacturing chain uses the intermediate workshop products as physical stock', async () => {
  const { makeStation, startProcess, stepProcess } = await import('../src/production.mjs');
  const first = makeStation('bench', 'workbench', cell);
  const second = makeStation('carpenter', 'carpentry', cell);
  const third = makeStation('assembler', 'assembly', cell);
  first.inventory.add('wood', 2);
  assert.equal(startProcess(first, 'planks').ok, true);
  assert.equal(stepProcess(first, 30).state, 'done');
  assert.equal(first.output.transferTo(second.inventory, 'planks', 2), 2);
  assert.equal(startProcess(second, 'wooden_joint', { technology: learned }).ok, true);
  assert.equal(stepProcess(second, 30).state, 'done');
  assert.equal(second.output.transferTo(third.inventory, 'wooden_joint', 1), 1);
  third.inventory.add('copper_ingot', 1);
  assert.equal(startProcess(third, 'axle', { technology: learned }).ok, true);
  assert.equal(stepProcess(third, 30).state, 'done');
  assert.equal(first.output.count('planks'), 2);
  assert.equal(second.inventory.count('planks'), 0);
  assert.equal(second.output.count('wooden_joint'), 1);
  assert.equal(third.inventory.count('wooden_joint'), 0);
  assert.equal(third.output.count('axle'), 1);
});

test('restock rules include queued lots and products already waiting on the output shelf', async () => {
  const { Inventory, Ledger } = await import('../src/inventory.mjs');
  const { JobBoard } = await import('../src/jobs.mjs');
  const { makeStation, planStockRules } = await import('../src/production.mjs');
  const ledger = new Ledger([{ id: 'store', inventory: new Inventory({ items: { wood: 9, planks: 3 } }) }]);
  const board = new JobBoard();
  const station = makeStation('bench', 'workbench', cell);
  board.add('craft', cell, { recipeId: 'planks' });
  station.output.add('planks', 1);

  assert.deepEqual(planStockRules({ planks: 8 }, ledger, board, [station], learned), []);
  assert.deepEqual(planStockRules({ planks: 9 }, ledger, board, [station], learned), [{ recipeId: 'planks', count: 1 }]);
  assert.deepEqual(planStockRules({ planks: 9 }, ledger, board, [], learned), []);
});
