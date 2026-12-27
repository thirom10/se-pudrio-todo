# Juegos

Lo primero que se ve es "¿A qué jugamos?" (`src/ui/MenuDeJuegos.tsx`), con los juegos de `registro.ts`.
Todos comparten los personajes, la radio, los volúmenes y los joysticks.

| Juego | Dónde está |
|---|---|
| Peleas | `src/ui`, `src/engine`, `src/scenes`, `src/stages` y `src/online` |
| Carreras | `src/carreras` |

## Sumar uno

1. Una entrada en `JUEGOS` (`registro.ts`) y su `id` en `IdJuego`.
2. Su pantalla, en `PANTALLAS` de `src/ui/App.tsx`, con `lazy`: así no se baja hasta que se elige.
3. Los menús que usen `.menu-arcade` o `.panel` ya se recorren con teclado (`useFlechas`) y joystick.
4. Lo que se comparte se pide con `useJuego` (`estado.ts`):
   - `ponerEnCurso({ pausar })` mientras se juega, para que el joystick no mueva los menús; `null` en la
     pausa y al terminar.
   - `ponerClima('normal' | 'tension' | 'bajo' | null)` para la música.
   - `salir()` vuelve a la pregunta.

`?juego=carreras` en la dirección entra directo a uno. Los links de sala (`?sala=`) van a las peleas.
