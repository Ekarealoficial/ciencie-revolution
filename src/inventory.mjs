const material = 'Materiales';
const food = 'Alimentos';
const drink = 'Bebidas';
const toolCategory = 'Herramientas';
const equipment = 'Equipo';
const component = 'Componentes';
const construction = 'Construcción';
const treasure = 'Tesoros';

const tool = (label, weight, kind, material, durability, efficiency) => ({
  label, weight, category: toolCategory, tool: kind, material, durability, efficiency, slot: 'hands', stack: 1,
});
const gear = (label, weight, slot, durability, visual, defense = 0) => ({
  label, weight, category: equipment, slot, durability, defense, stack: 1, visual: Object.freeze(visual),
});
const nourishment = (label, weight, value, shelfLife) => ({
  label, weight, category: food, food: value, shelfLife,
});

const records = {
  wood: ['Madera', 1], stone: ['Piedra', 1.6], dirt: ['Tierra', 0.8],
  sand: ['Arena', 0.8], clay: ['Arcilla', 1], coal: ['Carbón', 0.65],
  copper: ['Mineral de cobre', 1.5], iron: ['Mineral de hierro', 1.8],
  obsidian: ['Obsidiana', 1.9], tin: ['Mineral de estaño', 1.3],
  silver: ['Mineral de plata', 1.6], gold: ['Mineral de oro', 1.9],
  quartz: ['Cuarzo', 0.9], salt: ['Sal de roca', 0.5], crystal: ['Cristal natural', 1],
  grass: ['Tierra con pasto', 0.8], log: ['Tronco', 1], leaves: ['Hojas', 0.1],
  bush: ['Ramas', 0.3], fiber: ['Fibra', 0.2], grain: ['Grano', 0.3],
  seeds: ['Semillas', 0.1], wool: ['Lana', 0.25], hide: ['Piel', 0.8],
  turnip_seed: ['Semillas de nabo', 0.05], bean_seed: ['Semillas de frijol', 0.08],
  leather: ['Cuero', 0.5], antlers: ['Astas', 0.7], feathers: ['Plumas', 0.1],
  fur: ['Pelaje', 0.45], wax: ['Cera', 0.25], ash: ['Cenizas', 0.2],
  scrap: ['Restos de taller', 0.2], gel: ['Gel brillante', 0.3],
  flour: ['Harina', 0.3], cloth: ['Tela', 0.3], charcoal: ['Ascua de madera', 0.35],
  water_gel: ['Gel de rocío', 0.3, treasure],
  fire_essence: ['Esencia solar', 0.3, treasure],
  crystal_fragment: ['Fragmento prismático', 0.45, treasure],
  mineral_fragment: ['Fragmento mineral', 0.7, treasure],
  nature_essence: ['Esencia de bosque', 0.2, treasure],
  water_essence: ['Esencia de río', 0.3, treasure],
  dragon_scale: ['Escama de dragón', 0.7, treasure],
  dragon_essence: ['Esencia de dragón', 0.4, treasure],
  delicate_wings: ['Alas delicadas', 0.1, treasure],
  planks: ['Tablas', 0.45], brick: ['Ladrillo', 0.85], glass: ['Vidrio', 0.7],
  copper_ingot: ['Lingote de cobre', 1.1, component], iron_ingot: ['Lingote de hierro', 1.35, component],
  stone_tile: ['Losa tallada', 0.75, component], wooden_joint: ['Ensamble de madera', 0.35, component],
  ceramic_jar: ['Jarra de cerámica', 0.6, component], ceramic_filter: ['Filtro de cerámica', 0.5, component],
  gear: ['Engranaje', 0.8, component], axle: ['Eje', 0.9, component],
  valve: ['Válvula mecánica', 0.6, component], aether_solution: ['Tinta de éter', 0.35, component],
  spectral_sample: ['Muestra del espectro', 0.25, treasure], prism_glass: ['Vidrio prismático', 0.6, component],
  aether_cell: ['Celda de éter', 0.85, component], clockwork_core: ['Núcleo mecánico', 1.35, component],
  wall: ['Muro', 1.6, construction], floor: ['Piso', 1, construction], door: ['Puerta', 1.45, construction],
  road: ['Camino de gravilla', 1.2, construction], platform: ['Plataforma', 1.15, construction],
  beam: ['Viga', 1.4, construction], cut_stone: ['Piedra tallada', 1.55, construction],
  window: ['Ventana', 0.8, construction], fence: ['Cerca', 0.85, construction],
  adobe: ['Adobe', 1.05, construction], tile: ['Teja', 0.85, construction],
  stair: ['Escalera', 1.2, construction], roof: ['Techo', 1.05, construction],
  bridge: ['Puente', 1.45, construction], path: ['Camino de gravilla', 1.2, construction],
  channel: ['Canal', 0.9, construction], pipe: ['Tubería', 0.9, construction],
  conveyor: ['Cinta transportadora', 1.1, construction], tank: ['Depósito de agua', 1.5, construction],
  waterwheel: ['Rueda hidráulica', 2, construction], pump: ['Bomba', 1.3, construction],
  stockpile: ['Zona de almacén', 0.1, construction], chest: ['Cofre', 1.4, construction],
  torch: ['Antorcha', 0.3, construction], farm: ['Huerto', 0.6, construction],
  workbench: ['Mesa de fabricación', 1.8, construction], campfire: ['Fogata', 1.2, construction],
  kitchen: ['Cocina', 1.9, construction], carpentry: ['Banco de carpintería', 2, construction],
  kiln: ['Horno', 2.2, construction], forge: ['Forja', 2.6, construction],
  chemistry: ['Mesa de química ficticia', 2, construction], research: ['Mesa de investigación', 1.5, construction],
  mill: ['Molino', 2.1, construction], loom: ['Telar', 1.6, construction],
  tannery: ['Mesa de curtido', 1.5, construction], pottery: ['Torno de alfarería', 1.6, construction],
  stonecut: ['Mesa de cantería', 2.1, construction], alchemy: ['Mesa de alquimia', 1.8, construction],
  assembly: ['Banco de ensamblaje', 2.3, construction], purifier: ['Purificador', 1.9, construction],
  components: ['Banco de componentes', 2.1, construction],
  berries: nourishment('Bayas', 0.2, 14, 240), mushroom: nourishment('Setas', 0.25, 12, 240),
  turnip: nourishment('Nabo', 0.45, 16, 300), beans: nourishment('Frijoles', 0.3, 21, 540),
  raw_meat: nourishment('Carne cruda', 0.45, 10, 155), fish: nourishment('Pescado crudo', 0.4, 11, 150),
  egg: nourishment('Huevo', 0.2, 11, 185),
  milk: { ...nourishment('Leche', 0.5, 13, 170), water: 7 },
  honey: nourishment('Miel', 0.3, 17, 1800), meal: nourishment('Comida cocinada', 0.45, 38, 440),
  rations: nourishment('Ración conservada', 0.4, 31, 1500),
  water: { label: 'Agua cruda', category: drink, weight: 0.5, water: 16 },
  clean_water: { label: 'Agua potable', category: drink, weight: 0.5, water: 36 },
  stone_pick: tool('Pico de piedra', 1.7, 'pickaxe', 'stone', 65, 1.15),
  copper_pick: tool('Pico de cobre', 1.85, 'pickaxe', 'copper', 115, 1.45),
  iron_pick: tool('Pico de hierro', 2.1, 'pickaxe', 'iron', 185, 1.9),
  stone_axe: tool('Hacha de piedra', 1.4, 'axe', 'stone', 70, 1.2),
  copper_axe: tool('Hacha de cobre', 1.55, 'axe', 'copper', 124, 1.55),
  iron_axe: tool('Hacha de hierro', 1.75, 'axe', 'iron', 190, 1.95),
  stone_shovel: tool('Pala de piedra', 1.3, 'shovel', 'stone', 64, 1.1),
  iron_shovel: tool('Pala de hierro', 1.55, 'shovel', 'iron', 170, 1.75),
  hammer: tool('Martillo', 1, 'hammer', 'stone', 85, 1.25),
  chisel: tool('Cincel', 0.5, 'chisel', 'stone', 65, 1.25),
  saw: tool('Sierra', 0.9, 'saw', 'copper', 105, 1.5),
  knife: tool('Cuchillo de trabajo', 0.35, 'knife', 'stone', 72, 1.25),
  hoe: tool('Azada', 1.15, 'hoe', 'stone', 82, 1.3),
  water_flask: { ...gear('Cantimplora', 0.65, 'accessory', 90, { shape: 'flask', color: '#718c92', accent: '#c8af89' }), capacity: 4 },
  leather_cap: gear('Gorro de cuero', 0.5, 'head', 84, { shape: 'cap', color: '#785842', accent: '#bb906a' }, 1),
  leather_vest: gear('Chaleco de cuero', 1.3, 'torso', 108, { shape: 'vest', color: '#79503a', accent: '#bc9162' }, 2),
  cloth_leggings: gear('Pantalón de tela', 0.6, 'legs', 74, { shape: 'leggings', color: '#6d7b83', accent: '#a7afb5' }, 1),
  leather_boots: gear('Botas de cuero', 0.9, 'feet', 95, { shape: 'boots', color: '#6f4e3c', accent: '#a17b5b' }, 1),
  leather_pack: { ...gear('Mochila de cuero', 0.9, 'back', 92, { shape: 'pack', color: '#956c49', accent: '#ca9c65' }), carry: 6 },
  iron_helm: gear('Casco de hierro', 1.5, 'head', 158, { shape: 'helm', color: '#858c91', accent: '#c1cac4' }, 3),
  iron_armor: gear('Coraza de hierro', 3.2, 'torso', 190, { shape: 'armor', color: '#6e8088', accent: '#b7c7ca' }, 5),
  cloth_hood: gear('Capucha de tela', 0.35, 'head', 68, { shape: 'hood', color: '#554968', accent: '#ba9bb9' }),
  woven_tunic: gear('Túnica tejida', 0.55, 'torso', 79, { shape: 'tunic', color: '#497f79', accent: '#d0c98d' }, 1),
  leather_trousers: gear('Pantalón de cuero', 0.95, 'legs', 112, { shape: 'trousers', color: '#815943', accent: '#ba8d67' }, 2),
  traveler_cloak: gear('Capa de viaje', 0.8, 'back', 91, { shape: 'cloak', color: '#466b88', accent: '#acc3cb' }),
  wool_scarf: gear('Bufanda de lana', 0.25, 'accessory', 65, { shape: 'scarf', color: '#ae5a4e', accent: '#e9c486' }),
  animal_blanket: gear('Manta de carga', 0.85, 'blanket', 96, { shape: 'blanket', color: '#3e7b81', accent: '#e0b46f' }),
  pack_saddle: gear('Montura de carga', 2, 'saddle', 142, { shape: 'saddle', color: '#85583e', accent: '#c8ac7d' }),
  saddlebags: gear('Alforjas', 1.4, 'pack', 124, { shape: 'pack', color: '#754d3b', accent: '#c6996a' }),
};

export const ITEMS = Object.freeze(Object.fromEntries(Object.entries(records).map(([id, entry]) => {
  const record = Array.isArray(entry) ? { label: entry[0], weight: entry[1], category: entry[2] ?? material } : entry;
  return [id, Object.freeze({ id, stack: 40, ...record })];
})));

const quantity = value => Number.isFinite(value) ? Math.max(0, Math.floor(Math.min(value, Number.MAX_SAFE_INTEGER))) : 0;
const getItem = id => typeof id === 'string' && Object.hasOwn(ITEMS, id) ? ITEMS[id] : null;
const bundle = requirements => Object.entries(requirements ?? {}).filter(([, amount]) => amount !== 0);
const validBundle = entries => entries.every(([id, amount]) => getItem(id) && quantity(amount) === amount && amount > 0);
const slotCount = (id, amount) => Math.ceil(amount / ITEMS[id].stack);
const capacity = (number, fallback) => number === null || number === Infinity ? Infinity :
  Number.isFinite(number) ? Math.max(0, number) : fallback;

export class Inventory {
  #items = new Map();
  #lots = new Map();
  #weight = 0;
  #usedSlots = 0;

  constructor({ slots, maxWeight, items = {}, batches = {} } = {}) {
    this.slots = Math.floor(capacity(slots, 16));
    this.maxWeight = capacity(maxWeight, 120);
    const entries = items instanceof Map || Array.isArray(items) ? items : Object.entries(items ?? {});
    for (const [id, amount] of entries) this.add(id, amount);
    for (const id of this.#lots.keys()) {
      const saved = batches?.[id];
      if (Array.isArray(saved) && saved.every(lot => lot && quantity(lot.amount) === lot.amount && lot.amount > 0) &&
          saved.reduce((sum, lot) => sum + lot.amount, 0) === this.count(id)) {
        const lots = saved.map(lot => this.#makeLot(id, lot.amount, lot));
        if (ITEMS[id].shelfLife) lots.sort((a, b) => b.age - a.age);
        this.#lots.set(id, lots);
      }
    }
  }

  get weight() { return this.#weight; }
  get usedSlots() { return this.#usedSlots; }
  count(id) { return this.#items.get(id) ?? 0; }
  entries() { return [...this.#items]; }

  #room(id) {
    const item = getItem(id);
    if (!item) return 0;
    const count = this.count(id);
    const bySlots = (this.slots - this.#usedSlots + slotCount(id, count)) * item.stack - count;
    const byWeight = Math.floor((this.maxWeight - this.#weight + 1e-8) / item.weight);
    return Math.max(0, Math.min(bySlots, byWeight, Number.MAX_SAFE_INTEGER - count));
  }

  canAdd(id, amount = 1) {
    return getItem(id) !== null && quantity(amount) === amount && amount <= this.#room(id);
  }

  canFit(requirements) {
    const entries = bundle(requirements);
    if (!validBundle(entries)) return false;
    let slots = this.#usedSlots;
    let weight = this.#weight;
    for (const [id, amount] of entries) {
      const count = this.count(id);
      if (count + amount > Number.MAX_SAFE_INTEGER) return false;
      slots += slotCount(id, count + amount) - slotCount(id, count);
      weight += amount * ITEMS[id].weight;
    }
    return slots <= this.slots && weight <= this.maxWeight + 1e-8;
  }

  has(requirements) {
    const entries = bundle(requirements);
    return validBundle(entries) && entries.every(([id, amount]) => this.count(id) >= amount);
  }

  #changeCount(id, delta) {
    const before = this.count(id);
    const now = before + delta;
    if (now > 0) this.#items.set(id, now);
    else this.#items.delete(id);
    this.#weight = Math.max(0, this.#weight + delta * ITEMS[id].weight);
    this.#usedSlots += slotCount(id, now) - slotCount(id, before);
  }

  #makeLot(id, amount, data) {
    const item = ITEMS[id];
    const lot = { amount };
    if (item.shelfLife) lot.age = Number.isFinite(data?.age) ? Math.max(0, data.age) : 0;
    if (item.durability) {
      lot.quality = Number.isFinite(data?.quality) ? Math.round(Math.min(100, Math.max(0, data.quality))) : 75;
      const ratedDurability = Math.max(1, Math.round(item.durability * (0.55 + lot.quality * 0.006)));
      lot.durability = Number.isFinite(data?.durability) ? Math.min(ratedDurability, quantity(data.durability)) : ratedDurability;
    }
    return lot;
  }

  #addLot(id, amount, data) {
    const item = ITEMS[id];
    if (!item.shelfLife && !item.durability) return;
    const lot = this.#makeLot(id, amount, data);
    const lots = this.#lots.get(id) ?? [];
    if (!this.#lots.has(id)) this.#lots.set(id, lots);
    const last = lots.at(-1);
    if (last && lot.age === last.age && lot.quality === last.quality && lot.durability === last.durability) {
      last.amount += amount;
    } else {
      lots.push(lot);
      if (item.shelfLife) lots.sort((a, b) => b.age - a.age);
    }
  }

  add(id, amount = 1, data = null) {
    const added = Math.min(quantity(amount), this.#room(id));
    if (!added) return 0;
    this.#changeCount(id, added);
    this.#addLot(id, added, data);
    return added;
  }

  addAll(products, data = null) {
    if (!this.canFit(products)) return false;
    for (const [id, amount] of bundle(products)) this.add(id, amount, data);
    return true;
  }

  #remove(id, amount) {
    this.#changeCount(id, -amount);
    const lots = this.#lots.get(id);
    if (!lots) return [{ amount }];
    const removed = [];
    let remaining = amount;
    while (remaining > 0) {
      const lot = lots[0];
      const portion = Math.min(remaining, lot.amount);
      removed.push({ ...lot, amount: portion });
      lot.amount -= portion;
      remaining -= portion;
      if (!lot.amount) lots.shift();
    }
    if (!lots.length) this.#lots.delete(id);
    return removed;
  }

  take(id, amount = 1) {
    const taken = Math.min(this.count(id), quantity(amount));
    if (taken) this.#remove(id, taken);
    return taken;
  }

  takeWithData(id) {
    if (!this.count(id)) return null;
    const { amount, ...data } = this.#remove(id, 1)[0];
    return { id, ...data };
  }

  takeLots(requirements) {
    if (!this.has(requirements)) return null;
    return bundle(requirements).flatMap(([id, amount]) =>
      this.#remove(id, amount).map(lot => ({ id, ...lot })));
  }

  addLots(lots) {
    const totals = new Map();
    for (const lot of lots) {
      if (!getItem(lot?.id) || quantity(lot.amount) !== lot.amount || lot.amount < 1) return false;
      totals.set(lot.id, (totals.get(lot.id) ?? 0) + lot.amount);
    }
    if (!this.canFit(Object.fromEntries(totals))) return false;
    for (const lot of lots) this.add(lot.id, lot.amount, lot);
    return true;
  }

  consume(requirements) { return this.takeLots(requirements) !== null; }

  transferTo(other, id, amount = 1) {
    if (!(other instanceof Inventory) || other === this) return 0;
    const moved = Math.min(this.count(id), quantity(amount), other.#room(id));
    if (!moved) return 0;
    const portions = this.#remove(id, moved);
    other.#changeCount(id, moved);
    for (const lot of portions) other.#addLot(id, lot.amount, lot);
    return moved;
  }

  decay(dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return [];
    const spoiled = [];
    for (const [id, lots] of this.#lots) {
      const limit = ITEMS[id].shelfLife;
      if (!limit) continue;
      let amount = 0;
      for (const lot of lots) {
        lot.age += dt;
        if (lot.age >= limit) amount += lot.amount;
      }
      if (!amount) continue;
      this.#remove(id, amount);
      spoiled.push({ id, amount });
    }
    return spoiled;
  }

  snapshot() {
    return {
      slots: Number.isFinite(this.slots) ? this.slots : null,
      maxWeight: Number.isFinite(this.maxWeight) ? this.maxWeight : null,
      items: Object.fromEntries(this.#items),
      batches: Object.fromEntries([...this.#lots].map(([id, lots]) => [id, lots.map(lot => ({ ...lot }))])),
    };
  }
}

const matches = (filter, item) => filter === item.id || filter === item.category || filter === item.category.toLowerCase();

export function storeAccepts(store, id) {
  const item = getItem(id);
  if (!item || !store) return false;
  const filter = store.filter;
  if (!filter || filter === '*' || filter === 'all') return true;
  if (typeof filter === 'function') return Boolean(filter(item));
  if (typeof filter === 'string') return matches(filter, item);
  if (Array.isArray(filter) || filter instanceof Set) {
    const labels = [...filter];
    return !labels.length || labels.some(label => matches(label, item));
  }
  const allowed = [...(filter.items ?? []), ...(filter.categories ?? [])];
  return !filter.exclude?.some(label => matches(label, item)) &&
    (!allowed.length || allowed.some(label => matches(label, item)));
}

export class Ledger {
  #reservations = new Map();

  constructor(stores = [], reservations = []) {
    this.stores = stores;
    for (const store of this.stores) {
      if (!(store.inventory instanceof Inventory)) store.inventory = new Inventory(store.inventory);
    }
    const entries = reservations instanceof Map || Array.isArray(reservations) ? reservations :
      Object.entries(reservations ?? {});
    for (const [owner, tickets] of entries) {
      if (!Array.isArray(tickets)) continue;
      const restored = tickets.filter(ticket => ticket && getItem(ticket.item) && quantity(ticket.amount) === ticket.amount && ticket.amount > 0);
      if (restored.length) this.#reservations.set(owner, restored.map(ticket => ({ ...ticket })));
    }
    this.reconcile();
  }

  count(id) {
    return this.stores.reduce((total, store) => total + store.inventory.count(id), 0);
  }

  reserved(id, storeId = null) {
    if (storeId === null) return this.stores.reduce((n, store) => n + this.reserved(id, store.id), 0);
    let total = 0;
    for (const tickets of this.#reservations.values()) {
      for (const ticket of tickets) {
        if (ticket.item === id && ticket.storeId === storeId) total += ticket.amount;
      }
    }
    const actual = this.stores.find(store => store.id === storeId)?.inventory.count(id) ?? 0;
    return Math.min(total, actual);
  }

  available(id) { return Math.max(0, this.count(id) - this.reserved(id)); }

  availableAt(storeId, id) {
    const store = this.stores.find(entry => entry.id === storeId);
    return Math.max(0, (store?.inventory.count(id) ?? 0) - this.reserved(id, storeId));
  }

  #prioritized() {
    return [...this.stores].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  }

  matchingStores(id) {
    return this.#prioritized().filter(store => storeAccepts(store, id) && store.inventory.canAdd(id));
  }

  summary() {
    const totals = new Map();
    for (const store of this.stores) {
      for (const [id, amount] of store.inventory.entries()) totals.set(id, (totals.get(id) ?? 0) + amount);
    }
    return [...totals].map(([id, total]) => {
      const { label, category } = ITEMS[id];
      const reserved = this.reserved(id);
      return { id, label, category, total, available: total - reserved, reserved };
    }).sort((a, b) => a.category.localeCompare(b.category, 'es') || a.label.localeCompare(b.label, 'es'));
  }

  reserve(owner, requirements) {
    if (owner === null || owner === undefined || owner === '') return false;
    const entries = bundle(requirements);
    if (!validBundle(entries)) return false;
    const existing = this.#reservations.get(owner);
    if (existing) {
      const held = new Map();
      for (const ticket of existing) held.set(ticket.item, (held.get(ticket.item) ?? 0) + ticket.amount);
      return entries.length === held.size && entries.every(([id, amount]) => held.get(id) === amount);
    }
    const stores = this.#prioritized();
    const tickets = [];
    for (const [id, amount] of entries) {
      let remaining = amount;
      for (const store of stores) {
        const portion = Math.min(remaining, this.availableAt(store.id, id));
        if (portion) tickets.push({ storeId: store.id, item: id, amount: portion });
        remaining -= portion;
        if (!remaining) break;
      }
      if (remaining) return false;
    }
    if (tickets.length) this.#reservations.set(owner, tickets);
    return true;
  }

  tickets(owner) {
    return (this.#reservations.get(owner) ?? []).map(ticket => ({ ...ticket }));
  }

  takeReserved(owner, storeId, inventory) {
    const store = this.stores.find(entry => entry.id === storeId);
    const tickets = this.#reservations.get(owner);
    if (!store || !tickets) return 0;
    const earlier = new Map();
    for (const [other, claims] of this.#reservations) {
      if (other === owner) break;
      for (const claim of claims) {
        if (claim.storeId === storeId) earlier.set(claim.item, (earlier.get(claim.item) ?? 0) + claim.amount);
      }
    }
    let total = 0;
    for (const ticket of tickets) {
      if (ticket.storeId !== storeId) continue;
      const available = Math.max(0, store.inventory.count(ticket.item) - (earlier.get(ticket.item) ?? 0));
      const moved = store.inventory.transferTo(inventory, ticket.item, Math.min(ticket.amount, available));
      ticket.amount -= moved;
      total += moved;
    }
    const remaining = tickets.filter(ticket => ticket.amount > 0);
    if (remaining.length) this.#reservations.set(owner, remaining);
    else this.#reservations.delete(owner);
    return total;
  }

  release(owner) { return this.#reservations.delete(owner); }

  reconcile() {
    const available = new Map(this.stores.map(store => [store.id, new Map(store.inventory.entries())]));
    const affected = [];
    for (const [owner, tickets] of this.#reservations) {
      let reduced = false;
      for (const ticket of tickets) {
        const stock = available.get(ticket.storeId);
        const count = stock?.get(ticket.item) ?? 0;
        const amount = Math.min(ticket.amount, count);
        if (amount < ticket.amount) reduced = true;
        ticket.amount = amount;
        stock?.set(ticket.item, count - amount);
      }
      if (reduced) {
        const remaining = tickets.filter(ticket => ticket.amount > 0);
        if (remaining.length) this.#reservations.set(owner, remaining);
        else this.#reservations.delete(owner);
        affected.push(owner);
      }
    }
    return affected;
  }

  withdrawFrom(storeId, inventory, id, amount = 1) {
    const store = this.stores.find(entry => entry.id === storeId);
    return store?.inventory.transferTo(inventory, id, Math.min(quantity(amount), this.availableAt(storeId, id))) ?? 0;
  }

  deposit(inventory, id, amount = 1, { storeId } = {}) {
    let remaining = quantity(amount);
    const requested = remaining;
    for (const store of this.matchingStores(id)) {
      if (storeId !== undefined && store.id !== storeId) continue;
      remaining -= inventory.transferTo(store.inventory, id, remaining);
      if (!remaining) break;
    }
    return requested - remaining;
  }

  snapshot() {
    return {
      stores: this.stores.map(({ inventory, filter, ...store }) => ({
        ...store, filter: filter instanceof Set ? [...filter] : (typeof filter === 'function' ? null : structuredClone(filter)),
        inventory: inventory.snapshot(),
      })),
      reservations: [...this.#reservations].map(([owner]) => [owner, this.tickets(owner)]),
    };
  }
}
