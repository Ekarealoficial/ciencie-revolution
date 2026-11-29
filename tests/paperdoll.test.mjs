import assert from 'node:assert/strict';
import test from 'node:test';
import * as art from '../src/art.mjs';
import { Inventory } from '../src/inventory.mjs';

const look = {
  skin: '#bb8059', hair: '#473437', eyes: '#389179', hairStyle: 'braid',
  shirt: '#b66c50', trousers: '#536275',
};
const settler = { kind: 'settler', species: 'human', facing: 0, activity: 'idle', appearance: look };

function hasInk(layer) {
  return layer.pixels.some((value, index) => index % 4 === 3 && value > 0);
}

function namedLayers(actor, frame = 0) {
  assert.equal(typeof art.actorLayers, 'function');
  return new Map(art.actorLayers(actor, frame).map(layer => [layer.layer, layer]));
}

test('independent sprite layers reproduce the same pixels as the in-game composite', () => {
  for (let facing = 0; facing < 4; facing++) {
    const actor = { ...settler, facing, activity: 'mine', equipment: { back: 'leather_pack', hands: 'copper_pick' } };
    const pixels = new Uint8Array(40 * 48 * 4);
    const layers = namedLayers(actor, 1);
    for (const name of ['body', 'hair-back', 'hair-front', 'torso', 'legs', 'feet', 'back', 'tool']) {
      assert.ok(layers.has(name), `missing ${name}`);
      assert.ok(hasInk(layers.get(name)), `empty ${name}`);
    }
    const names = [...layers.keys()];
    assert.equal(names.indexOf('back') < names.indexOf('body'), facing < 2);
    for (const layer of layers.values()) {
      assert.equal(layer.width, 40);
      assert.equal(layer.height, 48);
      for (let i = 0; i < pixels.length; i += 4) {
        if (layer.pixels[i + 3]) pixels.set(layer.pixels.subarray(i, i + 4), i);
      }
    }
    assert.deepEqual(art.actorPixels(actor, 1).pixels, pixels);
    assert.ok(pixels.subarray(42 * 40 * 4, 43 * 40 * 4).some((value, index) => index % 4 === 3 && value === 255));
    assert.equal(pixels.subarray(43 * 40 * 4).some(Boolean), false);
  }
});

test('species and inherited looks change pixels and their sprite cache keys', () => {
  const basedOnGenetics = { ...settler, appearance: { shirt: look.shirt, trousers: look.trousers }, genetics: look };
  const alternatives = [
    { ...settler, species: 'elf' },
    { ...settler, species: 'orc' },
    { ...settler, appearance: { ...look, hairStyle: 'crest' } },
    { ...settler, appearance: { ...look, eyes: '#a64c25' } },
    { ...settler, appearance: { ...look, shirt: '#426e53' } },
    { ...basedOnGenetics, genetics: { ...look, skin: '#754535' } },
  ];
  for (const actor of alternatives) {
    assert.notEqual(art.actorArtKey(settler, 0), art.actorArtKey(actor, 0));
    assert.notDeepEqual(art.actorPixels(settler, 0).pixels, art.actorPixels(actor, 0).pixels);
  }
  assert.equal(art.actorArtKey(settler, 0), art.actorArtKey({ ...settler, species: undefined }, 0));
  assert.deepEqual(art.actorPixels(settler, 0).pixels, art.actorPixels(basedOnGenetics, 0).pixels);
});

test('catalog equipment and per-piece visual data can be swapped on an actor', () => {
  const geared = { ...settler, equipment: { head: 'leather_cap', torso: 'leather_vest', hands: 'copper_pick' } };
  const saved = { ...geared, equipment: { ...geared.equipment, head: { id: 'leather_cap', quality: 75, durability: 70 } } };
  assert.equal(art.actorArtKey(geared, 0), art.actorArtKey(saved, 0));
  assert.deepEqual(art.actorPixels(geared, 0).pixels, art.actorPixels(saved, 0).pixels);
  const recolored = { ...geared, equipment: { ...geared.equipment,
    torso: { id: 'leather_vest', visual: { shape: 'tunic', color: '#386a88', accent: '#ecbd80' } },
  } };
  const legs = namedLayers(geared).get('legs').pixels;
  assert.deepEqual(namedLayers(recolored).get('legs').pixels, legs);
  for (const actor of [settler, recolored, { ...geared, equipment: { ...geared.equipment, hands: 'iron_axe' } }]) {
    assert.notEqual(art.actorArtKey(geared, 0), art.actorArtKey(actor, 0));
    assert.notDeepEqual(art.actorPixels(geared, 0).pixels, art.actorPixels(actor, 0).pixels);
  }
});

test('pack animal cargo follows real inventory weight even when equipment stays in place', () => {
  const inventory = new Inventory({ maxWeight: 60 });
  const animal = { kind: 'llama', facing: 0, activity: 'idle', inventory,
    equipment: { blanket: 'animal_blanket', saddle: 'pack_saddle', pack: 'saddlebags' } };
  const empty = art.actorArtKey(animal, 0);
  const emptyPixels = art.actorPixels(animal, 0).pixels;
  assert.equal(namedLayers(animal).has('cargo'), false);
  for (const name of ['blanket', 'saddle', 'pack']) assert.ok(hasInk(namedLayers(animal).get(name)));
  inventory.add('wood', 3);
  const light = art.actorArtKey(animal, 0);
  const lightPixels = art.actorPixels(animal, 0).pixels;
  assert.ok(hasInk(namedLayers(animal).get('cargo')));
  inventory.add('wood', 2);
  assert.equal(art.actorArtKey(animal, 0), light);
  inventory.add('wood', 35);
  assert.equal(inventory.weight, 40);
  assert.notEqual(art.actorArtKey(animal, 0), light);
  assert.notEqual(art.actorArtKey(animal, 0), empty);
  assert.notDeepEqual(art.actorPixels(animal, 0).pixels, lightPixels);
  assert.notDeepEqual(emptyPixels, lightPixels);
  inventory.take('wood', 40);
  assert.equal(art.actorArtKey(animal, 0), empty);
  assert.deepEqual(art.actorPixels(animal, 0).pixels, emptyPixels);
});

test('the editable atlas maps nonempty sprite layers into its RGBA image', () => {
  assert.equal(typeof art.samplePaperdollSheet, 'function');
  const sheet = art.samplePaperdollSheet();
  assert.deepEqual(sheet.anchor, { x: 20, y: 43 });
  assert.equal(sheet.pixels.length, sheet.width * sheet.height * 4);
  const origins = new Set();
  for (const entry of sheet.entries) {
    const { x, y, width, height, layer, variant, frame } = entry;
    assert.ok(x >= 0 && y >= 0 && x + width <= sheet.width && y + height <= sheet.height);
    assert.equal(width, 40);
    assert.equal(height, 48);
    assert.equal(typeof layer, 'string');
    assert.equal(typeof variant, 'string');
    assert.ok(Number.isInteger(frame));
    assert.equal(origins.has(`${x},${y}`), false);
    origins.add(`${x},${y}`);
    const rows = Array.from({ length: height }, (_, row) => ((y + row) * sheet.width + x) * 4);
    assert.ok(rows.some(start => hasInk({ pixels: sheet.pixels.subarray(start, start + width * 4) })));
  }
  for (const species of ['human', 'elf', 'orc', 'donkey', 'llama']) {
    const bodies = sheet.entries.filter(entry => entry.species === species && entry.layer === 'body');
    assert.deepEqual(new Set(bodies.map(entry => entry.facing)), new Set([0, 1, 2, 3]));
    assert.ok(bodies.some(entry => entry.activity === 'walk' && entry.frame === 3));
  }
  for (const layer of ['hair-front', 'hair-back', 'torso', 'tool', 'blanket', 'saddle', 'pack', 'cargo']) {
    assert.ok(sheet.entries.some(entry => entry.layer === layer), `missing ${layer}`);
  }
});
