# Ciencie Revolution

Ciencie Revolution es un RTS isométrico de construcción y supervivencia. Cuatro habitantes fundan un campamento en Ramaje. El jugador dirige personas, organiza el trabajo y conecta producción y abastecimiento. Cada material tiene una ubicación física. Las órdenes se traducen en recorridos, reservas, entregas y tareas que consumen tiempo de simulación.

## Ciclo de juego

1. Explora con un habitante para descubrir el terreno y obtener recursos.
2. Marca recursos o asigna órdenes a una selección. Los trabajos de colonia también pueden quedar disponibles para trabajadores autónomos.
3. Los habitantes llevan lo extraído al almacén. La construcción y la fabricación reservan esos materiales y los transportan antes de empezar.
4. Investiga agricultura, carpintería y conocimientos más avanzados para ampliar la colonia. Una regla de producción mantiene existencias sin repetir órdenes a mano.
5. Mantén agua, alimentos y descanso disponibles mientras cambian el terreno, la fauna y la luz.

La campaña y el modo creativo tienen partidas separadas. El segundo permite editar las mismas celdas y explorar las reglas directamente. El laboratorio Cuenca Vóxel anterior sigue disponible como mapa fijo de física de líquidos.

## Arquitectura

| Área | Responsabilidad |
| --- | --- |
| Catálogo y terreno | Definiciones de bloques, ruido con semilla, chunks de 16 × 16, capas y niebla de guerra |
| Líquidos | Volumen entero por celda, fuentes, fases de flujo y reacciones con un presupuesto por paso |
| Actores y navegación | Rutas en tres dimensiones, posiciones interpoladas, necesidades, habilidades y fauna |
| Economía | Existencias físicas, inventarios acotados, reservas y órdenes reclamables |
| Producción | Recetas, estaciones, procesos manuales y automáticos, tecnologías y reglas de existencias |
| Simulación de colonia | Reloj, estaciones agrícolas, órdenes, ejecución de trabajos, consumo y eventos |
| Construcción e interiores | Planos con costes por bloque, plantilla con apoyos, inspección de suelo, paredes, techos y accesos |
| Presentación | Render isométrico, sprites originales, cámara y controles RTS |
| Tutoriales | Guías de descubrimiento, prácticas registradas por acciones y diario de partida |
| Persistencia | Partidas versionadas en IndexedDB y archivos JSON exportables |

Los datos de simulación son independientes del renderizado. El mundo se reconstruye desde su semilla y guarda las modificaciones, los líquidos alterados y el terreno explorado. La cámara solicita los chunks de su entorno. Los habitantes y el trabajo activo mantienen sus regiones accesibles mientras el jugador mira otra parte del mapa.

El año agrícola tiene cuatro estaciones de cinco días. Cada cultivo combina tasas de crecimiento con límites de temperatura y temporada. Los trabajadores reservan y entregan semillas y agua con el sistema de órdenes habitual. Las parcelas y los trabajos activos conservan su estado en la partida.

La plantilla de refugio coloca 24 planos y retrasa cada trabajo que aún necesita un bloque de apoyo. La inspección de interiores sigue el espacio bajo techo desde una casilla transitable y detecta huecos en suelo, paredes y cubierta. El resultado se reutiliza hasta que cambia el terreno. Los habitantes se recuperan más rápido si descansan dentro.

Cada mecánica que se enseña tiene una entrada en `src/tutorials.mjs`. Las órdenes aceptadas y las acciones de la interfaz registran descubrimientos, y los hitos de la simulación registran las prácticas que necesitan un resultado. La tarjeta puede llevar al panel correspondiente y señalar un control. El guardado conserva los descubrimientos, las prácticas y si el jugador prefiere ver avisos automáticos.

## Arte y ficción

El terreno y las figuras usan arte pixelado original. El renderizador toma las caras superiores y laterales de un tileset isométrico compartido. Las variantes se eligen de manera estable según las coordenadas. La geometría conserva la profundidad y la selección de cada cara, y los líquidos pueden cambiar de altura entre pasos de simulación.

El sistema paperdoll compone cuadros de 40 × 48 píxeles en cuatro direcciones con el ancla en (20, 43). Humanos, elfos y orcos comparten ranuras para pelo, ropa y equipamiento que se dibujan sobre siluetas con rasgos propios. El pelo, la piel y los ojos se heredan. Burros y llamas dibujan manta, montura, alforjas y bultos según el equipo y el peso que lleven. La ficha y el mapa usan la misma función de composición.

Para añadir una prenda o herramienta, registra el objeto y su ranura en `src/inventory.mjs`. Allí puedes configurar `visual.shape`, `visual.color` y `visual.accent`. Las formas y su anclaje durante cada animación se definen en `src/paperdoll.mjs`. Ejecuta `node scripts/export-art.mjs` para actualizar las hojas PNG y sus índices.

Las estaciones de química y metalurgia usan sustancias, escalas y controles ficticios. Las interacciones de combate se expresan con animaciones, cambios de salud y objetos recolectables.

Consulta [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) para ver el estado comprobado de cada sistema.
