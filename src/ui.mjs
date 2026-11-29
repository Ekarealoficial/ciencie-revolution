import { BLOCKS, BIOMES } from './catalog.mjs';
import { HEIGHT } from './terrain.mjs';
import { HUMAN_SPECIES, SPECIES } from './actors.mjs';
import { actorArtKey, actorPixels } from './art.mjs';
import { HUSBANDRY } from './husbandry.mjs';
import { ITEMS } from './inventory.mjs';
import { CROPS, seasonAt } from './crops.mjs';
import { BUILDINGS, RECIPES, STATIONS, TECH, stationStatus } from './production.mjs';
import { shelterPlan } from './rooms.mjs';
import { LESSONS } from './tutorials.mjs';

const PIXELS = {
  book: ['00000000','01100110','10011001','10111101','10011001','10100101','11111111','00011000'],
  cursor: ['10000000','11000000','11100000','11110000','11111000','11100000','10110000','00011000'],
  pick: ['01100000','11111000','10001100','00000110','00011111','00110001','01100000','11000000'],
  cube: ['00011000','01111110','11111111','11011011','11011011','11011011','01100110','00011000'],
  gear: ['00100100','01111110','11111111','11100111','11100111','11111111','01111110','00100100'],
  box: ['01111110','11111111','10000001','10011001','10000001','10000001','11111111','00000000'],
  list: ['01111110','01000010','01011010','01000010','01011010','01000010','01011010','01111110'],
  flask: ['00111100','00011000','00011000','00100100','00110100','01111110','01111110','00111100'],
  spark: ['00010000','00111000','11111110','01111100','00111000','01101100','01000100','00000000'],
  bell: ['00011000','00111100','01111110','01111110','01111110','11111111','00000000','00011000'],
  save: ['11111110','11001111','11001101','11111111','11000011','11011011','11000011','11111111'],
  sun: ['00010000','01010100','00111000','11111110','00111000','01010100','00010000','00000000'],
  moon: ['00111000','01110000','11100000','11100000','11100011','11111111','01111110','00111100'],
  pause: ['00000000','01100110','01100110','01100110','01100110','01100110','01100110','00000000'],
  center: ['11000011','10000001','00000000','00011000','00011000','00000000','10000001','11000011'],
  plus: ['00000000','00011000','00011000','01111110','01111110','00011000','00011000','00000000'],
  minus: ['00000000','00000000','00000000','01111110','01111110','00000000','00000000','00000000'],
  layers: ['00011000','00111100','01111110','11011011','01100110','11011011','01100110','00011000'],
  down: ['00000000','00000000','11000011','01100110','00111100','00011000','00000000','00000000'],
  up: ['00000000','00000000','00011000','00111100','01100110','11000011','00000000','00000000'],
  right: ['00010000','00011000','00001100','00000110','00001100','00011000','00010000','00000000'],
  close: ['10000001','11000011','01100110','00111100','00111100','01100110','11000011','10000001'],
  help: ['00111100','01000010','10011001','10100101','10001001','10000001','01001010','00111100'],
  heart: ['00000000','01100110','11111111','11111111','01111110','00111100','00011000','00000000'],
  rest: ['00000000','11000000','11000000','11110110','11111111','11000011','10000001','00000000'],
  drop: ['00010000','00111000','00111000','01111100','11111110','11111110','01111100','00111000'],
  leaf: ['00000110','00001110','00111110','01111100','01111000','00101000','01000000','10000000'],
  fire: ['00010000','00011000','00111000','01111010','11111110','11101111','11100111','01111110'],
  hammer: ['11111000','11111100','00110000','00110000','00110000','00110000','00110000','00110000'],
  filter: ['11111111','11111111','01111110','00111100','00011000','00011000','00010000','00000000'],
  sword: ['00000011','00000111','00001110','00011100','10011000','11110000','11100000','11010000'],
  flag: ['00000000','01111000','01111100','01111000','01000000','01000000','01000000','11100000'],
  barrel: ['00111100','01111110','11000011','10100101','10100101','11000011','01111110','00111100'],
  wood: ['00000000','00002100','00221210','02112321','21123221','23212210','21221100','02221000'],
  stone: ['00000000','00022000','00233200','02333120','23331210','02322110','00111000','00000000'],
  food: ['00002000','00023000','01312210','13333331','13333321','12233221','01222210','00101100'],
  water: ['00010000','00131000','00132100','01332100','13222210','13222210','01222100','00111000'],
  people: ['00000000','01200300','01302310','00101210','01110000','12313110','12312110','11111110'],
};

const ICON_PALETTES = {
  wood: ['','#77502f','#aa7946','#e4bc78'],
  stone: ['','#6e806e','#a1b19c','#cbcfb5'],
  food: ['','#b46c4e','#dc9261','#f6bb68'],
  water: ['','#4b8898','#7db9c0','#c9e0ce'],
  people: ['','#718c65','#abc292','#e9d29a'],
};

const PANELS = {
  build: ['Planos de la colonia', 'Construcción'],
  extract: ['Designaciones y órdenes', 'Extracción'],
  craft: ['Cadena de producción', 'Fabricación'],
  inventory: ['Recursos y logística', 'Inventario'],
  actor: ['Habitante', 'Ficha individual'],
  labor: ['Asignación de tareas', 'Profesiones'],
  husbandry: ['Fauna de la colonia', 'Ganado y corrales'],
  machines: ['Energía y logística', 'Máquinas'],
  orders: ['Gestor de la colonia', 'Trabajos y órdenes'],
  research: ['Progresión de la colonia', 'Tecnología'],
  events: ['Registro de la colonia', 'Acontecimientos'],
  station: ['Instalación', 'Estación de trabajo'],
  settings: ['Preferencias', 'Configuración'],
  save: ['Colonia', 'Partidas'],
  creative: ['Escenario independiente', 'Modo creativo'],
  help: ['Teclado, ratón y táctil', 'Controles'],
  tutorials: ['Guías del campamento', 'Diario de tutoriales'],
};

const TOOL_INFO = {
  select: ['Selección', 'Clic para seleccionar · Clic derecho para dar una orden', 'cursor'],
  mine: ['Excavar o minar', 'Marca bloques para que los habitantes los excaven', 'pick'],
  gather: ['Recolectar', 'Marca plantas y recursos para recolectarlos', 'leaf'],
  water: ['Recoger agua', 'Señala un río o charco para recoger agua', 'drop'],
  farm: ['Cultivar', 'Marca suelo para designar una zona de cultivo', 'leaf'],
  stockpile: ['Almacenar', 'Marca suelo para crear una zona de almacenamiento', 'box'],
  pen: ['Designar corral', 'Arrastra desde una esquina para marcar el terreno del corral', 'leaf'],
  shelter: ['Refugio compacto', 'Marca una esquina sobre suelo plano para construir un refugio de 3 × 3', 'rest'],
  room: ['Inspeccionar interior', 'Usa el corte de nivel para ver el piso y toca una casilla interior', 'layers'],
  cancel: ['Cancelar designación', 'Toca un trabajo o un plano para cancelarlo', 'close'],
  build: ['Construir', '', 'cube'],
  move: ['Mover', 'Toca el terreno para mover a los habitantes seleccionados', 'flag'],
  hunt: ['Cazar', 'Señala una criatura para ordenar su caza', 'sword'],
  defend: ['Defender', 'Marca una posición para defenderla', 'sword'],
  patrol: ['Patrullar', 'Marca el punto de patrulla', 'flag'],
  fish: ['Pescar', 'Señala un pez para ordenar la pesca', 'drop'],
  rest: ['Descansar', 'Ordena descansar al grupo seleccionado', 'rest'],
  eat: ['Comer', 'Ordena buscar alimento al grupo seleccionado', 'food'],
  drink: ['Beber', 'Ordena beber al grupo seleccionado', 'water'],
  'creative-block': ['Colocar bloque', 'Toca una cara para colocar el bloque elegido', 'cube'],
  'creative-erase': ['Borrar bloque', 'Señala el bloque, criatura o líquido que quieras quitar', 'close'],
  'creative-liquid': ['Añadir líquido', 'Añade el líquido en la celda indicada', 'drop'],
  'creative-creature': ['Generar criatura', 'Toca un lugar libre para generar la criatura', 'people'],
};

const NEEDS = [
  ['food', 'Alimentación', 'food', '#e1b175'],
  ['water', 'Hidratación', 'drop', '#83c5cb'],
  ['rest', 'Descanso', 'rest', '#b1b4d7'],
  ['morale', 'Ánimo', 'heart', '#accc83'],
];

const PROFESSIONS = {
  all: 'Generalista', builder: 'Constructor', gatherer: 'Recolector', farmer: 'Agricultor',
  hauler: 'Transportista', crafter: 'Artesano', guard: 'Guardia',
};

const ACTIVITIES = {
  idle: 'Disponible', walk: 'En camino', run: 'Corriendo', mine: 'Excavando', build: 'Construyendo',
  craft: 'Fabricando', carry: 'Transportando', eat: 'Comiendo', drink: 'Bebiendo', sleep: 'Descansando',
  harvest: 'Recolectando', chop: 'Talando', dig: 'Excavando', cook: 'Cocinando', forge: 'Forjando',
  mix: 'Mezclando', saw: 'Serrando', tend: 'Cuidando ganado', sow: 'Cultivando', fish: 'Pescando', attack: 'Defendiendo',
  hurt: 'Herido', dead: 'Falleció', rest: 'Descansando',
};

const JOB_NAMES = {
  mine: 'Excavar', gather: 'Recolectar', build: 'Construir', farm: 'Cultivar', haul: 'Transportar',
  craft: 'Fabricar', research: 'Investigar', stockpile: 'Almacenar', hunt: 'Cazar', defend: 'Defender',
  patrol: 'Patrullar', move: 'Mover', transfer: 'Trasladar recursos', harvest: 'Cosechar', fish: 'Pescar',
  extract: 'Extraer', sow: 'Sembrar', water: 'Recoger agua', irrigate: 'Regar', tend: 'Cuidar fauna',
  observe: 'Observar', tame: 'Alimentar ganado', 'animal-product': 'Recoger producto',
  unload: 'Descargar animal', repair: 'Mantener máquina', eat: 'Comer', drink: 'Beber', rest: 'Descansar',
};

const JOB_STATUS = {
  queued: 'En espera', active: 'En curso', manual: 'Operación manual', done: 'Terminado', canceled: 'Cancelado',
};

const CATEGORY_NAMES = {
  material: 'Materiales', materials: 'Materiales', raw: 'Materias primas', food: 'Alimentos', drink: 'Bebidas',
  liquid: 'Líquidos', tool: 'Herramientas', tools: 'Herramientas', equipment: 'Equipamiento', armor: 'Armaduras',
  component: 'Componentes', componentry: 'Componentes', fuel: 'Combustible', crop: 'Cultivos',
  animal: 'Recursos animales', construction: 'Construcción', container: 'Recipientes', science: 'Investigación',
  reagent: 'Reactivos ficticios', seed: 'Semillas', gear: 'Equipamiento', resource: 'Recursos',
};

const SLOT_NAMES = { head: 'Cabeza', torso: 'Torso', legs: 'Piernas', feet: 'Pies', hands: 'Manos', back: 'Espalda', accessory: 'Accesorio', blanket: 'Manta', saddle: 'Montura', pack: 'Alforjas' };
const DIRECTIONS = { auto: 'Automática', north: 'Norte', east: 'Este', south: 'Sur', west: 'Oeste' };
const machineKey = ({x,y,z}) => [x,y,z].join(',');
const fromMachineKey = key => {
  const [x, y, z] = key.split(',').map(Number);
  return { x, y, z };
};
const speciesName = actor => HUMAN_SPECIES[actor.species ?? 'human']?.label ?? SPECIES[actor.kind]?.label ?? actor.kind;
const PHASES = { dawn: 'Amanecer', sunrise: 'Amanecer', day: 'Día', morning: 'Mañana', noon: 'Mediodía', afternoon: 'Tarde', dusk: 'Atardecer', sunset: 'Atardecer', night: 'Noche' };
const ERA_NAMES = ['Supervivencia primitiva', 'Agricultura', 'Carpintería', 'Metalurgia', 'Mecanización', 'Química ficticia', 'Industria'];
const STATION_PROPS = {
  workbench: ['cube', 'hammer', 'gear'], campfire: ['wood', 'fire', 'food'], kitchen: ['food', 'fire', 'box'],
  carpentry: ['wood', 'hammer', 'pick'], kiln: ['barrel', 'fire', 'cube'], forge: ['hammer', 'fire', 'sword'],
  chemistry: ['drop', 'flask', 'filter'], research: ['list', 'flask', 'spark'], mill: ['leaf', 'gear', 'box'],
  loom: ['leaf', 'layers', 'gear'], tannery: ['drop', 'layers', 'barrel'], pottery: ['water', 'barrel', 'cube'],
  stonecut: ['stone', 'pick', 'cube'], alchemy: ['drop', 'flask', 'spark'], assembly: ['gear', 'hammer', 'cube'],
  purifier: ['water', 'filter', 'drop'],
};
const POINTER_ORDERS = new Set(['move','gather','water','hunt','defend','patrol','fish']);
const AREA_TOOLS = new Set(['mine','build','farm','stockpile','pen','cancel']);
const DESIGNATION_LESSONS = { mine: 'gather', build: 'build', farm: 'crops', stockpile: 'stockpile', pen: 'pen' };
const SHELTER_COST = {};
for (const { building } of shelterPlan({ x: 0, y: 0, z: 1 })) {
  for (const [item, amount] of Object.entries(BUILDINGS[building].cost)) SHELTER_COST[item] = (SHELTER_COST[item] ?? 0) + amount;
}
const MOVE_KEYS = new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);
const PAN_SHORTCUTS = { b: 'build', e: 'extract', f: 'craft', i: 'inventory', o: 'orders', t: 'research', h: 'help' };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const safe = value => String(value ?? '').replace(/[&<>"']/g, symbol => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[symbol]));
const list = source => Array.isArray(source) ? source : source instanceof Map ? [...source.values()] : Object.values(source ?? {});
const entry = (source, id) => source instanceof Map ? source.get(id) : Array.isArray(source) ? source.find(value => value.id === id) : source?.[id];
const itemName = id => entry(ITEMS, id)?.label ?? JOB_NAMES[id] ?? PROFESSIONS[id] ?? String(id ?? '');
const categoryName = id => CATEGORY_NAMES[id] ?? String(id ?? 'Varios');
const blockName = id => entry(BLOCKS, id)?.label ?? itemName(id);
const stationName = id => entry(STATIONS, id)?.label ?? blockName(id);
const timeLabel = hour => {
  const minutes = Math.max(0, Math.floor((Number(hour) || 0) * 60)) % 1440;
  return String(Math.floor(minutes / 60)).padStart(2,'0') + ':' + String(minutes % 60).padStart(2,'0');
};

function dictionary(entries) {
  if (!entries) return [];
  if (entries instanceof Map || typeof entries.entries === 'function') return [...entries.entries()];
  return Object.entries(entries);
}

function materials(amounts = {}) {
  if (Array.isArray(amounts)) return amounts.map(value => typeof value === 'string' ? itemName(value) : itemName(value.item ?? value.id) + ' ×' + (value.amount ?? value.quantity ?? 1)).join(' · ');
  return dictionary(amounts).map(([id, count]) => itemName(id) + ' ×' + count).join(' · ');
}

function icon(name, options = {}) {
  const colored = Boolean(ICON_PALETTES[name]);
  return '<i data-icon="' + safe(name) + '" class="icon' + (colored ? ' icon-color' : '') + (options.extra ? ' ' + options.extra : '') + '" style="--pixel:var(--icon-' + safe(name) + ')" aria-hidden="true"></i>';
}

function putIcon(element, name) {
  if (element.dataset.icon === name && element.style.getPropertyValue('--pixel')) return;
  element.dataset.icon = name;
  element.style.setProperty('--pixel', 'var(--icon-' + name + ')');
  element.classList.toggle('icon-color', Boolean(ICON_PALETTES[name]));
}

function registerIcons() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 8;
  const context = canvas.getContext('2d');
  for (const [name, grid] of Object.entries(PIXELS)) {
    context.clearRect(0, 0, 8, 8);
    for (const [y, row] of grid.entries()) {
      for (const [x, shade] of [...row].entries()) {
        if (shade === '0') continue;
        context.fillStyle = ICON_PALETTES[name]?.[Number(shade)] ?? '#fff';
        context.fillRect(x,y,1,1);
      }
    }
    document.documentElement.style.setProperty('--icon-' + name, 'url("' + canvas.toDataURL('image/png') + '")');
  }
  for (const element of document.querySelectorAll('.icon[data-icon]')) putIcon(element,element.dataset.icon);
}

const portraitCache = new Map();
function portrait(actor) {
  const preview = { ...actor, activity: 'idle', facing: 0 };
  const key = actorArtKey(preview, 0);
  if (portraitCache.has(key)) return portraitCache.get(key);
  const pixels = actorPixels(preview, 0);
  const canvas = document.createElement('canvas');
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  const context = canvas.getContext('2d');
  context.putImageData(new ImageData(new Uint8ClampedArray(pixels.pixels), pixels.width, pixels.height), 0, 0);
  const url = canvas.toDataURL('image/png');
  portraitCache.set(key,url);
  if (portraitCache.size > 200) portraitCache.delete(portraitCache.keys().next().value);
  return url;
}

function button(label, action, value = '', extra = '') {
  return '<button type="button" class="game-button" data-action="' + safe(action) + '" data-value="' + safe(value) + '" ' + extra + '>' + safe(label) + '</button>';
}

function option(value,label,selected) {
  return '<option value="' + safe(value) + '"' + (selected === value ? ' selected' : '') + '>' + safe(label) + '</option>';
}

function progress(value, max = 1) {
  return '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + max + '" aria-valuenow="' + clamp(Number(value) || 0,0,max).toFixed(2) + '"><span style="width:' + clamp(100 * (Number(value) || 0) / max,0,100) + '%"></span></div>';
}

function toolButton(id, description, selected, disabled = false) {
  const [label,,glyph] = TOOL_INFO[id];
  return '<button type="button" class="tool-option" data-tool="' + id + '" aria-pressed="' + (selected === id) + '"'
    + (disabled ? ' disabled' : '') + '>' + icon(glyph) + '<span><strong>' + safe(label) + '</strong><small>' + safe(description) + '</small></span></button>';
}

function normalizeResult(result) {
  if (result === false || result === null || result === 0 || result?.ok === false) return { ok: false, message: result?.message ?? result?.reason };
  return { ok: true, message: result?.message };
}

export class UI {
  constructor({ game, renderer, saveService, onNewGame, onLoad, onSave }) {
    this.renderer = renderer;
    this.saveService = saveService;
    this.onNewGame = onNewGame;
    this.onLoad = onLoad;
    this.onSave = onSave;
    this.nodes = {};
    for (const id of [
      'game-shell','world','map-stage','selection-box','mode-label','region-label','seed-label','day-icon',
      'time-day','time-phase','time-hour','time-season','solar-marker','context-help','world-hint','level-label',
      'map-tooltip','toast','drawer','drawer-label','drawer-title','drawer-content','minimap',
      'map-coords','selection-heading','selection-content','creative-button','status-message','alert-count',
      'resource-wood','resource-stone','resource-food','resource-water','resource-people','import-file',
      'tutorial','tutorial-portrait','tutorial-guide','tutorial-title','tutorial-text','tutorial-step','tutorial-status',
      'tutorial-open','tutorial-menu',
    ]) this.nodes[id] = document.getElementById(id);
    this.canvas = this.nodes.world;
    this.keys = new Set();
    this.groups = new Map();
    this.selected = new Set();
    this.pointer = null;
    this.gesture = null;
    this.touches = new Map();
    this.zoomDefault = renderer.camera.zoom;
    this.html = new WeakMap();
    this.view = { selected: this.selected, hover: null, ceiling: HEIGHT - 1, quality: 'high', drag: null, tool: 'select' };
    this.filters = {};
    this.savedGames = [];
    this.pendingRemoval = null;
    this.saveBusy = false;
    this.lastSpeed = 1;
    this.elapsed = 0;
    this.compactGuide = matchMedia('(max-width: 685px)');
    this.compactGuide.addEventListener('change', () => this.renderTutorial());
    registerIcons();
    this.bindInput();
    this.setGame(game);
  }

  get preferences() {
    return {
      quality: this.view.quality,
      ceiling: this.view.ceiling,
      camera: { ...this.renderer.camera },
      groups: Object.fromEntries(this.groups),
    };
  }

  setGame(game, preferences = game.uiPreferences) {
    this.game = game;
    this.panel = null;
    this.panelContext = null;
    this.stationId = null;
    this.inventoryTab = 'colony';
    this.settlerId = null;
    this.filters = {};
    this.selected.clear();
    this.groups = new Map(Object.entries(preferences?.groups ?? {}));
    this.keys.clear();
    const first = this.aliveUnits[0];
    if (first) this.selected.add(first.id);
    this.home = first?.cell ? { x: first.cell.x, y: first.cell.y } : { x: 0, y: 0 };
    const camera = this.renderer.camera;
    camera.x = Number.isFinite(preferences?.camera?.x) ? preferences.camera.x : 0;
    camera.y = Number.isFinite(preferences?.camera?.y) ? preferences.camera.y : 0;
    camera.zoom = Number.isFinite(preferences?.camera?.zoom) ? preferences.camera.zoom : this.zoomDefault;
    this.view.quality = ['low','medium','high'].includes(preferences?.quality) ? preferences.quality : this.renderer.preferredQuality ?? 'high';
    this.view.ceiling = Number.isFinite(preferences?.ceiling) ? clamp(preferences.ceiling, 2, HEIGHT - 1) : HEIGHT - 1;
    this.view.hover = null;
    this.pointer = null;
    this.gesture = null;
    this.building = null;
    this.machineOrientation = 'auto';
    this.shelterFacing = 'south';
    this.newFarmCrop = 'grain';
    this.machineFocus = null;
    this.animalFocus = null;
    this.creativeBlock = 'stone';
    this.creativeLiquid = 'water';
    this.creativeSpecies = Object.keys(SPECIES)[0] ?? 'rabbit';
    this.creativeSource = false;
    this.minimapKey = '';
    this.lastView = '';
    this.lastFill = -Infinity;
    this.lastMini = -Infinity;
    this.lastDrawer = -Infinity;
    this.lastEvent = null;
    this.toastUntil = 0;
    this.nodes.toast.hidden = true;
    this.nodes['map-tooltip'].hidden = true;
    this.nodes['selection-box'].hidden = true;
    this.nodes.drawer.hidden = true;
    this.setTool('select', false);
    this.setText('mode-label', game.mode === 'creative' ? 'Modo creativo' : 'Supervivencia');
    this.setText('region-label', game.name || (game.mode === 'creative' ? 'Taller del Alba' : 'Valle del Alba'));
    this.setText('seed-label', game.seed ? 'Semilla · ' + game.seed : '');
    this.nodes['creative-button'].hidden = game.mode !== 'creative';
    this.streamCamera(true);
    this.refreshHUD();
    this.refreshButtons();
    this.refreshMinimap();
  }

  get aliveUnits() {
    return list(this.game?.commandableUnits ?? this.game?.units).filter(actor => actor.health > 0 && actor.activity !== 'dead');
  }

  get selectedUnits() {
    return this.aliveUnits.filter(actor => this.selected.has(actor.id));
  }

  get focusedUnit() {
    return this.aliveUnits.find(actor => String(actor.id) === this.settlerId) ?? this.selectedUnits[0] ?? null;
  }

  setText(id, value) {
    const text = String(value ?? '');
    const node = this.nodes[id];
    if (node.textContent !== text) node.textContent = text;
  }

  setHTML(node, content, preserve = false) {
    if (this.html.get(node) === content) return;
    const active = document.activeElement;
    const field = node.contains(active) ? active?.dataset?.field : null;
    const textSelection = field && ['text','search'].includes(active.type) ? [active.selectionStart,active.selectionEnd] : null;
    const values = preserve ? Object.fromEntries([...node.querySelectorAll('[data-preserve]')].map(input => [input.dataset.field, input.value])) : {};
    const scroll = node.scrollTop;
    node.innerHTML = content;
    this.html.set(node,content);
    for (const input of node.querySelectorAll('[data-preserve]')) {
      const saved = values[input.dataset.field];
      if (saved !== undefined && (!input.options || [...input.options].some(option => option.value === saved))) input.value = saved;
    }
    if (field) {
      const next = node.querySelector('[data-field="' + CSS.escape(field) + '"]');
      if (next) {
        next.focus({ preventScroll: true });
        if (textSelection) next.setSelectionRange(...textSelection);
      }
    }
    node.scrollTop = scroll;
  }

  update(dt = 0) {
    const seconds = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0;
    this.elapsed += seconds;
    const horizontal = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft'));
    const vertical = Number(this.keys.has('s') || this.keys.has('arrowdown')) - Number(this.keys.has('w') || this.keys.has('arrowup'));
    if (horizontal || vertical) {
      const rate = 515 * seconds / Math.hypot(horizontal, vertical);
      this.renderer.panPixels(-rate * horizontal,-rate * vertical);
      this.streamCamera();
      this.updateHover();
    }
    if (this.elapsed - this.lastFill >= .19) {
      this.lastFill = this.elapsed;
      this.refreshHUD();
      if (this.pointer && !this.gesture) this.updateHover();
      if (this.toastUntil && this.elapsed > this.toastUntil) {
        this.nodes.toast.hidden = true;
        this.toastUntil = 0;
      }
    }
    if (this.elapsed - this.lastMini >= .34) {
      this.lastMini = this.elapsed;
      this.refreshMinimap();
    }
    if (this.elapsed - this.lastDrawer >= .45 && this.panel) {
      this.lastDrawer = this.elapsed;
      this.renderDrawer();
    }
  }

  refreshHUD() {
    const clock = this.game.clock ?? {};
    const ledger = this.game.ledger;
    const count = id => Number(ledger?.count(id) ?? 0);
    this.setText('resource-wood', count('wood'));
    this.setText('resource-stone', count('stone'));
    const food = list(ITEMS).filter(item => item.food || item.category === 'Alimentos').reduce((total,item) => total + count(item.id),0);
    this.setText('resource-food', food);
    const water = list(ITEMS).filter(item => item.id === 'water' || item.id === 'clean_water' || item.category === 'drink').reduce((total,item) => total + count(item.id),0);
    this.setText('resource-water', water);
    this.setText('resource-people', this.aliveUnits.filter(actor => actor.kind === 'settler').length);
    this.setText('time-day', 'Día ' + (clock.day ?? 1));
    this.setText('time-phase', PHASES[clock.phase] ?? clock.phase ?? (clock.hour < 12 ? 'Mañana' : 'Tarde'));
    this.setText('time-hour',timeLabel(clock.hour));
    this.setText('time-season',seasonAt(clock.day).label);
    this.nodes['solar-marker'].style.left = clamp((clock.hour ?? 8) / 24 * 100,0,100) + '%';
    putIcon(this.nodes['day-icon'],['night','Noche'].includes(clock.phase) ? 'moon' : 'sun');
    const alerts = list(this.game.alerts);
    this.nodes['alert-count'].hidden = alerts.length === 0;
    this.setText('alert-count', alerts.length);
    const events = list(this.game.events);
    const recent = events.at(-1);
    this.setText('status-message', this.game.speed === 0 ? 'Simulación en pausa' : alerts.length ? alerts.length + (alerts.length === 1 ? ' alerta de colonia' : ' alertas de colonia') : 'Simulación activa');
    if (recent && recent !== this.lastEvent) {
      this.lastEvent = recent;
      if (recent.level === 'error' || recent.level === 'danger' || recent.level === 'success') {
        this.notify(recent.text ?? recent, recent.level !== 'success');
      }
    }
    this.nodes['game-shell'].classList.toggle('paused',this.game.speed === 0);
    for (const control of document.querySelectorAll('[data-speed]')) control.setAttribute('aria-pressed', Number(control.dataset.speed) === this.game.speed);
    for (const id of this.selected) if (!this.aliveUnits.some(actor => actor.id === id)) this.selected.delete(id);
    this.renderSelection();
    this.renderTutorial();
  }

  renderSelection() {
    const actors = this.selectedUnits;
    const selectedNodes = this.nodes['selection-content'];
    const groupLabel = actors.some(actor => actor.kind !== 'settler') ? 'Unidades' : 'Habitantes';
    this.setText('selection-heading', actors.length > 1 ? groupLabel + ' · ' + actors.length : groupLabel);
    if (actors.length === 0) {
      const text = this.game.mode === 'creative' ? 'Explora el escenario o usa las herramientas creativas.' : 'Haz clic en un habitante o arrastra para seleccionar un grupo.';
      this.setHTML(selectedNodes, '<div class="selected-empty"><strong>Sin selección</strong><small>' + safe(text) + '</small></div>');
      return;
    }
    if (actors.length > 1) {
      const cards = actors.map(actor => '<button type="button" class="unit-thumb" data-action="select-unit" data-value="' + safe(actor.id) + '" title="' + safe(actor.name + ' · ' + (ACTIVITIES[actor.activity] ?? '')) + '">' + this.portraitMarkup(actor) + '<small>' + safe(actor.name.split(' ')[0]) + '</small></button>');
      this.setHTML(selectedNodes,'<div class="unit-grid" aria-label="Habitantes seleccionados">' + cards.join('') + '</div>');
      return;
    }
    const actor = actors[0];
    this.setHTML(selectedNodes, '<div class="selected-card" data-actor-drop="' + safe(actor.id) + '">' + this.portraitMarkup(actor)
      + '<div class="selected-main"><strong class="selected-name">' + safe(actor.name) + '</strong><small class="actor-state">' + safe(ACTIVITIES[actor.activity] ?? 'Disponible') + ' · ' + safe(actor.kind === 'settler' ? speciesName(actor) : speciesName(actor) + ' de carga') + '</small>'
      + '<button type="button" class="inspect" data-action="inspect" data-value="' + safe(actor.id) + '">Ficha ' + icon('right') + '</button></div>'
      + '<div class="need-grid">' + NEEDS.map(([id,name,image,color]) => this.needMarkup(actor,id,name,image,color)).join('') + '</div></div>');
  }

  portraitMarkup(actor) {
    return '<img class="portrait" src="' + portrait(actor) + '" alt="" width="59" height="66" draggable="false">';
  }

  needMarkup(actor,id,name,image,color) {
    const number = Math.round(clamp(Number(actor.needs?.[id]) || 0,0,100));
    return '<div class="need' + (number < 30 ? ' low' : '') + '" style="--need-color:' + color + '" title="' + name + ' · ' + number + '%">' + icon(image)
      + '<span class="need-track" role="meter" aria-label="' + name + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + number + '"><b style="width:' + number + '%"></b></span></div>';
  }

  refreshMinimap() {
    const canvas = this.nodes.minimap;
    const context = canvas.getContext('2d');
    const camera = this.renderer.camera;
    const world = this.game.world;
    const step = 2;
    const cols = Math.floor(canvas.width / step);
    const rows = Math.floor(canvas.height / step);
    const left = Math.floor(camera.x) - Math.floor(cols / 2);
    const top = Math.floor(camera.y) - Math.floor(rows / 2);
    this.minimapBounds = { left, top, cols, rows };
    const actors = this.aliveUnits;
    const key = [left,top,world.revision,world.fogRevision,this.view.ceiling,camera.zoom.toFixed(2),...actors.map(actor => [Math.floor(actor.x),Math.floor(actor.y),this.selected.has(actor.id)])].join('/');
    this.setText('map-coords', Math.round(camera.x) + ', ' + Math.round(camera.y));
    if (this.minimapKey === key) return;
    this.minimapKey = key;
    context.fillStyle = '#18231f';
    context.fillRect(0,0,canvas.width,canvas.height);
    for (let my = 0; my < rows; my++) {
      for (let mx = 0; mx < cols; mx++) {
        const x = left + mx;
        const y = top + my;
        const fog = world.visibility(x,y);
        if (!fog && this.game.mode !== 'creative') continue;
        const cellZ = world.surface(x,y,this.view.ceiling);
        const block = world.getBlock(x,y,cellZ - 1);
        const water = this.game.liquids?.get(x,y,cellZ) ?? world.naturalLiquid(x,y,cellZ);
        const biome = world.column(x,y)?.biome;
        context.globalAlpha = fog === 1 ? .61 : .94;
        context.fillStyle = water?.kind === 'water' ? '#4a888f' : water?.kind === 'lava' ? '#c88446'
          : block === 'grass' ? entry(BIOMES,biome)?.palette?.[0] ?? '#719553'
          : entry(BLOCKS,block)?.palette?.[0] ?? '#536447';
        context.fillRect(mx * step,my * step,step,step);
      }
    }
    context.globalAlpha = 1;
    const centerX = (camera.x - left) * step;
    const centerY = (camera.y - top) * step;
    const viewHalf = Math.min(rows * .48,18 / Math.max(.32,camera.zoom));
    context.strokeStyle = '#e3d49a83';
    context.beginPath();
    context.moveTo(centerX,centerY - viewHalf);
    context.lineTo(centerX + viewHalf,centerY);
    context.lineTo(centerX,centerY + viewHalf);
    context.lineTo(centerX - viewHalf,centerY);
    context.closePath();
    context.stroke();
    for (const actor of actors) {
      context.fillStyle = this.selected.has(actor.id) ? '#fff0a2' : '#c8e3bf';
      context.fillRect((Math.floor(actor.x) - left) * step,(Math.floor(actor.y) - top) * step,3,3);
    }
  }

  notify(text, bad = false) {
    if (!text) return;
    this.setText('toast', text);
    this.nodes.toast.hidden = false;
    this.nodes.toast.classList.toggle('bad',bad);
    this.toastUntil = this.elapsed + 4;
  }

  useResult(result, positive, negative = 'La orden no se puede realizar en este momento.', tutorial) {
    const state = normalizeResult(result);
    this.notify(state.message ?? (state.ok ? positive : negative),!state.ok);
    if (state.ok && tutorial) this.recordTutorial(tutorial);
    return state.ok;
  }

  recordTutorial(id) {
    if (this.game.tutorials.record(id)) this.renderTutorial();
  }

  renderTutorial() {
    const { tutorials } = this.game;
    const lesson = this.panel === 'tutorials' ? null : tutorials.current;
    const card = this.nodes.tutorial;
    const inDrawer = this.panel && this.compactGuide.matches;
    const host = inDrawer ? this.nodes.drawer : this.nodes['map-stage'];
    if (card.parentElement !== host) host.insertBefore(card,this.nodes[inDrawer ? 'drawer-content' : 'drawer']);
    card.hidden = !lesson;
    let highlight = null;
    if (lesson) {
      card.dataset.lesson = tutorials.active;
      const guide = this.game.mode === 'creative' ? 'Cuaderno del taller' : lesson.guide;
      const mentor = this.game.units.find(actor => actor.name === guide);
      this.setHTML(this.nodes['tutorial-portrait'],mentor ? this.portraitMarkup(mentor) : icon('book'));
      this.setText('tutorial-guide',guide);
      this.setText('tutorial-title',lesson.title);
      this.setText('tutorial-text',lesson.text);
      this.setText('tutorial-step',lesson.step);
      const practiced = tutorials.practiced(lesson);
      this.nodes['tutorial-status'].hidden = !practiced;
      const panel = lesson.panel;
      const canOpen = panel && panel !== this.panel
        && (panel !== 'actor' || this.focusedUnit)
        && (panel !== 'station' || this.game.station(this.stationId));
      this.nodes['tutorial-open'].hidden = !canOpen;
      if (canOpen) {
        this.setText('tutorial-open','Abrir ' + PANELS[panel][1]);
        highlight = this.nodes['game-shell'].querySelector('.dock [data-panel="' + panel + '"], .mast-actions [data-panel="' + panel + '"]');
      } else if (lesson.control && !practiced) {
        highlight = (panel ? this.nodes['drawer-content'] : this.nodes['map-stage']).querySelector(lesson.control);
      }
    } else {
      delete card.dataset.lesson;
    }
    if (highlight !== this.tutorialHighlight) {
      this.tutorialHighlight?.classList.remove('tutorial-highlight');
      this.tutorialHighlight = highlight;
      highlight?.classList.add('tutorial-highlight');
    }
  }

  dismissTutorial() {
    this.game.tutorials.dismiss();
    this.renderTutorial();
    this.nodes['tutorial-menu'].focus({preventScroll:true});
  }

  select(actors, append = false, toggle = false) {
    if (!append) this.selected.clear();
    for (const actor of actors) {
      if (!actor?.id || actor.health <= 0 || actor.activity === 'dead') continue;
      if (toggle && append && this.selected.has(actor.id)) this.selected.delete(actor.id);
      else this.selected.add(actor.id);
    }
    this.settlerId = null;
    this.renderSelection();
    if (this.panel === 'actor' || this.panel === 'inventory') this.renderDrawer(true);
  }

  setTool(id, close = true) {
    if (!TOOL_INFO[id]) return;
    this.tool = id;
    this.view.tool = id;
    const [, hint, glyph] = TOOL_INFO[id];
    const build = entry(BUILDINGS,this.building);
    const crop = build?.id === 'farm' ? CROPS[this.newFarmCrop].label : '';
    const text = id === 'build' ? (build ? 'Plano de ' + build.label.toLowerCase() + ' · ' + (crop ? crop + ' · ' : '') + materials(build.cost) : 'Elige un plano del menú Construcción')
      : id === 'select' && matchMedia('(pointer:coarse)').matches ? 'Toca para seleccionar · Toca el suelo para mover' : hint;
    this.setText('world-hint',text);
    this.nodes['context-help'].classList.toggle('active',id !== 'select');
    putIcon(this.nodes['context-help'].querySelector('.icon'),glyph);
    if (close) this.openPanel(null);
    this.refreshButtons();
    this.updateHover();
  }

  refreshButtons() {
    const activeToolPanel = ['build','shelter','room'].includes(this.tool) ? 'build' : this.tool?.startsWith('creative-') ? 'creative' : this.tool !== 'select' ? 'extract' : null;
    for (const control of document.querySelectorAll('[data-panel]')) {
      control.setAttribute('aria-expanded',this.panel === control.dataset.panel);
      if (control.classList.contains('command-tile')) control.setAttribute('aria-pressed', activeToolPanel === control.dataset.panel);
    }
    for (const control of document.querySelectorAll('[data-tool]')) control.setAttribute('aria-pressed',this.tool === control.dataset.tool);
    const max = this.view.ceiling === HEIGHT - 1;
    const label = max ? 'Superficie' : 'Nivel ' + this.view.ceiling;
    this.setText('level-label', label);
  }

  setSpeed(speed) {
    if (speed > 0) this.lastSpeed = speed;
    this.game.setSpeed(speed);
    this.refreshHUD();
  }

  streamCamera(force = false) {
    const { x,y } = this.renderer.camera;
    const key = Math.floor(x / 2) + ',' + Math.floor(y / 2);
    if (!force && key === this.lastView) return;
    this.lastView = key;
    this.game.setView(x,y);
  }

  center(x = this.home.x, y = this.home.y, zoom = false) {
    this.renderer.camera.x = x;
    this.renderer.camera.y = y;
    if (zoom) this.renderer.camera.zoom = this.zoomDefault;
    this.streamCamera(true);
    this.refreshMinimap();
    this.updateHover();
  }

  changeLayer(dir) {
    const before = this.view.ceiling;
    if (!dir) this.view.ceiling = HEIGHT - 1;
    else {
      const { x,y } = this.renderer.camera;
      const top = this.game.world.surface(Math.floor(x),Math.floor(y),HEIGHT - 1);
      const current = this.view.ceiling === HEIGHT - 1 ? top : this.view.ceiling;
      const next = clamp(current + dir, 2, HEIGHT - 1);
      this.view.ceiling = dir > 0 && next >= top ? HEIGHT - 1 : next;
    }
    this.refreshButtons();
    this.updateHover();
    if (this.view.ceiling !== before) this.recordTutorial(this.view.ceiling === HEIGHT - 1 ? 'surface' : 'layers');
  }

  bindInput() {
    this.canvas.addEventListener('pointerdown', event => this.pointerDown(event));
    this.canvas.addEventListener('pointermove', event => this.pointerMove(event));
    this.canvas.addEventListener('pointerup', event => this.pointerUp(event));
    this.canvas.addEventListener('pointercancel', event => this.pointerUp(event,true));
    this.canvas.addEventListener('pointerleave', () => {
      if (this.gesture) return;
      this.pointer = null;
      this.updateHover();
    });
    this.canvas.addEventListener('contextmenu', event => event.preventDefault());
    this.canvas.addEventListener('wheel', event => {
      event.preventDefault();
      const point = this.localPoint(event);
      this.renderer.zoomAt(Math.exp(clamp(-event.deltaY * .00165,-.45,.45)),point.x,point.y);
      this.streamCamera();
      this.updateHover();
    }, { passive: false });
    const minimap = this.nodes.minimap;
    minimap.addEventListener('pointerdown', event => {
      if (!this.minimapBounds) return;
      const box = minimap.getBoundingClientRect();
      const { left,top,cols,rows } = this.minimapBounds;
      this.center(left + (event.clientX - box.left) / box.width * cols,top + (event.clientY - box.top) / box.height * rows);
    });
    minimap.addEventListener('keydown', event => {
      const movements = { ArrowUp: [0,-4], ArrowDown: [0,4], ArrowLeft: [-4,0], ArrowRight: [4,0] };
      const move = movements[event.key];
      if (!move) return;
      event.preventDefault();
      event.stopPropagation();
      this.center(this.renderer.camera.x + move[0],this.renderer.camera.y + move[1]);
    });
    document.addEventListener('keydown', event => this.keyDown(event));
    document.addEventListener('keyup', event => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    this.nodes['game-shell'].addEventListener('click', event => {
      const toggle = event.target.closest('button');
      if (!toggle || toggle.disabled) return;
      if (toggle.dataset.panel) this.openPanel(this.panel === toggle.dataset.panel ? null : toggle.dataset.panel);
      else if (toggle.dataset.tool) this.toolClick(toggle.dataset.tool,event.shiftKey);
      else if (toggle.dataset.speed) this.setSpeed(Number(toggle.dataset.speed));
      else if (toggle.dataset.action) this.handleAction(toggle);
    });
    this.nodes['drawer-content'].addEventListener('input', event => this.handleInput(event.target));
    this.nodes['drawer-content'].addEventListener('change', event => this.handleChange(event.target));
    this.nodes['import-file'].addEventListener('change', event => this.importSave(event.target));
    const shell = this.nodes['game-shell'];
    shell.addEventListener('dragstart', event => {
      const item = event.target.closest('[data-drag-item]');
      const control = event.target.closest('[data-drag-control]');
      if (item) {
        event.dataTransfer.setData('text/x-colony-item', item.dataset.dragItem);
        event.dataTransfer.effectAllowed = 'move';
      } else if (control) {
        event.dataTransfer.setData('text/x-station-control', control.dataset.dragControl);
        event.dataTransfer.effectAllowed = 'move';
      }
    });
    shell.addEventListener('dragover', event => {
      const target = this.dropDestination(event);
      if (!target) return;
      event.preventDefault();
      target.classList.add('drag-over');
    });
    shell.addEventListener('dragleave', event => {
      const target = this.dropDestination(event);
      if (target && !target.contains(event.relatedTarget)) target.classList.remove('drag-over');
    });
    shell.addEventListener('drop', event => this.drop(event));
  }

  keyDown(event) {
    if (event.defaultPrevented) return;
    const key = event.key.toLowerCase();
    if (key === 'escape') {
      event.preventDefault();
      this.escape();
      return;
    }
    if (event.target.matches('input,select,textarea,[contenteditable=true]')) return;
    if (event.altKey || event.metaKey) return;
    const number = /^[0-9]$/.test(key);
    if (number) {
      event.preventDefault();
      if (event.repeat) return;
      if (event.ctrlKey) {
        if (!this.selected.size) return;
        this.groups.set(key,[...this.selected]);
        this.notify('Grupo ' + key + ' guardado.');
        this.recordTutorial('group');
      } else {
        const ids = this.groups.get(key);
        if (!ids?.length) return this.notify('El grupo ' + key + ' está vacío.',true);
        const actors = this.aliveUnits.filter(actor => ids.includes(actor.id));
        this.select(actors,event.shiftKey);
        this.notify('Grupo ' + key + ' · ' + actors.length + ' habitantes.');
        if (actors.length) this.recordTutorial('group-recalled');
      }
      return;
    }
    if (event.ctrlKey) return;
    if (MOVE_KEYS.has(key)) {
      event.preventDefault();
      this.keys.add(key);
      return;
    }
    if (event.repeat) return;
    if (key === ' ' && !event.target.closest('button')) {
      event.preventDefault();
      this.setSpeed(this.game.speed === 0 ? this.lastSpeed : 0);
    } else if (key === 'v') {
      this.setTool('select');
    } else if (PAN_SHORTCUTS[key]) {
      const panel = PAN_SHORTCUTS[key];
      this.openPanel(this.panel === panel ? null : panel);
    } else if (key === '[' || key === ']') {
      this.changeLayer(key === '[' ? -1 : 1);
    } else if (key === 'enter' && event.target === this.canvas) {
      const bounds = this.canvas.getBoundingClientRect();
      const target = this.pick(this.pointer ?? { x: bounds.width / 2, y: bounds.height / 2 });
      this.worldClick(target, event.shiftKey, event.shiftKey || event.altKey);
    }
  }

  escape() {
    if (this.nodes.tutorial.contains(document.activeElement)) return this.dismissTutorial();
    if (this.panel) return this.openPanel(null);
    if (this.tool !== 'select') return this.setTool('select');
    if (!this.selected.size) return;
    if (!this.selectedUnits.some(actor => actor.orders.length || actor.work)) {
      this.select([]);
      return;
    }
    this.game.cancelOrders([...this.selected]);
    this.notify('Órdenes canceladas.');
    this.renderSelection();
  }

  localPoint(event) {
    const bounds = this.canvas.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  pick(point) {
    if (!point) return null;
    const groundTool = AREA_TOOLS.has(this.tool) || ['shelter','room','creative-block','creative-liquid'].includes(this.tool);
    return this.renderer.pick(point.x,point.y,groundTool ? { entities: false, plans: this.tool === 'cancel', drops: false } : undefined);
  }

  pointerDown(event) {
    if (event.button > 2) return;
    const point = this.localPoint(event);
    this.pointer = point;
    this.canvas.focus({ preventScroll: true });
    this.canvas.setPointerCapture(event.pointerId);
    if (event.pointerType === 'touch') {
      this.touches.set(event.pointerId,point);
      if (this.touches.size > 1) {
        if (this.gesture) this.gesture.pinching = true;
        return;
      }
    } else if (this.gesture) return;
    const panning = event.button === 1 || event.pointerType === 'touch';
    if (panning) event.preventDefault();
    this.gesture = { id: event.pointerId, button: event.button, touch: event.pointerType === 'touch', start: point, previous: point, startTarget: this.pick(point), moved: false };
    this.updateHover();
  }

  pointerMove(event) {
    const point = this.localPoint(event);
    this.pointer = point;
    const touchWas = this.touches.get(event.pointerId);
    if (touchWas) this.touches.set(event.pointerId,point);
    if (touchWas && this.touches.size === 2) {
      const other = [...this.touches].find(([id]) => id !== event.pointerId)?.[1];
      const oldDistance = Math.hypot(touchWas.x - other.x,touchWas.y - other.y);
      const distance = Math.hypot(point.x - other.x,point.y - other.y);
      if (oldDistance > 1 && distance > 1) this.renderer.zoomAt(distance / oldDistance,(other.x + point.x) / 2,(other.y + point.y) / 2);
      this.streamCamera();
      return;
    }
    const gesture = this.gesture;
    if (!gesture || gesture.id !== event.pointerId) {
      this.updateHover();
      return;
    }
    if (gesture.pinching) return;
    gesture.moved ||= Math.hypot(point.x - gesture.start.x,point.y - gesture.start.y) >= (gesture.touch ? 8 : 5);
    if (gesture.moved && (gesture.button === 1 || gesture.touch)) {
      this.canvas.classList.add('panning');
      this.renderer.panPixels(point.x - gesture.previous.x,point.y - gesture.previous.y);
      this.streamCamera();
      this.view.hover = null;
      this.nodes['map-tooltip'].hidden = true;
    } else if (gesture.moved && gesture.button === 0 && (this.tool === 'select' || AREA_TOOLS.has(this.tool))) {
      const box = this.bounds(gesture.start,point);
      const node = this.nodes['selection-box'];
      node.hidden = false;
      node.style.left = box.x + 'px';
      node.style.top = box.y + 'px';
      node.style.width = box.width + 'px';
      node.style.height = box.height + 'px';
      this.view.drag = box;
      this.updateHover();
    } else {
      this.updateHover();
    }
    gesture.previous = point;
  }

  bounds(a,b) {
    return { x: Math.min(a.x,b.x), y: Math.min(a.y,b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
  }

  pointerUp(event,canceled = false) {
    this.touches.delete(event.pointerId);
    const gesture = this.gesture;
    if (!gesture || gesture.id !== event.pointerId) return;
    this.gesture = null;
    this.view.drag = null;
    const point = this.localPoint(event);
    this.pointer = gesture.touch ? null : point;
    this.canvas.classList.remove('panning');
    this.nodes['selection-box'].hidden = true;
    if (canceled || gesture.pinching || gesture.button === 1 || (gesture.touch && gesture.moved)) {
      this.updateHover();
      return;
    }
    const target = this.pick(point);
    if (gesture.moved && gesture.button === 0 && this.tool === 'select') {
      const box = this.bounds(gesture.start,point);
      const actors = this.aliveUnits.filter(actor => {
        if (actor.z > this.view.ceiling + 1 || this.game.world.visibility(Math.floor(actor.x),Math.floor(actor.y)) === 0) return false;
        const screen = this.renderer.screenPoint(actor.x,actor.y,actor.z);
        return screen.x >= box.x && screen.x <= box.x + box.width && screen.y >= box.y && screen.y <= box.y + box.height + 16;
      });
      this.select(actors,event.shiftKey);
    } else if (gesture.moved && gesture.button === 0 && AREA_TOOLS.has(this.tool) && gesture.startTarget && target) {
      this.designateArea(gesture.startTarget,target);
    } else if (!gesture.moved) {
      this.worldClick(target,event.shiftKey,gesture.button === 2,gesture.touch);
    }
    this.updateHover();
  }

  worldClick(target, append = false, context = false, touch = false) {
    if (!target) {
      if (!context && this.tool === 'select') this.select([],append);
      return;
    }
    const actor = target.actor ?? this.aliveUnits.find(unit => unit.id === target.id);
    if (context) {
      this.order(target,append);
      return;
    }
    if (this.tool === 'shelter' || this.tool === 'room') {
      if (target.kind !== 'block' || target.face !== 'top') return this.notify('Señala la cara superior del suelo.',true);
      const site = { x: target.x, y: target.y, z: target.z + 1 };
      if (this.tool === 'shelter') {
        this.useResult(this.game.planShelter(site,this.shelterFacing),undefined,undefined,'shelter');
      } else {
        const room = this.game.rooms.inspect(site);
        const area = room.area + (room.area === 1 ? ' casilla' : ' casillas');
        const exits = room.doorCount + (room.doorCount === 1 ? ' acceso' : ' accesos');
        this.notify(room.enclosed ? 'Interior · ' + area + ' · ' + exits : room.reason,!room.enclosed);
        if (room.enclosed) this.recordTutorial('interior');
      }
      return;
    }
    if (this.tool === 'build' || AREA_TOOLS.has(this.tool)) {
      this.designateArea(target,target);
      return;
    }
    if (POINTER_ORDERS.has(this.tool)) {
      this.order(target,append,this.tool);
      return;
    }
    if (this.tool.startsWith('creative-')) {
      this.creativePlace(target);
      return;
    }
    if (actor?.kind === 'settler' || this.aliveUnits.some(unit => unit.id === actor?.id)) {
      this.select([actor],append,true);
      if (touch && this.panel) this.openPanel(null);
    } else if (actor && this.game.mode === 'survival' && Object.hasOwn(HUSBANDRY, actor.kind)) {
      this.animalFocus = actor.id;
      this.openPanel('husbandry');
    } else if (this.game.network?.status(target)) {
      this.machineFocus = machineKey(target);
      this.openPanel('machines');
    } else if (target.kind === 'station') {
      this.stationId = target.station?.id ?? target.id;
      this.openPanel('station');
    } else if (target.kind === 'plan') {
      this.panelContext = target.job?.id ?? target.id;
      this.openPanel('orders');
    } else if (this.game.stores?.some(store => store.x === target.x && store.y === target.y && (store.z === target.z || store.z === target.z + 1))) {
      this.inventoryTab = 'stores';
      this.openPanel('inventory');
    } else if (touch) {
      if (this.selected.size) this.order(target,append);
      else this.showTooltip(target,this.pointer ?? { x: 8, y: 80 });
    } else if (target.kind === 'actor' || target.kind === 'drop') {
      this.showTooltip(target,this.pointer);
    } else {
      this.select([],append);
    }
  }

  order(target, append = false, kind) {
    if (!this.selected.size) return this.notify('Selecciona un habitante antes de dar la orden.',true);
    this.useResult(this.game.command([...this.selected],target,{ append,kind }),'Orden recibida.','No hay una ruta o un destino válido.');
    this.renderSelection();
  }

  placement(target) {
    const position = { x: target.x, y: target.y, z: target.z };
    if (target.kind === 'actor' || target.kind === 'liquid' || target.kind === 'drop') return position;
    if (target.face === 'east') position.x += 1;
    else if (target.face === 'south') position.y += 1;
    else position.z += 1;
    return position;
  }

  designateArea(a,b) {
    const selected = this.tool;
    const definition = entry(BUILDINGS,this.building);
    const makePoint = target => {
      if (selected === 'build') return this.placement(target);
      if (selected === 'pen') {
        const block = this.game.world.getBlock(target.x,target.y,target.z);
        return { ...target, z: target.z + (['fence','door'].includes(block) ? 0 : 1) };
      }
      return target;
    };
    const start = makePoint(a);
    const end = makePoint(b);
    const single = a === b;
    const options = selected === 'build' ? { block: definition?.block, building: definition?.id ?? this.building,
      exact: true, orientation: this.machineOrientation, crop: this.newFarmCrop }
      : selected === 'pen' ? { exact:true } : selected === 'farm' ? { crop: this.newFarmCrop } : {};
    if (selected === 'pen' && single) {
      this.notify('Arrastra para marcar un corral de al menos 3 × 3.',true);
      return;
    }
    const result = single ? this.game.designate(selected,start,options) : this.game.designateArea(selected,start,end,options);
    const issued = typeof result === 'number' ? result : Number(Boolean(result));
    if (issued) {
      const label = selected === 'cancel' ? 'Designaciones canceladas' : selected === 'pen' ? 'Corral designado'
        : selected === 'build' ? 'Planos colocados' : 'Trabajos designados';
      this.notify(label + ' · ' + issued);
      const lesson = selected === 'build' ? DESIGNATION_LESSONS[options.building] ?? 'build' : DESIGNATION_LESSONS[selected];
      if (lesson) this.recordTutorial(lesson);
    } else {
      this.notify('La designación requiere una celda válida y accesible.',true);
    }
  }

  creativePlace(target) {
    if (this.game.mode !== 'creative') return;
    const action = this.tool.slice('creative-'.length);
    const opts = { block: this.creativeBlock, kind: this.creativeLiquid, source: this.creativeSource, species: this.creativeSpecies };
    const lesson = action === 'liquid' && opts.source ? 'creative-source' : this.tool;
    this.useResult(this.game.creativeAction(action,target,opts),'Escenario modificado.','La celda no admite esa herramienta.',lesson);
  }

  updateHover() {
    if (!this.pointer || this.gesture?.button === 1 || this.gesture?.touch) {
      this.view.hover = null;
      this.nodes['map-tooltip'].hidden = true;
      return;
    }
    const target = this.pick(this.pointer);
    if (target?.kind === 'block' && target.face === 'top' && this.tool === 'shelter') {
      const site = { x: target.x, y: target.y, z: target.z + 1 };
      const { plan, ok } = this.game.shelterSite(site,this.shelterFacing);
      const preview = plan.filter(tile => tile.z === site.z).map(tile => ({ ...tile, id: tile.building, valid: ok }));
      this.view.hover = { ...target, preview };
    } else if (target && (this.tool === 'build' || this.tool === 'creative-block')) {
      const build = entry(BUILDINGS,this.building);
      const position = this.placement(target);
      const { x,y,z } = position;
      const block = this.tool === 'build' ? build?.block : this.creativeBlock;
      const occupied = this.game.world.getBlock(x,y,z) !== 'air';
      const explored = this.game.mode === 'creative' || this.game.world.visibility(x,y) > 0;
      const storage = this.tool === 'build' && build?.id === 'stockpile';
      const valid = explored && (storage ? this.game.navigator.passable(position) : !occupied && Boolean(block) && (this.tool !== 'build' || this.game.buildValid(position,block)));
      this.view.hover = { ...target, preview: { ...position, valid, id: storage ? 'stockpile' : block } };
    } else {
      this.view.hover = target;
    }
    if (target && !this.gesture && this.tool === 'select') this.showTooltip(target,this.pointer);
    else this.nodes['map-tooltip'].hidden = true;
  }

  showTooltip(target, point) {
    if (!target || !point) return;
    const node = this.nodes['map-tooltip'];
    const actor = target.actor;
    const labels = {
      actor: actor?.name ?? entry(SPECIES,actor?.kind ?? target.id)?.label ?? 'Criatura',
      station: stationName(target.station?.kind ?? target.kindId ?? this.game.stations?.find(station => station.id === target.id)?.kind),
      plan: 'Plano de ' + blockName(target.job?.data?.block ?? target.block),
      drop: itemName(target.drop?.item ?? target.item ?? target.id),
      liquid: (target.liquid?.kind ?? target.id) === 'lava' ? 'Lava' : 'Agua',
      block: blockName(target.id ?? this.game.world.getBlock(target.x,target.y,target.z)),
    };
    const extra = target.kind === 'drop' && target.drop?.amount ? ' ×' + target.drop.amount : '';
    const action = target.kind === 'station' ? ' · Abrir estación' : target.kind === 'plan' ? ' · Ver plano' : '';
    const label = labels[target.kind];
    if (!label || label === 'Aire' || point.x < 0 || point.y < 0 || point.x > this.canvas.clientWidth || point.y > this.canvas.clientHeight) {
      node.hidden = true;
      return;
    }
    this.setText('map-tooltip', label + extra + action);
    node.hidden = false;
    node.style.top = Math.max(0,Math.min(point.y + 18,this.canvas.clientHeight - node.offsetHeight - 7)) + 'px';
    node.style.left = Math.max(0,Math.min(point.x + 13,this.canvas.clientWidth - node.offsetWidth - 7)) + 'px';
  }

  openPanel(panel) {
    if (panel && !(panel in PANELS)) return;
    const changed = this.panel !== panel;
    this.panel = panel;
    this.nodes.drawer.hidden = !panel;
    if (changed) {
      this.nodes['drawer-content'].scrollTop = 0;
      this.html.delete(this.nodes['drawer-content']);
    }
    this.refreshButtons();
    if (panel === 'actor' && this.focusedUnit) {
      this.game.tutorials.record(this.focusedUnit.kind === 'settler' ? 'gear' : 'pack');
    } else if (panel === 'station' && this.game.station(this.stationId)?.kind === 'farm') {
      this.game.tutorials.record('crops');
    } else if (['inventory','machines','save'].includes(panel)) {
      this.game.tutorials.record(panel);
    }
    this.renderTutorial();
    if (!panel) return;
    this.keys.clear();
    if (panel === 'save') this.loadSaves();
    this.renderDrawer(true);
  }

  renderDrawer(force = false) {
    const content = this.nodes['drawer-content'];
    if (!this.panel || (!force && content.contains(document.activeElement) && document.activeElement.matches('input,select'))) return;
    const [label,title] = PANELS[this.panel];
    const station = this.game.stations?.find(candidate => String(candidate.id) === String(this.stationId));
    const actor = this.panel === 'actor' ? this.actorById(this.settlerId) : null;
    this.setText('drawer-label',actor && actor.kind !== 'settler' ? 'Animal de carga' : label);
    this.setText('drawer-title',this.panel === 'station' && station ? stationName(station.kind) : title);
    const renderers = {
      build: () => this.buildPanel(), extract: () => this.extractPanel(), craft: () => this.craftPanel(),
      inventory: () => this.inventoryPanel(), actor: () => this.actorPanel(), labor: () => this.laborPanel(),
      orders: () => this.ordersPanel(), research: () => this.researchPanel(), events: () => this.eventsPanel(),
      station: () => this.stationPanel(station), settings: () => this.settingsPanel(), save: () => this.savePanel(),
      husbandry: () => this.husbandryPanel(), machines: () => this.machinesPanel(),
      creative: () => this.creativePanel(), help: () => this.helpPanel(), tutorials: () => this.tutorialsPanel(),
    };
    this.setHTML(content,renderers[this.panel](),true);
  }

  techUnlocked(id) {
    return !id || this.game.technology?.has(id);
  }

  searchMarkup(id, placeholder) {
    return '<input class="input" type="search" data-filter data-field="' + id + '" aria-label="' + placeholder + '" placeholder="' + placeholder + '" value="' + safe(this.filters[id] ?? '') + '">';
  }

  filterValue(id) {
    return String(this.filters[id] ?? '').trim().toLocaleLowerCase('es');
  }

  buildPanel() {
    if (this.game.mode === 'creative') return '<p class="panel-note">El modo creativo permite colocar bloques directamente.</p>' + button('Herramientas creativas','open','creative');
    const group = this.filters.buildGroup ?? 'all';
    const search = this.filterValue('buildSearch');
    const records = list(BUILDINGS).filter(build => {
      if (group === 'stations' && !build.station) return false;
      if (group === 'structures' && build.station) return false;
      return !search || (build.label + ' ' + materials(build.cost)).toLocaleLowerCase('es').includes(search);
    }).sort((a,b) => Number(this.techUnlocked(b.tech)) - Number(this.techUnlocked(a.tech)));
    const items = records.map(build => {
      const open = this.techUnlocked(build.tech);
      const glyph = build.station ? STATION_PROPS[build.station]?.[1] ?? 'gear' : build.id === 'stockpile' ? 'box' : 'cube';
      const need = open ? materials(build.cost) || 'Sin coste material' : 'Requiere ' + (entry(TECH,build.tech)?.label ?? 'investigación');
      return '<button type="button" class="tool-option" data-action="choose-build" data-value="' + safe(build.id) + '" title="' + safe(build.description ?? need) + '" aria-pressed="' + (this.tool === 'build' && this.building === build.id) + '"' + (open ? '' : ' disabled') + '>'
        + icon(glyph) + '<span><strong>' + safe(build.label) + '</strong><small>' + safe(need) + '</small></span></button>';
    });
    const showShelter = group !== 'stations' && (!search || 'refugio compacto'.includes(search));
    const showSurvey = group !== 'stations' && (!search || 'inspeccionar interior'.includes(search));
    const canBuildShelter = this.techUnlocked(BUILDINGS.roof.tech);
    if (showSurvey) items.unshift(toolButton('room','Comprueba cubierta, paredes y accesos.',this.tool));
    if (showShelter) items.unshift(toolButton('shelter',canBuildShelter ? materials(SHELTER_COST) : 'Requiere Carpintería',this.tool,!canBuildShelter));
    return '<p>Elige un plano y colócalo sobre el terreno. Arrastra para crear varios. Los habitantes llevan los materiales y construyen.</p>'
      + '<div class="filter-row">' + this.searchMarkup('buildSearch','Buscar planos')
      + '<select class="input" data-filter data-field="buildGroup" aria-label="Tipo de plano">' + option('all','Todo',group) + option('structures','Estructuras',group) + option('stations','Estaciones',group) + '</select></div>'
      + '<label class="option-row">Orientación de cintas y bombas <select class="input" data-change="build-orientation" aria-label="Orientación del plano">'
      + Object.entries(DIRECTIONS).map(([key,label]) => option(key,label,this.machineOrientation)).join('') + '</select></label>'
      + (showShelter && canBuildShelter ? '<label class="option-row">Puerta del refugio <select class="input" data-change="shelter-facing" aria-label="Puerta del refugio">'
        + ['north','east','south','west'].map(key => option(key,DIRECTIONS[key],this.shelterFacing)).join('') + '</select></label>' : '')
      + (this.techUnlocked('farm') && records.some(build => build.id === 'farm')
        ? '<label class="option-row">Cultivo de nuevos huertos <select class="input" data-change="farm-blueprint" aria-label="Cultivo de nuevos huertos">'
          + list(CROPS).map(crop => option(crop.id,crop.label,this.newFarmCrop)).join('') + '</select></label>' : '')
      + (items.length ? '<div class="tool-list">' + items.join('') + '</div>' : '<p class="empty">No hay planos con ese filtro.</p>');
  }

  extractPanel() {
    if (this.game.mode === 'creative') return '<p class="panel-note">Usa el borrador para quitar bloques del escenario.</p>' + button('Herramientas creativas','open','creative');
    const entries = [
      ['mine','Designa un bloque o un área.'], ['gather','Asigna la recolección a tu selección.'],
      ['water','Envía habitantes a buscar agua.'], ['fish','Señala un pez para pescarlo.'],
      ['farm','Coloca huertos. Requiere Agricultura.'], ['stockpile','Traza un depósito en el suelo.'], ['pen','Marca un corral para la fauna domesticada.'],
      ['move','Marca un destino para el grupo.'], ['hunt','Señala un animal en el mapa.'],
      ['defend','Mantén una posición vigilada.'], ['patrol','Recorre el trayecto de ida y vuelta.'],
      ['eat','Busca una ración en el almacén.'], ['drink','Busca agua para beber.'],
      ['rest','Permite recuperarse a los elegidos.'], ['cancel','Quita un trabajo del mapa.'],
    ];
    return '<p>Una designación queda disponible para la colonia. Las órdenes directas se asignan a los habitantes seleccionados.</p><div class="tool-list">'
      + entries.map(([id,text]) => toolButton(id,text,this.tool)).join('') + '</div>';
  }

  craftPanel() {
    const search = this.filterValue('craftSearch');
    const filter = this.filters.craftStation ?? 'all';
    const stations = list(this.game.stations);
    const recipes = list(RECIPES).filter(recipe => (filter === 'all' || recipe.station === filter) && (!search
      || [recipe.label,stationName(recipe.station),materials(recipe.outputs)].join(' ').toLocaleLowerCase('es').includes(search)));
    recipes.sort((a,b) => Number(this.techUnlocked(b.tech) && stations.some(station => station.kind === b.station)) - Number(this.techUnlocked(a.tech) && stations.some(station => station.kind === a.station)));
    const stationButtons = stations.map(station => button(stationName(station.kind),'station',station.id));
    return (stationButtons.length ? '<div class="segmented">' + stationButtons.join('') + '</div>' : '<p class="panel-note">Construye una estación para comenzar a fabricar.</p>')
      + '<div class="filter-row">' + this.searchMarkup('craftSearch','Buscar recetas')
      + '<select class="input" data-filter data-field="craftStation" aria-label="Filtrar por estación">' + option('all','Todas las estaciones',filter)
      + list(STATIONS).map(station => option(station.id,station.label,filter)).join('') + '</select></div>'
      + (recipes.length ? '<div class="card-list">' + recipes.map(recipe => this.recipeCard(recipe,stations)).join('') + '</div>' : '<p class="empty">No hay recetas con ese filtro.</p>');
  }

  recipeCard(recipe, stations, stationId = '') {
    const available = this.game.mode === 'survival' && this.techUnlocked(recipe.tech) && stations.some(station => station.kind === recipe.station);
    const req = this.techUnlocked(recipe.tech) ? '' : 'Requiere ' + (entry(TECH,recipe.tech)?.label ?? 'investigación');
    const qtyField = 'qty-' + recipe.id;
    const rule = this.game.rules instanceof Map ? this.game.rules.get(recipe.id) : this.game.rules?.[recipe.id];
    const minimum = typeof rule === 'object' && rule ? rule.min ?? 0 : rule ?? 0;
    const techNote = req || (available ? '' : 'Estación pendiente');
    const conditions = typeof recipe.condition === 'string' ? recipe.condition : recipe.condition?.label ?? (recipe.condition?.powerBonus ? 'Mecanización acelera el proceso' : '');
    const quality = typeof recipe.quality === 'string' ? recipe.quality : recipe.quality?.label ?? (recipe.quality?.careful ? 'Calidad variable' : '');
    const skill = recipe.skill ? 'Habilidad de ' + this.skillName(recipe.skill.id ?? recipe.skill) + (recipe.skill.min ? ' · nivel ' + recipe.skill.min : '') : '';
    return '<article class="card" data-recipe="' + safe(recipe.id) + '" data-station-id="' + safe(stationId) + '"><header><h3>' + safe(recipe.label) + '</h3><span class="tag">' + safe(stationName(recipe.station)) + '</span></header>'
      + '<p class="item-meta">' + safe(materials(recipe.inputs) || 'Sin ingredientes') + ' → ' + safe(materials(recipe.outputs)) + '</p>'
      + (materials(recipe.subproducts) ? '<p class="item-meta">Subproductos · ' + safe(materials(recipe.subproducts)) + '</p>' : '')
      + '<p class="item-meta">' + safe([recipe.duration ? recipe.duration + ' s de trabajo' : '', materials(recipe.tools), skill, conditions, quality].filter(Boolean).join(' · ')) + '</p>'
      + (techNote ? '<p class="tag">' + safe(techNote) + '</p>' : '')
      + '<div class="card-actions"><label><small>Lotes</small><input class="input" type="number" min="1" max="24" value="1" data-field="' + safe(qtyField) + '" data-preserve></label>'
      + button('Encolar','craft-auto',recipe.id,available ? '' : 'disabled') + button('Manual','craft-manual',recipe.id,available ? '' : 'disabled')
      + '</div><div class="card-actions"><label><small>Mínimo en almacén</small><input class="input" type="number" min="0" max="120" value="' + safe(minimum) + '" data-field="rule-' + safe(recipe.id) + '" data-preserve></label>'
      + button('Aplicar regla','rule',recipe.id,this.game.mode === 'creative' ? 'disabled' : '') + '</div></article>';
  }

  inventoryPanel() {
    const tabs = [['colony','Existencias'],['stores','Depósitos'],['individual','Habitante']];
    const nav = '<div class="segmented">' + tabs.map(([id,label]) => button(label,'inventory-tab',id,'aria-pressed="' + (this.inventoryTab === id) + '"')).join('') + '</div>';
    if (this.inventoryTab === 'stores') return nav + this.storesPanel();
    if (this.inventoryTab === 'individual') return nav + this.individualInventory(this.focusedUnit);
    const summary = this.game.ledger?.summary() ?? [];
    const category = this.filters.inventoryCategory ?? 'all';
    const search = this.filterValue('inventorySearch');
    const rows = summary.filter(item => (category === 'all' || item.category === category) && (!search || item.label.toLocaleLowerCase('es').includes(search)));
    const actor = this.focusedUnit;
    return nav + '<div class="filter-row">' + this.searchMarkup('inventorySearch','Buscar objetos')
      + '<select class="input" data-filter data-field="inventoryCategory" aria-label="Filtrar por categoría">' + option('all','Todas las categorías',category)
      + [...new Set(summary.map(item => item.category))].map(id => option(id,categoryName(id),category)).join('') + '</select></div>'
      + '<div class="item-table" aria-label="Existencias de la colonia"><div class="item-line heading"><span>Objeto</span><span>Total</span><span>Libre</span><span>Reserva</span></div>'
      + (rows.length ? rows.map(item => '<div class="item-line" ' + (item.available ? 'draggable="true" data-drag-item="' + safe(item.id) + '"' : '') + '>'
        + '<span title="' + safe(categoryName(item.category)) + '">' + safe(item.label) + '</span><span>' + item.total + '</span><span>' + item.available + '</span><span>' + item.reserved + '</span></div>').join('')
        : '<p class="empty">No hay existencias con ese filtro.</p>')
      + '</div>' + (actor ? this.transferMarkup(actor,summary) : '<p>Selecciona un habitante para pedir una entrega.</p>');
  }

  individualInventory(actor) {
    if (!actor) return '<p class="empty">Selecciona un habitante en el mapa.</p>';
    const inventory = actor.inventory;
    const rows = inventory?.entries() ?? [];
    return '<article class="card"><header><h3>Inventario de ' + safe(actor.name) + '</h3><span class="tag">' + (inventory?.usedSlots ?? 0) + '/' + (inventory?.slots ?? 0) + ' espacios</span></header>'
      + '<p class="item-meta">Carga · ' + (inventory?.weight ?? 0).toFixed(1) + ' / ' + (inventory?.maxWeight ?? 0) + '</p>'
      + (rows.length ? rows.map(([id,amount]) => '<div class="row"><span>' + safe(itemName(id)) + ' ×' + amount + '</span>'
        + (Object.hasOwn(actor.equipment, entry(ITEMS,id)?.slot) ? button('Equipar','equip',String(actor.id) + '|' + id) : '')
        + (actor.kind !== 'settler' ? button('Descargar','unload',String(actor.id) + '|' + id) : '') + '</div>').join('') : '<p class="item-meta">Sin objetos.</p>')
      + '</article>' + this.transferMarkup(actor,this.game.ledger?.summary() ?? []);
  }

  transferMarkup(actor, summary) {
    const available = summary.filter(item => item.available > 0);
    if (!available.length) return '';
    return '<div class="drop-target" data-actor-drop="' + safe(actor.id) + '">Arrastra aquí un objeto para pedir que se lo entreguen a ' + safe(actor.name) + '.</div>'
      + '<div class="filter-row"><select class="input" data-field="transfer-item" data-preserve aria-label="Objeto que se entregará">'
      + available.map(item => option(item.id,item.label + ' · ' + item.available)).join('')
      + '</select><input class="input" type="number" min="1" max="99" value="1" data-field="transfer-amount" data-preserve aria-label="Cantidad que se entregará">'
      + button('Pedir entrega','transfer',actor.id) + '</div>';
  }

  storesPanel() {
    const stores = list(this.game.stores);
    if (!stores.length) return '<p class="empty">No hay depósitos. Puedes trazar uno desde Extracción.</p>';
    return '<div class="card-list">' + stores.map(store => {
      const field = 'store-filter-' + store.id;
      const items = store.inventory?.entries() ?? [];
      const filter = (store.filter ?? []).map(id => entry(ITEMS,id)?.label ?? categoryName(id)).join(', ');
      return '<article class="card store-card"><header><h3>' + safe(store.name) + '</h3>' + button('Centrar','center-store',store.id) + '</header>'
        + '<p class="item-meta">' + store.x + ', ' + store.y + ' · ' + (store.width ?? 1) + ' × ' + (store.height ?? 1) + ' · ' + (store.inventory?.usedSlots ?? 0) + '/' + (store.inventory?.slots ?? 0) + ' espacios</p>'
        + '<p class="item-meta">' + safe(materials(Object.fromEntries(items)) || 'Depósito vacío.') + '</p>'
        + '<div class="card-actions"><label>Prioridad <select class="input" data-change="store-priority" data-value="' + safe(store.id) + '" data-field="store-priority-' + safe(store.id) + '">'
        + [1,2,3,4,5].map(priority => option(priority,priority,store.priority)).join('') + '</select></label>'
        + '<input class="input" data-field="' + safe(field) + '" data-preserve placeholder="Todos los objetos" aria-label="Filtros del depósito" value="' + safe(filter) + '">'
        + button('Filtrar','store-filter',store.id) + '</div><p class="muted">Escribe nombres de objetos o categorías separados por comas. Deja vacío para aceptar todo.</p></article>';
    }).join('') + '</div>';
  }

  skillName(id) {
    const skills = { mining: 'Minería', building: 'Construcción', construction: 'Construcción', gathering: 'Recolección', farming: 'Agricultura', crafting: 'Fabricación', cooking: 'Cocina',
      carpentry: 'Carpintería', smithing: 'Metalurgia', chemistry: 'Química ficticia', research: 'Investigación', melee: 'Defensa',
      hauling: 'Logística', foraging: 'Recolección', fishing: 'Pesca', weaving: 'Tejido', leatherworking: 'Curtido', pottery: 'Alfarería',
      alchemy: 'Alquimia', mechanics: 'Mecánica', combat: 'Combate' };
    return skills[id] ?? categoryName(id);
  }

  actorPanel() {
    const actor = this.focusedUnit;
    if (!actor) return '<p class="empty">Selecciona un habitante en el mapa.</p>';
    const job = actor.work?.jobId ? this.game.jobs?.get(actor.work.jobId) : null;
    const orders = (actor.orders ?? []).map(order => {
      const task = order.jobId ? this.game.jobs?.get(order.jobId) : null;
      return task?.data?.label ?? JOB_NAMES[order.type] ?? 'Orden de trabajo';
    });
    const destination = actor.path?.at(-1) ?? actor.work?.target ?? actor.orders?.[0]?.target;
    const equipment = Object.entries(actor.equipment ?? {}).map(([slot,gear]) => {
      const label = gear ? itemName(gear.id ?? gear) + (gear.durability === undefined ? '' : ' · ' + Math.ceil(gear.durability) + ' de durabilidad') : 'Vacío';
      return '<div class="row"><span>' + safe(SLOT_NAMES[slot] ?? slot) + '</span><strong>' + safe(label) + '</strong>' + (gear ? button('Quitar','unequip',String(actor.id) + '|' + slot) : '') + '</div>';
    });
    const skills = dictionary(actor.skills).map(([skill,level]) => this.skillName(skill) + ' ' + level);
    return '<article class="card"><header><div class="unit-identity">' + this.portraitMarkup(actor)
      + '<div><h3>' + safe(actor.name) + '</h3><p class="item-meta">' + safe(speciesName(actor)) + '</p></div></div>'
      + '<span class="tag">' + safe(actor.kind === 'settler' ? PROFESSIONS[actor.profession] ?? 'Generalista' : 'Animal de carga') + '</span></header>'
      + '<p class="item-meta">' + safe(speciesName(actor)) + ' · ' + safe(ACTIVITIES[actor.activity] ?? 'Disponible') + (job?.data?.label ? ' · ' + safe(job.data.label) : '') + ' · Edad ' + Math.floor(actor.age ?? 0) + '</p>'
      + '<p class="item-meta">Salud · ' + Math.ceil(actor.health) + ' / ' + Math.ceil(actor.maxHealth ?? actor.health) + '</p>'
      + '<div class="need-grid">' + NEEDS.map(([id,name,image,color]) => this.needMarkup(actor,id,name,image,color)).join('') + '</div>'
      + (skills.length ? '<p class="item-meta">' + safe(skills.join(' · ')) + '</p>' : '') + '</article>'
      + '<article class="card"><header><h3>Órdenes</h3>' + button('Centrar','center-actor',actor.id) + '</header>'
      + '<p class="item-meta">' + safe(orders.join(' → ') || job?.data?.label || 'Sin órdenes directas.') + '</p>'
      + (destination ? '<p class="muted">Destino · ' + destination.x + ', ' + destination.y + ', ' + destination.z + '</p>' : '')
      + '<div class="card-actions">' + button('Cancelar órdenes','cancel-actor',actor.id) + button('Cambiar profesión','open','labor') + '</div></article>'
      + '<article class="card"><h3>Equipo</h3>' + equipment.join('') + '</article>' + this.individualInventory(actor);
  }

  laborPanel() {
    const actors = this.aliveUnits.filter(actor => actor.kind === 'settler');
    return '<p>Los habitantes toman los trabajos compatibles con su profesión y priorizan los niveles más altos.</p>'
      + (actors.length ? '<div class="card-list">' + actors.map(actor => '<article class="card labor-row"><header><div><h3>' + safe(actor.name) + '</h3><p>' + safe(ACTIVITIES[actor.activity] ?? 'Disponible') + '</p></div>'
        + '<select class="input" data-change="profession" data-value="' + safe(actor.id) + '" data-field="profession-' + safe(actor.id) + '" aria-label="Profesión de ' + safe(actor.name) + '">'
        + Object.entries(PROFESSIONS).map(([id,label]) => option(id,label,actor.profession ?? 'all')).join('')
        + '</select></header></article>').join('') + '</div>' : '<p class="empty">No hay habitantes en esta partida.</p>');
  }

  ordersPanel() {
    const jobs = list(this.game.jobs?.jobs);
    const filter = this.filters.jobsFilter ?? 'live';
    const focus = this.panelContext;
    const records = jobs.filter(job => filter === 'all' || (filter === 'live' ? !['done','canceled'].includes(job.state) || job.id === focus : job.state === filter));
    records.sort((a,b) => Number(b.id === focus) - Number(a.id === focus) || b.priority - a.priority);
    return '<div class="filter-row">'
      + '<select class="input" data-filter data-field="jobsFilter" aria-label="Estado del trabajo">' + option('live','Pendientes',filter) + option('all','Todos',filter) + option('done','Terminados',filter) + option('canceled','Cancelados',filter) + '</select>'
      + button('Profesiones','open','labor') + button('Depósitos','stores') + button('Máquinas','open','machines') + '</div>'
      + (records.length ? '<div class="card-list">' + records.slice(0,160).map(job => this.jobCard(job)).join('') + '</div>' : '<p class="empty">No hay trabajos en esta vista.</p>');
  }

  jobCard(job) {
    const data = job.data ?? {};
    const jobName = data.label ?? JOB_NAMES[job.type] ?? 'Trabajo';
    const who = this.aliveUnits.find(actor => actor.id === job.owner);
    const locked = ['done','canceled'].includes(job.state);
    const label = (JOB_STATUS[job.state] ?? 'En espera') + (who ? ' · ' + who.name : '');
    return '<article class="card"><header><h3>' + safe(jobName) + '</h3><span class="tag">' + safe(label) + '</span></header>'
      + '<p class="item-meta">' + [job.target?.x,job.target?.y,job.target?.z].map(value => safe(value)).join(', ') + (data.status ? ' · ' + safe(data.status) : '') + '</p>'
      + (materials(data.cost) ? '<p class="item-meta">Necesita · ' + safe(materials(data.cost)) + '</p><p class="item-meta">Entregado · ' + safe(materials(data.delivered) || 'En espera') + '</p>' : '')
      + progress(job.progress)
      + '<div class="card-actions"><label>Prioridad <select class="input" data-change="job-priority" data-value="' + safe(job.id) + '" data-field="priority-' + safe(job.id) + '" aria-label="Prioridad de ' + safe(jobName) + '"' + (locked ? ' disabled' : '') + '>'
      + [1,2,3,4,5].map(priority => option(priority,priority,job.priority)).join('') + '</select></label>'
      + button('Centrar','center-job',job.id) + button('Cancelar','cancel-job',job.id,locked ? 'disabled' : '') + '</div></article>';
  }

  researchPanel() {
    const research = list(TECH);
    const fieldStation = list(this.game.stations).some(station => station.kind === 'research');
    const pending = list(this.game.jobs?.jobs).filter(job => job.type === 'research' && !['done','canceled'].includes(job.state)).map(job => job.data.techId);
    return (fieldStation ? '' : '<p class="panel-note">Construye una mesa de investigación para iniciar un estudio.</p>')
      + '<div class="card-list">' + research.map(tech => {
        const known = this.techUnlocked(tech.id);
        const requirements = (tech.requires ?? []).filter(id => !this.techUnlocked(id));
        const status = known ? 'Aprendida' : pending.includes(tech.id) ? 'En curso' : requirements.length ? 'Bloqueada' : 'Disponible';
        const enabled = !known && !requirements.length && !pending.includes(tech.id) && fieldStation;
        return '<article class="card"><header><h3>' + safe(tech.label) + '</h3><span class="era">' + safe(status) + '</span></header>'
          + '<p class="item-meta">' + safe(ERA_NAMES[Math.max(0,(tech.tier ?? 1) - 1)] ?? 'Progresión') + ' · ' + safe(tech.description) + '</p>'
          + (materials(tech.cost) ? '<p class="item-meta">' + safe(materials(tech.cost)) + '</p>' : '')
          + (requirements.length ? '<p class="item-meta">Requiere ' + safe(requirements.map(id => entry(TECH,id)?.label ?? id).join(', ')) + '</p>' : '')
          + (enabled ? '<div class="card-actions">' + button('Investigar','research',tech.id) + '</div>' : '') + '</article>';
      }).join('') + '</div>';
  }

  eventsPanel() {
    const alerts = list(this.game.alerts);
    const events = list(this.game.events).slice(-45).reverse();
    const objectives = list(this.game.objectives);
    return (alerts.length ? '<h3>Alertas de necesidades</h3><div class="card-list">' + alerts.map(alert => '<p class="panel-note bad">' + safe(alert.text ?? alert) + '</p>').join('') + '</div>' : '')
      + (objectives.length ? '<h3>Hitos</h3><div class="card-list">' + objectives.map(objective => '<div class="row card"><span>' + safe(objective.label) + '</span><strong>' + (objective.done ? 'Listo' : 'Pendiente') + '</strong></div>').join('') + '</div>' : '')
      + '<h3>Acontecimientos</h3>' + (events.length ? '<ul class="event-list">' + events.map(event => '<li><time>D' + safe(event.day ?? this.game.clock.day) + ' ' + safe(timeLabel(event.hour ?? this.game.clock.hour)) + '</time><span>' + safe(event.text ?? event) + '</span></li>').join('') + '</ul>' : '<p class="empty">Todavía no hay acontecimientos.</p>');
  }

  stationPanel(station) {
    if (!station) return '<p class="empty">La estación no está disponible.</p>';
    const definition = entry(STATIONS,station.kind);
    if (!definition || station.kind === 'farm') return this.farmPanel(station);
    const status = stationStatus(station);
    const [left,center,right] = STATION_PROPS[station.kind] ?? ['gear','hammer','cube'];
    const pour = status.controls.find(control => control.id === 'pour');
    const visual = '<div class="station-visual" data-kind="' + safe(station.kind) + '"' + (pour?.enabled ? ' data-station-drop="' + safe(station.id) + '"' : '') + '>'
      + (pour?.enabled ? '<button class="game-button station-prop" type="button" draggable="true" data-drag-control="pour" data-action="station-control" data-value="pour" title="Arrastra o pulsa para verter" aria-label="Inclinar y verter">' + icon(left,{ extra: 'station-side' }) + '</button>' : icon(left,{ extra: 'station-side' }))
      + icon(center) + icon(right,{ extra: 'station-side' }) + '</div>';
    const meters = status.meters.map(meter => '<div class="station-meter"><span>' + safe(meter.label) + '</span>' + progress(meter.value,meter.max) + '<span>' + Math.round(meter.value) + '</span></div>');
    const controls = status.controls.map(control => control.type === 'range'
      ? '<label>' + safe(control.label) + '<input type="range" min="' + control.min + '" max="' + control.max + '" step="' + control.step + '" value="' + control.value
        + '" data-change="station-range" data-value="' + safe(control.id) + '" data-field="station-range-' + safe(control.id) + '"' + (control.enabled ? '' : ' disabled')
        + ' title="' + safe(control.hint || control.label) + '"><output>' + control.value + '</output></label>'
      : button(control.label,'station-control',control.id,control.enabled ? '' : 'disabled'));
    const recipes = list(RECIPES).filter(recipe => recipe.station === station.kind);
    const output = Object.fromEntries(station.output?.entries() ?? []);
    const input = Object.fromEntries(station.inventory?.entries() ?? []);
    return '<p>' + safe(definition.description ?? '') + '</p><article class="card station-table">' + visual
      + '<header><strong>' + safe(status.stage) + '</strong><span class="tag">' + (status.mode === 'manual' ? 'Operación manual' : status.mode === 'auto' ? 'Automática' : 'En espera') + '</span></header>'
      + '<p class="item-meta">' + safe(status.hint) + '</p>' + progress(status.progress)
      + (status.mode ? '<p class="item-meta">Calidad actual · ' + Math.round(status.quality) + '</p>' : '')
      + meters.join('') + '<div class="station-controls">' + controls.join('') + '</div></article>'
      + '<article class="card"><h3>Bandejas</h3><p>Entrada · ' + safe(materials(input) || 'Vacía') + '</p><p>Salida · ' + safe(materials(output) || 'Vacía') + '</p></article>'
      + (recipes.length ? '<div class="card-list">' + recipes.map(recipe => this.recipeCard(recipe,[station],station.id)).join('') + '</div>' : '');
  }

  farmPanel(station) {
    if (station.kind !== 'farm') return '<p class="empty">La estación no está disponible.</p>';
    const state = this.game.farmState(station);
    const seedCount = this.game.ledger.available(state.crop.seed);
    const condition = state.ready ? 'Lista para cosechar' : state.reason
      ?? (state.planted ? (state.needsWater ? 'Necesita riego' : 'En crecimiento')
        : seedCount ? 'En espera de siembra' : 'Faltan semillas');
    return '<article class="card"><label class="option-row">Cultivo <select class="input" aria-label="Cultivo" data-change="farm-crop" data-value="' + safe(station.id) + '"'
      + (state.planted ? ' disabled' : '') + '>'
      + list(CROPS).map(crop => option(crop.id,crop.label,state.crop.id)).join('') + '</select></label>'
      + '<p>' + safe(condition) + '</p>'
      + progress(state.growth) + '<p class="item-meta">Crecimiento ' + Math.floor(state.growth * 100) + '% · Riego ' + Math.round(state.watered * 100) + '%</p>'
      + '<p class="item-meta">' + safe(state.season.label) + ' · ' + Math.round(state.temperature) + ' °C · Humedad ' + Math.round(state.humidity * 100) + '%</p>'
      + '<p class="item-meta">' + safe(itemName(state.crop.seed)) + ' disponibles · ' + seedCount + '</p></article>';
  }

  husbandryPanel() {
    if (this.game.mode !== 'survival') return '<p>Los corrales se gestionan desde una partida de supervivencia.</p>';
    const ranch = this.game.husbandry;
    const animals = this.game.creatures.filter(animal => Object.hasOwn(HUSBANDRY, animal.kind) && animal.health > 0
      && (animal.domesticated || this.game.world.visibility(animal.cell.x,animal.cell.y) === 2));
    animals.sort((a,b) => Number(b.id === this.animalFocus) - Number(a.id === this.animalFocus)
      || Number(Boolean(b.domesticated)) - Number(Boolean(a.domesticated)));
    const entries = animals.slice(0,24).map(animal => {
      const status = ranch.status(animal,this.game.elapsed);
      const foods = status.foods.map(itemName).join(', ');
      const owned = status.domesticated;
      const controls = owned
        ? '<label>Corral <select class="input" data-change="animal-pen" data-value="' + safe(animal.id) + '" aria-label="Corral de ' + safe(animal.name) + '">'
          + option('','Sin corral',status.penId || '') + ranch.pens.map(pen => option(pen.id,pen.name,status.penId)).join('') + '</select></label>'
        : '<span class="item-meta">Confianza ' + status.trust + '/' + status.required + '</span>';
      const item = status.product?.item ?? status.product;
      const notice = status.ready ? 'Producto disponible · ' + itemName(item) : status.reason;
      return '<article class="card" data-animal="' + safe(animal.id) + '"><header><h3>' + safe(animal.name) + '</h3><span class="tag">'
        + safe(speciesName(animal)) + ' · ' + (owned ? 'Domesticado' : 'Silvestre') + '</span></header>'
        + '<p class="item-meta">Alimento · ' + safe(foods) + '</p>' + controls + (notice ? '<p class="item-meta">' + safe(notice) + '</p>' : '')
        + '<div class="card-actions">' + button(owned ? 'Alimentar' : 'Domesticar','feed-animal',animal.id)
        + (status.ready ? button('Recoger producto','product-animal',animal.id) : '')
        + (this.actorById(animal.id) ? button('Ficha y equipo','inspect',animal.id) : '')
        + button('Ver en el mapa','center-animal',animal.id) + '</div></article>';
    });
    const pens = ranch.pens.map(pen => {
      const state = ranch.inspectPen(pen.id);
      return '<article class="card"><header><h3>' + safe(pen.name) + '</h3><span class="tag">' + pen.width + ' × ' + pen.height
        + '</span></header><p>' + safe(state.valid ? 'Cerrado y accesible' : state.reason) + '</p><div class="card-actions">'
        + (!state.valid && this.techUnlocked('farm') ? button('Planear cercas y puerta','build-pen',pen.id) : '')
        + button('Retirar designación','remove-pen',pen.id) + '</div></article>';
    });
    return '<p>Los habitantes llevan las raciones del almacén. Marca un terreno y rodéalo con cercas y una puerta para reunir al ganado.</p>'
      + button('Designar corral','choose-tool','pen') + (pens.length ? '<div class="card-list">' + pens.join('') + '</div>' : '')
      + (entries.length ? '<div class="card-list">' + entries.join('') + '</div>' : '<p class="empty">No hay animales visibles para domesticar.</p>');
  }

  machinesPanel() {
    const machines = [...this.game.network.nodes.values()].map(node => this.game.network.status(node)).filter(Boolean);
    machines.sort((a,b) => Number(machineKey(b) === this.machineFocus) - Number(machineKey(a) === this.machineFocus)
      || a.condition - b.condition);
    return '<p>Una cinta orientada entrega por la cara elegida. Una bomba orientada recoge por detrás y vierte por delante.</p>'
      + (machines.length ? '<div class="card-list">' + machines.slice(0,80).map(machine => {
        const key = machineKey(machine);
        const orientation = ['conveyor','pump'].includes(machine.block)
          ? '<label class="option-row">Orientación <select class="input" data-change="machine-orientation" data-value="' + key + '" aria-label="Dirección de la máquina">'
           + Object.entries(DIRECTIONS).map(([id,label]) => option(id,label,machine.orientation)).join('') + '</select></label>' : '';
        const repair = machine.condition < 100 ? button('Solicitar reparación','repair-machine',key) : '';
        return '<article class="card"><header><h3>' + safe(blockName(machine.block)) + '</h3><span class="tag">'
          + (machine.powered ? 'Con energía' : 'Sin energía') + '</span></header><p class="item-meta">Estado · '
          + Math.floor(machine.condition) + '% · ' + key + '</p>' + orientation + repair + '</article>';
      }).join('') + '</div>' : '<p class="empty">Construye un mecanismo para verlo aquí.</p>');
  }

  settingsPanel() {
    const quality = this.view.quality;
    const metrics = this.game.metrics ?? {};
    const fields = [
      ['fps','FPS',0],['updateMs','Simulación (ms)',1],['renderMs','Render (ms)',1],
      ['chunks','Chunks cargados',0],['actors','Entidades',0],['jobs','Trabajos pendientes',0],['memoryKB','Memoria estimada (KiB)',0],
    ];
    return '<div class="filter-row"><label class="option-row">Calidad gráfica <select class="input" data-change="quality" data-field="graphics-quality">'
      + option('low','Baja',quality) + option('medium','Media',quality) + option('high','Alta',quality) + '</select></label>'
      + button('Centrar y restablecer zoom','reset-camera') + button('Controles','open','help') + '</div>'
      + (typeof this.game.toggleSound === 'function' ? '<label class="option-row"><input type="checkbox" data-change="sound" data-field="sound-enabled"' + (this.game.soundEnabled ? ' checked' : '') + '> Sonidos de fauna</label>' : '')
      + '<h3>Rendimiento</h3><div class="metric-grid">' + fields.map(([field,label,digits]) => '<div><small>' + label + '</small><strong>' + (Number.isFinite(metrics[field]) ? metrics[field].toFixed(digits) : '—') + '</strong></div>').join('') + '</div>';
  }

  savePanel() {
    const game = this.game;
    const saves = this.savedGames;
    const disabled = this.saveBusy || !this.saveService ? 'disabled' : '';
    const mode = game.mode === 'creative' ? 'creative' : 'survival';
    return '<article class="card"><h3>Guardar partida</h3><div class="card-actions">'
      + '<input class="input" data-field="save-name" data-preserve aria-label="Nombre de partida" maxlength="90" placeholder="Nombre de la partida" value="' + safe(game.name || (mode === 'creative' ? 'Taller del Alba' : 'Valle del Alba')) + '">'
      + button('Guardar','save','','' + disabled) + button('Importar','import','',disabled) + '</div></article>'
      + '<h3>Partidas guardadas</h3>' + (saves.length ? '<div class="card-list">' + saves.map(save => this.saveCard(save)).join('') + '</div>' : '<p class="empty">' + (this.saveBusy ? 'Leyendo partidas…' : 'Todavía no hay partidas guardadas.') + '</p>')
      + '<article class="card"><h3>Nueva partida</h3><div class="card-actions">'
      + '<input class="input" data-field="new-seed" data-preserve maxlength="85" placeholder="Semilla del mundo" aria-label="Semilla de la nueva partida">'
      + '<select class="input" data-field="new-mode" data-preserve aria-label="Modo de la nueva partida">' + option('survival','Supervivencia',mode) + option('creative','Creativo',mode) + '</select>'
      + button('Comenzar','new-game','',this.saveBusy ? 'disabled' : '') + '</div></article>';
  }

  saveCard(save) {
    const date = save.updatedAt ? new Intl.DateTimeFormat('es',{ dateStyle: 'medium', timeStyle: 'short' }).format(new Date(save.updatedAt)) : '';
    const remove = this.pendingRemoval === save.id;
    const disabled = this.saveBusy ? 'disabled' : '';
    return '<article class="card"><header><h3>' + safe(save.name) + '</h3><span class="tag">Día ' + safe(save.day ?? 1) + '</span></header>'
      + '<p>' + safe([save.mode === 'creative' ? 'Creativo' : 'Supervivencia',save.seed,date].filter(Boolean).join(' · ')) + '</p>'
      + '<div class="card-actions">' + button('Cargar','load',save.id,disabled) + button('Exportar','export',save.id,disabled) + button('Borrar','request-remove',save.id,disabled) + '</div>'
      + (remove ? '<div class="confirmative"><p>¿Borrar esta partida guardada?</p><div class="card-actions">' + button('Conservar','request-remove','') + button('Borrar partida','remove',save.id,disabled) + '</div></div>' : '') + '</article>';
  }

  creativePanel() {
    if (this.game.mode !== 'creative') return '<p class="panel-note">Inicia una partida de modo creativo para editar directamente el escenario.</p>' + button('Ir a Partidas','open','save');
    const blocks = list(BLOCKS).filter(block => !['air','bedrock'].includes(block.id)).sort((a,b) => a.label.localeCompare(b.label,'es'));
    const species = list(SPECIES);
    const hour = Math.floor(this.game.clock.hour);
    return '<p>Edita el terreno y experimenta con líquidos y criaturas en este escenario.</p>'
      + '<article class="card"><h3>Bloques</h3><div class="card-actions"><select class="input" data-change="creative-block" data-field="creative-block" aria-label="Bloque creativo">'
      + blocks.map(block => option(block.id,block.label,this.creativeBlock)).join('') + '</select>'
      + button('Colocar','choose-tool','creative-block') + button('Borrar','choose-tool','creative-erase') + '</div></article>'
      + '<article class="card"><h3>Líquidos</h3><div class="card-actions"><select class="input" data-change="creative-liquid" data-field="creative-liquid" aria-label="Líquido creativo">'
      + option('water','Agua',this.creativeLiquid) + option('lava','Lava',this.creativeLiquid) + '</select>'
      + '<label><input type="checkbox" data-change="creative-source" data-field="creative-source"' + (this.creativeSource ? ' checked' : '') + '> Fuente continua</label>'
      + button('Añadir','choose-tool','creative-liquid') + '</div></article>'
      + '<article class="card"><h3>Fauna</h3><div class="card-actions"><select class="input" data-change="creative-species" data-field="creative-species" aria-label="Criatura creativa">'
      + species.map(animal => option(animal.id,animal.label,this.creativeSpecies)).join('') + '</select>' + button('Generar','choose-tool','creative-creature') + '</div></article>'
      + '<article class="card"><h3>Hora del escenario</h3><div class="card-actions"><input class="input" type="number" min="0" max="23" value="' + hour + '" data-field="creative-hour" data-preserve aria-label="Hora del escenario">'
      + button('Cambiar hora','creative-hour') + '</div></article>';
  }

  helpPanel() {
    const controls = [
      ['Clic izquierdo','Selecciona un habitante. Arrastra para abarcar varios.'],
      ['Clic derecho','Manda al grupo al destino o interactúa con un recurso o criatura.'],
      ['Shift + clic derecho','Añade la orden al final de la cola.'],
      ['Ctrl + 0–9 / 0–9','Guarda un grupo o selecciónalo.'],
      ['WASD / Flechas','Desplazan la cámara.'],
      ['Botón central / Rueda','Arrastra el mapa o cambia el zoom.'],
      ['Espacio','Pausa o reanuda la simulación.'],
      ['Esc','Cierra el panel, desactiva la herramienta o cancela las órdenes de la selección.'],
      ['[ y ]','Bajan y suben el nivel visible.'],
      ['V · E · B · F','Selección, Extracción, Construcción y Fabricación.'],
      ['I · O · T','Inventario, Trabajos y Tecnología.'],
      ['Toque / arrastre','Toca una unidad para seleccionarla y el terreno para dar una orden. Arrastra para mover la cámara y pellizca para acercar o alejar.'],
    ];
    return '<dl class="help-table">' + controls.map(([action,description]) => '<dt>' + safe(action) + '</dt><dd>' + safe(description) + '</dd>').join('') + '</dl>';
  }

  tutorialsPanel() {
    const { tutorials } = this.game;
    const entries = tutorials.discovered.reverse().map(id => {
      const lesson = LESSONS[id];
      const practiced = tutorials.practiced(lesson);
      return '<article class="card row tutorial-entry"><div><strong>' + safe(lesson.title) + '</strong>'
        + (practiced ? '<small class="item-meta">Práctica completada</small>' : '') + '</div>'
        + button('Releer','tutorial-replay',id,'aria-label="Releer ' + safe(lesson.title) + '"') + '</article>';
    });
    return '<label class="option-row"><input type="checkbox" data-change="tutorial-automatic" data-field="tutorial-automatic"'
      + (tutorials.automatic ? ' checked' : '') + '> Mostrar tutoriales al descubrir una mecánica</label>'
      + (entries.length ? '<div class="card-list">' + entries.join('') + '</div>'
        : '<p class="empty">Las guías que descubras aparecerán en este diario.</p>');
  }

  toolClick(id, append = false) {
    if (['eat','drink','rest'].includes(id)) {
      this.order(null,append,id);
      return;
    }
    if (id === 'farm' && !this.techUnlocked('farm')) {
      this.notify('Investiga Agricultura antes de designar huertos.',true);
      return;
    }
    this.setTool(id);
  }

  field(id) {
    return this.nodes['drawer-content'].querySelector('[data-field="' + CSS.escape(id) + '"]');
  }

  numberField(id, fallback = 0) {
    const number = this.field(id)?.valueAsNumber;
    return Number.isFinite(number) ? number : fallback;
  }

  actorById(id) {
    return this.aliveUnits.find(actor => String(actor.id) === String(id));
  }

  handleAction(buttonNode) {
    const { action, value } = buttonNode.dataset;
    const camera = this.renderer.camera;
    switch (action) {
      case 'close': return this.openPanel(null);
      case 'open': return this.openPanel(value);
      case 'tutorial-dismiss': return this.dismissTutorial();
      case 'tutorial-open': {
        const panel = this.game.tutorials.current?.panel;
        if (panel) {
          this.openPanel(panel);
          this.nodes.drawer.querySelector('[data-action="close"]').focus({preventScroll:true});
        }
        return;
      }
      case 'tutorial-replay':
        if (this.game.tutorials.show(value)) {
          this.openPanel(null);
          this.nodes.tutorial.querySelector('[data-action="tutorial-dismiss"]').focus({preventScroll:true});
        }
        return;
      case 'center': return this.center();
      case 'reset-camera': return this.center(this.home.x,this.home.y,true);
      case 'zoom-in':
      case 'zoom-out': {
        this.renderer.zoomAt(action === 'zoom-in' ? 1.23 : 1 / 1.23,this.canvas.clientWidth / 2,this.canvas.clientHeight / 2);
        this.streamCamera();
        this.updateHover();
        return;
      }
      case 'layer-down': return this.changeLayer(-1);
      case 'layer-up': return this.changeLayer(1);
      case 'layer-reset': return this.changeLayer(0);
      case 'select-all': return this.select(this.aliveUnits);
      case 'select-unit': return this.select([this.actorById(value)]);
      case 'inspect':
        this.settlerId = value;
        return this.openPanel('actor');
      case 'choose-build':
        this.building = value;
        return this.setTool('build');
      case 'choose-tool': return this.toolClick(value);
      case 'station':
        this.stationId = value;
        return this.openPanel('station');
      case 'inventory-tab':
        this.inventoryTab = value;
        break;
      case 'stores':
        this.inventoryTab = 'stores';
        return this.openPanel('inventory');
      case 'cancel-actor': {
        const actor = this.actorById(value);
        if (!actor) return;
        this.game.cancelOrders([actor.id]);
        this.notify('Órdenes canceladas.');
        break;
      }
      case 'center-actor': {
        const actor = this.actorById(value);
        if (actor) this.center(actor.x,actor.y);
        break;
      }
      case 'center-store': {
        const store = list(this.game.stores).find(candidate => String(candidate.id) === value);
        if (store) this.center(store.x + (store.width ?? 1) / 2,store.y + (store.height ?? 1) / 2);
        break;
      }
      case 'center-job': {
        const target = this.game.jobs?.get(value)?.target;
        if (target) this.center(target.x,target.y);
        break;
      }
      case 'cancel-job':
        this.useResult(this.game.cancelJob(value),'Trabajo cancelado.');
        break;
      case 'store-filter':
        this.applyStoreFilter(value);
        break;
      case 'research':
        this.useResult(this.game.research(value),'Investigación en cola.','No se puede iniciar esa investigación.','research');
        break;
      case 'rule': {
        const amount = this.numberField('rule-' + value);
        this.useResult(this.game.setRule(value,amount),'Regla de producción actualizada.',undefined,amount > 0 ? 'rules' : undefined);
        break;
      }
      case 'transfer':
        this.sendTransfer(this.field('transfer-item')?.value,this.numberField('transfer-amount',1),value);
        break;
      case 'unload': {
        const [actorId,item] = value.split('|');
        const amount = this.actorById(actorId)?.inventory.count(item) ?? 0;
        this.useResult(this.game.unload(item,amount,actorId),'Descarga en cola.',undefined,'unload');
        break;
      }
      case 'feed-animal': {
        const selected = this.selectedUnits.filter(actor => actor.kind === 'settler').map(actor => actor.id);
        const animal = this.game.animal(value);
        const ok = animal && (selected.length
          ? this.game.command(selected,{...animal.cell,actor:animal},{kind:'tame',append:true})
          : this.game.tame(value));
        this.useResult(ok,'Un habitante llevará la ración.','Hace falta una ración compatible o terminar la entrega anterior.','husbandry');
        break;
      }
      case 'product-animal':
        this.useResult(this.game.animalProduct(value),'Recogida en cola.','El animal todavía no tiene un producto listo.','animal-products');
        break;
      case 'center-animal': {
        const animal = this.game.animal(value);
        if (animal) this.center(animal.x,animal.y);
        break;
      }
      case 'build-pen':
        this.useResult(this.game.planPen(value),'Planos del corral colocados.','El perímetro no admite más planos.','pen');
        break;
      case 'remove-pen':
        this.useResult(this.game.husbandry.removePen(value,this.game.creatures),'Designación de corral retirada.');
        break;
      case 'repair-machine':
        this.useResult(this.game.repairMachine(fromMachineKey(value)),'Mantenimiento en cola.',undefined,'machine-adjusted');
        break;
      case 'equip':
      case 'unequip': {
        const [actorId,item] = value.split('|');
        const actionMethod = action === 'equip' ? 'equip' : 'unequip';
        const tutorial = this.actorById(actorId)?.kind === 'settler' ? 'equipment-changed' : undefined;
        this.useResult(this.game[actionMethod](actorId,item),action === 'equip' ? 'Objeto equipado.' : 'Objeto devuelto al inventario.',undefined,tutorial);
        break;
      }
      case 'craft-manual':
      case 'craft-auto':
        return this.queueRecipe(value,action === 'craft-manual',buttonNode.closest('[data-recipe]')?.dataset.stationId);
      case 'station-control':
        this.runStationControl(value);
        break;
      case 'creative-hour':
        this.useResult(this.game.creativeAction('hour',null,{ hour: this.numberField('creative-hour',8) }),'Hora actualizada.',undefined,'creative-hour');
        this.refreshHUD();
        break;
      case 'save': return this.saveOperation(() => this.onSave(this.field('save-name')?.value ?? ''),'Partida guardada.');
      case 'new-game': return this.startColony();
      case 'load': return this.loadColony(value);
      case 'export': return this.exportSave(value);
      case 'import': return this.nodes['import-file'].click();
      case 'request-remove':
        this.pendingRemoval = value || null;
        break;
      case 'remove':
        if (this.pendingRemoval === value) return this.saveOperation(() => this.saveService.remove(value),'Partida borrada.');
        return;
      default: return;
    }
    this.renderDrawer(true);
  }

  handleInput(input) {
    if (input.matches('input[data-filter]')) {
      this.filters[input.dataset.field] = input.value;
      this.renderDrawer(true);
    } else if (input.dataset.change === 'station-range') {
      input.nextElementSibling.textContent = input.value;
    }
  }

  handleChange(input) {
    if (input.matches('select[data-filter]')) {
      this.filters[input.dataset.field] = input.value;
      this.renderDrawer(true);
      return;
    }
    const { change,value } = input.dataset;
    switch (change) {
      case 'tutorial-automatic':
        this.game.tutorials.setAutomatic(input.checked);
        this.renderTutorial();
        break;
      case 'quality':
        this.view.quality = input.value;
        break;
      case 'sound':
        this.game.toggleSound(input.checked).then(() => this.renderDrawer(true)).catch(() => this.notify('El audio no está disponible.',true));
        return;
      case 'job-priority':
        this.useResult(this.game.setJobPriority(value,Number(input.value)),'Prioridad actualizada.',undefined,'priorities');
        break;
      case 'store-priority':
        this.useResult(this.game.storeFilters(value,{ priority: Number(input.value) }),'Prioridad del depósito actualizada.',undefined,'stockpile');
        break;
      case 'profession':
        this.useResult(this.game.setProfession(value,input.value),'Profesión actualizada.',undefined,'profession');
        this.renderSelection();
        break;
      case 'animal-pen':
        this.useResult(this.game.assignPen(value,input.value),'Corral asignado.','El animal o el corral no están disponibles.',
          input.value ? 'pen-assigned' : undefined);
        break;
      case 'farm-crop':
        this.useResult(this.game.setCrop(value,input.value),'Cultivo de la parcela actualizado.','Espera a que termine la cosecha.','crops');
        break;
      case 'build-orientation':
        this.machineOrientation = input.value;
        break;
      case 'shelter-facing':
        this.shelterFacing = input.value;
        break;
      case 'farm-blueprint':
        if (Object.hasOwn(CROPS,input.value)) this.newFarmCrop = input.value;
        break;
      case 'machine-orientation':
        this.useResult(this.game.orientMachine(fromMachineKey(value),input.value),'Orientación aplicada.',undefined,'machine-adjusted');
        break;
      case 'station-range':
        this.runStationControl(value,Number(input.value));
        break;
      case 'creative-block':
        this.creativeBlock = input.value;
        break;
      case 'creative-liquid':
        this.creativeLiquid = input.value;
        break;
      case 'creative-source':
        this.creativeSource = input.checked;
        break;
      case 'creative-species':
        this.creativeSpecies = input.value;
        break;
      default: return;
    }
    this.renderDrawer(true);
  }

  applyStoreFilter(storeId) {
    const text = this.field('store-filter-' + storeId)?.value ?? '';
    const lookup = new Map();
    for (const item of list(ITEMS)) {
      lookup.set(item.id.toLocaleLowerCase('es'),item.id);
      lookup.set(item.label.toLocaleLowerCase('es'),item.id);
      lookup.set(item.category.toLocaleLowerCase('es'),item.category);
    }
    const names = text.split(',').map(name => name.trim().toLocaleLowerCase('es')).filter(Boolean);
    const filter = names.map(name => lookup.get(name));
    if (filter.includes(undefined)) {
      this.notify('Filtro desconocido · ' + names[filter.indexOf(undefined)],true);
      return;
    }
    this.useResult(this.game.storeFilters(storeId,{ filter }),'Filtro del depósito actualizado.',undefined,'stockpile');
  }

  sendTransfer(item, amount, actorId) {
    const actor = this.actorById(actorId);
    const available = item ? this.game.ledger?.available(item) ?? 0 : 0;
    if (!item || !actor || amount <= 0 || amount > available) {
      this.notify('No hay suficientes objetos disponibles para esa entrega.',true);
      return;
    }
    if (!actor.inventory.canAdd(item,amount)) {
      this.notify(actor.name + ' no tiene espacio suficiente para la entrega.',true);
      return;
    }
    this.useResult(this.game.transfer(item,amount,actor.id),'Entrega solicitada para ' + actor.name + '.',undefined,'delivery');
  }

  dropDestination(event) {
    const types = event.dataTransfer.types;
    if (types.includes('text/x-colony-item')) return event.target.closest('[data-actor-drop]');
    if (types.includes('text/x-station-control')) return event.target.closest('[data-station-drop]');
    return null;
  }

  drop(event) {
    const target = this.dropDestination(event);
    if (!target) return;
    event.preventDefault();
    target.classList.remove('drag-over');
    if (target.dataset.actorDrop) {
      this.sendTransfer(event.dataTransfer.getData('text/x-colony-item'),1,target.dataset.actorDrop);
    } else if (target.dataset.stationDrop === String(this.stationId)) {
      this.runStationControl(event.dataTransfer.getData('text/x-station-control'));
      this.renderDrawer(true);
    }
  }

  queueRecipe(recipeId, manual, stationId) {
    const qty = this.numberField('qty-' + recipeId,1);
    const result = this.game.queueCraft(recipeId,qty,{ manual, stationId: stationId || undefined });
    if (!this.useResult(result,manual ? 'Operación manual en cola. Los habitantes llevarán los materiales.' : 'Fabricación en cola.',
      'Falta una estación o una tecnología.',manual ? 'manual' : 'craft')) return;
    if (manual && this.panel !== 'station') {
      const job = list(this.game.jobs?.jobs).findLast(job => job.type === 'craft' && job.data.recipeId === recipeId && job.data.manual);
      if (job?.data.stationId) {
        this.stationId = job.data.stationId;
        this.openPanel('station');
      }
    }
    this.renderDrawer(true);
  }

  runStationControl(action, value) {
    const result = this.game.stationAction(this.stationId,action,value);
    const status = normalizeResult(result);
    if (!status.ok) this.notify(status.message ?? 'Esta acción no corresponde a la fase actual.',true);
    else {
      this.recordTutorial('manual-control');
      if (value === undefined) this.notify('Interacción realizada.');
    }
  }

  async loadSaves() {
    if (!this.saveService || this.saveBusy) return;
    try {
      this.savedGames = await this.saveService.list();
      this.renderDrawer(true);
    } catch (error) {
      this.notify(error.message,true);
    }
  }

  async saveOperation(operation, message) {
    if (this.saveBusy) return;
    this.saveBusy = true;
    this.renderDrawer(true);
    try {
      const result = await operation();
      if (!this.useResult(result,message)) return;
      this.pendingRemoval = null;
    } catch (error) {
      this.notify(error.message || 'No se pudo completar la operación.',true);
    } finally {
      this.saveBusy = false;
      this.loadSaves();
      this.renderDrawer(true);
    }
  }

  async startColony() {
    const options = { seed: this.field('new-seed')?.value.trim(), mode: this.field('new-mode')?.value ?? 'survival' };
    return this.saveOperation(async () => {
      const game = await this.onNewGame(options);
      if (game?.world && game !== this.game) this.setGame(game);
      if (game) this.openPanel(null);
      return game;
    },'Nueva partida iniciada.');
  }

  async loadColony(id) {
    return this.saveOperation(async () => {
      const game = await this.onLoad(id);
      if (game?.world && game !== this.game) this.setGame(game);
      if (game) this.openPanel(null);
      return game;
    },'Partida cargada.');
  }

  async exportSave(id) {
    return this.saveOperation(async () => {
      const contents = await this.saveService.export(id);
      const name = this.savedGames.find(entry => entry.id === id)?.name ?? 'ciencie-revolution';
      const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = name.replace(/[^\p{L}\p{N}_-]+/gu,'-') + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url),1000);
      return true;
    },'Partida exportada.');
  }

  async importSave(input) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    return this.saveOperation(async () => this.saveService.import(await file.text()),'Partida importada.');
  }
}
