# El celular de joystick

«Conectar un celular» (en los menús y en la pausa) muestra un QR, y el que lo escanea es un joystick más en las peleas,
el todos contra todos, las carreras y los tanques.

La sala, la conexión y la página del celular son las de los [mini juegos](../minis/README.md). Acá está el lado de la
pantalla:

| Archivo | Qué tiene |
|---|---|
| `estado.ts` | Quiénes están, y cada uno como un `EstadoMando` más en `mandosConectados` (`src/ui/mandos.ts`) |
| `pads.ts` | Qué botones muestra el celular en cada momento, con el número que tienen en un joystick estándar |
| `PanelDeCelulares.tsx` | La hoja del QR, el renglón de los menús y el botón de la pausa |

Los juegos no saben que es un celular: leen `mandosConectados()`, como siempre. `EstadoMando.celular` dice cómo se
llama cada botón en su pantalla, para las ayudas y los carteles.

- **Lo que viaja** es `src/minis/pad.ts`: dos palancas y dieciséis botones en 17 bytes. Un toque corto se ve
  apretado al menos 50 ms, aunque haya empezado y terminado entre dos cuadros.
- **El que se corta conserva su lugar** 45 segundos, y no se lo saca en plena partida: si no, J2 pasaría a ser J1.
- **El orden es el de llegada**, después de los joysticks enchufados. Eso decide quién es J1 y quién J2 en las peleas.
  En [Varios en esta compu](../local/README.md) cada uno entra apretando Elegir, y el celular le dice qué jugador es.

## Para un juego nuevo

Si lee `mandosConectados()` y usa `ponerEnCurso`, ya anda con el celular. Falta decir qué botones se muestran: una
entrada en `PADS`, con el mismo `id` que en `src/juegos/registro.ts`.
