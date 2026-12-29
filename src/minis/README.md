# Mini juegos

De dos a ocho en una sola pantalla (la compu o la tele), y cada uno juega con su celular. Entra por **¿A qué
jugamos?** o con `?juego=minis`: aparece un QR, los celulares lo escanean y se abre la misma web como joystick,
sin instalar nada. El primero que entra maneja el menú desde su celular; también se puede desde la compu.

**Sin celulares se puede jugar igual**: con Empezar entra uno con el teclado (WASD o flechas, Espacio y K) contra la
CPU. Con celulares, la fila Teclado suma a uno en la compu. Lo único que pide celulares sí o sí es el dibujo.

**El que abre la web en un celular** (`src/telefono.ts`) no ve el juego entero, que ahí va lento y pide teclado: ve
la misma página del joystick, para escanear el QR desde ahí (en Chrome de Android) o escribir el código. Con
`?completo` se abre todo igual, y arranca sin efectos.

| Mini juego | De qué va | Botones |
|---|---|---|
| Sumo de escritorio | tirar a todos de una mesa que se achica | palanca, embestir |
| El bug caliente | pasárselo a otro antes de que explote; de a seis o más, hay dos | palanca, pique |
| Viene el jefe | llegar a la puerta sin que te vea moverte | palanca, correr |
| El piso se cae | las baldosas se gastan al pisarlas | palanca, saltar |
| Fútbol de oficina | dos equipos, a tres goles o 90 segundos | palanca, patear |
| Uno contra todos | uno tira trampas y el resto aguanta 45 segundos | palanca, saltar (o tirar y cable) |
| Duelo de reflejos | el último en tocar cuando dice ¡YA! queda afuera | un botón |
| Dibujá y adiviná | uno dibuja en su celular y los demás escriben qué es | el dedo |

Se juegan 3, 5 u 8 rondas, mezclados o siempre el mismo, y se completa con la CPU si faltan (menos el dibujo).
En cada ronda se suma un punto por cada uno que quedó atrás, y uno más el que gana.

## Probarlo en casa

```bash
npm run celulares
```

Prende el juego y el servidor de salas en la red de casa y dice qué dirección abrir en la compu. Los celulares
tienen que estar en el mismo wifi. Sin celulares a mano, el link del QR se puede abrir en otra ventana: la
palanca anda con las flechas o WASD, y los botones con Espacio y K.

## Qué hay

| Carpeta | Qué tiene |
|---|---|
| `juegos/` | Uno por carpeta: `motor.ts`, las reglas, y `Escena.tsx`, el dibujo. Se listan en `registro.ts` |
| `motor/` | Lo que comparten las reglas. TypeScript puro, a 60 ticks por segundo |
| `escena/` | La cámara, la gente, los efectos y la sala |
| `conexion/` | La pantalla (`mesa.ts`), el celular (`celular.ts`) y lo que se dicen (`mensajes.ts`) |
| `celular/` | La página del joystick y el lector de QR. No baja three.js ni los demás juegos |
| `ui/` | La sala con el QR, el tablero, los puntos y el podio |

`estado.ts` lleva la reunión (quiénes están, a qué se juega, cómo van) y `vistas.ts` dice qué muestra el celular
de cada uno. El celular no sabe nada de ningún juego: dibuja lo que le mandan.

## La conexión

```
 celular 1 ─╮
 celular 2 ─┼── palanca y botones ──▶ pantalla      directo (WebRTC); el juego corre solo en la pantalla
 celular 8 ─╯
```

- **Para encontrarse** se usa el [servidor de salas](../../servidor/README.md) como está, con una sala de grupo.
- **Entran ocho aunque el grupo sea de ocho y la pantalla ocupe uno**: apenas un celular habla directo con la
  pantalla, deja su lugar en el servidor. Si entran varios juntos, el que no encuentra lugar reintenta solo.
- **Si se le apaga la pantalla o cambia de app**, se le sueltan los botones, y al volver entra de nuevo con el
  mismo `id`: la pantalla lo reconoce y sigue donde estaba. No sirve de nada salvar la conexión vieja, porque el
  navegador congela la página.
- **Si no puede hablar directo** (datos móviles, un wifi de invitados), a los seis segundos lo suyo empieza a pasar
  por el servidor de salas (`porServidor.ts`), sin TURN. Se juega igual, con un poco más de demora, que en los
  reflejos se nota. Esos sí ocupan un lugar en el servidor, así que por ese camino entran hasta siete.
- **Los toques van contados**: si un paquete se pierde, el siguiente trae el total y no se pierde ninguno.
- El que llega con un mini juego empezado entra en el próximo.

## Sumar uno

1. En `juegos/<id>/motor.ts`, un `Mini` (`motor/tipos.ts`): `crear`, `avanzar`, los botones que usa y
   `pilotear`, que es la CPU. Tiene que terminar solo, aunque nadie toque nada.
2. En `juegos/<id>/Escena.tsx`, el dibujo. `Gente` pone a los personajes con su nombre: solo hay que decirle dónde
   está cada uno y en qué pose.
3. Anotarlo en `juegos/registro.ts` y en `ESCENAS` (`escena/Escena.tsx`).

`juegos/juegos.test.ts` lo prueba solo con 2, 3, 5 y 8 jugadores, y `reunion.test.tsx` juega una reunión entera con
ocho celulares simulados contra el servidor de verdad.
