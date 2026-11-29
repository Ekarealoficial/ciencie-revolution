# Cuenca Vóxel

Sandbox isométrico de pixel art para editar terreno, experimentar con agua y lava, y observar tres tipos de criaturas. El mapa inicial mide 24 × 24 casillas y tiene una presa de ladrillo que puedes abrir para dejar correr el agua desde el embalse.

## Jugar

Clona o descarga el repositorio y abre `index.html` en un navegador moderno. El juego usa HTML, CSS, JavaScript y Canvas 2D. Todos los archivos funcionan en local sin dependencias.

| Acción | Control |
| --- | --- |
| Editar una casilla | Pulsa o toca una cara con la herramienta activa |
| Borrar un bloque, un líquido o una criatura | Clic derecho, o selecciona **Borrar** y luego apunta al objetivo |
| Mover la cámara | Arrastra el mapa |
| Acercar y alejar | Rueda del ratón o botones de zoom |
| Editar con teclado | Enfoca el mapa, usa las flechas para elegir una columna y pulsa **Enter** |
| Seleccionar material | **1–8** |
| Seleccionar criatura | **Q**, **W** o **E** |
| Alternar Borrar, Fuente continua o Pausa | **B**, **F** o **P** |

## Inventario y simulación

- **Sólidos:** pasto, tierra, piedra, arena, madera y ladrillo. Puedes apilar bloques o añadirlos en las caras laterales visibles. La roca base de la isla es permanente.
- **Agua y lava:** cada casilla admite hasta 16 unidades de líquido. Un vertido usa una carga finita. Con **Fuente continua** activada, el líquido se repone en el punto donde lo colocaste hasta que lo borres. Al abrir un camino, los líquidos caen y se reparten. El agua también puede subir por un conducto lleno debido a la diferencia de nivel. La lava avanza más despacio y se convierte en obsidiana cuando entra en contacto con el agua.
- **Oveja:** camina por pendientes de un bloque, evita la lava y el agua profunda y convierte el pasto en tierra al comer.
- **Libélula:** revolotea a poca altura y se acerca al agua cercana.
- **Dragón:** vuela más alto en círculos amplios y ajusta su altura al terreno.

Puedes pausar el tiempo y seguir editando. El mundo es de sesión: **Reiniciar** o recargar la página restaura el mapa inicial.

## Código

- `world.js` mantiene el terreno, simula los líquidos y actualiza las criaturas.
- `art.js` contiene los gráficos originales dibujados con Canvas 2D.
- `renderer.js` proyecta la cuadrícula isométrica, dibuja el mapa y detecta las caras seleccionadas.
- `game.js` conecta la simulación con el inventario, los controles y el ciclo de dibujo.

Para ejecutar las pruebas de simulación con Node.js 20 o posterior:

```sh
node --test tests/world.test.js
```
