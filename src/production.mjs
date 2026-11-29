import { Inventory, ITEMS } from './inventory.mjs';

const button = (id, label, options = {}) => ({ id, label, type: 'button', ...options });
const dial = (id, label, initial = 50, hint = '') => ({ id, label, type: 'range', min: 0, max: 100, step: 1, initial, hint });
const phase = (label, hint, share, actions, options = {}) => ({ label, hint, share, actions, ...options });

const profiles = {
  farm: { controls: [], phases: [] },
  workbench: {
    controls: [button('place', 'Colocar piezas'), button('assemble', 'Ensamblar', { ideal: { grip: [42, 64] } }), dial('grip', 'Presión de la prensa')],
    phases: [
      phase('Preparación', 'Coloca el material en la prensa.', 0.27, ['place']),
      phase('Ensamble', 'Centra la presión antes de ensamblar.', 0.73, ['assemble'], { auto: { grip: 52 } }),
    ],
  },
  campfire: {
    heatControl: 'embers', heatLabel: 'Brasa del juego',
    controls: [button('light', 'Encender ascuas', { fire: true }), button('hang_pot', 'Colgar el recipiente'), dial('embers', 'Ascua', 48), button('lift_pot', 'Retirar el recipiente')],
    phases: [
      phase('Preparación', 'Enciende las ascuas y coloca el recipiente.', 0.2, ['light', 'hang_pot']),
      phase('Cocción', 'Mantén la brasa entre 45 y 78.', 0.66, [], { gate: { heat: [45, 78] }, auto: { embers: 48 } }),
      phase('Retirada', 'Retira el recipiente para recoger el lote.', 0.14, ['lift_pot']),
    ],
  },
  kiln: {
    heatControl: 'draft', heatLabel: 'Calor de cocción',
    controls: [
      button('load', 'Cargar la cámara'), button('fuel', 'Añadir la carga de ascuas'),
      button('ignite', 'Encender el hogar', { fire: true }), dial('draft', 'Tiro del horno', 25),
      button('open_flue', 'Abrir el respiradero', { fire: false }),
      button('unload', 'Retirar piezas', { gate: { heat: [0, 34] } }),
    ],
    phases: [
      phase('Carga', 'Coloca las piezas, prepara las ascuas del lote y enciende el hogar.', 0.18, ['load', 'fuel', 'ignite']),
      phase('Cocción', 'Ajusta el tiro hasta que el calor se mantenga entre 54 y 78.', 0.65, [], { gate: { heat: [54, 78] }, auto: { draft: 57 } }),
      phase('Enfriado', 'Abre el respiradero. Retira las piezas cuando baje el calor a 34.', 0.17, ['open_flue', 'unload']),
    ],
  },
  carpentry: {
    controls: [
      dial('gauge', 'Guía de medida', 24), button('measure_piece', 'Marcar la medida', { gate: { gauge: [42, 60] } }),
      dial('saw_pressure', 'Presión de sierra', 52), button('saw_board', 'Serrar la pieza', { ideal: { saw_pressure: [36, 68] } }),
      dial('edge', 'Ángulo de acabado', 50), button('chisel_edge', 'Cincelar bordes', { ideal: { edge: [35, 64] } }),
    ],
    phases: [
      phase('Medición', 'Sitúa la guía entre 42 y 60 y marca la pieza.', 0.22, ['measure_piece'], { auto: { gauge: 50 } }),
      phase('Corte', 'Mantén la presión moderada y usa la sierra.', 0.51, ['saw_board'], { auto: { saw_pressure: 52 } }),
      phase('Acabado', 'Ajusta el borde y pasa el cincel.', 0.27, ['chisel_edge'], { auto: { edge: 50 } }),
    ],
  },
  forge: {
    heatControl: 'bellows', heatLabel: 'Calor de fragua',
    controls: [
      button('feed_ember', 'Activar la brasa estelar', { fire: true }), dial('bellows', 'Brasa estelar', 0),
      dial('force', 'Fuerza del martillo', 52), button('strike', 'Golpear el yunque', { gate: { heat: [48, 83] }, ideal: { force: [42, 64] } }),
      button('settle', 'Asentar la pieza', { fire: false }),
    ],
    phases: [
      phase('Calentamiento', 'Activa la brasa estelar y sube el calor del juego a 56.', 0.28, ['feed_ember'], { gate: { heat: [56, 80] }, auto: { bellows: 57 } }),
      phase('Yunque', 'Da tres golpes. Controla la fuerza y el calor para cuidar la pieza.', 0.51, ['strike', 'strike', 'strike'], { gate: { heat: [48, 83] }, auto: { bellows: 57, force: 52 } }),
      phase('Acabado', 'Asienta la pieza y deja que se disipe la brasa.', 0.21, ['settle'], { gate: { heat: [0, 39] } }),
    ],
  },
  chemistry: {
    controls: [
      dial('measure', 'Marcas de éter', 25), button('pour', 'Inclinar y verter', { gate: { measure: [45, 65] } }),
      dial('resonance', 'Resonancia ficticia', 51), button('stir', 'Girar el recipiente', { ideal: { resonance: [42, 65] } }),
      dial('cooling', 'Calma del espectro', 50), button('filter', 'Separar con el tamiz', { gate: { cooling: [32, 65] } }),
    ],
    phases: [
      phase('Dosificación', 'Alinea 45 a 65 marcas de éter y vierte en el recipiente.', 0.23, ['pour'], { auto: { measure: 55 } }),
      phase('Mezcla luminosa', 'Ajusta la resonancia y gira el recipiente.', 0.47, ['stir'], { auto: { resonance: 51 } }),
      phase('Separación', 'Estabiliza el brillo y separa la muestra con el tamiz.', 0.3, ['filter'], { auto: { cooling: 50 } }),
    ],
  },
  kitchen: {
    controls: [button('prepare', 'Preparar ingredientes'), dial('simmer', 'Intensidad de cocción'), button('plate', 'Servir el lote', { ideal: { simmer: [38, 66] } })],
    phases: [phase('Preparación', 'Prepara los alimentos en la tabla.', 0.28, ['prepare']), phase('Cocina', 'Regula la cocción y sirve.', 0.72, ['plate'], { auto: { simmer: 51 } })],
  },
  mill: {
    controls: [button('load_grain', 'Cargar tolva'), dial('gap', 'Separación de muelas', 32), button('turn_mill', 'Girar las muelas', { gate: { gap: [30, 66] } })],
    phases: [phase('Tolva', 'Carga los granos en la tolva.', 0.16, ['load_grain']), phase('Molienda', 'Separa las muelas para moler sin atasco.', 0.84, ['turn_mill', 'turn_mill'], { auto: { gap: 48 } })],
  },
  loom: {
    controls: [dial('tension', 'Tensión de urdimbre', 32), button('warp', 'Tensar hilos', { gate: { tension: [40, 63] } }), button('shuttle', 'Pasar lanzadera')],
    phases: [phase('Urdimbre', 'Tensa los hilos entre 40 y 63.', 0.28, ['warp'], { auto: { tension: 52 } }), phase('Trama', 'Pasa dos veces la lanzadera.', 0.72, ['shuttle', 'shuttle'])],
  },
  tannery: {
    controls: [button('stretch', 'Tender el cuero'), dial('stretching', 'Tensión de bastidor'), button('smooth', 'Alisar la superficie', { ideal: { stretching: [38, 68] } })],
    phases: [phase('Bastidor', 'Extiende la pieza en el bastidor.', 0.32, ['stretch']), phase('Acabado', 'Sujeta con tensión estable y alisa.', 0.68, ['smooth'], { auto: { stretching: 52 } })],
  },
  pottery: {
    controls: [button('center', 'Centrar la arcilla'), dial('wheel_speed', 'Velocidad del torno', 35), button('shape', 'Moldear', { gate: { wheel_speed: [28, 69] } }), button('release', 'Soltar la pieza')],
    phases: [phase('Centrado', 'Centra la arcilla en el torno.', 0.21, ['center']), phase('Moldeado', 'Ajusta la velocidad y moldea.', 0.61, ['shape'], { auto: { wheel_speed: 48 } }), phase('Retirada', 'Separa la pieza del torno.', 0.18, ['release'])],
  },
  stonecut: {
    controls: [button('clamp', 'Fijar la roca'), dial('angle', 'Ángulo de herramienta'), button('score', 'Marcar la roca'), button('split', 'Separar la losa', { ideal: { angle: [40, 64] } })],
    phases: [phase('Sujeción', 'Asegura y marca la roca.', 0.32, ['clamp', 'score']), phase('Talla', 'Orienta la herramienta por la marca y separa la losa.', 0.68, ['split'], { auto: { angle: 52 } })],
  },
  alchemy: {
    controls: [button('place_rune', 'Colocar la runa'), dial('aura', 'Sintonía del aura', 24), button('harmonize', 'Armonizar', { gate: { aura: [52, 72] } }), button('seal', 'Cerrar el sello')],
    phases: [phase('Runa', 'Coloca la runa en el centro.', 0.2, ['place_rune']), phase('Sintonía', 'Ajusta la sintonía entre 52 y 72.', 0.55, ['harmonize'], { auto: { aura: 62 } }), phase('Sello', 'Cierra el círculo ficticio.', 0.25, ['seal'])],
  },
  research: {
    controls: [button('observe', 'Examinar muestra'), dial('focus', 'Enfoque de lente', 48), button('record', 'Registrar observación', { gate: { focus: [37, 69] } })],
    phases: [phase('Observación', 'Examina las muestras del asentamiento.', 0.43, ['observe']), phase('Registro', 'Enfoca y registra un detalle.', 0.57, ['record'], { auto: { focus: 52 } })],
  },
  assembly: {
    controls: [button('insert', 'Insertar piezas'), dial('alignment', 'Alineación del eje', 43), button('align', 'Alinear eje', { gate: { alignment: [44, 62] } }), button('test', 'Probar giro')],
    phases: [phase('Montaje', 'Inserta las piezas y alinea el eje.', 0.42, ['insert', 'align'], { auto: { alignment: 53 } }), phase('Prueba', 'Prueba el giro del conjunto.', 0.58, ['test'])],
  },
  purifier: {
    controls: [button('fit_filter', 'Acoplar cartucho'), dial('flow', 'Caudal del juego', 45), button('prime', 'Activar flujo', { gate: { flow: [36, 68] } }), button('collect_water', 'Llenar recipientes')],
    phases: [phase('Cartucho', 'Coloca el cartucho de la estación.', 0.16, ['fit_filter']), phase('Circulación', 'Regula el caudal y activa el circuito.', 0.66, ['prime'], { auto: { flow: 54 } }), phase('Recogida', 'Llena los recipientes de la estación.', 0.18, ['collect_water'])],
  },
  components: {
    controls: [button('fit_jig', 'Fijar plantilla'), dial('spacing', 'Separación de contactos', 37), button('press_parts', 'Prensar componente', { gate: { spacing: [41, 62] } }), button('inspect', 'Inspeccionar el lote')],
    phases: [phase('Plantilla', 'Asegura las piezas en la plantilla.', 0.24, ['fit_jig']), phase('Prensado', 'Centra los contactos y prensa.', 0.56, ['press_parts'], { auto: { spacing: 52 } }), phase('Inspección', 'Revisa que las piezas encajen.', 0.2, ['inspect'])],
  },
};

const stationRecords = {
  workbench: { description: 'Da forma a materiales básicos y fabrica las primeras herramientas.', cost: { wood: 4, stone: 1 }, tools: ['hammer', 'knife'] },
  campfire: { description: 'Cocina alimentos y prepara agua para el asentamiento.', cost: { wood: 2, stone: 3 }, light: 9 },
  research: { description: 'Permite que un habitante estudie tecnologías y registre observaciones.', cost: { planks: 3, stone: 2 }, tools: ['knife'] },
  farm: { description: 'Una parcela para cultivar cereal, nabo o frijol según la estación y el clima.', cost: { dirt: 1 }, tech: 'farm' },
  kitchen: { description: 'Prepara platos de mayor rendimiento y raciones duraderas.', cost: { planks: 3, stone: 4 }, tech: 'farm', tools: ['knife'], light: 7 },
  mill: { description: 'Transforma grano en harina con muelas regulables.', cost: { wood: 4, stone: 5 }, tech: 'farm' },
  carpentry: { description: 'Mide, corta y acaba tablas y ensambles.', cost: { planks: 5, stone: 2 }, tech: 'carpentry', tools: ['saw', 'chisel', 'hammer'] },
  kiln: { description: 'Una cámara de calor del juego fabrica ladrillos, vidrios y lingotes.', cost: { stone: 5, clay: 3, wood: 2 }, tech: 'carpentry', light: 9 },
  pottery: { description: 'Da forma a jarras y cartuchos de cerámica.', cost: { planks: 3, clay: 3 }, tech: 'carpentry' },
  loom: { description: 'Teje fibras, lana y prendas de abrigo.', cost: { planks: 3, fiber: 2 }, tech: 'carpentry' },
  tannery: { description: 'Acondiciona pieles y fabrica equipo de cuero.', cost: { planks: 3, wood: 2 }, tech: 'carpentry', tools: ['knife'] },
  stonecut: { description: 'Labra roca para pisos y cimientos.', cost: { stone: 6, planks: 2 }, tech: 'carpentry', tools: ['hammer', 'chisel'] },
  forge: { description: 'Trabaja los lingotes del mundo con brasa estelar y yunque.', cost: { brick: 5, stone: 4, copper_ingot: 1 }, tech: 'metalworking', light: 10, tools: ['hammer'] },
  assembly: { description: 'Alinea ejes, ruedas y mecanismos de distribución.', cost: { planks: 4, copper_ingot: 2, wooden_joint: 2 }, tech: 'mechanics', tools: ['hammer', 'chisel'] },
  purifier: { description: 'Hace circular agua por cartuchos virtuales para abastecer a la colonia.', cost: { brick: 3, ceramic_filter: 1, copper_ingot: 1 }, tech: 'mechanics' },
  chemistry: { description: 'Permite medir, mezclar y separar materiales ficticios de éter.', cost: { glass: 3, planks: 4, copper_ingot: 1 }, tech: 'chemistry', light: 5 },
  alchemy: { description: 'Sintoniza runas para crear piezas prismáticas.', cost: { stone: 3, glass: 2, aether_solution: 1 }, tech: 'chemistry', light: 7 },
  components: { description: 'Fabrica piezas de precisión para la automatización.', cost: { brick: 3, copper_ingot: 2, gear: 1, aether_solution: 1 }, tech: 'industry', light: 5, tools: ['hammer'] },
};

export const STATIONS = Object.freeze(Object.fromEntries(Object.entries(stationRecords).map(([id, record]) => [id, {
  id, label: ITEMS[id].label, block: id, tech: 'survival', light: 0, tools: [], ...record, controls: profiles[id].controls,
}])));

const buildRecords = {
  stockpile: { block: null, cost: {}, store: true }, chest: { cost: { planks: 3 }, store: true },
  dirt: { cost: { dirt: 1 } }, stone: { cost: { stone: 1 } }, planks: { cost: { planks: 1 } },
  brick: { cost: { brick: 1 }, tech: 'carpentry' }, glass: { cost: { glass: 1 }, tech: 'carpentry' },
  wall: { cost: { stone: 2 } }, floor: { cost: { planks: 1 } }, path: { block: 'road', cost: { stone: 1 } },
  platform: { cost: { planks: 2 }, tech: 'carpentry' }, beam: { cost: { planks: 1 }, tech: 'carpentry' },
  cut_stone: { cost: { stone_tile: 1 }, tech: 'carpentry' }, adobe: { cost: { clay: 2 } },
  window: { cost: { glass: 1, planks: 1 }, tech: 'carpentry' }, fence: { cost: { planks: 1 }, tech: 'farm' },
  tile: { cost: { brick: 1 }, tech: 'carpentry' },
  door: { cost: { planks: 2 } }, stair: { cost: { planks: 2 } }, roof: { cost: { planks: 2 }, tech: 'carpentry' },
  bridge: { cost: { planks: 2, wooden_joint: 1 }, tech: 'carpentry' },
  torch: { cost: { wood: 1, coal: 1 }, light: 8 },
  channel: { cost: { stone: 2 }, tech: 'farm' }, pipe: { cost: { copper_ingot: 1 }, tech: 'mechanics' },
  tank: { cost: { brick: 3, copper_ingot: 1 }, tech: 'mechanics' },
  gear: { cost: { gear: 1 }, tech: 'mechanics' }, axle: { cost: { axle: 1 }, tech: 'mechanics' },
  waterwheel: { cost: { planks: 4, axle: 1, gear: 1 }, tech: 'mechanics' },
  pump: { cost: { valve: 1, gear: 1, copper_ingot: 1 }, tech: 'mechanics' },
  conveyor: { cost: { wooden_joint: 1, gear: 1, cloth: 1 }, tech: 'industry' },
};

export const BUILDINGS = Object.freeze({
  ...Object.fromEntries(Object.entries(buildRecords).map(([id, record]) => [id, { id, label: ITEMS[id].label, block: id, tech: 'survival', ...record }])),
  ...Object.fromEntries(Object.entries(STATIONS).map(([id, station]) => [id, { ...station, station: id }])),
});

const tech = (id, label, tier, requires, cost, duration, description) => ({ id, label, tier, requires, cost, duration, description });
export const TECH = Object.freeze(Object.fromEntries([
  tech('survival', 'Supervivencia', 1, [], {}, 0, 'Fogatas, herramientas de piedra, almacenes y fabricación básica.'),
  tech('farm', 'Agricultura', 2, ['survival'], { wood: 4, seeds: 2 }, 7, 'Huertos, canales, molino y cocina.'),
  tech('carpentry', 'Carpintería y construcción', 3, ['farm'], { planks: 4, stone: 3 }, 9, 'Carpintería, hornos, techos, hornos de cerámica y talleres especializados.'),
  tech('metalworking', 'Metalurgia del asentamiento', 4, ['carpentry'], { brick: 3, copper: 3, stone: 4 }, 12, 'Forja, lingotes del mundo y herramientas metálicas.'),
  tech('mechanics', 'Mecanización', 5, ['metalworking'], { copper_ingot: 2, wooden_joint: 2 }, 13, 'Engranajes, ejes, ruedas hidráulicas, bombas y purificadores.'),
  tech('chemistry', 'Química ficticia', 6, ['mechanics'], { glass: 2, clean_water: 2, copper_ingot: 1 }, 14, 'Mesa de química del juego, tinta de éter y mesa de alquimia.'),
  tech('spectral_analysis', 'Observación prismática', 6, ['chemistry'], { spectral_sample: 2, aether_solution: 2 }, 11, 'Permite fabricar vidrio prismático con las muestras obtenidas en la mesa de química.'),
  tech('industry', 'Automatización industrial', 7, ['chemistry', 'mechanics'], { axle: 1, gear: 1, aether_solution: 2 }, 18, 'Cintas transportadoras, banco de componentes y piezas de precisión.'),
].map(record => [record.id, record])));

const stationSkills = { carpentry: 'carpentry', forge: 'smithing', campfire: 'cooking', kitchen: 'cooking', chemistry: 'alchemy', alchemy: 'alchemy' };
const recipe = (id, label, station, inputs, outputs, duration, options = {}) => ({
  id, label, station, inputs, outputs, duration, tech: STATIONS[station].tech,
  tools: [], skill: { id: stationSkills[station] ?? 'crafting', min: 0 }, subproducts: {}, condition: null,
  quality: { careful: 85, standard: 57, waste: 'scrap' }, ...options,
});

export const RECIPES = Object.freeze(Object.fromEntries([
  recipe('planks', 'Cortar tablas', 'workbench', { wood: 2 }, { planks: 4 }, 4.2, { tools: ['knife'] }),
  recipe('stone_pick', 'Pico de piedra', 'workbench', { wood: 1, stone: 2 }, { stone_pick: 1 }, 5.1, { tools: ['hammer'] }),
  recipe('stone_axe', 'Hacha de piedra', 'workbench', { wood: 1, stone: 2 }, { stone_axe: 1 }, 5.1, { tools: ['hammer'] }),
  recipe('stone_shovel', 'Pala de piedra', 'workbench', { wood: 1, stone: 1 }, { stone_shovel: 1 }, 4.7),
  recipe('hammer', 'Martillo de piedra', 'workbench', { wood: 1, stone: 1 }, { hammer: 1 }, 4.4),
  recipe('chisel', 'Cincel de piedra', 'workbench', { stone: 2 }, { chisel: 1 }, 4.4),
  recipe('knife', 'Cuchillo de trabajo', 'workbench', { wood: 1, stone: 1 }, { knife: 1 }, 4.4),
  recipe('hoe', 'Azada', 'workbench', { wood: 2, stone: 1 }, { hoe: 1 }, 4.4),
  recipe('water_flask', 'Cantimplora', 'workbench', { wood: 2, fiber: 2 }, { water_flask: 1 }, 5.6),
  recipe('sort_turnip_seed', 'Seleccionar semillas de nabo', 'workbench', { seeds: 2 }, { turnip_seed: 1 }, 3.2, { tech: 'farm', skill: { id: 'farming', min: 0 } }),
  recipe('sort_bean_seed', 'Seleccionar semillas de frijol', 'workbench', { seeds: 2 }, { bean_seed: 1 }, 3.2, { tech: 'farm', skill: { id: 'farming', min: 0 } }),
  recipe('cooked_meal', 'Cocer bayas', 'campfire', { berries: 2, wood: 1 }, { meal: 2 }, 6.5, { skill: { id: 'cooking', min: 0 } }),
  recipe('vegetable_stew', 'Guisar nabo y frijoles', 'campfire', { turnip: 1, beans: 2, water: 1, wood: 1 }, { meal: 3 }, 7.2, { tech: 'farm', skill: { id: 'cooking', min: 0 } }),
  recipe('purified_water', 'Preparar agua potable', 'campfire', { water: 2, wood: 1 }, { clean_water: 2 }, 6.5, { skill: { id: 'cooking', min: 0 } }),
  recipe('roast_meat', 'Asar carne', 'campfire', { raw_meat: 2, wood: 1 }, { meal: 3 }, 6.8, { skill: { id: 'cooking', min: 0 } }),
  recipe('roast_fish', 'Asar pescado', 'campfire', { fish: 2, wood: 1 }, { meal: 3 }, 6.8, { skill: { id: 'cooking', min: 0 } }),
  recipe('charcoal', 'Preparar ascuas de madera', 'campfire', { wood: 2 }, { charcoal: 2 }, 7, { subproducts: { ash: 1 } }),
  recipe('flour', 'Moler grano', 'mill', { grain: 3 }, { flour: 3 }, 6, { condition: { powerBonus: 0.55 } }),
  recipe('porridge', 'Gachas de harina', 'kitchen', { flour: 2, clean_water: 1 }, { meal: 4 }, 6.9, { tools: ['knife'], skill: { id: 'cooking', min: 0 } }),
  recipe('rations', 'Preparar raciones', 'kitchen', { meal: 2, salt: 1 }, { rations: 3 }, 7.4, { skill: { id: 'cooking', min: 0 } }),
  recipe('planed_planks', 'Cepillar tablas', 'carpentry', { wood: 2 }, { planks: 6 }, 6.4, { tools: ['saw', 'chisel'] }),
  recipe('wooden_joint', 'Ensamble de madera', 'carpentry', { planks: 2 }, { wooden_joint: 2 }, 7.1, { tools: ['saw', 'chisel'] }),
  recipe('fired_bricks', 'Cocer ladrillos', 'kiln', { clay: 2, wood: 1 }, { brick: 3 }, 7.6, { subproducts: { ash: 1 } }),
  recipe('fired_glass', 'Fabricar vidrio', 'kiln', { sand: 2, charcoal: 1 }, { glass: 2 }, 8.6, { subproducts: { ash: 1 } }),
  recipe('copper_ingot', 'Lingotes de cobre', 'kiln', { copper: 2, charcoal: 1 }, { copper_ingot: 2 }, 9.2, { tech: 'metalworking', subproducts: { ash: 1 } }),
  recipe('iron_ingot', 'Lingotes de hierro', 'kiln', { iron: 2, charcoal: 1 }, { iron_ingot: 2 }, 9.8, { tech: 'metalworking', subproducts: { ash: 1 } }),
  recipe('ceramic_jar', 'Jarra de cerámica', 'pottery', { clay: 2 }, { ceramic_jar: 2 }, 6.3),
  recipe('ceramic_filter', 'Cartucho de cerámica', 'pottery', { ceramic_jar: 1, charcoal: 1 }, { ceramic_filter: 1 }, 7.1),
  recipe('cloth', 'Tejer tela', 'loom', { wool: 1, fiber: 2 }, { cloth: 2 }, 7.1),
  recipe('cloth_leggings', 'Coser pantalón de tela', 'loom', { cloth: 2 }, { cloth_leggings: 1 }, 6.8),
  recipe('cloth_hood', 'Coser capucha', 'loom', { cloth: 1 }, { cloth_hood: 1 }, 4.8),
  recipe('woven_tunic', 'Tejer túnica', 'loom', { cloth: 2 }, { woven_tunic: 1 }, 6.2),
  recipe('traveler_cloak', 'Tejer capa de viaje', 'loom', { cloth: 2, wool: 1 }, { traveler_cloak: 1 }, 7.1),
  recipe('wool_scarf', 'Tejer bufanda', 'loom', { wool: 1 }, { wool_scarf: 1 }, 5.4),
  recipe('animal_blanket', 'Tejer manta de animal', 'loom', { cloth: 2, wool: 1 }, { animal_blanket: 1 }, 6.9),
  recipe('leather', 'Acondicionar cuero', 'tannery', { hide: 2, ash: 1 }, { leather: 2 }, 7.7, { tools: ['knife'] }),
  recipe('leather_cap', 'Gorro de cuero', 'tannery', { leather: 1 }, { leather_cap: 1 }, 6),
  recipe('leather_boots', 'Botas de cuero', 'tannery', { leather: 2 }, { leather_boots: 1 }, 6.4),
  recipe('leather_vest', 'Chaleco de cuero', 'tannery', { leather: 3 }, { leather_vest: 1 }, 6.8),
  recipe('leather_pack', 'Mochila de cuero', 'tannery', { leather: 2, cloth: 1 }, { leather_pack: 1 }, 7),
  recipe('leather_trousers', 'Coser pantalón de cuero', 'tannery', { leather: 2 }, { leather_trousers: 1 }, 6.3),
  recipe('saddlebags', 'Coser alforjas', 'tannery', { leather: 2, cloth: 1 }, { saddlebags: 1 }, 7.3),
  recipe('pack_saddle', 'Armar montura de carga', 'carpentry', { planks: 2, leather: 1 }, { pack_saddle: 1 }, 7.6),
  recipe('stone_tile', 'Tallar losas', 'stonecut', { stone: 2 }, { stone_tile: 3 }, 6.4, { tools: ['hammer', 'chisel'] }),
  recipe('copper_pick', 'Pico de cobre', 'forge', { copper_ingot: 1, wood: 1, charcoal: 1 }, { copper_pick: 1 }, 8.4, { tools: ['hammer'] }),
  recipe('copper_axe', 'Hacha de cobre', 'forge', { copper_ingot: 1, wood: 1, charcoal: 1 }, { copper_axe: 1 }, 8.5, { tools: ['hammer'] }),
  recipe('iron_pick', 'Pico de hierro', 'forge', { iron_ingot: 1, wood: 1, charcoal: 1 }, { iron_pick: 1 }, 9.2, { tools: ['hammer'] }),
  recipe('iron_axe', 'Hacha de hierro', 'forge', { iron_ingot: 1, wood: 1, charcoal: 1 }, { iron_axe: 1 }, 9.3, { tools: ['hammer'] }),
  recipe('iron_shovel', 'Pala de hierro', 'forge', { iron_ingot: 1, wood: 1, charcoal: 1 }, { iron_shovel: 1 }, 9.1, { tools: ['hammer'] }),
  recipe('saw', 'Sierra', 'forge', { copper_ingot: 1, wood: 1, charcoal: 1 }, { saw: 1 }, 8.4, { tools: ['hammer'] }),
  recipe('iron_helm', 'Casco de hierro', 'forge', { iron_ingot: 2, charcoal: 1 }, { iron_helm: 1 }, 9.8, { tools: ['hammer'] }),
  recipe('iron_armor', 'Coraza de hierro', 'forge', { iron_ingot: 3, charcoal: 1 }, { iron_armor: 1 }, 10, { tools: ['hammer'] }),
  recipe('gear', 'Fabricar engranajes', 'forge', { copper_ingot: 2, charcoal: 1 }, { gear: 3 }, 9.6, { tech: 'mechanics', tools: ['hammer'] }),
  recipe('axle', 'Montar un eje', 'assembly', { wooden_joint: 1, copper_ingot: 1 }, { axle: 1 }, 8.4, { tools: ['hammer'] }),
  recipe('valve', 'Montar una válvula', 'assembly', { copper_ingot: 1, gear: 1 }, { valve: 2 }, 9, { tools: ['hammer'] }),
  recipe('filter_water', 'Abastecer agua potable', 'purifier', { water: 4, ceramic_filter: 1 }, { clean_water: 4 }, 8, { condition: { powerBonus: 0.5 } }),
  recipe('aether_solution', 'Tinta de éter', 'chemistry', { crystal: 1, clean_water: 1, ash: 1 }, { aether_solution: 2 }, 8.2, { subproducts: { spectral_sample: 1 } }),
  recipe('prism_glass', 'Vidrio prismático', 'alchemy', { glass: 2, spectral_sample: 1, aether_solution: 1 }, { prism_glass: 2 }, 10, { tech: 'spectral_analysis' }),
  recipe('aether_cell', 'Celda de éter', 'components', { copper_ingot: 1, aether_solution: 2, glass: 1 }, { aether_cell: 1 }, 10.8, { condition: { power: 1, powerBonus: 0.5 }, skill: { id: 'crafting', min: 1 } }),
  recipe('clockwork_core', 'Núcleo mecánico', 'components', { gear: 2, axle: 1, aether_cell: 1 }, { clockwork_core: 1 }, 12, { condition: { power: 1, powerBonus: 0.5 }, skill: { id: 'crafting', min: 2 } }),
].map(record => [record.id, record])));

export function hasTechnology(technology, id) {
  if (!id || id === 'survival') return true;
  if (technology instanceof Set) return technology.has(id);
  if (Array.isArray(technology)) return technology.includes(id);
  return technology?.[id] === true;
}

export function canResearch(techId, technology) {
  const entry = Object.hasOwn(TECH, techId) ? TECH[techId] : null;
  return Boolean(entry && !hasTechnology(technology, techId) && entry.requires.every(id => hasTechnology(technology, id)));
}

const bound = (value, min, max) => Math.max(min, Math.min(max, value));
const failure = (reason, details = {}) => ({ ok: false, reason, ...details });

export function makeStation(id, kind, position, saved = {}) {
  if (!Object.hasOwn(STATIONS, kind)) return null;
  const { x, y, z } = position;
  const inventory = saved?.inventory instanceof Inventory ? saved.inventory : new Inventory(saved?.inventory ?? { slots: 12, maxWeight: 72 });
  const output = saved?.output instanceof Inventory ? saved.output : new Inventory(saved?.output ?? { slots: 10, maxWeight: 70 });
  const restored = saved?.process;
  const process = restored && RECIPES[restored.recipeId]?.station === kind ? structuredClone(restored) : null;
  return { ...saved, id, kind, x, y, z, name: saved?.name ?? STATIONS[kind].label, process, inventory, output };
}

export function stationSnapshot(station) {
  const { process, inventory, output, ...attributes } = station;
  return {
    ...attributes, process: process ? structuredClone(process) : null,
    inventory: inventory.snapshot(), output: output.snapshot(),
  };
}

function workerSkill(worker, id) {
  const specific = worker?.skills?.[id];
  const general = worker?.skills?.crafting;
  return Math.max(0, Number.isFinite(specific) ? specific : 0, Number.isFinite(general) ? general : 0);
}

export function startProcess(station, recipeId, { manual = false, technology, worker } = {}) {
  const recipe = Object.hasOwn(RECIPES, recipeId) ? RECIPES[recipeId] : null;
  if (!recipe) return failure('Receta desconocida.');
  if (!station || station.kind !== recipe.station) return failure('Esta receta requiere otra estación.');
  if (station.process) return failure('La estación ya tiene un lote en marcha.');
  const definition = STATIONS[station.kind];
  if (!hasTechnology(technology, definition.tech) || !hasTechnology(technology, recipe.tech)) return failure('Falta la tecnología de la receta.');
  const hand = worker?.equipment?.hands;
  const missingTool = recipe.tools.find(id => !definition.tools.includes(id) &&
    hand !== id && hand?.id !== id && !worker?.inventory?.count(id));
  if (missingTool) return failure(`Falta ${ITEMS[missingTool].label.toLowerCase()}.`);
  const skill = workerSkill(worker, recipe.skill.id);
  if (skill < recipe.skill.min) return failure('Falta experiencia para preparar este lote.');
  const ingredients = station.inventory.takeLots(recipe.inputs);
  if (!ingredients) {
    const shortage = Object.fromEntries(Object.entries(recipe.inputs).map(([id, needed]) => [id, needed - station.inventory.count(id)]).filter(([, remaining]) => remaining > 0));
    return failure('Faltan materiales en la estación.', { shortage });
  }
  const profile = profiles[station.kind];
  const values = Object.fromEntries(profile.controls.filter(control => control.type === 'range').map(control => [control.id, control.initial]));
  if (profile.heatControl) values.heat = 0;
  const process = {
    recipeId, mode: manual ? 'manual' : 'auto', inputs: { ...recipe.inputs }, ingredients, progress: 0,
    quality: 92 + Math.min(8, skill * 0.8), phaseIndex: 0, phaseElapsed: 0,
    actionIndex: 0, timeSpent: 0, burning: false, values, skill,
  };
  station.process = process;
  return { ok: true, process };
}

function windowDeviation(value, [min, max]) { return Math.max(0, min - value, value - max); }

function ready(values, windows) {
  return Object.entries(windows ?? {}).every(([id, limits]) => windowDeviation(values[id] ?? 0, limits) === 0);
}

function performAction(process, currentPhase, control, value) {
  if (!control) return failure('Control desconocido.');
  if (control.type === 'range') {
    const numeric = Number(value);
    if (value === null || value === '' || !Number.isFinite(numeric)) return failure('El control necesita un valor.');
    process.values[control.id] = Math.round(bound(numeric, control.min, control.max));
    return { ok: true, action: control.id };
  }
  if (currentPhase.actions[process.actionIndex] !== control.id) return failure('Ese paso no corresponde a la etapa actual.');
  if (!ready(process.values, control.gate)) return failure('Ajusta el indicador hasta el intervalo de trabajo.');
  for (const [id, limits] of Object.entries(control.ideal ?? {})) {
    process.quality = bound(process.quality - windowDeviation(process.values[id], limits) * 0.42, 0, 100);
  }
  if (typeof control.fire === 'boolean') process.burning = control.fire;
  process.actionIndex++;
  return { ok: true, action: control.id };
}

export function applyStationAction(station, actionId, value) {
  const process = station?.process;
  if (!process) return failure('La estación está libre.');
  if (process.mode !== 'manual') return failure('El lote está a cargo de la colonia.');
  const profile = profiles[station.kind];
  const currentPhase = profile.phases[process.phaseIndex];
  if (!currentPhase) return failure('El lote está listo para retirar.');
  return performAction(process, currentPhase, profile.controls.find(control => control.id === actionId), value);
}

function operateAutomatically(process, profile, currentPhase) {
  for (const [id, value] of Object.entries(currentPhase.auto ?? {})) {
    performAction(process, currentPhase, profile.controls.find(control => control.id === id), value);
  }
  while (process.actionIndex < currentPhase.actions.length) {
    const id = currentPhase.actions[process.actionIndex];
    if (!performAction(process, currentPhase, profile.controls.find(control => control.id === id)).ok) break;
  }
}

function updateHeat(process, profile, dt) {
  if (!profile.heatControl) return;
  const target = process.burning ? 20 + 0.9 * process.values[profile.heatControl] : 0;
  process.values.heat += (target - process.values.heat) * (1 - Math.exp(-1.7 * dt));
  const excess = Math.max(0, process.values.heat - 83);
  process.quality = Math.max(0, process.quality - excess * dt * 0.24);
}

function sumProducts(recipe, quality) {
  const combined = { ...recipe.outputs };
  for (const [id, amount] of Object.entries(recipe.subproducts)) combined[id] = (combined[id] ?? 0) + amount;
  if (quality < recipe.quality.standard && recipe.quality.waste) {
    for (const [id, amount] of Object.entries(recipe.outputs)) {
      if (ITEMS[id].durability) continue;
      const spoiled = Math.min(amount, Math.max(1, Math.floor(amount / 2)));
      combined[id] -= spoiled;
      combined[recipe.quality.waste] = (combined[recipe.quality.waste] ?? 0) + spoiled;
      if (combined[id] === 0) delete combined[id];
    }
  }
  return combined;
}

function finishProcess(station, recipe, process) {
  process.progress = 1;
  const quality = bound(Math.round(process.quality), 0, 100);
  const outputs = sumProducts(recipe, quality);
  if (!station.output.addAll(outputs, { quality })) {
    return failure('La bandeja de salida está llena.', { state: 'blocked', progress: 1, quality, outputs });
  }
  station.process = null;
  return { ok: true, state: 'done', progress: 1, quality, outputs, recipeId: recipe.id };
}

export function stepProcess(station, dt, { worker, power = 0 } = {}) {
  const process = station?.process;
  if (!process) return { ok: true, state: 'idle', progress: 0 };
  const recipe = RECIPES[process.recipeId];
  const profile = profiles[station.kind];
  if (process.phaseIndex >= profile.phases.length) return finishProcess(station, recipe, process);
  const availablePower = Number.isFinite(power) ? Math.max(0, power) : Number(Boolean(power));
  if (availablePower < (recipe.condition?.power ?? 0)) {
    return failure('La estación necesita energía mecánica.', { state: 'blocked', progress: process.progress, quality: process.quality });
  }
  const skill = Math.max(process.skill, workerSkill(worker, recipe.skill.id));
  const rate = 1 + Math.min(0.35, 0.025 * skill) + (availablePower > 0 ? (recipe.condition?.powerBonus ?? 0) : 0);
  let remaining = Number.isFinite(dt) ? bound(dt, 0, 120) : 0;
  while (remaining > 1e-8 && process.phaseIndex < profile.phases.length) {
    const phase = profile.phases[process.phaseIndex];
    const slice = Math.min(remaining, 0.25);
    remaining -= slice;
    process.timeSpent += slice;
    if (process.mode === 'auto') operateAutomatically(process, profile, phase);
    updateHeat(process, profile, slice);
    if (process.actionIndex < phase.actions.length || !ready(process.values, phase.gate)) continue;
    const phaseDuration = recipe.duration * phase.share;
    const worked = Math.min(slice * rate, phaseDuration - process.phaseElapsed);
    process.phaseElapsed += worked;
    process.progress = Math.min(1, process.progress + worked / recipe.duration);
    if (process.phaseElapsed + 1e-8 >= phaseDuration) {
      process.phaseIndex++;
      process.phaseElapsed = 0;
      process.actionIndex = 0;
    }
  }
  if (process.phaseIndex >= profile.phases.length) return finishProcess(station, recipe, process);
  return { ok: true, state: 'working', progress: process.progress, quality: process.quality };
}

export function cancelProcess(station) {
  const process = station?.process;
  if (!process) return failure('La estación está libre.');
  station.process = null;
  if (process.phaseIndex >= profiles[station.kind].phases.length) {
    const quality = bound(Math.round(process.quality), 0, 100);
    return { ok: true, outputs: sumProducts(RECIPES[process.recipeId], quality), quality };
  }
  const untouched = process.progress <= 0 && process.phaseIndex === 0 && process.actionIndex === 0;
  if (untouched && (process.ingredients ? station.inventory.addLots(process.ingredients) : station.inventory.addAll(process.inputs))) {
    return { ok: true, returned: { ...process.inputs } };
  }
  return { ok: true, lost: { ...process.inputs } };
}

export function stationStatus(station) {
  const profile = profiles[station.kind];
  const process = station.process;
  const currentPhase = process ? profile.phases[process.phaseIndex] : null;
  let stage = 'Disponible';
  let hint = 'Elige una receta y abastece la estación.';
  if (currentPhase) {
    stage = currentPhase.label;
    hint = currentPhase.hint;
  } else if (process) {
    stage = 'Listo para retirar';
    hint = 'Libera espacio en la bandeja de salida.';
  }
  const controls = profile.controls.map(control => ({
    ...control,
    value: control.type === 'range' ? (process?.values?.[control.id] ?? control.initial) : undefined,
    enabled: process?.mode === 'manual' && Boolean(currentPhase) && (control.type === 'range' || currentPhase.actions[process.actionIndex] === control.id),
  }));
  const meters = controls.filter(control => control.type === 'range').map(control => ({ id: control.id, label: control.label, value: control.value, max: control.max }));
  if (profile.heatControl) meters.unshift({ id: 'heat', label: profile.heatLabel, value: Math.round(process?.values?.heat ?? 0), max: 100 });
  if (station.kind === 'forge' && currentPhase?.label === 'Yunque') meters.push({ id: 'strokes', label: 'Golpes', value: process.actionIndex, max: 3 });
  return { stage, hint, controls, meters, progress: process?.progress ?? 0, quality: Math.round(process?.quality ?? 0),
    mode: process?.mode ?? null, recipeId: process?.recipeId ?? null, recipe: process ? RECIPES[process.recipeId] : null };
}

function addItems(counts, products, multiplier = 1) {
  for (const [id, amount] of Object.entries(products)) counts.set(id, (counts.get(id) ?? 0) + amount * multiplier);
}

export function planStockRules(rules, ledger, jobs, stations, technology, { workers = [], packets = [] } = {}) {
  const definitions = rules instanceof Map ? [...rules] : Object.entries(rules ?? {});
  if (!definitions.length || !stations.length) return [];
  const stocks = new Map(ledger.summary().map(item => [item.id, item.available]));
  const predicted = new Map(stocks);
  const kinds = new Set();
  const activeProcesses = new Set();

  for (const station of stations) {
    kinds.add(station.kind);
    addItems(predicted, Object.fromEntries(station.output.entries()));
    const process = station.process;
    const recipe = process ? RECIPES[process.recipeId] : null;
    if (!recipe) continue;
    addItems(predicted, sumProducts(recipe, Math.round(process.quality)));
    if (station.jobId != null) activeProcesses.add(station.jobId);
  }
  for (const job of jobs.active()) {
    const recipe = job.type === 'craft' ? RECIPES[job.data.recipeId] : null;
    if (!recipe || activeProcesses.has(job.id)) continue;
    addItems(predicted, sumProducts(recipe, 100));
    if (job.state === 'queued' && !job.data.inputLoaded && !ledger.tickets(job.id).length) {
      for (const [id, amount] of Object.entries(job.data.cost ?? recipe.inputs)) {
        const yetToCollect = Math.max(0, amount - (job.data.delivered?.[id] ?? 0));
        stocks.set(id, Math.max(0, (stocks.get(id) ?? 0) - yetToCollect));
      }
    }
  }
  for (const worker of workers) {
    if (worker.work?.stage === 'deposit') addItems(predicted, worker.work.cargo ?? {});
  }
  for (const packet of packets) if (packet?.item) addItems(predicted, { [packet.item]: packet.amount ?? 1 });

  const queue = [];
  for (const [recipeId, goal] of definitions) {
    const recipe = Object.hasOwn(RECIPES, recipeId) ? RECIPES[recipeId] : null;
    const minimum = Number(typeof goal === 'object' ? goal?.min : goal);
    if (!(minimum > 0) || !Number.isFinite(minimum) || !recipe || !kinds.has(recipe.station) ||
      !hasTechnology(technology, recipe.tech) || !hasTechnology(technology, STATIONS[recipe.station].tech)) continue;
    const [[product, yieldPerBatch]] = Object.entries(recipe.outputs);
    const needed = Math.ceil((minimum - (predicted.get(product) ?? 0)) / yieldPerBatch);
    if (needed <= 0) continue;
    const count = Math.min(24, needed, ...Object.entries(recipe.inputs).map(([id, amount]) => Math.floor((stocks.get(id) ?? 0) / amount)));
    if (count <= 0) continue;
    queue.push({ recipeId, count });
    addItems(stocks, recipe.inputs, -count);
    addItems(predicted, sumProducts(recipe, 100), count);
  }
  return queue;
}
