import assert from 'node:assert/strict';
import test from 'node:test';
import { CAPACITY, Liquids } from '../src/liquids.mjs';
import { HEIGHT, VoxelWorld } from '../src/terrain.mjs';

const key = (point) => point.join(',');

// The closed fixture isolates differences in fluid behavior from generated hills and caves.
class Basin {
  constructor(open, natural = []) {
    this.blocks = new Map(open.map((point) => [key(point), 'air']));
    this.base = new Set(natural.map(key));
    this.revision = 0;
    this.reads = 0;
  }

  getBlock(x, y, z) {
    this.reads++;
    return this.blocks.get(key([x, y, z])) ?? 'stone';
  }

  setBlock(x, y, z, block) {
    this.blocks.set(key([x, y, z]), block);
    this.revision++;
    return true;
  }

  naturalLiquid(x, y, z) {
    return this.base.has(key([x, y, z])) ? { kind: 'water', amount: 16, source: false } : null;
  }

  getChunk() {
    return { revision: this.revision };
  }
}

const line = (first, last, y = 0, z = 1) => (
  Array.from({ length: last - first + 1 }, (_, i) => [first + i, y, z])
);
const amount = (liquids, point) => liquids.get(...point)?.amount ?? 0;
const total = (liquids, cells) => cells.reduce((sum, cell) => sum + amount(liquids, cell), 0);

test('el volumen atraviesa los bordes entre chunks positivos y negativos', () => {
  const western = line(-18, -15).concat(line(-2, 1));
  const eastern = line(14, 17);
  const liquids = new Liquids(new Basin([...western, ...eastern]));

  for (const x of [-17, -1, 15]) assert.equal(liquids.pour(x, 0, 1, 'water', 20), 16);
  for (let i = 0; i < 25; i++) {
    liquids.step(64);
    assert.equal(total(liquids, western), 32);
    assert.equal(total(liquids, eastern), 16);
  }

  for (const x of [-16, 0, 16]) assert.ok(amount(liquids, [x, 0, 1]) > 0);
  const levels = eastern.map((cell) => amount(liquids, cell));
  for (let i = 1; i < levels.length; i++) assert.ok(Math.abs(levels[i] - levels[i - 1]) <= 1);
  assert.equal(CAPACITY, 16);
});

test('la gravedad llena primero la depresión y conserva el agua que se divide', () => {
  const cells = [[0, 0, 3], [0, 0, 2], ...line(-1, 1)];
  const liquids = new Liquids(new Basin(cells));
  liquids.pour(0, 0, 3, 'water', 13);
  liquids.step(1);
  assert.equal(amount(liquids, [0, 0, 2]), 13);

  for (let i = 0; i < 20; i++) liquids.step(32);
  assert.equal(amount(liquids, [0, 0, 3]), 0);
  assert.equal(amount(liquids, [0, 0, 2]), 0);
  assert.ok(amount(liquids, [-1, 0, 1]) > 0 && amount(liquids, [1, 0, 1]) > 0);
  assert.equal(total(liquids, cells), 13);
});

test('la lava cae más despacio que el agua incluso con trabajo activo', () => {
  const cells = [[1, 0, 3], [1, 0, 2], [1, 0, 1], [4, 0, 3], [4, 0, 2], [4, 0, 1]];
  const liquids = new Liquids(new Basin(cells));
  liquids.pour(...cells[0], 'water');
  liquids.pour(...cells[3], 'lava');

  liquids.step(40);
  assert.equal(amount(liquids, cells[0]), 0);
  assert.equal(amount(liquids, cells[3]), 16);
  liquids.step(40);
  liquids.step(40);

  assert.ok(amount(liquids, cells[3]) > 0 && amount(liquids, cells[3]) < 16);
  assert.equal(total(liquids, cells.slice(3)), 16);
});

test('el contacto entre agua y lava solidifica la lava y consume una unidad de agua', () => {
  const water = [15, 0, 1];
  const lava = [16, 0, 1];
  const world = new Basin([water, lava]);
  const liquids = new Liquids(world);
  liquids.pour(...water, 'water', 8);
  liquids.pour(...lava, 'lava', 12, true);
  liquids.step(20);

  assert.equal(world.getBlock(...lava), 'obsidian');
  assert.equal(liquids.get(...lava), null);
  assert.equal(amount(liquids, water), 7);
});

test('una fuente se repone durante step y se puede apagar', () => {
  const spring = [0, 0, 1];
  const liquids = new Liquids(new Basin([spring]));
  liquids.pour(...spring, 'water', 16, true);

  assert.equal(liquids.drain(...spring, 6), 6);
  assert.equal(amount(liquids, spring), 10);
  liquids.step(20);
  assert.equal(amount(liquids, spring), 16);
  assert.equal(liquids.removeSource(...spring), true);
  assert.equal(liquids.drain(...spring), 16);
  liquids.step(20);
  assert.equal(liquids.get(...spring), null);
});

test('la presión eleva agua en un vaso comunicante con un presupuesto de una celda', () => {
  const base = line(-2, 2);
  const head = [[-2, 0, 2], [-2, 0, 3]];
  const outlet = [[2, 0, 2], [2, 0, 3]];
  const all = [...base, ...head, ...outlet];
  const liquids = new Liquids(new Basin(all, [...base, ...head]));

  liquids.wake(...outlet[0]);
  for (let i = 0; i < 200; i++) {
    assert.ok(liquids.step(1) <= 1);
    assert.equal(total(liquids, all), 112);
  }

  assert.equal(amount(liquids, outlet[0]), 16);
  assert.equal(amount(liquids, head[1]), 0);
  assert.equal(amount(liquids, outlet[1]), 0);
});

test('un hueco recién abierto permite llevar agua por canales y tubos a un tanque', () => {
  const cells = line(0, 4);
  const tank = cells[3];
  const world = new Basin(cells);
  world.setBlock(...cells[1], 'stone');
  world.setBlock(...cells[2], 'pipe');
  world.setBlock(...tank, 'tank');
  const liquids = new Liquids(world);
  liquids.pour(...cells[0], 'water');
  liquids.step(50);
  assert.equal(amount(liquids, tank), 0);

  world.setBlock(...cells[1], 'channel');
  liquids.wake(...cells[1]);
  for (let i = 0; i < 35; i++) liquids.step(30);

  assert.ok(amount(liquids, tank) > 0);
  assert.equal(amount(liquids, cells[4]), 0);
  assert.equal(total(liquids, cells), 16);
});

test('un tanque contiene el agua sobre aire hasta que lo conectan a una salida', () => {
  const tank = [0, 0, 2];
  const outlet = [0, 0, 1];
  const world = new Basin([tank, outlet]);
  world.setBlock(...tank, 'tank');
  const liquids = new Liquids(world);
  liquids.pour(...tank, 'water');

  liquids.step(40);
  assert.equal(amount(liquids, tank), 16);
  assert.equal(amount(liquids, outlet), 0);
  world.setBlock(...outlet, 'pipe');
  liquids.wake(...outlet);
  liquids.step(40);
  assert.equal(amount(liquids, tank), 0);
  assert.equal(amount(liquids, outlet), 16);
});

test('el cierre de un conducto interrumpe una búsqueda de presión que estaba en curso', () => {
  const base = line(-4, 20);
  const head = [[-4, 0, 2], [-4, 0, 3]];
  const outlet = [20, 0, 2];
  const gate = [18, 0, 1];
  const world = new Basin([...base, ...head, outlet], [...base, ...head]);
  const liquids = new Liquids(world);
  liquids.wake(...outlet);
  for (let i = 0; i < 17; i++) liquids.step(1);

  world.setBlock(...gate, 'stone');
  liquids.wake(...gate);
  for (let i = 0; i < 80; i++) liquids.step(8);
  assert.equal(amount(liquids, outlet), 0);

  world.setBlock(...gate, 'pipe');
  liquids.wake(...gate);
  for (let i = 0; i < 80; i++) liquids.step(8);
  assert.equal(amount(liquids, outlet), 16);
});

test('drenar agua natural conserva la diferencia y las revisiones visuales del borde', () => {
  const natural = [-1, 1, 2];
  const world = new Basin([natural], [natural]);
  const liquids = new Liquids(world);
  const borderRevision = liquids.revisionForChunk(0, 0);
  assert.equal(liquids.entriesForChunk(-1, 0, 1).length, 0);
  assert.equal(liquids.entriesForChunk(-1, 0, 2)[0]?.amount, 16);

  assert.equal(liquids.drain(...natural, 5), 5);
  const entry = liquids.entriesForChunk(-1, 0, 2)[0];
  assert.equal(entry?.amount, 11);
  assert.equal(entry?.height, 2.6875);
  assert.ok(liquids.revisionForChunk(0, 0) > borderRevision);

  const restored = new Liquids(world, JSON.parse(JSON.stringify(liquids.snapshot())));
  assert.equal(amount(restored, natural), 11);
  assert.equal(restored.drain(...natural), 11);
  const empty = new Liquids(world, JSON.parse(JSON.stringify(restored.snapshot())));
  assert.equal(empty.get(...natural), null);
});

test('las aguas naturales en reposo no generan lecturas de terreno por actualización', () => {
  const cells = line(-20, 20);
  const world = new Basin(cells, cells);
  const liquids = new Liquids(world);

  assert.equal(liquids.step(40), 0);
  assert.equal(world.reads, 0);
  liquids.drain(0, 0, 1, 6);
  assert.equal(liquids.step(0), 0);
  assert.equal(liquids.step(1), 1);
  assert.ok(world.reads < 100);
});

test('los mecanismos y el renderizado comparten dirección de corriente y caída', () => {
  const spillway = [0, 0, 3];
  const liquids = new Liquids(new Basin([spillway, [0, 0, 2], [1, 0, 3]]));
  liquids.pour(...spillway, 'water');

  const motion = liquids.current(...spillway);
  assert.deepEqual(motion, { falling: true, flowX: 1, flowY: 0 });
  const { falling, flowX, flowY } = liquids.entriesForChunk(0, 0, 4)[0];
  assert.deepEqual({ falling, flowX, flowY }, motion);
  assert.equal(liquids.current(0, 0, 2), null);
});

test('un chunk descargado recibe agua y la recupera al cargar una partida', () => {
  const world = new VoxelWorld('liquid-border');
  const y = -17;
  const z = HEIGHT - 4;
  const channel = line(-18, -15, y, z);
  for (const [x] of channel) {
    world.setBlock(x, y, z - 1, 'stone');
    world.setBlock(x, y - 1, z, 'stone');
    world.setBlock(x, y + 1, z, 'stone');
  }
  world.setBlock(-19, y, z, 'stone');
  world.setBlock(-14, y, z, 'stone');
  world.stream(-17, y, 0);
  const liquids = new Liquids(world);
  liquids.pour(-17, y, z, 'water');
  for (let i = 0; i < 20; i++) liquids.step(40);

  assert.equal(world.chunks.size, 1);
  assert.ok(!world.chunks.has('-1,-2'));
  assert.ok(amount(liquids, [-16, y, z]) > 0);
  assert.equal(total(liquids, channel), 16);

  const restoredWorld = VoxelWorld.fromSnapshot(JSON.parse(JSON.stringify(world.snapshot())));
  const restoredLiquids = new Liquids(restoredWorld, JSON.parse(JSON.stringify(liquids.snapshot())));
  restoredWorld.stream(-16, y, 0);
  assert.equal(amount(restoredLiquids, [-16, y, z]), amount(liquids, [-16, y, z]));
  assert.equal(total(restoredLiquids, channel), 16);
});

test('las capas naturales y su delta aparecen con el techo inclusivo en terreno real', () => {
  const world = new VoxelWorld('liquid-span');
  const x = 13;
  const y = 0;
  const z = world.column(x, y).waterline;
  assert.ok(Number.isInteger(z));
  const liquids = new Liquids(world);
  const top = liquids.entriesForChunk(0, 0, z).find((entry) => entry.x === x && entry.y === y && entry.z === z);
  assert.equal(top?.amount, 16);
  assert.ok(top?.depth > 1);
  assert.equal(liquids.entriesForChunk(0, 0, z - 1).some((entry) => entry.z === z), false);

  assert.equal(liquids.drain(x, y, z, 4), 4);
  assert.equal(world.naturalLiquid(x, y, z)?.amount, 16);
  const delta = liquids.entriesForChunk(0, 0, z).find((entry) => entry.x === x && entry.y === y && entry.z === z);
  assert.equal(delta?.height, z + 0.75);
});

test('una caída natural inicia su animación en el labio del cauce', () => {
  const world = new VoxelWorld('liquid-falls');
  const liquids = new Liquids(world);
  const z = world.column(10, -13).waterline;
  const lip = liquids.entriesForChunk(0, -1, z).find((entry) => entry.x === 10 && entry.y === -13 && entry.z === z);

  assert.equal(lip?.falling, true);
  assert.ok(lip?.flowY > 0);
  assert.equal(liquids.current(10, -14, z)?.falling, false);
});
