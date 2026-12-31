# Mini juegos

De dos a ocho en una sola pantalla (la compu o la tele), y cada uno juega con su celular; o [online](#online), cada
uno en su casa. Entra por **¿A qué
jugamos?** o con `?juego=minis`: aparece un QR, los celulares lo escanean y se abre la misma web como joystick,
sin instalar nada. El primero que entra maneja el menú desde su celular; también se puede desde la compu.

**Sin celulares se puede jugar igual**: con Empezar entra uno con el teclado (WASD o flechas, Espacio y K) contra la
CPU. Con celulares, la fila Teclado suma a uno en la compu. Los únicos que piden celulares sí o sí son el dibujo (dos) y
el impostor (tres).

**El que abre la web en un celular** (`src/telefono.ts`) no ve el juego entero, que ahí va lento y pide teclado: ve
la misma página del joystick, para escanear el QR desde ahí (en Chrome de Android) o escribir el código. Con
`?completo` se abre todo igual, y arranca sin efectos.

| Mini juego | De qué va | Botones |
|---|---|---|
| Sumo de escritorio | tirar a todos de una mesa que se achica | palanca, embestir, aguantar |
| El bug caliente | pasárselo a otro antes de que explote; de a seis o más, hay dos | palanca, pique, empujar |
| Viene el jefe | llegar a la puerta sin que te vea moverte; a veces amaga | palanca, correr, empujar |
| El piso se cae | las baldosas se gastan al pisarlas | palanca, saltar, empujar |
| Fútbol de oficina | dos equipos, a tres goles o 90 segundos | palanca, patear (la pelota o al rival), correr |
| Uno contra todos | uno tira trampas y el resto aguanta 45 segundos | palanca, saltar, correr (o tirar y cable) |
| Duelo de reflejos | el último en tocar cuando dice ¡YA! queda afuera | un botón |
| Dibujá y adiviná | uno dibuja en su celular y los demás escriben qué es | el dedo |
| Llevá el café | dos tazas hasta la reunión sin volcarlas | **inclinar** el celular, caminar, apurarse |
| Sacudí la lata | agitarla y pasarla antes de que explote | **agitar** el celular, pasar |
| Lanzamiento de teclado | tres tiros, vale el mejor | **el gesto de tirar**, con el dedo apoyado |
| Buscá el color | encontrar en casa algo del color que se pide | **la cámara** |
| Carrera de sillas | dos vueltas a la oficina en silla | **inclinar** para doblar, acelerar, frenar |
| El impostor | todos saben la palabra menos uno; se habla y se vota | el celular, y la voz |

**Antes de empezar salen todos** (`ui/ElegirJuegos.tsx`, y `celular/Juegos.tsx` en el celular que maneja el menú):
cada uno se saca o se deja, y se elige cuántas rondas va (hasta 9). Vienen todos con una; también hay Todos, Ninguno y
5 al azar. Los que piden más celulares de los que hay dicen cuántos faltan y no se juegan. Salen mezclados, sin repetir
el mismo dos veces seguidas si se puede (`seleccion.ts`). Los juegos se leen de `juegos/registro.ts`: el que se sume ahí
aparece solo.

Se completa con la CPU si faltan (menos el dibujo y el impostor). En cada ronda se suma un punto por cada uno que quedó
atrás, y uno más el que gana. La última vale doble, y cuando quedan tres el que va último elige cuál de esas es.

- **La sala** ya se juega: con "Caminar por la sala", cada uno se mueve, salta y empuja mientras espera.
- **La cinemática** de cada mini juego recorre el mapa, muestra la cara de cada uno y cuenta las reglas, escritas y
  habladas. La voz es la del navegador (`speechSynthesis`), sin ningún servicio; si no tiene, quedan los subtítulos.
  Se corta cuando todos tocan ¡Listo! o con Empezar ya, y la segunda vez que sale el mismo juego es corta.
- **Correr, empujar y aguantar gastan aire**: la barra está en el celular y abajo de cada nombre.
- **El que queda afuera sigue jugando**: apunta y les tira bollos de papel a los demás (en el sumo, el bug, el piso y
  las trampas), o engaña una vez con un cartel de mentira en los reflejos.
- **Caen cosas para agarrar** en el sumo, el bug y el piso: café, matafuegos y cinta.
- **El podio, al final de todo**: los tres primeros en sus tarimas y los demás en el piso, con los puntos de toda la
  reunión. Hay 35 segundos para hacer lío hasta que se saca la foto, que queda con la tabla.
- **En el podio y en la sala** se agarra y se lanza a otro o lo que haya en el piso (sillas, cajas, una maceta, una
  pelota). El agarrado zafa tocando rápido. En el celular hay un botón por emote, distintos para cada personaje
  (`emotes.ts`); en la compu son los números, y L empuja.

## Probarlo en casa

```bash
npm run celulares
```

Prende el juego y el servidor de salas en la red de casa y dice qué dirección abrir en la compu. Los celulares
tienen que estar en el mismo wifi. Sin celulares a mano, el link del QR se puede abrir en otra ventana: la
palanca anda con las flechas o WASD, y los botones con Espacio y K.

Los que se manejan **moviendo el celular o con la cámara** necesitan https, que es lo que piden los navegadores:

```bash
npm run celulares:https
```

Es lo mismo con un certificado inventado (`servidor/certificado.ts`). La primera vez, la compu y cada celular avisan que
la conexión no es privada: hay que tocar Avanzado (o Mostrar detalles) y seguir. Publicado ya va con https y no avisa.

## Online

**Jugar online**, en la sala, da un link (`?juego=minis&sala=CÓDIGO`). El que lo abre en su compu ve todo en su pantalla,
y elige cómo juega:

- **Con el teclado**: juega él solo en esa compu. En el dibujo y el impostor, que si no piden un celular, ahí mismo
  dibuja con el mouse, escribe, ve su palabra y vota.
- **Con celulares**: esa compu solo muestra, y los de esa casa entran escaneando el QR que aparece ahí. Es lo que hace
  falta para jugar moviendo el celular o con la cámara.

Son hasta ocho jugadores entre todas las casas. El que armó la sala elige los juegos, arranca y pone la pausa; si se va,
se termina para todos. El que se corta vuelve solo a su lugar. En el impostor hay que hablar: hace falta una llamada
aparte.

Si en la compu que armó la sala hay más gente mirando, **Esta pantalla: la vemos varios** hace que ahí no aparezca ningún
secreto, y el del teclado no entra en esos dos juegos.

```
 celular ─────── palanca y botones ──────▶ ╭──────────────╮ ── lo que cambió ──▶ otra compu
 otra compu ──── palanca y botones ──────▶ │ la que armó  │ ── lo que cambió ──▶ otra compu
                                           │  corre todo  │
                                           ╰──────────────╯
```

- **El juego corre solo en la compu que armó la sala** (`estado.ts`), como siempre. Un mini juego nuevo anda online sin
  hacer nada más: su estado tiene que ser de números, textos, listas y objetos, nada de clases ni `Map`.
- **Treinta veces por segundo** les manda a las otras lo que cambió desde el último cuadro que cada una dijo que le llegó
  (`online/emisor.ts`, `online/cambios.ts`). Perder uno no importa. Son unos 200 kb/s por compu; si no hablan directo, va
  por el servidor de salas, siete veces por segundo.
- **Lo propio responde al instante** (`online/espejo.ts`): sobre lo último que llegó, cada compu vuelve a jugar lo que uno
  apretó y todavía no llegó allá, con el mismo motor. Lo que se supuso mal se corrige de a poco. Como todas van
  adelantadas justo lo que tarda en llegar un botón, en los reflejos nadie corre con ventaja.
- **Las pantallas y las escenas son las mismas** en todas: en una invitada, `online/invitado.ts` llena el mismo estado.
- **Las fotos** de la cámara van directo a cada pantalla, nunca por el servidor de salas, y también ahí se borran. La del
  podio la saca cada compu por su cuenta.

## Movimiento y cámara

- **El permiso se pide en la cinemática**, con un botón que explica para qué. Android presta el movimiento sin preguntar;
  el iPhone pregunta en cada visita. Al terminar el mini juego se apagan los dos.
- **El que no quiere o no puede juega igual**: con la palanca y los botones, o cazando los colores que van pasando.
  Así juegan también el teclado y la CPU.
- **Moviendo el celular viaja lo mismo que con el joystick** (`celular/Gesto.tsx`): inclinar es la palanca (en la carrera, el
  volante), un sacudón es
  un toque de A, y el gesto de tirar es un toque de B con la fuerza en `x`. El mini juego no se entera de la diferencia.
- **Con cuidado**: para tirar hay que tener el pulgar apoyado, si no el gesto no vale, y con un movimiento corto ya se
  llega a la fuerza máxima.
- **Lo que ve la cámara no sale del celular**: el color lo reconoce él (`juegos/color/colores.ts`). A la pantalla va una
  foto de 200 por 200, solo si hablan directo (por el servidor de salas no pasa nunca, `conexion/celular.ts`), se ve al
  final de la ronda y se borra. En la pantalla el pedido va en blanco y el lugar en gris, para que no valga apuntarle.

## Qué hay

| Carpeta | Qué tiene |
|---|---|
| `juegos/` | Uno por carpeta: `motor.ts`, las reglas, y `Escena.tsx`, el dibujo. Se listan en `registro.ts` |
| `motor/` | Lo que comparten las reglas, a 60 ticks por segundo y sin nada de pantalla. `bollos.ts` y `cosas.ts` envuelven a un mini juego y le suman lo suyo; `patio.ts` es la sala y el podio |
| `escena/` | La cámara, la gente, los efectos, la sala y el podio (`Patio.tsx`) y cómo festeja cada uno (`festejos.ts`) |
| `online/` | Las otras compus: lo que se les manda (`emisor.ts`) y cómo lo muestran (`espejo.ts`, `invitado.ts`) |
| `conexion/` | La pantalla (`mesa.ts`), el celular (`celular.ts`) y lo que se dicen (`mensajes.ts`) |
| `celular/` | La página del joystick y el lector de QR. No baja three.js ni los demás juegos. `PadEntero.tsx` es el joystick con todos los botones, para los [demás juegos](../celulares/README.md) |
| `ui/` | La sala con el QR, el tablero, los puntos y el podio |

`estado.ts` lleva la reunión (quiénes están, a qué se juega, cómo van), `guion.ts` arma la cinemática y `vistas.ts` dice qué muestra el celular
de cada uno. El celular no sabe nada de ningún juego: dibuja lo que le mandan.

La página del joystick se pone en **pantalla completa** con el primer toque adentro de la sala, y tiene un botón para
sacarla o volver a ponerla. En el iPhone una web no puede: ahí se usa Compartir, Agregar a inicio.

## La conexión

```
 celular 1 ─╮
 celular 2 ─┼── palanca y botones ──▶ pantalla      directo (WebRTC); el juego corre solo en la pantalla
 celular 8 ─╯
```

Las otras compus entran por el mismo camino que los celulares (ver [Online](#online)).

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
- **La sala es una sola para toda la página** (`compartida.ts`): los que ya estaban conectados como joystick de los demás
  juegos entran solos, y al salir de los mini juegos lo siguen siendo.

## Sumar uno

1. En `juegos/<id>/motor.ts`, un `Mini` (`motor/tipos.ts`): `crear`, `avanzar`, los botones que usa y
   `pilotear`, que es la CPU. Tiene que terminar solo, aunque nadie toque nada.
2. En `juegos/<id>/Escena.tsx`, el dibujo. `Gente` pone a los personajes con su nombre: solo hay que decirle dónde
   está cada uno y en qué pose.
3. Si usa el movimiento o la cámara, `sensor` en el `Mini`, y `gesto` en su mando si reemplaza a la palanca.
4. Si tiene cuerpos que quedan afuera, envolverlo con `conBollos` y, si suma, con `conCosas`; en la escena, `Extras`
   los dibuja.
5. Anotarlo en `juegos/registro.ts` y en `ESCENAS` (`escena/Escena.tsx`).

`juegos/juegos.test.ts` lo prueba solo con 2, 3, 5 y 8 jugadores, y `reunion.test.tsx` juega una reunión entera con
ocho celulares simulados contra el servidor de verdad.
