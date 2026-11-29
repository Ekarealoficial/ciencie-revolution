import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CROPS, seasonAt, cropStatus, growCrop, cropYield } from '../src/crops.mjs';
import { Inventory, ITEMS } from '../src/inventory.mjs';
import { VoxelWorld } from '../src/terrain.mjs';

const prairie = new VoxelWorld('ramaje').column(3, 2);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} ≈ ${expected}`);

test('el calendario avanza cada cinco días y vuelve a primavera después de invierno', () => {
  assert.deepEqual([1, 5, 6, 10, 11, 15, 16, 20, 21].map(day => seasonAt(day).id),
    ['spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter', 'winter', 'spring']);
  const spring = cropStatus({ crop: 'grain' }, prairie, 1);
  const summer = cropStatus({ crop: 'grain' }, prairie, 6);
  assert.ok(summer.temperature > spring.temperature);
  assert.ok(summer.humidity < spring.humidity);
});

test('una parcela de una partida antigua mantiene el ritmo inicial y la cosecha de grano', () => {
  const farm = JSON.parse('{"planted":true,"growth":0,"watered":0}');
  const status = growCrop(farm, prairie, 1, 90);
  close(farm.growth, 0.9972);
  assert.equal(status.ready, false);
  assert.equal(growCrop(farm, prairie, 1, 0.3).ready, true);
  assert.equal(farm.growth, 1);
  assert.deepEqual(cropYield(farm), { grain: 3, seeds: 1 });
});

test('los nabos admiten un suelo frío y los frijoles esperan una temperatura mayor', () => {
  const cold = { temperature: 8, humidity: 0.48 };
  assert.equal(cropStatus({ crop: 'turnip' }, cold, 1).canSow, true);
  const coldBeans = cropStatus({ crop: 'bean' }, cold, 1);
  assert.equal(coldBeans.canSow, false);
  assert.equal(coldBeans.reason, 'Temperatura demasiado baja');
  assert.equal(cropStatus({ crop: 'bean' }, prairie, 1).canSow, true);
  assert.equal(cropStatus({ crop: 'turnip' }, cold, 6).canSow, false);
  assert.equal(cropStatus({ crop: 'turnip' }, cold, 11).canSow, true);
});

test('el invierno detiene el crecimiento y el cultivo reanuda su progreso en primavera', () => {
  const farm = { crop: 'grain', planted: true, growth: 0.3, watered: 0.6 };
  const winter = growCrop(farm, prairie, 16, 15);
  assert.equal(winter.growth, 0.3);
  assert.equal(winter.needsWater, false);
  assert.equal(farm.planted, true);
  assert.ok(farm.watered < 0.6);
  assert.ok(growCrop(farm, prairie, 21, 15).growth > 0.3);
});

test('una hortaliza madura sigue disponible en invierno y no pide agua', () => {
  const farm = { crop: 'turnip', planted: true, growth: 1, watered: 0 };
  const ripe = growCrop(farm, prairie, 16, 15);
  assert.equal(ripe.ready, true);
  assert.equal(ripe.needsWater, false);
  assert.equal(ripe.canSow, false);
  assert.equal(ripe.reason, null);
  assert.deepEqual(cropYield(farm), { turnip: 2, turnip_seed: 1 });
});

test('un frijol crece más en suelo húmedo o con riego entregado a la parcela', () => {
  const dry = { temperature: 22, humidity: 0.1 };
  const humid = { temperature: 22, humidity: 0.65 };
  const farm = { crop: 'bean', planted: true, growth: 0, watered: 0 };
  const dryGrowth = growCrop({ ...farm }, dry, 1, 25);
  const humidGrowth = growCrop({ ...farm }, humid, 1, 25);
  const irrigatedGrowth = growCrop({ ...farm, watered: 1 }, dry, 1, 25);
  assert.ok(humidGrowth.growth > dryGrowth.growth);
  assert.ok(irrigatedGrowth.growth > dryGrowth.growth);
  assert.equal(dryGrowth.needsWater, true);
  assert.equal(irrigatedGrowth.needsWater, false);
});

test('dividir el tiempo de simulación da el mismo crecimiento incluso cuando se agota el agua', () => {
  const climate = { temperature: 22, humidity: 0.1 };
  const combined = { crop: 'bean', planted: true, growth: 0.1, watered: 0.3 };
  const divided = { ...combined };
  growCrop(combined, climate, 1, 50);
  for (let step = 0; step < 500; step++) growCrop(divided, climate, 1, 0.1);
  assert.equal(combined.watered, 0);
  assert.equal(divided.watered, 0);
  close(divided.growth, combined.growth);
});

test('los productos y semillas de los dos cultivos nuevos sobreviven al guardar inventario', () => {
  const inventory = new Inventory();
  assert.equal(CROPS.turnip.seed, 'turnip_seed');
  assert.equal(CROPS.bean.seed, 'bean_seed');
  assert.ok(inventory.addAll(cropYield({ crop: 'turnip' })));
  assert.ok(inventory.addAll(cropYield({ crop: 'bean' })));
  const restored = new Inventory(JSON.parse(JSON.stringify(inventory.snapshot())));
  assert.deepEqual(Object.fromEntries(restored.entries()), { turnip: 2, turnip_seed: 1, beans: 4, bean_seed: 2 });
  assert.ok(ITEMS.turnip.food > 0);
  assert.ok(ITEMS.beans.food > 0);
});
