import { ITEMS } from './inventory.mjs';
import { CAPACITY } from './liquids.mjs';

const machines = new Set(['axle', 'gear', 'waterwheel', 'conveyor', 'pump']);
const directional = new Set(['conveyor', 'pump']);
const conduits = new Set(['pipe', 'channel', 'tank']);
const bearingsWear = new Map([['waterwheel', 0.125], ['axle', 0.125], ['gear', 0.25]]);
const serviceThreshold = 35;
const fullCondition = 100;
const packetLimit = 96;
const searchLimit = 160;

const directions = new Map([
  ['east', [1, 0, 0]], ['south', [0, 1, 0]], ['west', [-1, 0, 0]], ['north', [0, -1, 0]],
]);
const up = [0, 0, 1];
const down = [0, 0, -1];
const pumpIntakes = [...directions.values(), down];
const neighbors = [...directions.values(), up, down];

const locator = ({ x, y, z }) => [x, y, z].join(',');
const position = ({ x, y, z }) => ({ x, y, z });
const offset = ({ x, y, z }, [dx, dy, dz]) => ({ x: x + dx, y: y + dy, z: z + dz });
const around = (cell, offsets = neighbors) => offsets.map(delta => offset(cell, delta));
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z);
const canOrient = orientation => orientation === 'auto' || directions.has(orientation);
const front = node => offset(node, directions.get(node.orientation));
const isConveyor = node => node?.block === 'conveyor';
const receivesFrom = (belt, from) => belt.orientation === 'auto'
  || (belt.z === from.z && distance(front(belt), from) !== 0);
const sendsTo = (belt, to) => belt.orientation === 'auto' ? distance(belt, to) === 1 : distance(front(belt), to) === 0;

function reachesStore(belt, store) {
  const automatic = belt.orientation === 'auto';
  const outlet = automatic ? belt : front(belt);
  const x = Math.max(store.x, Math.min(outlet.x, store.x + store.width - 1));
  const y = Math.max(store.y, Math.min(outlet.y, store.y + store.height - 1));
  return distance(outlet, { x, y, z: store.z }) <= (automatic ? 1 : 0);
}

function reserveIncoming(incoming, { storeId, item }, amount) {
  const totals = incoming.get(storeId) ?? new Map();
  const count = (totals.get(item) ?? 0) + amount;
  if (count > 0) totals.set(item, count);
  else totals.delete(item);
  if (totals.size) incoming.set(storeId, totals);
  else incoming.delete(storeId);
}

function accepts(store, item, game, incoming) {
  if (!store || !game.storeAccepts(store, item) || !store.inventory.canAdd(item, 1)) return false;
  const totals = incoming.get(store.id);
  if (!totals) return true;
  const combined = Object.fromEntries(totals);
  combined[item] = (totals.get(item) ?? 0) + 1;
  return store.inventory.canFit(combined);
}

function expectedLoad(store, item, incoming) {
  const { inventory } = store;
  const totals = incoming.get(store.id);
  let slots = inventory.usedSlots;
  let weight = inventory.weight;
  for (const [id, quantity] of totals ?? []) {
    const existing = inventory.count(id);
    const { stack, weight: unitWeight } = ITEMS[id];
    slots += Math.ceil((existing + quantity) / stack) - Math.ceil(existing / stack);
    weight += quantity * unitWeight;
  }
  return {
    store,
    priority: store.priority ?? 0,
    fill: Math.max(slots / inventory.slots, weight / inventory.maxWeight),
    count: inventory.count(item) + (totals?.get(item) ?? 0),
  };
}

const prefer = (a, b) => b.priority - a.priority || a.fill - b.fill || a.count - b.count;

export class WorkshopNetwork {
  constructor(saved) {
    this.nodes = new Map((saved?.nodes ?? []).map(node => {
      const orientation = directional.has(node.block) && canOrient(node.orientation) ? node.orientation : 'auto';
      const condition = Number.isFinite(node.condition) ? Math.max(0, Math.min(fullCondition, node.condition)) : fullCondition;
      return [locator(node), { ...node, orientation, condition }];
    }));
    this.packets = (saved?.packets ?? []).map(packet => ({ ...packet, path: packet.path.map(cell => ({ ...cell })) }));
    this.powered = new Set();
  }

  change(cell, block, orientation) {
    const key = locator(cell);
    if (!machines.has(block)) {
      this.nodes.delete(key);
      this.powered.delete(key);
    } else if (this.nodes.get(key)?.block === block) {
      if (orientation !== undefined) this.orient(cell, orientation);
    } else {
      this.nodes.set(key, { ...position(cell), block, orientation: 'auto', condition: fullCondition });
      if (orientation !== undefined) this.orient(cell, orientation);
      this.powered.delete(key);
    }
  }

  orient(cell, orientation) {
    const node = cell && this.nodes.get(locator(cell));
    if (!directional.has(node?.block) || !canOrient(orientation)) return false;
    node.orientation = orientation;
    return true;
  }

  repair(cell) {
    const node = cell && this.nodes.get(locator(cell));
    if (!node || node.condition === fullCondition) return false;
    node.condition = fullCondition;
    return true;
  }

  status(cell) {
    const key = cell && locator(cell);
    const node = this.nodes.get(key);
    return node ? { ...node, powered: this.powered.has(key), needsRepair: node.condition <= serviceThreshold } : null;
  }

  maintenance() {
    return [...this.nodes.values()]
      .filter(node => node.condition <= serviceThreshold)
      .sort((a, b) => a.condition - b.condition)
      .map(node => this.status(node));
  }

  waterMoving(wheel, liquids) {
    return around(wheel).some(cell => {
      const water = liquids.get(cell.x, cell.y, cell.z);
      if (water?.kind !== 'water' || water.amount < 4) return false;
      const current = liquids.current?.(cell.x, cell.y, cell.z);
      if (current?.falling || current?.flowX || current?.flowY) return true;
      return around(cell, pumpIntakes).some(next => {
        if (!liquids.canContain(next.x, next.y, next.z)) return false;
        const receiver = liquids.get(next.x, next.y, next.z);
        return receiver?.kind !== 'lava' && water.amount - (receiver?.amount ?? 0) >= 3;
      });
    });
  }

  step(game) {
    const queue = [...this.nodes.values()].filter(node => node.block === 'waterwheel'
      && node.condition > 0 && this.waterMoving(node, game.liquids));
    this.powered = new Set(queue.map(locator));
    for (let i = 0; i < queue.length; i++) {
      for (const cell of around(queue[i])) {
        const key = locator(cell);
        const node = this.nodes.get(key);
        if (!node || node.condition <= 0 || this.powered.has(key)) continue;
        this.powered.add(key);
        queue.push(node);
      }
    }

    const operating = new Set();
    const loose = this.powered.size ? [...(game.drops ?? [])] : [];
    const incoming = this.movePackets(game, operating);
    this.pumpWater(game.liquids, operating);
    if (!this.powered.size) return;

    const load = (route, item, data) => {
      const { quality, age, durability } = data;
      const packet = { ...route, item, quality, age, durability, at: 0 };
      this.packets.push(packet);
      reserveIncoming(incoming, packet, 1);
      operating.add(locator(route.path[0]));
    };
    for (const station of game.stations ?? []) {
      if (this.packets.length >= packetLimit) break;
      for (const [item] of station.output.entries()) {
        const route = this.routeToStore(station, item, game, incoming);
        if (!route) continue;
        const data = station.output.takeWithData(item);
        if (!data) continue;
        load(route, item, data);
        break;
      }
    }
    for (const drop of loose) {
      if (this.packets.length >= packetLimit) break;
      const route = this.routeToStore(drop, drop.item, game, incoming);
      if (!route) continue;
      load(route, drop.item, drop);
      if (--drop.amount <= 0) game.drops.splice(game.drops.indexOf(drop), 1);
    }
    for (const key of this.powered) {
      const node = this.nodes.get(key);
      const wear = bearingsWear.get(node.block) ?? (operating.has(key) ? 1 : 0);
      node.condition = Math.max(0, node.condition - wear);
      if (!node.condition) this.powered.delete(key);
    }
  }

  pumpWater(liquids, operating = new Set()) {
    const isConduit = ({ x, y, z }) => conduits.has(liquids.world.getBlock(x, y, z));
    for (const key of this.powered) {
      const pump = this.nodes.get(key);
      if (pump.block !== 'pump') continue;
      const direction = directions.get(pump.orientation);
      const outlet = offset(pump, direction ?? up);
      if (!isConduit(outlet)) continue;
      const current = liquids.get(outlet.x, outlet.y, outlet.z);
      if (current?.kind === 'lava' || current?.amount >= CAPACITY) continue;

      const intakes = direction ? [offset(pump, direction.map(value => -value))] : around(pump, pumpIntakes);
      const intake = intakes.find(cell => {
        if (!isConduit(cell)) return false;
        const water = liquids.get(cell.x, cell.y, cell.z);
        return water?.kind === 'water' && water.amount > 0;
      });
      if (!intake) continue;
      const moved = liquids.drain(intake.x, intake.y, intake.z, Math.min(3, CAPACITY - (current?.amount ?? 0)));
      if (!moved) continue;
      const delivered = liquids.pour(outlet.x, outlet.y, outlet.z, 'water', moved);
      if (delivered < moved) liquids.pour(intake.x, intake.y, intake.z, 'water', moved - delivered);
      if (delivered) operating.add(key);
    }
  }

  routeToStore(origin, item, game, incoming = new Map(), onBelt = false) {
    const frontier = [];
    const previous = new Map();
    const push = (cell, from, parent = null) => {
      const key = locator(cell);
      const node = this.nodes.get(key);
      if (previous.has(key) || !isConveyor(node) || !this.powered.has(key)) return;
      if (from && !receivesFrom(node, from)) return;
      previous.set(key, parent);
      frontier.push(node);
    };
    if (onBelt) push(origin);
    else for (const neighbor of around(origin)) push(neighbor, origin);
    if (!frontier.length) return null;

    const choices = (game.stores ?? []).filter(store => accepts(store, item, game, incoming))
      .map(store => expectedLoad(store, item, incoming)).sort(prefer);
    if (!choices.length) return null;
    let best = null;
    let end = null;
    for (let i = 0; i < frontier.length && i < searchLimit; i++) {
      const cell = frontier[i];
      const choice = choices.find(candidate => reachesStore(cell, candidate.store));
      if (choice && (!best || prefer(choice, best) < 0)) {
        best = choice;
        end = locator(cell);
        if (prefer(best, choices[0]) === 0) break;
      }
      const next = cell.orientation === 'auto' ? around(cell) : [front(cell)];
      const from = locator(cell);
      for (const neighbor of next) push(neighbor, cell, from);
    }
    if (!best) return null;
    const path = [];
    for (let key = end; key !== null; key = previous.get(key)) {
      path.push({ ...position(this.nodes.get(key)), block: 'conveyor' });
    }
    return { path: path.reverse(), storeId: best.store.id };
  }

  retainsRoute(packet, store) {
    let previous = null;
    for (let index = packet.at; index < packet.path.length; index++) {
      const belt = this.nodes.get(locator(packet.path[index]));
      if (!isConveyor(belt) || !belt.condition) return false;
      if (previous && (!sendsTo(previous, belt) || !receivesFrom(belt, previous))) return false;
      previous = belt;
    }
    return previous && reachesStore(previous, store);
  }

  movePackets(game, operating = new Set()) {
    const incoming = new Map();
    const planned = new Set();
    for (const packet of this.packets) {
      const store = game.store(packet.storeId);
      if (!accepts(store, packet.item, game, incoming) || !this.retainsRoute(packet, store)) continue;
      reserveIncoming(incoming, packet, 1);
      planned.add(packet);
    }
    this.packets = this.packets.filter(packet => {
      const cell = packet.path[packet.at];
      const key = locator(cell);
      const onBelt = isConveyor(this.nodes.get(key));
      if (onBelt && !this.powered.has(key)) return true;

      if (!planned.has(packet)) {
        const route = this.routeToStore(cell, packet.item, game, incoming, onBelt);
        if (!route) return game.addDrop(packet.item, 1, cell, packet) === null;
        Object.assign(packet, route, { at: 0 });
        reserveIncoming(incoming, packet, 1);
        if (!onBelt) {
          operating.add(locator(packet.path[0]));
          return true;
        }
      }
      operating.add(key);
      if (packet.at + 1 < packet.path.length) {
        packet.at++;
        operating.add(locator(packet.path[packet.at]));
        return true;
      }
      reserveIncoming(incoming, packet, -1);
      if (game.store(packet.storeId)?.inventory.add(packet.item, 1, packet)) return false;
      return game.addDrop(packet.item, 1, cell, packet) === null;
    });
    return incoming;
  }

  powerAt(station) {
    return around(station).some(cell => this.powered.has(locator(cell))) ? 1 : 0;
  }

  snapshot() {
    return {
      nodes: [...this.nodes.values()].map(node => ({ ...node })),
      packets: this.packets.map(packet => ({ ...packet, path: packet.path.map(cell => ({ ...cell })) })),
    };
  }
}
