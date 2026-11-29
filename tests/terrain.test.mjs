import assert from 'node:assert/strict';
import test from 'node:test';
import { BIOMES, BLOCKS } from '../src/catalog.mjs';
import { CHUNK, HEIGHT, VoxelWorld } from '../src/terrain.mjs';

const chunkSample = (chunk) => {
  const sample = [];
  for (let y = 0; y < CHUNK; y++) {
    for (let x = 0; x < CHUNK; x++) {
      for (let z = 0; z < HEIGHT; z++) sample.push(chunk.getBlock(x, y, z));
    }
  }
  return sample;
};

test('el registro tiene materiales físicos, paletas y biomas con recursos y fauna propios', () => {
  assert.equal(CHUNK, 16);
  assert.ok(HEIGHT >= 80);
  for (const id of ['dirt', 'grass', 'bedrock', 'turf', 'granite', 'tin', 'aquatic_plant', 'planks', 'conveyor', 'components', 'pump']) {
    const block = BLOCKS[id];
    assert.equal(block.id, id);
    assert.equal(typeof block.solid, 'boolean');
    assert.equal(typeof block.opaque, 'boolean');
    assert.ok(block.hardness >= 0);
    assert.equal(block.palette.length, 4);
    assert.ok(block.palette.every((color) => /^#[\da-f]{6}$/i.test(color)));
  }
  assert.equal(BLOCKS.bedrock.drop, null);
  assert.equal(BLOCKS.log.drop.item, 'wood');
  assert.equal(BLOCKS.bush.drop.item, 'berries');
  assert.ok(Object.keys(BIOMES).length >= 17);
  assert.notDeepEqual(BIOMES.desert.resources, BIOMES.rainforest.resources);
  assert.notDeepEqual(BIOMES.ocean.fauna, BIOMES.mountains.fauna);
});

test('la semilla fija los bloques aunque se consulten chunks negativos en otro orden', () => {
  const a = new VoxelWorld('ramaje');
  const b = new VoxelWorld('ramaje');
  const c = new VoxelWorld('otro valle');
  const target = a.getChunk(-3, -2);
  b.getChunk(-4, -2);
  b.getChunk(-2, -2);
  const expected = chunkSample(target);
  assert.deepEqual(chunkSample(b.getChunk(-3, -2)), expected);
  assert.notDeepEqual(chunkSample(c.getChunk(-3, -2)), expected);
  assert.equal(a.getBlock(-48, -32, 2), target.getBlock(0, 0, 2));
  assert.equal(a.getBlock(-33, -17, 24), target.getBlock(15, 15, 24));
});

test('el relieve, el clima y el cauce atraviesan bordes de chunk sin discontinuidades', () => {
  const world = new VoxelWorld('ramaje');
  for (let y = 16; y < 45; y++) {
    for (const boundary of [-64, -32, -16, 0, 16, 32, 64]) {
      const west = world.column(boundary - 1, y);
      const east = world.column(boundary, y);
      assert.ok(Math.abs(west.temperature - east.temperature) < 7);
      assert.ok(Math.abs(west.humidity - east.humidity) < 0.2);
      assert.ok(Math.abs(west.ground - east.ground) <= 8);
    }
  }
  for (const y of [-17, -16, -1, 0, 15, 16]) {
    const river = Array.from({ length: 11 }, (_, dx) => world.column(8 + dx, y))
      .find((column) => column.waterline !== null);
    assert.ok(river, `río continuo en y=${y}`);
  }
});

test('el cauce inicial tiene un desnivel de cascada y su agua base es independiente de las construcciones', () => {
  const world = new VoxelWorld('ramaje');
  const upper = world.column(10, -13).waterline;
  const lower = world.column(10, -12).waterline;
  assert.ok(upper >= lower + 3);
  const chunk = world.getChunk(0, -1);
  assert.equal(chunk.liquidSpan(10, 3).maxZ, upper);
  assert.equal(chunk.liquidSpan(10, 4).maxZ, lower);
  assert.equal(world.naturalLiquid(10, -12, upper), null);
  assert.equal(world.setBlock(10, -13, upper, 'wall'), true);
  assert.equal(world.getBlock(10, -13, upper), 'wall');
  assert.deepEqual(world.naturalLiquid(10, -13, upper), { kind: 'water', amount: 16, source: false });
});

test('la exploración encuentra todos los biomas, incluidos océano y lava volcánica, sin cargar chunks', () => {
  const world = new VoxelWorld('ramaje');
  const biomes = new Set();
  let hasLava = false;
  for (let y = -1000; y <= 1000; y += 13) {
    for (let x = -1000; x <= 1000; x += 13) {
      const column = world.column(x, y);
      biomes.add(column.biome);
      if (column.undergroundBiome) biomes.add(column.undergroundBiome);
      if (!hasLava && column.biome === 'volcanic') hasLava = world.naturalLiquid(x, y, column.ground)?.kind === 'lava';
    }
  }
  assert.deepEqual([...biomes].sort(), Object.keys(BIOMES).sort());
  assert.ok(hasLava);
  assert.equal(world.chunks.size, 0);
  assert.deepEqual(world.snapshot().edits, []);
});

test('el claro inicial conserva espacio para la colonia, tala, recolección y una orilla cercana', () => {
  for (const seed of ['ramaje', 'valle seco']) {
    const world = new VoxelWorld(seed);
    for (let y = -5; y <= 6; y++) {
      for (let x = -5; x <= 6; x++) {
        assert.equal(world.surface(x, y), 26);
        assert.equal(world.getBlock(x, y, 25), 'grass');
      }
    }
    let log = false;
    let bush = false;
    let stone = false;
    let shore = false;
    for (let y = -12; y <= 12; y++) {
      for (let x = -12; x <= 12; x++) {
        const { ground, waterline } = world.column(x, y);
        log ||= world.getBlock(x, y, ground) === 'log';
        bush ||= world.getBlock(x, y, ground) === 'bush';
        stone ||= world.getBlock(x, y, ground - 1) === 'stone';
        if (waterline !== null) {
          const bank = world.column(x - 1, y);
          shore ||= bank.waterline === null && Math.abs(bank.ground - (waterline + 1)) <= 2;
          assert.deepEqual(world.naturalLiquid(x, y, waterline), { kind: 'water', amount: 16, source: false });
        }
      }
    }
    assert.ok(log && bush && stone && shore);
  }
});

test('la cueva inicial deja espacio transitable bajo roca y el corte vertical incluye su techo límite', () => {
  const world = new VoxelWorld('ramaje');
  let interior = null;
  for (let x = -21; x <= -15; x++) {
    for (let y = -8; y <= -3; y++) {
      const column = world.column(x, y);
      if (column.undergroundBiome === 'crystal_caves' && column.caveFloor + 4 < column.ground) {
        interior = { x, y, z: column.caveFloor };
      }
    }
  }
  assert.ok(interior);
  const { x, y, z } = interior;
  assert.equal(world.getBlock(x, y, z), 'air');
  assert.equal(world.getBlock(x, y, z + 1), 'air');
  assert.ok(BLOCKS[world.getBlock(x, y, z - 1)].solid);
  assert.equal(world.surface(x, y, z - 1), z);
  assert.ok(world.surface(x, y) > z + 2);
});

test('el streaming libera chunks, mantiene los trabajos fijados y recuerda ediciones dispersas', () => {
  const world = new VoxelWorld('ramaje');
  world.stream(0, 0, 1, [{ x: 400, y: -501 }]);
  assert.equal(world.chunks.size, 18);
  const origin = world.getChunk(0, 0);
  assert.equal(world.setBlock(0, 0, 26, 'wall'), true);
  assert.equal(world.setBlock(-1, 0, 25, 'air'), true);
  assert.equal(world.setBlock(0, 0, 26, 'wall'), false);
  assert.equal(world.setBlock(0, 0, 0, 'air'), false);
  assert.equal(world.revision, 2);
  assert.equal(origin.revision, 1);
  assert.equal(origin.top(0, 0), 26);
  assert.equal(origin.top(0, 0, 25), 25);
  assert.equal(world.surface(0, 0), 27);
  world.stream(1600, 1600, 1);
  assert.equal(world.chunks.size, 9);
  assert.ok(![...world.chunks.values()].includes(origin));
  assert.equal(world.getBlock(0, 0, 26), 'wall');
  assert.equal(world.chunks.size, 9);
  assert.equal(world.setBlock(0, 0, 26, 'air'), true);
  assert.equal(world.snapshot().edits.length, 1);
  assert.equal(world.snapshot().edits[0][2].length, 1);
  const loaded = VoxelWorld.fromSnapshot(JSON.parse(JSON.stringify(world.snapshot())));
  assert.equal(loaded.getBlock(-1, 0, 25), 'air');
  assert.equal(loaded.getBlock(0, 0, 26), 'air');
  assert.equal(loaded.surface(0, 0), 26);
});

test('la niebla conserva exploración, actualiza visibilidad circular y se guarda sin la vista actual', () => {
  const world = new VoxelWorld('ramaje');
  world.reveal([{ x: -0.5, y: 0.5, radius: 2 }]);
  assert.equal(world.visibility(-1, 0), 2);
  assert.equal(world.visibility(1, 0), 2);
  assert.equal(world.visibility(1, 2), 0);
  const firstRevision = world.fogRevision;
  world.reveal([{ x: -0.5, y: 0.5, radius: 2 }]);
  assert.equal(world.fogRevision, firstRevision);
  world.reveal([{ x: 28, y: 19, radius: 1 }]);
  assert.ok(world.fogRevision > firstRevision);
  assert.equal(world.visibility(-1, 0), 1);
  assert.equal(world.visibility(28, 19), 2);
  const loaded = VoxelWorld.fromSnapshot(JSON.parse(JSON.stringify(world.snapshot())));
  assert.equal(loaded.visibility(-1, 0), 1);
  assert.equal(loaded.visibility(28, 19), 1);
  assert.equal(loaded.visibility(1, 2), 0);
});
