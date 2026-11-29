import assert from 'node:assert/strict';
import test from 'node:test';
import { BLOCKS } from '../src/catalog.mjs';
import { Navigator } from '../src/navigation.mjs';
import { BUILDINGS } from '../src/production.mjs';
import { RoomSurvey, shelterPlan } from '../src/rooms.mjs';
import { HEIGHT } from '../src/terrain.mjs';

const FEET = 6;

class TestWorld {
  revision = 0;
  reads = 0;
  blocks = new Map();

  constructor(baseBlock = (x, y, z) => z < FEET ? 'stone' : 'air') {
    this.baseBlock = baseBlock;
  }

  getBlock(x, y, z) {
    assert.ok(++this.reads < 10000, 'La inspección debe acotar sus lecturas.');
    return this.blocks.get(`${x},${y},${z}`) ?? this.baseBlock(x, y, z);
  }

  setBlock(x, y, z, block) {
    this.blocks.set(`${x},${y},${z}`, block);
    this.revision++;
  }
}

function rectangularRoom(world, { width = 5, depth = 4, height = 2, door = true } = {}) {
  for (let y = 0; y < depth; y++) {
    for (let x = 0; x < width; x++) {
      const gate = door && x === 2 && y === depth - 1;
      const border = x === 0 || x === width - 1 || y === 0 || y === depth - 1;
      if (gate) world.setBlock(x, y, FEET, 'door');
      if (border && !gate) {
        for (let dz = 0; dz < height; dz++) world.setBlock(x, y, FEET + dz, 'wall');
      }
      if (gate) world.setBlock(x, y, FEET + 2, 'wall');
      world.setBlock(x, y, FEET + height, 'stone');
    }
  }
}

test('reconoce un interior cubierto y reutiliza su estado al caminar dentro', () => {
  const world = new TestWorld();
  rectangularRoom(world);
  const rooms = new RoomSurvey(world);
  const interior = { x: 1, y: 1, z: FEET };
  const result = rooms.inspect(interior);
  assert.equal(result.enclosed, true);
  assert.equal(result.area, 6);
  assert.equal(result.doorCount, 1);
  assert.deepEqual(result.bounds, { minX: 1, minY: 1, maxX: 3, maxY: 2, z: FEET });

  const reads = world.reads;
  assert.deepEqual(rooms.inspect({ x: 3, y: 2, z: FEET }), result);
  assert.equal(world.reads, reads);
  assert.equal(rooms.inspect({ x: 2, y: 4, z: FEET }).enclosed, false);
});

test('quitar una pieza de techo vuelve a exponer un interior ya inspeccionado', () => {
  const world = new TestWorld();
  rectangularRoom(world);
  const rooms = new RoomSurvey(world);
  const interior = { x: 1, y: 1, z: FEET };
  assert.equal(rooms.inspect(interior).enclosed, true);

  world.setBlock(3, 2, FEET + 2, 'air');
  const exposed = rooms.inspect(interior);
  assert.equal(exposed.enclosed, false);
  assert.ok(exposed.reason);
  const reads = world.reads;
  rooms.inspect(interior);
  assert.equal(world.reads, reads);

  world.setBlock(3, 2, FEET + 2, 'roof');
  assert.equal(rooms.inspect(interior).enclosed, true);
});

test('una abertura superior en el perímetro expone el interior aunque el suelo siga bloqueado', () => {
  const world = new TestWorld();
  rectangularRoom(world, { door: false });
  const rooms = new RoomSurvey(world);
  const interior = { x: 1, y: 1, z: FEET };
  assert.equal(rooms.inspect(interior).enclosed, true);
  assert.equal(rooms.inspect(interior).doorCount, 0);

  world.setBlock(1, 0, FEET + 1, 'air');
  assert.equal(rooms.inspect(interior).enclosed, false);
});

test('un agujero en el piso impide cerrar la habitación', () => {
  const world = new TestWorld();
  rectangularRoom(world);
  const rooms = new RoomSurvey(world);
  const interior = { x: 1, y: 1, z: FEET };
  world.setBlock(3, 2, FEET - 1, 'air');
  assert.equal(rooms.inspect(interior).enclosed, false);
  assert.equal(rooms.inspect({ x: 3, y: 2, z: FEET }).enclosed, false);
});

test('el techo alto conserva el interior cubierto cuando hay un mueble de un bloque', () => {
  const world = new TestWorld();
  rectangularRoom(world, { height: 4, door: false });
  world.setBlock(2, 2, FEET, 'chest');
  const rooms = new RoomSurvey(world);
  const interior = { x: 1, y: 1, z: FEET };
  assert.equal(rooms.inspect(interior).area, 5);
  assert.equal(rooms.inspect({ x: 2, y: 2, z: FEET }).enclosed, false);

  world.setBlock(1, 0, FEET + 3, 'air');
  assert.equal(rooms.inspect(interior).enclosed, false);
});

test('la puerta ofrece salida con dos bloques libres y apoyo al otro lado', () => {
  const world = new TestWorld();
  rectangularRoom(world);
  const rooms = new RoomSurvey(world);
  const interior = { x: 2, y: 2, z: FEET };
  assert.equal(rooms.inspect(interior).doorCount, 1);

  world.setBlock(2, 4, FEET - 1, 'air');
  assert.equal(rooms.inspect(interior).doorCount, 1, 'permite bajar un desnivel');

  world.setBlock(2, 4, FEET - 2, 'air');
  assert.equal(rooms.inspect(interior).enclosed, true);
  assert.equal(rooms.inspect(interior).doorCount, 0, 'descarta la caída que el habitante no puede transitar');

  world.setBlock(2, 3, FEET + 1, 'wall');
  assert.equal(rooms.inspect(interior).enclosed, false);
});

test('una extensión cubierta sin límites queda fuera del alcance de la inspección', () => {
  const world = new TestWorld((x, y, z) => z < FEET || z === FEET + 2 ? 'stone' : 'air');
  const result = new RoomSurvey(world).inspect({ x: -10000, y: 80000, z: FEET });
  assert.equal(result.enclosed, false);
  assert.ok(result.reason);
});

test('la plantilla 3 × 3 coloca los apoyos antes del techo y deja la puerta transitable', () => {
  const origin = { x: -3, y: 10, z: FEET };
  const cases = [
    ['north', { x: -2, y: 10, z: FEET }],
    ['east', { x: -1, y: 11, z: FEET }],
    ['south', { x: -2, y: 12, z: FEET }],
    ['west', { x: -3, y: 11, z: FEET }],
  ];
  for (const [facing, gate] of cases) {
    const world = new TestWorld();
    const plan = shelterPlan(origin, facing);
    assert.equal(plan.length, 24);
    assert.deepEqual(plan.filter(cell => cell.building === 'door'), [{ ...gate, building: 'door' }]);
    assert.equal(plan.filter(cell => cell.building === 'wall').length, 14);
    assert.equal(plan.filter(cell => cell.building === 'roof').length, 9);
    for (const { x, y, z, building } of plan) {
      assert.ok(x >= -3 && x <= -1 && y >= 10 && y <= 12);
      assert.equal(world.getBlock(x, y, z), 'air');
      const supportedByGround = BLOCKS[world.getBlock(x, y, z - 1)].solid;
      const supportedByRoof = building === 'roof' && [[1, 0], [0, 1], [-1, 0], [0, -1]]
        .some(([dx, dy]) => BLOCKS[world.getBlock(x + dx, y + dy, z)].solid);
      assert.ok(supportedByGround || supportedByRoof, `Falta el apoyo de ${building} en ${x}, ${y}, ${z}.`);
      world.setBlock(x, y, z, BUILDINGS[building].block);
    }

    assert.equal(world.getBlock(gate.x, gate.y, FEET + 1), 'air');
    const interior = { x: -2, y: 11, z: FEET };
    const rooms = new RoomSurvey(world);
    assert.equal(rooms.inspect(interior).area, 1);
    assert.equal(rooms.inspect(interior).doorCount, 1);
    assert.equal(new Navigator(world).canStep(interior, gate), true);
  }
  assert.deepEqual(shelterPlan(origin), shelterPlan(origin, 'south'));
});

test('la plantilla rechaza coordenadas fuera del terreno', () => {
  assert.deepEqual(shelterPlan({ x: 0, y: 0, z: HEIGHT - 2 }), []);
  assert.deepEqual(shelterPlan({ x: Number.MAX_SAFE_INTEGER, y: 0, z: FEET }), []);
});
