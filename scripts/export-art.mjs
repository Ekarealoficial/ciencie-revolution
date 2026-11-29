import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { makeMaterialAtlas, sampleSpriteSheet } from '../src/art.mjs';

const table = Uint32Array.from({ length: 256 }, (_, start) => {
  let value = start;
  for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

function chunk(name, bytes) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(bytes.length);
  header.write(name, 4, 'ascii');
  let crc = 0xffffffff;
  for (const value of header.subarray(4)) crc = (crc >>> 8) ^ table[(crc ^ value) & 255];
  for (const value of bytes) crc = (crc >>> 8) ^ table[(crc ^ value) & 255];
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([header, bytes, checksum]);
}

function png({ width, height, pixels }) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const info = Buffer.alloc(13);
  info.writeUInt32BE(width, 0);
  info.writeUInt32BE(height, 4);
  info[8] = 8;
  info[9] = 6;
  const stride = width * 4 + 1;
  const data = Buffer.alloc(height * stride);
  const source = Buffer.from(pixels);
  for (let y = 0; y < height; y++) source.copy(data, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([signature, chunk('IHDR', info), chunk('IDAT', deflateSync(data)), chunk('IEND', Buffer.alloc(0))]);
}

const directory = new URL('../assets/', import.meta.url);
mkdirSync(directory, { recursive: true });
const atlas = makeMaterialAtlas();
const sprites = sampleSpriteSheet();
writeFileSync(new URL('terreno.png', directory), png(atlas));
writeFileSync(new URL('criaturas-y-colonos.png', directory), png(sprites));
writeFileSync(new URL('sprites.json', directory), JSON.stringify(sprites.entries, null, 2) + '\n');

const emblem = [
  '.oooooo.',
  'ooYYYYoo',
  'oYooooYo',
  'oYoYYoYo',
  'oYoYYoYo',
  'oYooooYo',
  'ooYYYYoo',
  '.oooooo.',
];
const colors = { o: [46, 55, 42, 255], Y: [235, 183, 99, 255], '.': [0, 0, 0, 0] };
const pixels = Uint8Array.from(emblem.flatMap(row => [...row].flatMap(pixel => colors[pixel])));
writeFileSync(new URL('marca.png', directory), png({ width: 8, height: 8, pixels }));
