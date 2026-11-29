import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCKS } from '../src/catalog.mjs';
import { projectPoint } from '../src/renderer.mjs';
import { makeIsometricTileset } from '../src/tileset.mjs';

const faces = ['top', 'east', 'south'];
const atlas = makeIsometricTileset();
const entryFor = (material, variant = 0) => atlas.entries.find(entry => (
  entry.family === atlas.materials[material] && entry.variant === variant
));
const read = (x, y) => [...atlas.pixels.subarray((y * atlas.width + x) * 4, (y * atlas.width + x) * 4 + 4)];
const at = (entry, x, y) => read(entry.x + x, entry.y + y);

test('the PNG-compatible stamp has a diamond top, two visible walls, and a transparent surround', () => {
  assert.ok(atlas.pixels instanceof Uint8Array);
  assert.equal(atlas.pixels.length, atlas.width * atlas.height * 4);
  const grass = entryFor('grass');
  assert.equal(grass.width, 44);
  assert.equal(grass.height, 42);
  const camera = { x: 0, y: 0, z: 1, zoom: 1 };
  const project = point => {
    const projected = projectPoint(camera, 0, 0, ...point);
    return [projected.x + grass.width / 2, projected.y];
  };
  assert.deepEqual(grass.faces.top, [[0,0,1], [1,0,1], [1,1,1], [0,1,1]].map(project));
  assert.deepEqual(grass.faces.east, [[1,0,1], [1,1,1], [1,1,0], [1,0,0]].map(project));
  assert.deepEqual(grass.faces.south, [[1,1,1], [0,1,1], [0,1,0], [1,1,0]].map(project));
  for (const [x, y] of [[0,0], [43,0], [0,41], [43,41], [-1,20], [44,23]]) {
    assert.equal(at(grass, x, y)[3], 0);
  }
  for (const [x, y] of [[22,5], [32,24], [12,24]]) assert.equal(at(grass, x, y)[3], 255);
  assert.ok(at(grass, 22, 5)[1] > at(grass, 22, 5)[0], 'grass must read green');
  assert.ok(at(grass, 32, 30)[0] > at(grass, 32, 30)[1], 'the exposed east wall must read as soil');
});

test('every nearest-neighbor sample across opaque face UVs stays inside the painted face', () => {
  const stamp = entryFor('grass');
  for (const face of faces) {
    const [start, right, end, left] = atlas.coords('grass', face);
    assert.ok(Math.abs(end[0] - right[0] - left[0] + start[0]) < 1e-12);
    assert.ok(Math.abs(end[1] - right[1] - left[1] + start[1]) < 1e-12);
    const [a,b,c,d] = stamp.faces[face];
    const winding = Math.sign((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]));
    const inside = (x,y) => {
      const vertices = [a,b,c,d,a];
      return vertices.slice(0, 4).every(([x0,y0], i) => {
        const [x1,y1] = vertices[i + 1];
        return ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)) * winding >= 0;
      });
    };
    for (let i = 0; i <= 50; i++) for (let j = 0; j <= 50; j++) {
      const u = start[0] + (right[0] - start[0]) * i / 50 + (left[0] - start[0]) * j / 50;
      const v = start[1] + (right[1] - start[1]) * i / 50 + (left[1] - start[1]) * j / 50;
      const x = Math.floor(u * atlas.width), y = Math.floor(v * atlas.height);
      assert.ok(inside(x + 0.5 - stamp.x, y + 0.5 - stamp.y), `${face}: ${i},${j}`);
      assert.equal(read(x, y)[3], 255);
    }
  }
});

test('catalog materials share related tiles and preserve painted variation', () => {
  for (const material of Object.keys(BLOCKS)) {
    if (material !== 'air') assert.ok(entryFor(material), material);
  }
  assert.equal(atlas.materials.window, atlas.materials.glass);
  assert.equal(atlas.materials.floor, atlas.materials.planks);
  assert.equal(atlas.materials.stonecut, atlas.materials.wall);
  const patch = entry => Array.from({ length: 17 }, (_, y) => (
    Array.from({ length: 23 }, (_, x) => at(entry, x + 10, y + 2))
  ));
  assert.notDeepEqual(patch(entryFor('grass')), patch(entryFor('grass', 1)));
  assert.notDeepEqual(patch(entryFor('sand')), patch(entryFor('snow')));
  assert.notDeepEqual(patch(entryFor('granite')), patch(entryFor('crystal')));
  const glass = entryFor('glass');
  assert.ok(at(glass, 22, 10)[3] >= 32 && at(glass, 22, 10)[3] < 255);
});

test('flowers leave enough transparent pixels for the vegetation to read against the landscape', () => {
  const flower = entryFor('flower');
  let painted = 0;
  for (let y = 0; y < flower.height; y++) for (let x = 0; x < flower.width; x++) {
    if (at(flower, x, y)[3] >= 32) painted++;
  }
  assert.ok(painted > 20 && painted < 250, `${painted} solid pixels in a flower tile`);
});
