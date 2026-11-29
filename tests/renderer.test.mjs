import test from 'node:test';
import assert from 'node:assert/strict';
import * as renderer from '../src/renderer.mjs';
import * as art from '../src/art.mjs';

const almost = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

test('isometric projection inverts to the same world plane at a negative coordinate and at zoom', () => {
  const camera = { x: -10.2, y: 4.7, z: 24.5, zoom: 1.62 };
  const expected = { x: -11.125, y: 7.3, z: 19 };
  const screen = renderer.projectPoint(camera, 980, 712, expected.x, expected.y, expected.z);
  const world = renderer.worldPointOnPlane(camera, 980, 712, screen.x, screen.y, expected.z);
  almost(world.x, expected.x);
  almost(world.y, expected.y);
});

test('each identified voxel face recovers the exact local coordinates', () => {
  const seen = new Set();
  for (const [x, y, z] of [[0, 0, 0], [15, 0, 2], [3, 15, 26], [15, 15, 95]]) {
    for (const face of ['top', 'east', 'south']) {
      const id = renderer.voxelFaceId(x, y, z, face);
      assert.ok(id > 0 && !seen.has(id));
      seen.add(id);
      assert.deepEqual(renderer.faceFromId(id), { x, y, z, face });
    }
  }
});

test('the material atlas uses nearest-neighbor tile margins and fully transparent details', () => {
  const atlas = art.makeMaterialAtlas();
  assert.equal(atlas.pixels.length, atlas.width * atlas.height * 4);
  const grass = atlas.rect('grass', 'top');
  const sprout = atlas.rect('sprout', 'top');
  const alpha = (u, v) => atlas.pixels[(Math.floor(u * atlas.width) + Math.floor(v * atlas.height) * atlas.width) * 4 + 3];
  assert.equal(alpha(grass[0], grass[1]), 255);
  assert.equal(alpha(sprout[0], sprout[1]), 0);
  assert.ok(alpha((sprout[2] + sprout[0]) / 2, (sprout[3] + sprout[1]) / 2) > 0);
});

test('equipment, viewing direction and work change the actual colonist sprite pixels', () => {
  const actor = { kind: 'settler', facing: 0, activity: 'idle', appearance: { shirt: '#de8543' }, equipment: {} };
  const idle = art.actorPixels(actor, 0).pixels;
  assert.deepEqual(idle, art.actorPixels(actor, 0).pixels);
  assert.notDeepEqual(idle, art.actorPixels({ ...actor, facing: 2 }, 0).pixels);
  assert.notDeepEqual(idle, art.actorPixels({ ...actor, equipment: { head: 'iron_helmet', back: 'pack' } }, 0).pixels);
  assert.notDeepEqual(art.actorPixels({ ...actor, activity: 'mine' }, 1).pixels, art.actorPixels({ ...actor, activity: 'mine' }, 3).pixels);
});

test('saved equipment objects share sprite pixels and cache keys with equipped item IDs', () => {
  const actor = {kind:'settler', facing:0, activity:'idle', appearance:{}, equipment:{}};
  const live = { ...actor, equipment:{ head:'iron_helmet', hands:'stone_pick' } };
  const saved = { ...actor, equipment:{ head:{ id:'iron_helmet', quality:40 }, hands:{ id:'stone_pick', durability:37 } } };
  assert.deepEqual(art.actorPixels(saved, 0),art.actorPixels(live, 0));
  assert.equal(art.actorArtKey(saved, 0),art.actorArtKey(live, 0));
});
