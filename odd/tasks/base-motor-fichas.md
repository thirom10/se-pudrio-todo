# Base, motor de pelea y fichas (issues #1, #2, #3)

Arranque del juego "Se Pudrió Todo": base del proyecto, motor de pelea en TS puro y sistema de fichas.
Fuente: issues #1, #2 y #3 de thirom10/se-pudrio-todo y `docs/PLAN.md`. Una rama por issue (`docs/PLAN.md`, "Forma de trabajo").

## Specs

### Issue #1 — Base del proyecto: Vite + React + TS + R3F + Zustand

"Armar el proyecto desde cero."

- S1: "Vite + React + TypeScript (strict), ESLint + Prettier"
- S2: "React Three Fiber + drei, Zustand"
- S3: "Vitest configurado"
- S4: "Estructura de carpetas del plan (`engine/`, `characters/`, `stages/`, `scenes/`, `ui/`, `audio/`)"
- S5: "GitHub Actions: tests + build + deploy a GitHub Pages en cada push a `main`"
- S6: "Pantalla vacía publicada en Pages"

### Issue #2 — Motor de pelea en TypeScript puro, con tests

"`src/engine/`, sin React ni Three. Paso de simulación fijo (60 Hz) y determinista."

- S7: "Estados del luchador (idle, walk, crouch, jump, block, attack, hit, knockdown, getup, ko)"
- S8: "Hitboxes/hurtboxes por ataque y por frame (startup / activo / recuperación)"
- S9: "Daño, empuje, hitstun y blockstun"
- S10: "Entrada abstracta (teclado, joystick, IA o red producen lo mismo)"
- S11: "Rounds, tiempo, ganador"
- S12: "Tests de Vitest para lo anterior"
- S13: "Referencia de jugabilidad: el prototipo `club-de-peleas-de-kaca-kum-klan`." Reglas de diseño de `docs/PLAN.md`: "Golpe fuerte: más lento, más daño, más empuje y más castigable si te lo bloquean." / "Bloquear siempre saca un poco de vida (~25%). Varios golpes bloqueados seguidos rompen la guardia." / "Los combos largos escalan el daño hacia abajo."

### Issue #3 — Sistema de fichas de personaje y de escenario

"Agregar un personaje = copiar una carpeta y completar `ficha.ts`, sin tocar el motor."

- S14: "Tipo `Ficha`: nombre, rol, stats (velocidad, fuerza, aguante), ataques con sus frames y daño, especial, X-ray, frases, final, colores"
- S15: "Registro automático de personajes (por ejemplo con `import.meta.glob`)"
- S16: "Tipo `FichaEscenario` + lectura de los empties del `.glb` (`spawn_p1`, `spawn_p2`, `camera`, `prop_*`)"
- S17: "`docs/PERSONAJE.md`: cómo agregar uno nuevo"

## Tasks

- T1 [S1-S6] inline (parent) — rama `feat/1-base-proyecto`; incluye el contrato compartido `src/engine/types.ts` que usan T2 y T3. Commit: c76b5d4
- T2 [S7-S13] writer (worktree `.worktrees/motor`, rama `feat/2-motor`, base T1). Commit: 443678b (91 tests)
- T3 [S14-S17] writer (worktree `.worktrees/fichas`, rama `feat/3-fichas`, base T1). Commit: a2a513d (58 tests)
- T4 seam check + verificación (lint, typecheck, tests, build en cada rama). Hecho: merge de prueba motor+fichas → 148 tests OK, pelea thiago vs juan termina con ganador. Commit: n/a

Delivery: `ask-on-risk`. Push/PR/merge quedan a decisión del usuario. Risk: item 5 (CI/deploy en T1).

## Log

- L1 (usuario): "usa todos los subagentes que creas necesario y empieza a armar el juego con base a lo que diga la issue 1 2 y 3"
- L2: El prototipo es un único `index.html` (~72 KB) en thirom10/club-de-peleas-de-kaca-kum-klan.
- L3: CLI `gentle-ai` no está en PATH: estado de RDD desconocido.
- L4: T2 agregó campos opcionales a `types.ts` (power/defense/agility en FighterStats, pushbox/hurtboxes/walkSpeed/jumpSpeed/gravity en FighterDefinition, MatchState y eventos). Guard break es un flag (`guard.broken`), no un estado nuevo. API: `createMatch({ p1, p2 }, options)` + `step(state, in1, in2)`.
- L5: T3 usa `leerEmpties(root, ficha)` (la ficha da los valores de respaldo). Un ataque conecta una sola vez aunque tenga varias ventanas de hitbox.
- L6: Orden de merge sugerido: feat/1-base-proyecto → feat/2-motor y feat/3-fichas (ambas salen de T1, sin conflictos entre sí).
