const locator = ({ x, y, z }) => [x, y, z].join(',');

const nodes = new Set(['axle', 'gear', 'waterwheel', 'conveyor', 'pump']);
const neighbors = [
  [1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
];
const around = (cell, directions = neighbors) => directions.map(([dx, dy, dz]) => ({
  x: cell.x + dx, y: cell.y + dy, z: cell.z + dz,
}));
const adjacent = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) <= 1;
const nearStore = (cell, store) => {
  const x = Math.max(store.x, Math.min(cell.x, store.x + store.width - 1));
  const y = Math.max(store.y, Math.min(cell.y, store.y + store.height - 1));
  return adjacent(cell, { x, y, z: store.z });
};

export class WorkshopNetwork {
  constructor(saved) {
    this.nodes = new Map((saved?.nodes ?? []).map(node => [locator(node), node]));
    this.packets = saved?.packets ?? [];
    this.powered = new Set();
  }

  change(cell, block) {
    const key = locator(cell);
    if (nodes.has(block)) this.nodes.set(key, { ...cell, block });
    else this.nodes.delete(key);
  }

  waterMoving(wheel, liquids) {
    return around(wheel).some(cell => {
      const water = liquids.get(cell.x, cell.y, cell.z);
      if (water?.kind !== 'water' || water.amount < 4) return false;
      const current = liquids.current?.(cell.x, cell.y, cell.z);
      if (current?.falling || current?.flowX || current?.flowY) return true;
      return around(cell, neighbors.slice(0, 4).concat([[0, 0, -1]])).some(next => {
        if (!liquids.canContain(next.x, next.y, next.z)) return false;
        const receiver = liquids.get(next.x, next.y, next.z);
        return receiver?.kind !== 'lava' && water.amount - (receiver?.amount ?? 0) >= 3;
      });
    });
  }

  step(game) {
    const queue = [...this.nodes.values()].filter(node => node.block === 'waterwheel'
      && this.waterMoving(node, game.liquids));
    this.powered = new Set(queue.map(locator));
    for (let i = 0; i < queue.length; i++) {
      for (const cell of around(queue[i])) {
        const key = locator(cell);
        const node = this.nodes.get(key);
        if (!node || this.powered.has(key)) continue;
        this.powered.add(key);
        queue.push(node);
      }
    }
    this.movePackets(game);
    this.pumpWater(game.liquids);
    if (!this.powered.size) return;

    for (const station of game.stations) {
      if (this.packets.length >= 96) break;
      const [earliest] = station.output.entries();
      if (!earliest) continue;
      const [item] = earliest;
      const route = this.routeToStore(station, item, game);
      if (!route) continue;
      const packet = station.output.takeWithData(item);
      if (packet) this.packets.push({ ...route, item, quality: packet.quality, age: packet.age,
        durability: packet.durability, at: 0 });
    }
    for (const drop of [...game.drops]) {
      if (this.packets.length >= 96) break;
      const route = this.routeToStore(drop, drop.item, game);
      if (!route) continue;
      this.packets.push({ ...route, item: drop.item, quality: drop.quality, age: drop.age,
        durability: drop.durability, at: 0 });
      if (--drop.amount <= 0) game.drops.splice(game.drops.indexOf(drop), 1);
    }
  }

  pumpWater(liquids) {
    for (const key of this.powered) {
      const pump = this.nodes.get(key);
      if (pump.block !== 'pump') continue;
      const outlet = { x: pump.x, y: pump.y, z: pump.z + 1 };
      if (!['pipe', 'channel', 'tank'].includes(liquids.world.getBlock(outlet.x, outlet.y, outlet.z))) continue;
      const current = liquids.get(outlet.x, outlet.y, outlet.z);
      if (current?.kind === 'lava' || current?.amount >= 16) continue;
      const intake = around(pump, neighbors.slice(0, 4).concat([[0, 0, -1]])).find(cell => {
        return ['pipe', 'channel', 'tank'].includes(liquids.world.getBlock(cell.x, cell.y, cell.z))
          && liquids.get(cell.x, cell.y, cell.z)?.kind === 'water';
      });
      if (!intake) continue;
      const moved = liquids.drain(intake.x, intake.y, intake.z, Math.min(3, 16 - (current?.amount ?? 0)));
      const delivered = liquids.pour(outlet.x, outlet.y, outlet.z, 'water', moved);
      if (delivered < moved) liquids.pour(intake.x, intake.y, intake.z, 'water', moved - delivered);
    }
  }

  routeToStore(origin, item, game) {
    const frontier = around(origin).map(locator)
      .filter(key => this.nodes.get(key)?.block === 'conveyor' && this.powered.has(key));
    const previous = new Map(frontier.map(key => [key, null]));
    for (let i = 0; i < frontier.length && i < 160; i++) {
      const key = frontier[i];
      const cell = this.nodes.get(key);
      const store = game.stores.filter(entry => nearStore(cell, entry)
        && game.storeAccepts(entry, item) && entry.inventory.canAdd(item, 1))
        .sort((a, b) => b.priority - a.priority)[0];
      if (store) {
        const path = [];
        for (let at = key; at !== null; at = previous.get(at)) path.unshift(this.nodes.get(at));
        return { path, storeId: store.id };
      }
      for (const next of around(cell).map(locator)) {
        if (previous.has(next) || this.nodes.get(next)?.block !== 'conveyor' || !this.powered.has(next)) continue;
        previous.set(next, key);
        frontier.push(next);
      }
    }
    return null;
  }

  movePackets(game) {
    this.packets = this.packets.filter(packet => {
      const cell = packet.path[packet.at];
      if (!this.nodes.has(locator(cell))) {
        game.addDrop(packet.item, 1, packet.path[Math.max(0, packet.at - 1)], packet);
        return false;
      }
      if (!this.powered.has(locator(cell))) return true;
      if (packet.at < packet.path.length - 1) {
        packet.at++;
        return true;
      }
      const store = game.store(packet.storeId);
      if (!store || !game.storeAccepts(store, packet.item) || !store.inventory.add(packet.item, 1, packet)) {
        game.addDrop(packet.item, 1, cell, packet);
      }
      return false;
    });
  }

  powerAt(station) {
    return around(station).some(cell => this.powered.has(locator(cell))) ? 1 : 0;
  }

  snapshot() {
    return { nodes: [...this.nodes.values()], packets: this.packets };
  }
}
