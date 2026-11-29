# Estado de implementación

La rama `main` contiene la versión jugable de la colonia de Ramaje que publica GitHub Pages. La base permite explorar, extraer, transportar, construir, abastecer e investigar. Las partidas conservan las tareas en curso. [Jugar en línea](https://ekarealoficial.github.io/ciencie-revolution/)

| Sistema | Estado | Alcance |
| --- | --- | --- |
| Terreno y exploración | Implementado | Chunks de 16 × 16, 96 niveles, semillas, coordenadas con signo, carga y descarga, cuevas, ríos, costas, cascadas, minerales, vegetación, 17 biomas y niebla con memoria de exploración |
| Materiales | Parcial | 86 entradas de catálogo con propiedades, obtención y familias de tiles isométricos. Parte de los minerales, la vegetación y las variantes de obra comparte usos o se recicla en un material base |
| Renderizado | Implementado | WebGL 2 con búfer de profundidad, selección de caras, corte por niveles, tileset pixel art, caché de geometría y descarte fuera de cámara |
| Iluminación | Parcial | Sol y luna, sombras por altura y orientación, oclusión, luces puntuales, reflejos, partículas de antorcha y niveles gráficos. La estimación de sombras simplifica interiores y cavidades |
| Líquidos | Implementado | 16 unidades por celda, colas limitadas, presión, gravedad, viscosidad, reacción, drenado, fuentes, agua recogida físicamente, canales, depósitos y tuberías. Las aguas naturales quedan en reposo hasta que una interacción activa su entorno |
| Mandos RTS | Implementado | Selección individual y por área, órdenes contextuales, cola, grupos, patrulla, defensa, cámara, pausa y velocidades ×1, ×2 y ×4 |
| Habitantes y navegación | Implementado | A* con presupuestos, desniveles, túneles, puertas, puentes y rutas recalculables. Cada habitante guarda necesidades, especie, rasgos heredables, equipo, experiencia e historial. Las relaciones y la incorporación de descendencia se representan de forma abstracta |
| Extracción y construcción | Implementado con alcance acotado | Designaciones, reclamo por un trabajador, herramienta visible, avance y grietas, planos, transporte, consumo final, prioridades y cancelación. Refugio de 3 × 3 con puerta orientable e inspección de interiores. Quedan por ampliar las plantillas |
| Inventarios y logística | Implementado | Peso, espacios, lotes, reservas, zonas, cofres, filtros, prioridades y entregas físicas. Los burros y llamas llevan carga en su inventario. Los habitantes recogen productos y descargan animales |
| Supervivencia y cultivos | Implementado con alcance acotado | Hambre, sed, descanso, deterioro y búsqueda de suministros. Cereal, nabo y frijol con calendario, clima, siembra, riego y cosecha transportada. Los interiores cerrados mejoran el descanso |
| Fauna, caza y combate | Parcial | 23 especies con hábitats, drops y comportamientos diferenciados. Domesticación por confianza, corrales, productos y crías. Sonidos opcionales desde Ajustes. Quedan por ampliar las respuestas coordinadas de escuadras |
| Arte y equipamiento | Implementado con alcance acotado | Paperdoll en cuatro direcciones para humanos, elfos, orcos, burros y llamas. Capas de pelo, ropa, herramientas de mano, armadura, manta, montura y carga. Algunas tareas comparten ciclos de animación. Las monturas sirven para carga y queda pendiente montar animales |
| Fabricación y tecnología | Implementado con alcance acotado | 60 recetas, 18 tipos de estación y 8 conocimientos. Los procesos manuales y automáticos comparten consumos y calidad. Fogata, horno, carpintería, forja y química tienen mandos y fases diferenciadas. La experimentación química usa combinaciones ficticias predefinidas |
| Automatización | Implementado con alcance acotado | Oficios, prioridades, reglas de existencias, ruedas, ejes y engranajes. Cintas y bombas orientables, varias salidas según capacidad y prioridad, desgaste y reparación con materiales. Queda pendiente ampliar la generación de energía |
| Interfaz | Implementado | Barra de recursos, reloj solar, minimapa y paneles de unidades, construcción, fabricación, inventarios, oficios, investigación, ganado, alertas, partidas y métricas |
| Tutoriales | Implementado | 38 guías de descubrimiento para supervivencia y creativo, pasos con prácticas verificadas en la partida, diario para releer y opción de cerrar o desactivar avisos |
| Persistencia y creativo | Implementado | IndexedDB, varios guardados, exportar e importar, recuperación de trabajos y reservas, edición directa y partidas creativas separadas. El laboratorio original se conserva como escenario independiente |
| Rendimiento | Parcial | Simulación a pasos fijos, navegación y líquidos con presupuestos, carga acotada de chunks y caché de mallas. Queda por medir el rendimiento en equipos modestos y determinar qué sistemas se beneficiarían de Web Workers |

## Verificación

- `node --test` pasó 161 pruebas con Node.js 24. Cubren terreno, líquidos, navegación, fauna, economía, estaciones, colonia, guardado, tileset, paperdoll, carga, domesticación, redes industriales, cultivos, refugios, tutoriales y el laboratorio original.
- `node scripts/export-art.mjs` generó el tileset, las capas paperdoll y las hojas PNG con sus índices JSON.
- En Chromium a 1440 × 900 se verificaron los retratos de los seis miembros del grupo inicial, los cambios visuales al quitar y devolver una herramienta, una manta y una montura, la descarga al almacén, la domesticación de una oveja y el acceso a Máquinas. La prueba de profundidad distinguió un habitante, una estación, una cara lateral y un techo mientras se alternaba el corte de altura.
- En el navegador se eligió el cultivo al trazar un huerto y desde su ficha, se recogieron dos nabos en el almacén y se inspeccionó un refugio ya construido por los habitantes con la puerta orientada al este.
- En el navegador se comprobó que las primeras acciones abren su guía, la construcción terminada marca la práctica, el diario persiste al cargar y el modo creativo muestra guías propias al colocar bloques y fuentes. En pantalla táctil se comprobó la ubicación de los avisos junto al mapa y dentro de los paneles.
- En Chromium con entrada táctil emulada a 390 × 844 se comprobó el arranque y el panel Ganado sin desbordamiento horizontal. Las comprobaciones anteriores del RTS también cubrieron órdenes, construcción, fabricación, IndexedDB y el modo creativo.
- Una muestra de la primera versión del RTS a 1440 × 900 con WebGL 2 por software (ANGLE/SwiftShader) registró alrededor de 9 FPS en baja, 6 en media y 2 en alta. El juego elige baja al detectar ese renderizador. Queda pendiente medir el objetivo de 60 FPS con GPU.
