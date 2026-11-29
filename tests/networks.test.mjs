import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WorkshopNetwork } from '../src/networks.mjs';
import { Inventory, storeAccepts } from '../src/inventory.mjs';
import { Liquids } from '../src/liquids.mjs';

const c = (x, y, z = 1) => ({ x, y, z });
const key = ({ x, y, z }) => [x, y, z].join(',');
const power = {
  current: (x, y, z) => x === 0 && y === -1 && z === 1 ? { flowX: 1 } : null,
  get: (x, y, z) => x === 0 && y === -1 && z === 1 ? { kind: 'water', amount: 8 } : null,
  canContain: () => false,
};

function workshop(conveyors = []) {
  const network = new WorkshopNetwork();
  network.change(c(0, 0), 'waterwheel');
  network.change(c(1, 0), 'axle');
  for (const [cell, direction] of conveyors) network.change(cell, 'conveyor', direction);
  return network;
}

const store = (id, cell, priority = 1, inventory = new Inventory()) =>
  ({ ...cell, id, priority, width: 1, height: 1, inventory });

function workshopGame(stations, stores, liquids = power) {
  return {
    drops: [], liquids, stations, stores, storeAccepts,
    store(id) { return this.stores.find(entry => entry.id === id); },
    addDrop(item, amount, cell, data) {
      const drop = { item, amount, ...cell, age: data.age, quality: data.quality, durability: data.durability };
      this.drops.push(drop);
      return drop;
    },
  };
}

test('la cinta mueve un objeto por celda y conserva su carga al guardar', () => {
  const network = new WorkshopNetwork();
  network.change(c(0, 0), 'waterwheel');
  network.change(c(1, 0), 'axle');
  network.change(c(2, 0), 'conveyor');
  network.change(c(3, 0), 'conveyor');
  const source = new Inventory({ items: { planks: 1 } });
  const station = { ...c(2, -1), output: source };
  const store = { ...c(4, 0), id: 's1', width: 1, height: 1, priority: 3, inventory: new Inventory() };
  const game = { drops: [], liquids: power, stations: [station], stores: [store],
    storeAccepts: () => true, store: id => id === store.id ? store : null,
    addDrop() { assert.fail('Una cinta conectada no deja caer la carga.'); },
  };
  network.step(game);
  assert.equal(network.powerAt(station), 1);
  assert.equal(source.count('planks'), 0);
  assert.equal(store.inventory.count('planks'), 0);
  assert.equal(network.packets[0].at, 0);
  const saved = new WorkshopNetwork(JSON.parse(JSON.stringify(network.snapshot())));
  saved.step(game);
  assert.equal(saved.packets[0].at, 1);
  saved.step(game);
  assert.equal(store.inventory.count('planks'), 1);
  saved.step(game);
  assert.equal(store.inventory.count('planks'), 1);
  assert.equal(saved.packets.length, 0);
});

test('la bomba mueve agua de un tubo a otro sin crear volumen', () => {
  const network = new WorkshopNetwork();
  network.change(c(0, 0), 'waterwheel');
  network.change(c(1, 0), 'pump');
  const intake = c(2, 0), outlet = c(1, 0, 2);
  const levels = new Map([[key(intake), 13], [key(outlet), 2]]);
  const lookup = (x, y, z) => levels.get(key(c(x, y, z)));
  const liquids = {
    ...power,
    world: {getBlock: (x, y, z) => lookup(x, y, z) !== undefined ? 'pipe' : 'air'},
    get(x, y, z) {
      const quantity = lookup(x, y, z);
      return quantity > 0 ? { kind: 'water', amount: quantity } : power.get(x,y,z);
    },
    drain(x, y, z, amount) {
      const id = key(c(x, y, z));
      const moved = Math.min(levels.get(id), amount);
      levels.set(id, levels.get(id) - moved);
      return moved;
    },
    pour(x, y, z, kind, amount) {
      const id = key(c(x, y, z));
      assert.equal(kind, 'water');
      levels.set(id, levels.get(id) + amount);
      return amount;
    },
  };
  network.step({liquids, stations: [], drops: []});
  assert.equal(lookup(intake.x,intake.y,intake.z), 10);
  assert.equal(lookup(outlet.x,outlet.y,outlet.z), 5);
});

test('la salida de una cinta orientada limita el reparto hasta que se gire', () => {
  const belt = c(2, 0);
  const network = workshop([[belt, 'east']]);
  const east = store('east', c(3, 0));
  const south = store('south', c(2, 1), 4);
  const output = new Inventory({ items: { planks: 2 } });
  const game = workshopGame([{ ...c(2, -1), output }], [east, south]);

  network.step(game);
  network.step(game);
  assert.equal(east.inventory.count('planks'), 1);
  assert.equal(south.inventory.count('planks'), 0);
  assert.equal(network.orient(belt, 'up'), false);
  assert.equal(network.orient(belt, 'south'), true);
  const saved = new WorkshopNetwork(JSON.parse(JSON.stringify(network.snapshot())));
  assert.equal(saved.status(belt).orientation, 'south');
  saved.step(game);
  assert.equal(south.inventory.count('planks'), 1);
});

test('una cinta no toma recursos situados delante de su salida', () => {
  const network = workshop([[c(2, 0), 'east']]);
  const east = store('east', c(3, 0));
  const game = workshopGame([], [east]);
  game.addDrop('stone', 2, c(3, 0), {});

  network.step(game);
  network.step(game);
  assert.deepEqual(game.drops.map(drop => drop.amount), [2]);
  assert.equal(east.inventory.count('stone'), 0);
  assert.equal(network.packets.length, 0);
});

test('las cintas orientadas enlazan un giro y avanzan una sola celda cada ciclo', () => {
  const network = workshop([[c(2, 0), 'east'], [c(3, 0), 'south'], [c(3, 1), 'south']]);
  const output = new Inventory({ items: { planks: 1 } });
  const south = store('south', c(3, 2));
  const game = workshopGame([{ ...c(2, -1), output }], [south]);

  for (const position of ['2,0,1', '3,0,1', '3,1,1']) {
    network.step(game);
    assert.equal(key(network.packets[0].path[network.packets[0].at]), position);
    assert.equal(south.inventory.count('planks'), 0);
  }
  network.step(game);
  assert.equal(south.inventory.count('planks'), 1);
});

test('se elige la salida de mayor prioridad aunque haya un almacén más cerca', () => {
  const network = workshop([[c(2, 0)], [c(3, 0)], [c(4, 0)]]);
  const near = store('near', c(2, 1));
  const far = store('far', c(5, 0), 4);
  const output = new Inventory({ items: { planks: 1 } });
  const game = workshopGame([{ ...c(2, -1), output }], [near, far]);

  for (let i = 0; i < 4; i++) network.step(game);
  assert.equal(far.inventory.count('planks'), 1);
  assert.equal(near.inventory.count('planks'), 0);
});

test('dos salidas de igual prioridad reparten los envíos ya en tránsito', () => {
  const network = workshop([[c(2, 0)], [c(3, 0)], [c(2, 1)]]);
  const east = store('east', c(4, 0));
  const south = store('south', c(2, 2));
  const output = new Inventory({ items: { planks: 2 } });
  const game = workshopGame([{ ...c(2, -1), output }], [east, south]);

  network.step(game);
  network.step(game);
  assert.deepEqual(network.packets.map(packet => packet.storeId).sort(), ['east', 'south']);
  for (let i = 0; i < 2; i++) network.step(game);
  assert.equal(east.inventory.count('planks'), 1);
  assert.equal(south.inventory.count('planks'), 1);
});

test('los paquetes reservan peso y huecos del almacén antes de retirar otro objeto', () => {
  for (const limits of [{ slots: 1 }, { maxWeight: 1 }]) {
    const network = workshop([[c(2, 0)], [c(3, 0)], [c(4, 0)]]);
    const near = store('near', c(2, 1));
    const far = store('far', c(5, 0), 4, new Inventory(limits));
    const output = new Inventory({ items: { planks: 1, glass: 1 } });
    const game = workshopGame([{ ...c(2, -1), output }], [near, far]);

    network.step(game);
    network.step(game);
    assert.deepEqual(network.packets.map(packet => packet.storeId), ['far', 'near']);
    for (let i = 0; i < 2; i++) network.step(game);
    assert.equal(far.inventory.count('planks'), 1);
    assert.equal(near.inventory.count('glass'), 1);
    assert.equal(game.drops.length, 0);
  }
});

test('un producto sin salida deja pasar otro producto que sí tiene almacén', () => {
  const network = workshop([[c(2, 0)]]);
  const east = store('east', c(3, 0));
  east.filter = ['planks'];
  const output = new Inventory({ items: { glass: 1, planks: 1 } });
  const game = workshopGame([{ ...c(2, -1), output }], [east]);

  network.step(game);
  network.step(game);
  assert.equal(east.inventory.count('planks'), 1);
  assert.equal(output.count('glass'), 1);
});

test('un paquete toma la otra salida si se retira un tramo antes de llegar a él', () => {
  const network = workshop([[c(2, 0)], [c(3, 0)], [c(4, 0)], [c(2, 1)]]);
  const far = store('far', c(5, 0), 4);
  const south = store('south', c(2, 2));
  const output = new Inventory();
  output.add('hammer', 1, { quality: 68, durability: 33 });
  const game = workshopGame([{ ...c(2, -1), output }], [far, south]);

  network.step(game);
  assert.equal(network.packets[0].storeId, 'far');
  network.change(c(4, 0), 'air');
  network.step(game);
  assert.equal(key(network.packets[0].path[network.packets[0].at]), '2,1,1');
  network.step(game);
  assert.deepEqual(south.inventory.takeWithData('hammer'), { id: 'hammer', quality: 68, durability: 33 });
  assert.equal(far.inventory.count('hammer'), 0);
  assert.equal(output.count('hammer'), 0);
  assert.equal(network.packets.length, 0);
  assert.equal(game.drops.length, 0);
});

test('un paquete vuelve a planificar si el almacén deja de aceptar su carga', () => {
  for (const changeStore of [
    (game, entry) => { game.stores.splice(game.stores.indexOf(entry), 1); },
    (game, entry) => { entry.filter = ['Alimentos']; },
    (game, entry) => { entry.inventory.add('glass', 1); },
  ]) {
    const network = workshop([[c(2, 0)], [c(3, 0)], [c(2, 1)]]);
    const east = store('east', c(4, 0), 4, new Inventory({ slots: 1 }));
    const south = store('south', c(2, 2));
    const output = new Inventory({ items: { planks: 1 } });
    const game = workshopGame([{ ...c(2, -1), output }], [east, south]);

    network.step(game);
    changeStore(game, east);
    network.step(game);
    network.step(game);
    assert.equal(south.inventory.count('planks'), 1);
    assert.equal(east.inventory.count('planks'), 0);
    assert.equal(network.packets.length, 0);
    assert.equal(game.drops.length, 0);
  }
});

test('al perder su última salida se conserva una sola carga suelta', () => {
  const network = workshop([[c(2, 0)], [c(3, 0)]]);
  const east = store('east', c(4, 0));
  const output = new Inventory();
  output.add('berries', 1, { age: 42 });
  const game = workshopGame([{ ...c(2, -1), output }], [east]);

  network.step(game);
  game.stores.length = 0;
  for (let i = 0; i < 3; i++) network.step(game);
  assert.equal(network.packets.length, 0);
  assert.equal(game.drops.length, 1);
  const [drop] = game.drops;
  assert.deepEqual([drop.item, drop.amount, drop.age, key(drop)], ['berries', 1, 42, '2,0,1']);
  assert.equal(output.count('berries'), 0);
});

test('una carga suelta de una cinta bloqueada puede recogerse en el ciclo siguiente', () => {
  const network = workshop([[c(2, 0), 'east'], [c(2, 1), 'south']]);
  const east = store('east', c(3, 0));
  const south = store('south', c(2, 2));
  const output = new Inventory({ items: { planks: 1 } });
  const game = workshopGame([{ ...c(2, -1), output }], [east, south]);

  network.step(game);
  game.stores.shift();
  network.step(game);
  assert.equal(network.packets.length, 0);
  assert.equal(game.drops[0].amount, 1);
  network.step(game);
  assert.equal(network.packets.length, 1);
  assert.equal(game.drops.length, 0);
  network.step(game);
  network.step(game);
  assert.equal(south.inventory.count('planks'), 1);
  assert.equal(network.packets.length, 0);
  assert.equal(game.drops.length, 0);
});

test('una partida antigua conserva su paquete al interrumpirse la fuerza', () => {
  const belt = { ...c(2, 0), block: 'conveyor' };
  const network = new WorkshopNetwork({
    nodes: [{ ...c(0, 0), block: 'waterwheel' }, { ...c(1, 0), block: 'gear' }, belt],
    packets: [{ path: [belt], at: 0, storeId: 'east', item: 'berries', age: 51 }],
  });
  const east = store('east', c(3, 0));
  const game = workshopGame([], [east], { get: () => null });

  network.step(game);
  assert.equal(network.packets.length, 1);
  assert.equal(network.status(belt).orientation, 'auto');
  assert.equal(east.inventory.count('berries'), 0);
  game.liquids = power;
  network.step(game);
  assert.deepEqual(east.inventory.takeWithData('berries'), { id: 'berries', age: 51 });
  assert.equal(network.packets.length, 0);
  assert.equal(game.drops.length, 0);
});

test('una bomba orientada trasvasa solo entre sus caras y conserva el volumen', () => {
  const network = workshop();
  const pump = c(2, 0);
  network.change(pump, 'pump', 'east');
  const intake = c(1, 0), outlet = c(3, 0), above = c(2, 0, 2);
  network.change(intake, 'pipe');
  network.change(c(0, 1), 'axle');
  network.change(c(1, 1), 'gear');
  network.change(c(2, 1), 'axle');
  const levels = new Map([[key(intake), 12], [key(outlet), 15], [key(above), 0]]);
  const liquids = new Liquids({
    getBlock: (x, y, z) => levels.has(key(c(x, y, z))) ? 'pipe' : 'air',
    naturalLiquid(x, y, z) {
      const amount = levels.get(key(c(x, y, z)));
      return amount > 0 ? { kind: 'water', amount } : power.get(x, y, z);
    },
  });
  const amountAt = cell => liquids.get(cell.x, cell.y, cell.z)?.amount ?? 0;
  const game = workshopGame([], [], liquids);

  network.step(game);
  assert.deepEqual([amountAt(intake), amountAt(outlet), amountAt(above)], [11, 16, 0]);
  const condition = network.status(pump).condition;
  network.step(game);
  assert.equal(network.status(pump).condition, condition);
  network.orient(pump, 'auto');
  network.step(game);
  assert.deepEqual([amountAt(intake), amountAt(outlet), amountAt(above)], [11, 13, 3]);
});

test('se mantiene una carga sobre una cinta desgastada hasta repararla', () => {
  const belt = c(2, 0);
  const network = new WorkshopNetwork({ nodes: [
    { ...c(0, 0), block: 'waterwheel' }, { ...c(1, 0), block: 'axle' },
    { ...belt, block: 'conveyor', condition: 1 },
  ] });
  const output = new Inventory();
  const east = store('east', c(3, 0));
  const game = workshopGame([{ ...c(2, -1), output }], [east]);

  network.step(game);
  assert.equal(network.status(belt).condition, 1);
  output.add('planks', 1);
  network.step(game);
  assert.equal(network.status(belt).condition, 0);
  const saved = new WorkshopNetwork(JSON.parse(JSON.stringify(network.snapshot())));
  saved.step(game);
  assert.equal(saved.maintenance()[0].condition, 0);
  assert.equal(saved.packets.length, 1);
  assert.equal(east.inventory.count('planks'), 0);
  assert.equal(saved.repair(belt), true);
  assert.equal(saved.repair(belt), false);
  assert.equal(saved.maintenance().length, 0);
  saved.step(game);
  assert.equal(east.inventory.count('planks'), 1);
  assert.equal(saved.packets.length, 0);
});
