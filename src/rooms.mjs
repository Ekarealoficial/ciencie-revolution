import { BLOCKS } from './catalog.mjs';
import { CARDINALS, Navigator, cellKey } from './navigation.mjs';
import { HEIGHT } from './terrain.mjs';

const MAX_SPAN = 16;
const MAX_RISE = 8;
const MAX_VOLUME = 1024;
const CACHE_LIMIT = 2048;
const DOORWAY = { north: [1, 0], east: [2, 1], south: [1, 2], west: [0, 1] };

const solid = block => BLOCKS[block]?.solid === true;
const safeColumn = (x, y) => Number.isSafeInteger(x) && Number.isSafeInteger(y);
const validCell = cell => cell && safeColumn(cell.x, cell.y)
  && Number.isInteger(cell.z) && cell.z >= 1 && cell.z + 1 < HEIGHT;

function extendBounds(bounds, { x, y }) {
  bounds.minX = Math.min(bounds.minX, x);
  bounds.minY = Math.min(bounds.minY, y);
  bounds.maxX = Math.max(bounds.maxX, x);
  bounds.maxY = Math.max(bounds.maxY, y);
}

function boundsAt({ x, y, z }) {
  return { minX: x, minY: y, maxX: x, maxY: y, z };
}

function noRoom(reason) {
  return { status: Object.freeze({ enclosed: false, area: 0, doorCount: 0, reason }) };
}

function survey(world, navigator, origin) {
  if (!navigator.standable(origin)) return noRoom('Busca un piso firme con dos bloques de altura libres.');
  const { z: feet } = origin;
  const highest = Math.min(feet + MAX_RISE, HEIGHT - 1);
  const blocks = new Map();

  function blockAt(x, y, z) {
    const key = `${x},${y},${z}`;
    if (!blocks.has(key)) blocks.set(key, safeColumn(x, y) ? world.getBlock(x, y, z) : 'air');
    return blocks.get(key);
  }

  function covered({ x, y, z }) {
    for (let above = z + 1; above <= highest; above++) {
      if (solid(blockAt(x, y, above))) return true;
    }
    return false;
  }

  if (blockAt(origin.x, origin.y, feet) === 'door') return noRoom('La puerta marca el límite de la habitación.');
  if (!covered(origin)) return noRoom('Falta cubierta sobre la habitación.');

  // Follow the air as well as the floor so a gap above a low wall exposes the room.
  const air = new Map([[cellKey(origin), true]]);
  const queue = [origin];
  const volumeBounds = boundsAt(origin);

  function enqueue(x, y, z) {
    const cell = { x, y, z };
    const key = cellKey(cell);
    if (air.has(key) || solid(blockAt(x, y, z))) return;
    air.set(key, true);
    queue.push(cell);
  }

  for (const cell of queue) {
    const { x, y, z } = cell;
    if (z <= feet + 1 && blockAt(x, y, feet) === 'door') {
      if (solid(blockAt(x, y, feet + 1)) || !solid(blockAt(x, y, feet - 1))
        || !solid(blockAt(x, y, feet + 2))) {
        return noRoom('La puerta necesita piso, dos bloques de paso y un dintel.');
      }
      // A door is passable to actors but closes both levels for the room survey.
      air.set(cellKey(cell), false);
      continue;
    }
    extendBounds(volumeBounds, cell);
    if (!safeColumn(x, y) || queue.length > MAX_VOLUME
      || volumeBounds.maxX - volumeBounds.minX >= MAX_SPAN || volumeBounds.maxY - volumeBounds.minY >= MAX_SPAN) {
      return noRoom('La habitación supera el tamaño que se puede inspeccionar.');
    }
    if (!covered(cell)) return noRoom('Hay una abertura hacia el exterior.');
    if (z === feet && !solid(blockAt(x, y, feet - 1))) return noRoom('Hay una abertura en el piso.');

    for (const [dx, dy] of CARDINALS) enqueue(x + dx, y + dy, z);
    if (z > feet) enqueue(x, y, z - 1);
    if (z < highest) enqueue(x, y, z + 1);
  }

  // Count the continuous floor an actor can traverse at the queried elevation.
  const interior = [origin];
  const keys = new Set([cellKey(origin)]);
  const bounds = boundsAt(origin);
  const exits = new Set();
  for (const cell of interior) {
    extendBounds(bounds, cell);
    for (const [dx, dy] of CARDINALS) {
      const neighbor = { x: cell.x + dx, y: cell.y + dy, z: feet };
      const key = cellKey(neighbor);
      if (keys.has(key)) continue;
      const { x, y } = neighbor;
      if (air.get(key) && air.get(`${x},${y},${feet + 1}`)) {
        keys.add(key);
        interior.push(neighbor);
      } else if (blockAt(x, y, feet) === 'door' && !exits.has(key)) {
        const outside = { x: x + dx, y: y + dy, z: feet };
        if (!air.get(cellKey(outside)) && safeColumn(outside.x, outside.y)
          && [0, -1, 1].some(dz => navigator.canStep(neighbor, { ...outside, z: feet + dz }))) {
          exits.add(key);
        }
      }
    }
  }
  return { status: Object.freeze({ enclosed: true, area: interior.length, bounds: Object.freeze(bounds), doorCount: exits.size }), keys };
}

export class RoomSurvey {
  constructor(world) {
    this.world = world;
    this.navigator = new Navigator(world);
    this.revision = world.revision;
    this.cache = new Map();
  }

  inspect(cell) {
    if (!validCell(cell)) return noRoom('Selecciona una celda al nivel de los pies.').status;
    if (this.revision !== this.world.revision) {
      this.revision = this.world.revision;
      this.cache.clear();
    }
    const key = cellKey(cell);
    const cached = this.cache.get(key);
    if (cached) return cached;

    const { status, keys = [key] } = survey(this.world, this.navigator, cell);
    for (const floorKey of keys) {
      this.cache.set(floorKey, status);
      if (this.cache.size > CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value);
    }
    return status;
  }
}

export function shelterPlan(origin, facing = 'south') {
  if (!validCell(origin) || origin.z + 2 >= HEIGHT || !safeColumn(origin.x + 2, origin.y + 2)
    || !Object.hasOwn(DOORWAY, facing)) return [];

  const { x: startX, y: startY, z } = origin;
  const [doorX, doorY] = DOORWAY[facing];
  const lower = [];
  const upper = [];
  const roof = [];
  const roofSpans = [];
  for (let dy = 0; dy < 3; dy++) {
    for (let dx = 0; dx < 3; dx++) {
      const x = startX + dx;
      const y = startY + dy;
      const center = dx === 1 && dy === 1;
      const door = dx === doorX && dy === doorY;
      if (!center) lower.push({ x, y, z, building: door ? 'door' : 'wall' });
      if (!center && !door) upper.push({ x, y, z: z + 1, building: 'wall' });
      const covering = { x, y, z: z + 2, building: 'roof' };
      (center || door ? roofSpans : roof).push(covering);
    }
  }
  return [...lower, ...upper, ...roof, ...roofSpans];
}
