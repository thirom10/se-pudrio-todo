# Jugar online

Uno crea una sala, le pasa el link al otro y pelean cada uno en su compu.

```
 J1 ──────────────── botones ───────────────▶ J2      directo entre navegadores (WebRTC)
    ◀─────────────── botones ────────────────
      ╲                                    ╱
       ╲── "¿estás?" ── servidor de salas ╱           solo para encontrarse
```

- **El juego** está en GitHub Pages, como siempre.
- **El servidor de salas** ([`servidor/`](../servidor/README.md)) está en el VPS y solo los presenta.
- **La pelea** va directo de un navegador al otro. Si alguna red no deja, pasa por el TURN de Cloudflare.

## Por qué no se siente el lag

El motor es determinístico: con los mismos botones da siempre lo mismo. Entonces no se mandan posiciones ni
vidas, solo botones (13 bits por tick), y cada compu calcula la pelea entera.

Esperar los botones del rival en cada tick haría el juego pesado, así que se usa **rollback**
([`sesion.ts`](../src/online/sesion.ts)):

1. Tus botones salen 3 ticks después (50 ms). Le da tiempo a llegar a la mayoría de los del rival.
2. Si los del rival no llegaron, se supone que sigue apretando lo mismo.
3. Cuando llegan y eran otros, se vuelve a ese tick y se rehace hasta el presente, sin que se vea.
4. Si pasan 8 ticks sin noticias, se lo espera ("Esperando a tu rival…").

Los sonidos y las chispas de lo que se rehace no se repiten. Y el que va adelantado afloja un 4% hasta que
los dos van parejos.

## Quién decide qué

J1 es el que creó la sala. Cada uno mueve su lado del selector; **el mapa, la modalidad (clásica o 3D), los rounds y el tiempo los elige J1** y J2 los va viendo.
Todo eso viaja también con la orden de empezar (`pelea`), así que las dos compus arman la misma aunque se haya
perdido un cambio. El servidor de salas no se entera.
La entrada se saltea para los dos cuando la saltea uno. Al final votan: revancha si los dos quieren; si
alguno prefiere cambiar de personaje, vuelven los dos al selector. No hay pausa: Esc abre un menú, pero la
pelea sigue.

La pelea 3D usa el mismo rollback: los pasos al costado son dos botones más (`sideIn` y `sideOut`) y los
muebles con los que se choca salen de la ficha del escenario, que las dos compus ya tienen. Lo que se rompe va en
el estado de la pelea: si al rehacer un tick resulta que algo no se había roto, vuelve a su lugar. El servidor de salas
no se entera.

## Por equipos

De dos a seis en una sala, con uno peleando por lado y los demás esperando el relevo.

```
 J2 ─╮        ╭─ J4      todos conectados con el que armó la sala (el jefe), que reparte
 J3 ─┼─ jefe ─┼─ J5
     ╰────────╯
```

- **Los botones pasan por el jefe**, que los reenvía apenas llegan. Entre dos invitados el lag es la suma de
  los dos caminos; conviene que arme la sala el que tenga mejor conexión. Si se va, la sala se cierra.
- **El rollback es el mismo**, con una diferencia: solo importan los botones de los dos que están peleando. A
  los que esperan no los espera nadie, y si se atrasan se ponen al día solos.
- **El relevo es un botón más** (`tag`), así que cae en el mismo tick en todas las compus.
- **Los rounds** los corta el motor en el mismo tick para todos. Al empezar uno, el que maneja cada lado vuelve a
  ser el primero del equipo que siga en la pelea.
- **Si alguien se va**, el jefe decide para dentro de unos ticks desde cuándo no juega más y se lo manda a
  todos. En ese tick su personaje queda afuera en todas las pantallas y entra un compañero. Si a uno se le
  corta, se lo espera, y el jefe puede seguir sin él.
- **La sala la lleva el jefe**: quiénes están, en qué equipo, qué eligieron y qué votaron. Los demás le piden
  cambios y él les manda cómo quedó. Para la revancha tienen que querer todos.
- **El servidor de salas** tiene que saber de grupos. Con uno viejo, la sala por equipos avisa que hay que
  actualizarlo y la pelea de a dos anda igual.

## Carreras, todos contra todos y tanques

No usan este rollback: con seis u ocho, esperar al más lento frenaría a todos. Cada uno juega sin esperar y el
que armó la sala confirma. Está en `src/online/enVivo` y lo explica
[`src/carreras/online/README.md`](../src/carreras/online/README.md).

## Mini juegos

El juego corre en una sola compu, la que armó la sala: los celulares y las otras compus le mandan los botones, directo
o, si no se puede, por el servidor de salas, y ella les manda a las otras compus cómo va todo. Está en
[`src/minis/README.md`](../src/minis/README.md#online).

## Qué hay en cada archivo

| Archivo (`src/online/`) | Qué hace |
|---|---|
| `entradas.ts`, `paquete.ts` | los botones en bits y el paquete que viaja |
| `cuadro.ts` | un tick de la pelea y su huella |
| `sesion.ts` | rollback |
| `duelo.ts` | una pelea de un lado: sesión, paquetes y ritmo |
| `redSimulada.ts` | internet de mentira, para las pruebas y "Probar el lag" |
| `conexion.ts`, `sala.ts` | WebRTC y el servidor de salas |
| `mensajes.ts`, `useOnline.ts` | lo que se dicen y el estado de la sala |
| `registro.ts` | guardar y repetir una pelea |
| `grupo.ts` | varias compus conectadas con el jefe; no sabe de peleas, sirve para otros juegos |
| `equipos.ts` | quién maneja a quién por equipos, y repetir una de esas peleas |
| `dueloDeGrupo.ts`, `paqueteDeGrupo.ts` | `duelo.ts` y `paquete.ts`, para más de dos |
| `mensajesDeGrupo.ts`, `useEquipos.ts` | `mensajes.ts` y `useOnline.ts`, para la sala por equipos |
| `enVivo/` | partidas de muchos sin espera, para las carreras y el todos contra todos |
| `testing/red.ts` | varias compus enteras con internet malo contra el servidor de verdad |
| `testing/navegadores.ts` | navegadores de mentira, para probar contra el servidor de salas de verdad |
| `config.ts` | dirección del servidor y versión |

En `src/ui/`: `PantallaOnline.tsx` (menú y avisos) y `usePeleaOnline.ts` (el loop). Por equipos:
`SalaDeEquipos.tsx`, `HudEquipos.tsx` y `usePeleaEquipos.ts`.

## Mantenerlo

**Personajes, mapas, golpes y balance no necesitan nada especial.** Lo único que hay que respetar es que lo
que decide la pelea (`src/engine/`, las fichas y `ui/partida.ts`) dé lo mismo en las dos compus:

- nada de `Math.random`, relojes ni `Math.sin`, `Math.pow` y parecidas, que cada navegador redondea distinto;
- nada que dependa de la pantalla, el volumen o las opciones de uno.

Lo cuidan dos pruebas que corren en cada PR: `pureza.test.ts` busca esas funciones y `duelo.test.ts` hace
pelear a todos los personajes en dos compus simuladas con mala conexión y compara tick por tick.
`dueloDeGrupo.test.ts` hace lo mismo con equipos de todos los tamaños, y `salaDeEquipos.test.ts` prueba la
sala entera con varios clientes contra el servidor real.

**Versiones.** Los dos tienen que tener el mismo commit publicado. Si no, avisa que recarguen; después de un
deploy, GitHub Pages puede tardar unos 10 minutos en dejar de mostrar la versión anterior.

**Si aparece "Se desfasaron las pantallas"**, es un error del juego: las dos compus comparan una huella del
estado cada segundo y les dio distinto. El botón guarda un `.json` con los botones de los dos. Con
`reproducir` (en `registro.ts`) se rehace la pelea; si las huellas dan distinto en dos navegadores, el
problema está en lo que se tocó último del motor.

**Trampas y privacidad.** Es para jugar entre amigos: como cada compu calcula la pelea y se hablan directo,
no sirve para un ranking, y los dos navegadores conocen la IP del otro.
