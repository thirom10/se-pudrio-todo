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
vidas, solo botones (10 bits por tick), y cada compu calcula la pelea entera.

Esperar los botones del rival en cada tick haría el juego pesado, así que se usa **rollback**
([`sesion.ts`](../src/online/sesion.ts)):

1. Tus botones salen 3 ticks después (50 ms). Le da tiempo a llegar a la mayoría de los del rival.
2. Si los del rival no llegaron, se supone que sigue apretando lo mismo.
3. Cuando llegan y eran otros, se vuelve a ese tick y se rehace hasta el presente, sin que se vea.
4. Si pasan 8 ticks sin noticias, se lo espera ("Esperando a tu rival…").

Los sonidos y las chispas de lo que se rehace no se repiten. Y el que va adelantado afloja un 4% hasta que
los dos van parejos.

## Quién decide qué

J1 es el que creó la sala. Cada uno mueve su lado del selector; **el mapa lo elige J1** y J2 lo va viendo.
La entrada se saltea para los dos cuando la saltea uno. Al final votan: revancha si los dos quieren; si
alguno prefiere cambiar de personaje, vuelven los dos al selector. No hay pausa: Esc abre un menú, pero la
pelea sigue.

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
| `config.ts` | dirección del servidor y versión |

En `src/ui/`: `PantallaOnline.tsx` (menú y avisos) y `usePeleaOnline.ts` (el loop).

## Mantenerlo

**Personajes, mapas, golpes y balance no necesitan nada especial.** Lo único que hay que respetar es que lo
que decide la pelea (`src/engine/`, las fichas y `ui/partida.ts`) dé lo mismo en las dos compus:

- nada de `Math.random`, relojes ni `Math.sin`, `Math.pow` y parecidas, que cada navegador redondea distinto;
- nada que dependa de la pantalla, el volumen o las opciones de uno.

Lo cuidan dos pruebas que corren en cada PR: `pureza.test.ts` busca esas funciones y `duelo.test.ts` hace
pelear a todos los personajes en dos compus simuladas con mala conexión y compara tick por tick.

**Versiones.** Los dos tienen que tener el mismo commit publicado. Si no, avisa que recarguen; después de un
deploy, GitHub Pages puede tardar unos 10 minutos en dejar de mostrar la versión anterior.

**Si aparece "Se desfasaron las pantallas"**, es un error del juego: las dos compus comparan una huella del
estado cada segundo y les dio distinto. El botón guarda un `.json` con los botones de los dos. Con
`reproducir` (en `registro.ts`) se rehace la pelea; si las huellas dan distinto en dos navegadores, el
problema está en lo que se tocó último del motor.

**Trampas y privacidad.** Es para jugar entre amigos: como cada compu calcula la pelea y se hablan directo,
no sirve para un ranking, y los dos navegadores conocen la IP del otro.
