# Juegos

Lo primero que se ve es "¿A qué jugamos?" (`src/ui/MenuDeJuegos.tsx`), con los juegos de `registro.ts`.
Todos comparten los personajes, la radio, los volúmenes y los joysticks.

| Juego | Dónde está |
|---|---|
| Peleas | `src/ui`, `src/engine`, `src/scenes`, `src/stages` y `src/online` |
| Todos contra todos | `src/bardo` |
| Carreras | `src/carreras` |
| Tanques | `src/tanques` |
| Mini juegos | `src/minis` |

## Sumar uno

1. Una entrada en `JUEGOS` (`registro.ts`) y su `id` en `IdJuego`.
2. Su pantalla, en `PANTALLAS` de `src/ui/App.tsx`, con `lazy`: así no se baja hasta que se elige.
3. Los menús que usen `.menu-arcade` o `.panel` ya se recorren con teclado (`useFlechas`) y joystick.
4. Lo que se comparte se pide con `useJuego` (`estado.ts`):
   - `ponerEnCurso({ pausar })` mientras se juega, para que el joystick no mueva los menús; `null` en la
     pausa y al terminar.
   - `ponerClima('normal' | 'tension' | 'bajo' | null)` para la música.
   - `salir()` vuelve a la pregunta.

5. Si tiene online, los renglones del menú, la sala y la tabla del final ya están en `src/ui/juegos.css` y
   `src/ui/Fila.tsx`, y la conexión en `src/online/enVivo`.

6. Para jugarlo de a varios en la misma compu, con la pantalla dividida: [`src/local`](../local/README.md).

`?juego=carreras` en la dirección entra directo a uno. Los links de sala (`?sala=`) sin juego van a las
peleas.
