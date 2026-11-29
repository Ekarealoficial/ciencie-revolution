# Ciencie Revolution

RTS isométrico de pixel art. Cuatro habitantes inician una colonia en Ramaje. Explora un mundo procedural, organiza el abastecimiento y transforma los materiales que tus habitantes recogen en construcciones, herramientas y maquinaria.

## Jugar

Juega en un navegador con WebGL 2. GitHub Pages publica la versión de la rama `main`. [Abrir Ciencie Revolution](https://ekarealoficial.github.io/ciencie-revolution/)

Para jugar desde una copia local, ejecuta un servidor estático en la carpeta del proyecto y abre [el juego local](http://localhost:8080/).

```sh
python3 -m http.server 8080
```

El campamento comienza con un almacén, una fogata, un banco de trabajo y una mesa de investigación. Selecciona a un habitante y haz clic derecho en un tronco para que lo recoja, o marca varios recursos con **Extracción**. Usa la madera para encargar tablones en **Fabricación**, o coloca una antorcha desde **Construcción**. Los trabajadores recogen los materiales, los transportan y completan el encargo. **Trabajos** muestra prioridades, progreso y el motivo de espera.

| Acción | Control |
| --- | --- |
| Seleccionar habitantes | Clic izquierdo o arrastrar con el botón izquierdo |
| Orden contextual | Clic derecho. **Shift** añade la orden a la cola |
| Guardar y recuperar un grupo | **Ctrl** + número y luego el número |
| Desplazar y acercar la cámara | **WASD**, botón central y rueda |
| Pausar y cancelar órdenes | **Espacio** y **Escape** |
| Ver capas inferiores | **[** y **]**, o los botones de nivel |
| Abrir los paneles principales | **E** extracción, **B** construcción, **F** fabricación, **I** inventario, **O** trabajos y **T** tecnología |

En una pantalla táctil, toca una unidad y luego su destino. También puedes mover el mapa arrastrando y acercarlo con los botones. **Partidas** permite guardar, cargar, exportar e importar. Desde el mismo menú puedes iniciar una partida creativa con edición directa y sus propios guardados.

## Habitantes y animales

- Los humanos, elfos y orcos tienen pelo y rasgos heredables. Abre la **Ficha** de un habitante para ponerle ropa, armadura o una herramienta que lleve en su mochila. Puedes pedir que le entreguen equipo desde un almacén.
- Bruma es un burro de carga y Canela es una llama. Selecciónalos para moverlos y abre su ficha para cambiar la manta, la montura o las alforjas. **Descargar** envía a un habitante a retirar la carga y llevarla al almacén.
- En **Ganado**, entrega raciones compatibles a animales salvajes para ganar su confianza. Con Agricultura, designa un corral desde **Extracción** y abre **Ganado** para encargar su cerca y puerta. Los cuidadores pueden recoger productos de los animales asignados a un corral cerrado.

## Producción y automatización

- En **Fabricación**, **Encolar** deja que un habitante trabaje en la estación. **Manual** abre sus mandos después de que lleguen los ingredientes. Sigue la fase y los indicadores de la estación. Las escalas de química y metalurgia pertenecen al juego.
- **Mínimo en almacén** activa una regla que fabrica los lotes necesarios si hay materiales. Se cuentan los lotes en curso y las entregas ya preparadas.
- En **Tecnología**, investiga agricultura para construir un huerto. Los trabajadores llevan semillas y agua, y cosechan el grano cuando crece.
- Las ruedas hidráulicas se alimentan de agua en movimiento y transmiten fuerza por ejes y engranajes adyacentes. Las cintas orientables llevan productos a depósitos con capacidad y respetan sus filtros y prioridades. Las bombas elevan agua hacia el conducto superior. Desde **Trabajos → Máquinas** puedes orientar una cinta o una bomba y encargar reparaciones.

## Desarrollo

```sh
node --test
node scripts/export-art.mjs
```

El proyecto funciona con HTML, CSS, JavaScript y WebGL 2. `src/` separa simulación, economía, terreno, persistencia y presentación. `assets/` incluye el tileset isométrico, una hoja de capas paperdoll y sus índices JSON. El mapa anterior Cuenca Vóxel sigue disponible en [el laboratorio](laboratorio/index.html).

[Diseño general](DESIGN.md) · [Estado y pruebas](IMPLEMENTATION_STATUS.md)
