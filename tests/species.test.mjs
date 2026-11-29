import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as actors from '../src/actors.mjs';
import { Inventory, ITEMS } from '../src/inventory.mjs';

const { createCreature, createSettler, restoreActor, snapshotActor } = actors;
const cell = { x: 0, y: 0, z: 1 };
const roundTrip = actor => restoreActor(JSON.parse(JSON.stringify(snapshotActor(actor))));

test('founders remain settlers with distinct species profiles and familiar human colors', () => {
  const human = createSettler('h', 'Inés', cell, 0);
  const elf = createSettler('e', 'Sorin', cell, 0, { species: 'elf' });
  const orc = createSettler('o', 'Mara', cell, 0, { species: 'orc' });
  assert.deepEqual([human.species, elf.species, orc.species], ['human', 'elf', 'orc']);
  assert.equal(human.appearance.shirt, '#af6a40');
  assert.equal(human.appearance.skin, '#b97551');
  assert.equal(new Set([human, elf, orc].map(actor => actor.appearance.hairStyle)).size, 3);
  for (const actor of [human, elf, orc]) {
    assert.equal(actor.kind, 'settler');
    assert.ok(actor.inventory instanceof Inventory);
    assert.ok(actors.HUMAN_SPECIES[actor.species].label);
    assert.deepEqual(Object.keys(actor.equipment), ['head', 'torso', 'legs', 'feet', 'hands', 'back', 'accessory']);
  }
});

test('mixed families inherit natural traits deterministically and use their own clothing profile', () => {
  const elfGenes = { skin: '#c9ab88', hair: '#e2d0b3', hairStyle: 'braid', eyes: '#7ea48d' };
  const orcGenes = { skin: '#62864b', hair: '#422b30', hairStyle: 'crest', eyes: '#eab677' };
  const first = createSettler('a', 'Sorin', cell, 0, { species: 'elf', genetics: { ...elfGenes, shirt: '#ffffff' } });
  const second = createSettler('b', 'Mara', cell, 0, { species: 'orc', genetics: orcGenes });
  first.appearance.hair = '#010101';
  first.appearance.hairStyle = 'swept';
  first.appearance.shirt = '#ffffff';

  assert.equal(typeof actors.inheritGenetics, 'function');
  const options = actors.inheritGenetics(first, second, 'semilla');
  assert.deepEqual(actors.inheritGenetics(second, first, 'semilla'), options);
  assert.ok(['elf', 'orc'].includes(options.species));
  assert.deepEqual(Object.keys(options.genetics).sort(), ['eyes', 'hair', 'hairStyle', 'skin']);
  for (const [trait, value] of Object.entries(options.genetics)) {
    assert.ok([elfGenes[trait], orcGenes[trait]].includes(value), `${trait} comes from a parent's natural traits`);
  }
  const child = createSettler('c', 'Luz', cell, 2, options);
  assert.deepEqual(child.genetics, options.genetics);
  assert.equal(child.appearance.hair, options.genetics.hair);
  assert.equal(child.appearance.hairStyle, options.genetics.hairStyle);
  assert.notEqual(child.appearance.shirt, '#ffffff');
  assert.equal(first.genetics.hair, elfGenes.hair);
  assert.equal(first.genetics.hairStyle, elfGenes.hairStyle);
  assert.equal(first.genetics.shirt, undefined);
});

test('v1 settlers pick up human genetics without losing their saved appearance or gear', () => {
  const legacy = {
    id: 'legacy', kind: 'settler', name: 'Teo', cell, profileIndex: 1,
    appearance: { skin: '#ab804e', hair: '#552c2a', shirt: '#309988', trousers: '#324d59' },
    equipment: { head: 'leather_cap' }, inventory: { slots: 12, maxWeight: 29, items: { wood: 3 } },
  };
  const restored = restoreActor(legacy);
  assert.equal(restored.species, 'human');
  assert.equal(restored.appearance.skin, '#ab804e');
  assert.equal(restored.appearance.shirt, '#309988');
  assert.equal(restored.appearance.trousers, '#324d59');
  assert.equal(restored.genetics.hair, '#552c2a');
  assert.equal(restored.genetics.hairStyle, restored.appearance.hairStyle);
  assert.match(restored.genetics.eyes, /^#[\da-f]{6}$/);
  assert.equal(restored.equipment.head, 'leather_cap');
  assert.equal(restored.inventory.count('wood'), 3);
});

test('settler saves retain styled appearance, natural traits and equipped item condition', () => {
  const actor = createSettler('elf', 'Sorin', cell, 1, { species: 'elf' });
  const genes = { ...actor.genetics };
  actor.appearance.hair = '#14253a';
  actor.appearance.hairStyle = 'curls';
  actor.equipment.torso = { id: 'woven_tunic', quality: 64, durability: 31 };
  const restored = roundTrip(actor);
  assert.equal(restored.species, 'elf');
  assert.equal(restored.appearance.hair, '#14253a');
  assert.equal(restored.appearance.hairStyle, 'curls');
  assert.deepEqual(restored.genetics, genes);
  assert.deepEqual(restored.equipment.torso, { id: 'woven_tunic', quality: 64, durability: 31 });
  restored.genetics.hair = '#bbbbbb';
  assert.equal(actor.genetics.hair, genes.hair);
});

test('donkeys and llamas have pack slots and carry genuine loads across saves', () => {
  for (const kind of ['donkey', 'llama']) {
    const actor = createCreature(kind, kind, cell, 'ramaje');
    assert.ok(actor, `${kind} exists as a creature`);
    assert.equal(actor.kind, kind);
    assert.equal(actor.species, kind);
    assert.ok(actor.inventory instanceof Inventory);
    assert.equal(actor.inventory.slots, actors.PACK_SPECIES[kind].slots);
    assert.ok(actor.inventory.slots > 12);
    assert.equal(actor.inventory.maxWeight, actor.stats.carry);
    assert.equal(actor.inventory.maxWeight, actors.PACK_SPECIES[kind].maxWeight);
    assert.deepEqual(Object.keys(actor.equipment), ['blanket', 'saddle', 'pack']);
    assert.deepEqual(actors.EQUIPMENT_SLOTS[kind], Object.keys(actor.equipment));
    assert.match(actor.appearance.skin, /^#[\da-f]{6}$/);
    assert.ok(actor.appearance.variant);
    assert.deepEqual(createCreature(kind, kind, cell, 'ramaje').appearance, actor.appearance);

    assert.equal(actor.inventory.add('stone', 45), 45);
    assert.equal(actor.inventory.add('egg', 2, { age: 27 }), 2);
    assert.equal(actor.inventory.canAdd('stone', 20), false);
    actor.equipment.blanket = 'animal_blanket';
    actor.equipment.saddle = { id: 'pack_saddle', quality: 84, durability: 58 };
    actor.equipment.pack = { id: 'saddlebags', quality: 75, durability: 62 };
    const restored = roundTrip(actor);
    assert.deepEqual(restored.appearance, actor.appearance);
    assert.deepEqual(restored.equipment, actor.equipment);
    assert.equal(restored.inventory.count('stone'), 45);
    assert.equal(restored.inventory.takeWithData('egg').age, 27);
  }
});

test('clothing and tack use actual durable items with sprite-kit metadata', () => {
  const inventory = new Inventory({ slots: 16, maxWeight: 40 });
  const gear = [
    ['cloth_hood', 'head', 'hood'], ['woven_tunic', 'torso', 'tunic'],
    ['leather_trousers', 'legs', 'trousers'], ['traveler_cloak', 'back', 'cloak'],
    ['wool_scarf', 'accessory', 'scarf'], ['animal_blanket', 'blanket', 'blanket'],
    ['pack_saddle', 'saddle', 'saddle'], ['saddlebags', 'pack', 'pack'],
  ];
  for (const [id, slot, shape] of gear) {
    assert.equal(inventory.add(id, 1, { quality: 61, durability: 12 }), 1, `${id} is stocked`);
    assert.equal(ITEMS[id].slot, slot);
    assert.equal(ITEMS[id].visual.shape, shape);
    assert.match(ITEMS[id].visual.color, /^#[\da-f]{6}$/);
    assert.match(ITEMS[id].visual.accent, /^#[\da-f]{6}$/);
    assert.deepEqual(inventory.takeWithData(id), { id, quality: 61, durability: 12 });
  }
});
