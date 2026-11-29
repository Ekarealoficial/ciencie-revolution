import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WorkshopNetwork } from '../src/networks.mjs';
import { Inventory } from '../src/inventory.mjs';

const c = (x, y, z = 1) => ({ x, y, z });
const key = ({ x, y, z }) => [x, y, z].join(',');
const power = {
  current: (x, y, z) => x === 0 && y === -1 && z === 1 ? { flowX: 1 } : null,
  get: (x, y, z) => x === 0 && y === -1 && z === 1 ? { kind: 'water', amount: 8 } : null,
  canContain: () => false,
};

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
