# Varios en la misma compu

De dos a cuatro con la pantalla dividida, en las carreras, los tanques y el todos contra todos. Cómo se juega está en el
[README principal](../../README.md#varios-en-esta-compu). Las peleas y los mini juegos usan una sola pantalla y no pasan
por acá.

| Archivo | Qué tiene |
|---|---|
| `controles.ts` | Qué es un control (una mitad del teclado, un joystick o un celular), de dónde sale lo que aprieta cada uno y quién se quedó sin el suyo |
| `estado.ts` | Quiénes juegan, con qué y con qué personaje. Es el mismo para los tres juegos |
| `Armado.tsx`, `entradas.ts` | La hoja donde cada uno entra apretando en su control, y el que toma el lugar de otro |
| `division.ts` | Cómo se reparte la pantalla y cuánto se le saca a la imagen si la compu no llega |
| `Pantalla.tsx`, `dibujar.ts` | Dibujan la escena una vez por jugador |
| `porVista.ts`, `vista.ts` | Lo que cambia según quién mira, en la escena y en el tablero |
| `Recuadros.tsx`, `EnLaPausa.tsx` | El tablero de cada uno en su parte, y la pausa |

- **Una sola escena**: hay un `Canvas` y tantas cámaras como jugadores. `usePorVista` corre antes de dibujar cada parte,
  para lo que no puede ser igual en todas (la mira, el sol, las paredes que se cortan). Con uno solo es un `useFrame`.
- **El teclado** es entero del que está solo con él; si son dos, cada uno tiene su mitad. Una prueba avisa si una tecla
  quedó de los dos.
- **El que se queda sin control** sigue en la partida y lo maneja la CPU: su fuente es `null`.
- **El tablero** mide con `cqw` y `cqh`, así entra en su parte. Con una sola pantalla son los `vw` y `vh` de siempre.
- **Online no cambia nada**: ahí hay una sola vista, la de esta compu.

## Sumarlo a un juego

1. En su estado, `vistas` con una entrada por jugador, y una función que arranque con los de `useLocal`.
2. En sus controles, un mapa de teclas para cada mitad y un `leerTodos(fuentes)`.
3. En el loop, `fuentes(cuantos)`, `crearReemplazo()` y `hayQuePausar()`; al que da `null`, la CPU.
4. La cámara con `useCamaraDe(vista, …)`, la escena adentro de `<Pantalla>` y el tablero adentro de `<Recuadros>`.
5. En el menú, `<Armado>`, y en la pausa, `<EnLaPausa>`.
