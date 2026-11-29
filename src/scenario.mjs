import { createSettler } from './actors.mjs';
import { Inventory } from './inventory.mjs';
import { makeStation } from './production.mjs';

export const STARTING_SEED = 'ramaje';

export const PROFESSIONS = Object.freeze({
  all: 'Generalista',
  builder: 'Construcción',
  gatherer: 'Extracción',
  farmer: 'Agricultura',
  hauler: 'Logística',
  crafter: 'Fabricación',
  guard: 'Guardia',
});

export const JOURNEY = [
  { id: 'gather', label: 'Lleva madera o piedra al almacén' },
  { id: 'build', label: 'Completa tu primer plano' },
  { id: 'craft', label: 'Fabrica un lote de tablones' },
  { id: 'research', label: 'Desbloquea agricultura en Investigación' },
  { id: 'harvest', label: 'Recoge la primera cosecha' },
];

export const roundCell = ({ x, y, z }) => ({ x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) });
export const sameCell = (a, b) => Boolean(a && b && a.x === b.x && a.y === b.y && a.z === b.z);
export const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z);
export const locator = ({ x, y, z }) => x + ',' + y + ',' + z;

export function clockAt(hours) {
  const day = 1 + Math.floor(hours / 24);
  const hour = hours % 24;
  const phase = hour < 5 || hour >= 21 ? 'Noche'
    : hour < 7 ? 'Amanecer' : hour < 11 ? 'Mañana' : hour < 15 ? 'Mediodía'
      : hour < 18 ? 'Atardecer' : 'Crepúsculo';
  const azimuth = (hour - 6) / 24 * Math.PI * 2;
  const sun = Math.max(0, Math.sin((hour - 5.5) / 14 * Math.PI) * (hour >= 5.5 && hour <= 19.5));
  const light = 0.26 + 0.74 * sun ** 0.64;
  return { day, hour, phase, sun, azimuth, light };
}

export function makeStore(id, cell, options = {}) {
  return {
    id, ...cell, name: options.name ?? 'Almacén',
    width: options.width ?? 1, height: options.height ?? 1,
    filter: options.filter ?? [], priority: options.priority ?? 3, block: options.block,
    inventory: options.inventory instanceof Inventory ? options.inventory
      : new Inventory(options.inventory ?? { slots: 36, maxWeight: 240 }),
  };
}

export function foundSettlement(game) {
  const spot = (x, y) => ({ x, y, z: game.world.surface(x, y) });
  const people = [
    ['Inés', 0, 0, 'human'], ['Teo', -1, 1, 'elf'],
    ['Mara', 1, 1, 'orc'], ['Sorin', 0, -2, 'human'],
  ];
  game.units = people.map(([name, x, y, species], index) => {
    const actor = createSettler(game.id('colono'), name, spot(x, y), index, { species });
    actor.profession = 'all';
    return actor;
  });

  const store = makeStore(game.id('almacen'), spot(-3, 1), { name: 'Almacén del campamento', width: 2, height: 2,
    inventory: { slots: 42, maxWeight: 320 } });
  const startingItems = { wood: 13, stone: 10, berries: 14, rations: 6, water: 13, seeds: 6, turnip_seed: 2, bean_seed: 2,
    planks: 4, coal: 3, dirt: 6, clay: 3,
    stone_axe: 1, stone_pick: 1, hammer: 1, hoe: 1, water_flask: 1, stone_shovel: 1, cloth_hood: 1, woven_tunic: 1, traveler_cloak: 1, animal_blanket: 1 };
  for (const [item, amount] of Object.entries(startingItems)) store.inventory.add(item, amount);
  game.stores.push(store);

  const tools = ['stone_axe', 'stone_pick', 'hammer', 'stone_shovel'];
  game.units.forEach((actor, index) => {
    actor.inventory.add(tools[index], 1);
    game.equipTool(actor, tools[index], true);
  });

  for (const [kind, x, y] of [['campfire', 1, 0], ['workbench', 2, -2], ['research', -3, -3]]) {
    const cell = spot(x, y);
    if (game.changeBlock(cell.x, cell.y, cell.z, kind)) game.stations.push(makeStation(game.id('estacion'), kind, cell));
  }
}
