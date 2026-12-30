# Tanques

De dos a ocho tanques en un laberinto donde las balas rebotan, con cada personaje arriba del suyo y la cámara
atrás. Gana la ronda el último que queda, y la partida, el primero que llega a la meta. Se juega
[online](#online), cada uno en su compu, o contra la CPU. Entra por **¿A qué jugamos?** o con `?juego=tanques`.

De a varios en la misma compu va con la pantalla dividida: [`src/local`](../local/README.md).

| Carpeta | Qué tiene |
|---|---|
| `motor/` | La partida. TypeScript puro, a 60 ticks por segundo y con azar por semilla: los mismos botones dan la misma partida |
| `escena/` | El dibujo 3D: el laberinto, los tanques con sus personajes, la cámara y los efectos |
| `ui/` | La entrada, la sala, el tablero, el radar y la tabla del final |
| `online/` | La sala, y qué hay que saber de una partida para jugarla entre varias compus |

`estado.ts` es lo que comparten, `useLoop.ts` el reloj, `controles.ts` las teclas y los botones, `raton.ts` el mouse y
`mirada.ts` para dónde mira la cámara.

| Archivo de `motor/` | Qué resuelve |
|---|---|
| `laberinto.ts` | arma uno por ronda, más grande cuantos más juegan, casi sin callejones, y reparte las salidas |
| `choques.ts` | el tanque contra las paredes, los rebotes y los rayos |
| `poderes.ts` | qué hace cada tiro, las minas y las cajas |
| `cpu.ts` | cómo maneja la CPU |
| `radar.ts` | qué se sabe de los demás y qué tiro viene para acá |
| `copiar.ts` | copiar una partida, mandarla por texto y sacarle la huella |

Los números para ajustar cómo se siente están en `motor/constantes.ts`. Salen del juego de
tanques visto de arriba, agrandado para que entre una persona parada. Los pasillos son bastante más anchos que allá
(`CELDA`), con menos celdas y todo un poco más rápido, así una ronda dura lo mismo.

## Apuntar

El tanque va para un lado (`rumbo`) y el cañón para otro (`torreta`). Lo que uno mueve es la cámara, y la torreta va
atrás a `TORRETA` radianes por segundo. `mirada.ts` tiene los dos modos:

- **Atada**: mientras nadie toca el mouse ni el stick derecho, la cámara va atrás del tanque y el cañón al frente.
- **Suelta**: al mover el mouse queda fija al laberinto, gire como gire el tanque. Con R (o R3) vuelve a atarse, y
  también al empezar cada ronda.

El navegador da el mouse recién después de un clic, y Esc siempre lo suelta sin avisarle a la página: por eso perderlo en
plena partida abre la pausa (`raton.ts`). Online viaja solo la dirección, en pasos de menos de un grado, adentro de los
mismos 16 bits de los botones (`bits.ts`).

En reversa se dobla como en un auto. Lo da vuelta `controles.ts`, no el motor: la CPU sigue pidiendo para dónde girar.

## Reglas

- **Balas**: hasta cinco por tanque, duran cinco segundos y también bajan al que las tiró.
- **Poderes**: salen al azar en cajas, se lleva uno solo y se pierde si no se usa en veinte segundos. El láser
  rebota ocho veces, el misil busca al más cercano (y puede volver), la ametralladora se mantiene apretada, la
  granada estalla al apretar de nuevo y las minas se arman al ratito.
- **Queda uno**: se esperan tres segundos. Si lo agarra algo que quedó dando vueltas, esa ronda no la gana nadie.
- **Sin escondite**: al minuto el radar muestra a todos, y a los cuatro la ronda se corta sin ganador.

## Ver el laberinto desde adentro

Con la cámara atrás se pierde lo que se veía desde arriba. Lo que lo compensa:

- **La cámara** (`escena/camara.ts`) se acerca todo lo que haga falta para no meterse en una pared, y cuanto más
  cerca, más mira por encima del que maneja. Nunca pasa el alto de las paredes. `camara.test.ts` prueba miles de
  lugares y ángulos.
- **Cada ronda arranca de arriba** y la cámara baja al tanque durante la cuenta.
- **Cuatro zonas de color** (`ZONAS`, en `escena/laberinto3d.ts`), con algo gigante en cada esquina que se ve por
  arriba de las paredes. Son los mismos colores del radar.
- **El radar** gira con uno: arriba es adelante. No es un mapa con todos marcados: sale solo el que se ve, el que
  está a menos de trece metros o el que acaba de disparar.
- **La mira de puntos** muestra el primer rebote, y **la flecha roja**, por dónde viene un tiro que va a pegar.

## Online

Funciona como las carreras y el todos contra todos: nadie espera a nadie y el que armó la sala confirma cada tick
con los botones de todos. Está explicado en [`carreras/online/README.md`](../carreras/online/README.md) y lo que
comparten, en `src/online/enVivo`. El servidor de salas es el mismo y no cambia: `tanques` es un nombre más.

A quien se le corta o se va lo maneja la CPU, y si vuelve sigue donde está. Si se va el jefe, cada uno la termina
contra la CPU. El que llega tarde espera la próxima.

## Sumar cosas

- **Un personaje** no necesita nada: sale de su ficha.
- **Un poder**: una entrada en `PODERES` (`motor/poderes.ts`), qué hace en `disparar` y cómo se ve en
  `escena/Cosas.tsx`.
- **Algo que cambie en la partida**: si es una lista o un objeto nuevo en el estado, hay que copiarlo en
  `motor/copiar.ts`. Y nada de `Math.random`, relojes ni `Math.sin` en `motor/`: lo cuida
  `online/pureza.test.ts`.
