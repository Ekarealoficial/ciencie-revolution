import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SaveService, autosaveId } from '../src/saves.mjs';

const snapshot = (mode = 'survival') => ({
  version: 1, seed: 'ramaje', mode, hours: 42.6, elapsed: 600.1,
  world: { seed: 'ramaje', modified: [[1, 2, 3]] }, liquids: { overrides: [] },
  units: [{ id: 'colono-1' }], stations: [], stores: [], jobs: {}, research: ['farm'],
});

test('guardados manuales, automáticos y de creativo tienen ranuras independientes', async () => {
  const saves = new SaveService({ indexedDB: null, storage: null });
  const manual = await saves.save('Campamento', snapshot());
  await saves.save('Auto colonia', snapshot(), autosaveId('survival'));
  await saves.save('Auto creativo', snapshot('creative'), autosaveId('creative'));
  assert.equal((await saves.list()).length, 3);
  const read = await saves.get(manual.id);
  assert.deepEqual(read.data, snapshot());
  read.data.units.length = 0;
  assert.deepEqual((await saves.get(manual.id)).data.units, snapshot().units);
  await saves.remove(manual.id);
  await assert.rejects(saves.get(manual.id), /no está disponible/);
  assert.equal((await saves.list()).length, 2);
});

test('exportar e importar conserva datos y agrega una ranura nueva', async () => {
  const saves = new SaveService({ indexedDB: null, storage: null });
  const manual = await saves.save('Ramaje', snapshot());
  const clone = await saves.import(await saves.export(manual.id));
  assert.notEqual(clone.id, manual.id);
  assert.deepEqual((await saves.get(clone.id)).data, snapshot());
  await assert.rejects(saves.import('{"format":"otra"}'), /no corresponde/);
  await assert.rejects(saves.import('{"__proto__":{"privilegio":true}}'), /incompatible/);
});

test('el almacenamiento alternativo restaura ranuras entre instancias', async () => {
  const entries = new Map();
  const storage = { getItem: key => entries.get(key), setItem: (key, value) => entries.set(key, value) };
  const writer = new SaveService({ indexedDB: null, storage });
  const slot = await writer.save('Campamento persistente', snapshot());
  const reader = new SaveService({ indexedDB: null, storage });
  assert.equal((await reader.get(slot.id)).data.hours, 42.6);
  assert.equal((await reader.list())[0].day, 2);
});
