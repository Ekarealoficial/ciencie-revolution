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
| Simulación de colonia | Reloj, órdenes, ejecución de trabajos, cultivos, consumo y eventos |
| Presentación | Render isométrico, sprites originales, cámara y controles RTS |
| Persistencia | Partidas versionadas en IndexedDB y archivos JSON exportables |

Los datos de simulación son independientes del renderizado. El mundo se reconstruye desde su semilla y guarda las modificaciones, los líquidos alterados y el terreno explorado. La cámara solicita los chunks de su entorno. Los habitantes y el trabajo activo mantienen sus regiones accesibles mientras el jugador mira otra parte del mapa.

## Arte y ficción

El terreno y las figuras usan arte pixelado original. Los perfiles de altura, vegetación y texturas ayudan a distinguir biomas y caras seleccionables. Las estaciones de química y metalurgia usan sustancias, escalas y controles ficticios. Las interacciones de combate se expresan con animaciones, cambios de salud y objetos recolectables.

Consulta [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) para ver el estado comprobado de cada sistema.
