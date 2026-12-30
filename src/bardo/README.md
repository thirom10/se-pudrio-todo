# Todos contra todos

De dos a ocho en el mismo lugar, todos contra todos, y gana el que queda en pie. Se juega
[online](#online), cada uno en su compu, o contra la CPU para practicar. Entra por **¿A qué jugamos?** o con
`?juego=bardo`.

De a varios en la misma compu va con la pantalla dividida: [`src/local`](../local/README.md).

| Carpeta | Qué tiene |
|---|---|
| `motor/` | La pelea. TypeScript puro, a 60 ticks por segundo y con azar por semilla: los mismos botones dan la misma pelea |
| `escena/` | El dibujo 3D: los peleadores, la cámara, la gente que mira y los efectos |
| `ui/` | La entrada, la sala, el tablero y la tabla del final |
| `online/` | La sala, y qué hay que saber de una pelea para jugarla entre varias compus |

`estado.ts` es lo que comparten, `useLoop.ts` el reloj y `controles.ts` las teclas y los botones.

## Por qué es un juego aparte

El motor de las peleas (`src/engine`) resuelve siempre de a dos: uno enfrente del otro, sobre una línea. Acá hay
varios, y cada uno camina para donde quiere. En vez de tocarlo, `motor/pelea.ts` lo **usa**: cada peleador es un
`Fighter` de siempre, con los golpes y los números de su ficha, y por cada par que se cruza se le pregunta a ese
motor qué pasó. Así un personaje nuevo pelea acá solo, y las peleas clásicas, 3D y por equipos no se enteran.

| Archivo de `motor/` | Qué resuelve |
|---|---|
| `mover.ts` | de los botones a lo que entiende el motor de siempre |
| `sentidos.ts` | para dónde mira y a quién le apunta |
| `agarres.ts` | agarrar, arrastrar, el rodillazo, tirar y zafar |
| `golpes.ts` | sacarle vida a alguien: la zona roja, qué remata y quién lo hizo |
| `cosas.ts` | lo que se levanta, se usa para pegar y se tira, las manchas y los muebles que se rompen |
| `peligros.ts` | el cambio de lugar a mitad de la pelea y lo que cae desde ahí |
| `cpu.ts` | cómo pelea la CPU |
| `copiar.ts` | copiar una pelea, mandarla por texto y sacarle la huella |

Los números para ajustar cómo se siente están en `motor/constantes.ts`.

## Reglas

- **Apuntar**: cada uno le apunta solo al que tiene cerca y para donde aprieta. Con Q se elige a mano y queda
  fijo hasta que se aleje, caiga o se vuelva a apretar.
- **Nadie queda encerrado**: a los 6 golpes seguidos, sean de quien sean, cae al piso; y al levantarse no le
  pueden pegar por un ratito, salvo que ataque.
- **Agarres**: se zafa apretando agarrar enseguida o apretando de todo. Contra una pared o un mueble, el
  lanzamiento saca el triple; si hay alguien en el camino, se lo lleva puesto.
- **Zona roja**: con un cuarto de la vida o menos, los golpes suaves no bajan a nadie. Lo baja un golpe fuerte,
  un especial, la furia, un objeto o que lo estampen contra algo, y duele más. Si lo dejan en paz tres segundos
  se repone de a poco, pero cada golpe deja una parte que no vuelve.
- **Contragolpe**: cubrirse justo antes de que llegue el golpe (`VENTANA_DE_CONTRA`) lo devuelve y deja grogui
  al otro; si tenía algo en la mano, se lo saca. Soltar y volver a cubrirse enseguida no cuenta.
- **Cosas en la mano**: los puños pegan con eso, más fuerte y más lejos, hasta que se rompe
  (`AGUANTE_DE_COSA`). Con agarrar se tira. Cuando queda poco en el piso, cae algo nuevo.
- **La gente**: en la escuela y la plaza el borde es la ronda de gente. Al que cae ahí lo tienen un segundo,
  servido, y lo devuelven de un empujón; tironeando se suelta antes. Y contra el borde, con agarrar, te alcanzan
  algo para pegar.
- **El lugar cambia** cuando entre todos ya perdieron casi la mitad de la vida, o al minuto: en la oficina se
  viene el techo abajo y se rompen los muebles, en la escuela vuelan los bancos y en la plaza arranca la
  pirotecnia. Desde ahí caen cosas hasta el final, cada vez más seguido, siempre con el círculo marcado antes.
- **¡Se pudrió!**: con la barra llena, 8 segundos pegando más y aguantando más, y el grito empuja a los de al
  lado. Reemplaza al X-ray, que frenaría la pelea de todos.
- **Tiempo**: se elige en el menú y en la sala: 1, 2, 3 o 5 minutos, y gana el que quedó más entero; o sin
  límite, hasta que quede uno.

Los golpes fuertes dejan a los dos clavados un instante (`pesoDe`, en `escena/visto.ts`). Es solo del dibujo: la
pelea no se frena, porque online frenaría la de todos.

## Online

Funciona como las carreras: nadie espera a nadie, lo propio responde al instante y el que armó la sala confirma
cada tick con los botones de todos. Está explicado en
[`carreras/online/README.md`](../carreras/online/README.md) y lo que comparten, en `src/online/enVivo`. Acá se
suma una cosa: cada paquete lleva también lo que el jefe ya sabe de los demás aunque todavía no esté confirmado,
así los golpes se ven antes y se corrige menos.

A quien se le corta o se va lo maneja la CPU, y si vuelve sigue donde está. Si se va el jefe, cada uno la
termina contra la CPU. El que llega tarde espera la próxima.

## Sumar cosas

- **Un personaje o un escenario** no necesitan nada: salen de sus fichas. En un escenario al aire libre, para
  que haya gente mirando, decí de qué lados en `LADOS` (`escena/ronda.ts`).
- **Un cartel** de la gente: una entrada en `escena/carteles.ts` y su nombre en `PARA_LLEVAR`.
- **Algo que cambie en la pelea**: si es una lista o un objeto nuevo en el estado, hay que copiarlo en
  `motor/copiar.ts`; la prueba avisa. Y nada de `Math.random`, relojes ni `Math.sin` en `motor/`: lo cuida
  `online/pureza.test.ts`.
