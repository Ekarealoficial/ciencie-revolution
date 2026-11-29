function lesson(title, guide, text, step, { panel, goal, control, mode = 'survival' } = {}) {
  return Object.freeze({ title, guide, text, step, panel, goal, control, mode });
}

const fieldNote = (title, text, step, goal) =>
  lesson(title, 'Cuaderno del taller', text, step, { panel: 'creative', goal, mode: 'creative' });

export const LESSONS = Object.freeze({
  welcome: lesson('Primeros pasos en Ramaje', 'Inés',
    'Hemos levantado el campamento. Todavía queda mucho valle por descubrir.',
    'Elige un habitante y marca el destino con clic derecho o tocando el terreno.',
    { panel: 'help', goal: 'explore' }),
  explore: lesson('Al otro lado de la niebla', 'Inés',
    'Lo que vemos se aclara al acercarnos. El minimapa conserva los lugares recorridos.',
    'Busca un árbol y márcalo para recoger madera.', { panel: 'extract', goal: 'gather' }),
  group: lesson('Un grupo listo para volver', 'Inés',
    'Ya guardaste la selección en un número. Puedes recuperar al mismo grupo desde cualquier parte del valle.',
    'Pulsa el número que asignaste.', { goal: 'group-recalled' }),
  layers: lesson('Lo que oculta el techo', 'Teo',
    'El corte por niveles deja a la vista el piso interior y las galerías bajo tierra.',
    'Pulsa Superficie para recuperar la vista completa.',
    { goal: 'surface', control: '[data-action="layer-reset"]', mode: 'both' }),
  save: lesson('Guardar lo recorrido', 'Sorin',
    'La partida guarda el terreno que cambiaste, las órdenes y las guías del diario.',
    'Ponle un nombre y pulsa Guardar partida. Puedes exportarla como archivo.',
    { panel: 'save', control: '[data-action="save"]', mode: 'both' }),
  gather: lesson('Del árbol al almacén', 'Teo',
    'La marca indica lo que queremos extraer. Un colono irá al lugar y llevará lo recogido al depósito.',
    'Deja correr el reloj hasta que el recurso entre al almacén.', { panel: 'orders', goal: 'gather-done' }),
  water: lesson('Agua para la colonia', 'Inés',
    'Al recoger agua bajará el volumen de esa celda. La corriente puede rellenarla si llega agua desde otras celdas.',
    'Sigue la entrega de agua en Trabajos.', { panel: 'orders', goal: 'water-delivered' }),
  build: lesson('De un plano a una construcción', 'Mara',
    'El fantasma marca dónde irá el bloque. Los constructores necesitan llevarle materiales y tener un sitio donde trabajar.',
    'Espera a que uno de tus planos se convierta en un bloque real.', { panel: 'orders', goal: 'build-done' }),
  stockpile: lesson('Un sitio para cada recurso', 'Sorin',
    'Las zonas de almacén tienen peso y espacio limitados. Los filtros ayudan a separar madera, alimentos y herramientas.',
    'Abre Almacenes en Inventario y revisa qué admite cada depósito.', { panel: 'inventory' }),
  priorities: lesson('El orden de los encargos', 'Sorin',
    'Los trabajadores libres buscan encargos de mayor prioridad que puedan hacer. Si faltan materiales, verás el motivo.',
    'Abre un trabajo pendiente y consulta sus materiales y su estado.', { panel: 'orders' }),
  inventory: lesson('Las existencias de Ramaje', 'Sorin',
    'En Inventario ves lo que hay en los depósitos y cuánto está reservado para trabajos.',
    'Elige un colono, abre su ficha y pide que le entreguen un objeto.', { panel: 'inventory', goal: 'delivery' }),
  delivery: lesson('Entrega de mano en mano', 'Sorin',
    'Alguien recogerá el objeto del almacén y lo llevará al destinatario. El peso y el espacio cuentan en ambos inventarios.',
    'Sigue el encargo en Trabajos y luego comprueba la mochila del destinatario.', { panel: 'orders' }),
  pickup: lesson('Recuperar lo que quedó en el suelo', 'Sorin',
    'Una unidad puede recoger un objeto suelto y llevarlo a un almacén que lo admita.',
    'Comprueba el recorrido del encargo en Trabajos.', { panel: 'orders' }),
  gear: lesson('Ropa y herramientas por capas', 'Mara',
    'Cada colono lleva su propio equipo. Al cambiar una prenda o herramienta verás la capa nueva en el mapa y en la ficha.',
    'Equipa un objeto de la mochila o pulsa Quitar junto a una prenda.',
    { panel: 'actor', goal: 'equipment-changed', control: '[data-action="equip"], [data-action="unequip"]' }),
  profession: lesson('Un oficio para cada tarea', 'Teo',
    'El oficio determina qué encargos busca un colono por su cuenta. El generalista acepta trabajos de cualquier tipo.',
    'Consulta la lista de profesiones y quién se encarga de cada oficio.', { panel: 'labor' }),
  needs: lesson('Parar para recuperarse', 'Inés',
    'Si alguien se queda sin fuerzas, puede ir a buscar provisiones o descansar. Una fogata o un cuarto cerrado mejoran el descanso.',
    'Mira los medidores de la ficha del colono.', { panel: 'actor' }),
  craft: lesson('Un lote en el banco', 'Teo',
    'El taller reserva ingredientes y espera que lleguen. El producto pasa a su bandeja de salida cuando termina el lote.',
    'Espera a que la estación complete un lote y revisa su salida.', { panel: 'orders', goal: 'craft-done' }),
  manual: lesson('Trabajar con tus manos', 'Teo',
    'Cuando lleguen los materiales, los controles se activarán según la fase de la receta.',
    'Sigue la indicación de la estación y acciona el mando de la fase actual.',
    { panel: 'station', goal: 'manual-control', control: '.station-controls button:not(:disabled), .station-controls input:not(:disabled)' }),
  rules: lesson('Un mínimo en reserva', 'Sorin',
    'La regla cuenta lo que queda guardado y los lotes en curso. Si faltan unidades, encarga nuevos lotes cuando hay ingredientes.',
    'Revisa la cola en Trabajos después de activar la regla.', { panel: 'orders' }),
  research: lesson('Ideas para el valle', 'Teo',
    'Una investigación ocupa la mesa y requiere materiales. Al terminar aparecen nuevas recetas y construcciones.',
    'Deja que termine el encargo y vuelve a Tecnología para ver lo que abrió.',
    { panel: 'research', goal: 'research-done' }),
  crops: lesson('Huertos a su tiempo', 'Inés',
    'El cereal, el nabo y el frijol responden de forma distinta al clima y al riego. Una parcela vacía puede cambiar de cultivo.',
    'Abre la ficha del huerto en el mapa y sigue el crecimiento hasta la primera cosecha.',
    { goal: 'harvest-done' }),
  shelter: lesson('Un techo para el campamento', 'Mara',
    'La puerta, los muros y el techo tienen planos separados. Los apoyos se construyen antes de colocar la cubierta.',
    'Cuando esté listo, oculta el techo con el corte por niveles y usa Inspeccionar interior.',
    { panel: 'build', goal: 'interior' }),
  interior: lesson('Entre cuatro paredes', 'Mara',
    'La inspección sigue el espacio entre el suelo y el techo y cuenta los accesos transitables.',
    'Envía a un habitante al interior y dale la orden Descansar desde Extracción.', { panel: 'extract' }),
  husbandry: lesson('Ganarse la confianza', 'Inés',
    'Cada especie acepta ciertas raciones. Cuando un colono entrega el alimento, sube la confianza del animal salvaje.',
    'En Ganado, repite la entrega a un animal salvaje hasta que figure como domesticado.',
    { panel: 'husbandry', goal: 'domestic' }),
  'animal-products': lesson('Recoger productos del ganado', 'Inés',
    'Las ovejas dan lana y otras especies producen leche, huevos o fibra. La ficha indica cuándo se puede recoger.',
    'Sigue el encargo hasta que el producto llegue a un depósito.', { panel: 'orders' }),
  pen: lesson('Un corral con salida', 'Mara',
    'La zona del corral indica dónde vivirá el ganado. El perímetro necesita una cerca y una puerta que puedan cruzar.',
    'Completa el cercado y asigna un animal domesticado a ese corral desde Ganado.',
    { panel: 'husbandry', goal: 'pen-assigned' }),
  pack: lesson('Alforjas para el camino', 'Sorin',
    'Burros y llamas tienen inventario propio. Las mantas, las monturas y el peso de los bultos cambian lo que ves.',
    'Pulsa Descargar junto a un objeto para pedir que lo lleven al almacén.',
    { panel: 'actor', goal: 'unload', control: '[data-action="unload"]' }),
  unload: lesson('Carga de vuelta al depósito', 'Sorin',
    'Un habitante se acerca al animal, recoge lo pedido y busca un depósito que pueda aceptarlo.',
    'Sigue la descarga en Trabajos y revisa cómo cambia la carga del animal.',
    { panel: 'orders', goal: 'cargo-delivered' }),
  machines: lesson('Dar rumbo a las máquinas', 'Teo',
    'Las cintas y las bombas tienen dirección. El desgaste reduce su rendimiento y puedes encargar una reparación.',
    'Cambia la orientación de una cinta o bomba o encarga mantenimiento.',
    { panel: 'machines', goal: 'machine-adjusted' }),
  wildlife: lesson('Leer las pistas del valle', 'Inés',
    'Las libélulas se observan cerca del agua. Los peces se pueden pescar y otras criaturas responden de forma distinta.',
    'Elige un habitante y una orden de fauna para ver cómo se acerca al objetivo.', { panel: 'extract' }),
  guard: lesson('Un puesto de vigilancia', 'Mara',
    'Defender asigna un guardia al lugar. Patrullar le hace recorrer el trayecto de ida y vuelta.',
    'Marca un punto de vigilancia cerca de los habitantes o de las provisiones.', { panel: 'extract' }),
  'creative-welcome': fieldNote('Abre el cuaderno del taller',
    'Este escenario permite experimentar directamente con celdas, líquidos y criaturas.',
    'Abre Creativo, elige un bloque y pulsa la cara en la que quieres colocarlo.', 'creative-block'),
  'creative-block': fieldNote('Construir sobre una cara',
    'El bloque nuevo se apoya en la cara superior o lateral que hayas señalado.',
    'Levanta una pequeña pared. Luego prueba el borrador sobre uno de sus bloques.', 'creative-erase'),
  'creative-erase': fieldNote('Abrir un paso',
    'Al retirar una barrera, el líquido que queda detrás puede bajar y extenderse.',
    'Haz una abertura en una pared que contenga agua y observa hacia dónde fluye.'),
  'creative-liquid': fieldNote('Seguir la corriente',
    'El agua cae, se reparte y puede subir por presión en conductos conectados. La lava fluye más despacio.',
    'Pon agua detrás de una barrera y ábrele una salida.'),
  'creative-source': fieldNote('Una fuente en marcha',
    'La fuente repone el líquido en su celda mientras siga activa. Un recipiente abierto puede desbordarse.',
    'Borra la celda de la fuente para cortar el suministro.'),
  'creative-creature': fieldNote('Criaturas en el terreno',
    'Una oveja busca pasto, una libélula vuela cerca del agua y un dragón puede defender su territorio.',
    'Genera otra especie en terreno abierto y observa cómo se mueve.'),
  'creative-hour': fieldNote('El valle a distinta hora',
    'Al mover el reloj cambian la luz, las sombras y la actividad de la fauna.',
    'Prueba las 22:00 para ver qué zonas ilumina una antorcha.'),
});

const goals = new Set(Object.values(LESSONS).map(note => note.goal).filter(Boolean));
const forMode = (mode, id) => typeof id === 'string' && Object.hasOwn(LESSONS,id)
  && (LESSONS[id].mode === mode || LESSONS[id].mode === 'both');
const known = (mode, id) => typeof id === 'string'
  && (Object.hasOwn(LESSONS,id) ? forMode(mode,id) : goals.has(id));

export class Tutorials {
  constructor(mode, saved) {
    this.mode = mode;
    this.automatic = saved?.automatic !== false;
    this.observed = new Set();
    this.active = null;
    if (Array.isArray(saved?.observed)) {
      this.observed = new Set(saved.observed.filter(id => known(mode,id)));
      if (forMode(mode,saved.active) && this.observed.has(saved.active)) this.active = saved.active;
    } else {
      this.record(mode === 'creative' ? 'creative-welcome' : 'welcome');
    }
  }

  record(id) {
    if (!known(this.mode,id) || this.observed.has(id)) return false;
    this.observed.add(id);
    if (this.automatic && forMode(this.mode,id)) this.active = id;
    return true;
  }

  get current() { return LESSONS[this.active] ?? null; }
  get discovered() { return [...this.observed].filter(id => forMode(this.mode,id)); }

  practiced(lesson) {
    return Boolean(lesson.goal && this.observed.has(lesson.goal));
  }

  show(id) {
    if (!forMode(this.mode,id) || !this.observed.has(id)) return false;
    this.active = id;
    return true;
  }

  dismiss() { this.active = null; }

  setAutomatic(enabled) {
    this.automatic = Boolean(enabled);
    if (!this.automatic) this.dismiss();
  }

  snapshot() {
    return { automatic: this.automatic, observed: [...this.observed], active: this.active };
  }
}
