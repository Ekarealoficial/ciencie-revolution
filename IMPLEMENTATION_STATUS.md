# Estado de implementación

La rama `reconstruccion-rts` contiene una versión jugable de la colonia de Ramaje. La base permite recorrer el ciclo de exploración, extracción, transporte, construcción, abastecimiento e investigación, con guardado de las tareas en curso.

| Sistema | Estado | Alcance |
| --- | --- | --- |
| Terreno y exploración | Implementado | Chunks de 16 × 16, 96 niveles, semillas, coordenadas con signo, carga y descarga, cuevas, ríos, costas, cascadas, minerales, vegetación, 17 biomas y niebla con memoria de exploración |
| Materiales | Amplio, parcial | 86 entradas de catálogo con propiedades, texturas y obtención. Parte de los minerales, vegetación y variantes de obra todavía comparte usos o se recicla en un material base |
| Renderizado | Implementado | WebGL 2 con búfer de profundidad, selección de caras, corte por niveles, atlas pixel art, caché de geometría y descarte fuera de cámara |
| Iluminación | Parcial | Sol y luna, sombras por altura y orientación, oclusión, luces puntuales, reflejos, partículas de antorcha y niveles gráficos. La estimación de sombras usa la altura del terreno y simplifica interiores y cavidades |
| Líquidos | Implementado | 16 unidades por celda, colas limitadas, presión, gravedad, viscosidad, reacción, drenado, fuentes, agua recogida físicamente, canales, depósitos y tuberías. Las aguas naturales quedan en reposo hasta que una interacción activa su entorno |
| Mandos RTS | Implementado | Selección individual y por área, órdenes contextuales, cola, grupos, patrulla, defensa, cámara, pausa y velocidades ×1, ×2 y ×4 |
| Habitantes y navegación | Implementado | A* con presupuestos, desniveles, túneles, puertas, puentes y rutas recalculables. Cada habitante guarda necesidades, rasgos, equipo, experiencia e historial. Las relaciones y la incorporación de descendencia se representan de forma abstracta |
| Extracción y construcción | Implementado | Designaciones, reclamo por un solo trabajador, herramienta visible, avance y grietas, planos, transporte, consumo final, prioridades y cancelación. La detección automática de habitaciones y las plantillas de edificios completos quedan pendientes |
| Inventarios y logística | Implementado | Peso, espacios, lotes, reservas, zonas, cofres, filtros, prioridades, entrega a un habitante y recogida de productos. Los menús muestran existencias y reservas físicas |
| Supervivencia y cultivos | Parcial | Hambre, sed, descanso, deterioro, búsqueda de suministros y cultivo de grano con semillas, riego y cosecha. El calendario agrario y cultivos distintos del grano quedan pendientes |
| Fauna, caza y combate | Parcial | 21 especies con hábitats y drops, pastoreo, vuelo, depredación, huida, reproducción y combate básico. Sonidos sintéticos opcionales desde Ajustes. Quedan por ampliar la domesticación y las respuestas coordinadas de escuadras |
| Arte y equipamiento | Parcial | Sprites originales en cuatro direcciones, equipo visible por capas, atlas y hojas PNG exportables. Varias tareas comparten ciclos de animación y todavía requieren secuencias propias |
| Fabricación y tecnología | Implementado con alcance acotado | 49 recetas, 18 tipos de estación y 8 conocimientos. Los procesos manuales y automáticos comparten consumos y calidad. Fogata, horno, carpintería, forja y química tienen mandos y fases diferenciados. La experimentación química usa combinaciones ficticias predefinidas |
| Automatización | Parcial | Oficios, prioridades, mantener existencias, ruedas, ejes, engranajes, cintas y bombeo. La orientación configurable, redes industriales de varias salidas y mantenimiento de maquinaria quedan pendientes |
| Interfaz | Implementado | Barra de recursos, reloj solar, minimapa, paneles de unidades, construcción, fabricación, inventarios, oficios, investigación, alertas, partidas y métricas |
| Persistencia y creativo | Implementado | IndexedDB, varios guardados, exportar e importar, recuperación de trabajos y reservas, edición directa y partidas creativas separadas. El laboratorio original se conserva como escenario independiente |
| Rendimiento | Parcial | Simulación a pasos fijos, navegación y líquidos con presupuestos, carga de chunks acotada y caché de mallas. Quedan por medir el rendimiento en equipos modestos reales y decidir qué sistemas se beneficiarían de Web Workers |

## Verificación

- `node --test` pasó 92 pruebas con Node.js 24. Cubren terreno, líquidos, navegación, fauna, economía, estaciones, colonia, guardado, geometría y el laboratorio original.
- `node scripts/export-art.mjs` reprodujo el atlas, la hoja de sprites y su índice sin cambios en los archivos versionados.
- Chromium 156 a 1440 × 900. Se verificaron grupos de control, movimiento y cancelación, entrega y finalización de un plano, fabricación automática y manual, recuperación y exportación desde IndexedDB, ajustes de calidad y el modo creativo de noche. Una prueba de profundidad distinguió un habitante, una estación, la cara lateral de una pared y el techo. Al cortar la capa, la pared siguió seleccionable.
- Chromium con entrada táctil emulada a 390 × 844. Se probó la carga del mapa, el inventario y la ausencia de desbordamiento horizontal. Se inspeccionaron capturas del campamento, los trabajos, la noche y el diseño móvil.
- En una muestra del campamento a 1440 × 900 con WebGL 2 por software (ANGLE/SwiftShader), el indicador registró aproximadamente 9 FPS en baja, 6 en media y 2 en alta. El juego elige baja al detectar ese renderizador. No se ha medido el objetivo de 60 FPS en hardware con GPU.
