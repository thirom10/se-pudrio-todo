# Juego jugable, golpes y X-ray (issues #4, #5, #6)

Pasar el prototipo al sistema nuevo hasta tener el juego completo jugable, con golpes normales/fuertes y X-ray nuevo.
Fuente: issues #4, #5 y #6 de thirom10/se-pudrio-todo, `docs/PLAN.md` y el prototipo `club-de-peleas-de-kaca-kum-klan` (un `index.html`).

## Specs

### Issue #4 — Migrar Juan, Thiago y la oficina al sistema nuevo
"Pasar lo del prototipo a fichas, con los modelos de bloques como provisorios hasta que estén los de Pollo."
- S1: "Ficha de Thiago y de Juan (ataques, combos, X-ray, finales)"
- S2: "Escenario oficina con la cinemática inicial"
- S3: "Esmeralda como personaje no jugable del final de Juan"
- S4: "Juego completo jugable en el repo nuevo"
- S5 (de `docs/PLAN.md`, Controles 1 jugador): el jugador 1 juega con teclado contra la IA (`src/engine/ai.ts`). Controles: "A / D moverse", "W saltar", "S agacharse", "L (o atrás) bloquear", "J / K puño normal / puño fuerte", "U / I patada normal / patada fuerte", "H agarre de cerca, o tirar objeto si hay uno cerca", "K + I juntos X-ray (con la barra llena)".

### Issue #5 — Golpes normales y fuertes (J/K puños, U/I patadas)
- S6: "J puño normal · K puño fuerte · U patada normal · I patada fuerte"
- S7: "Fuerte: más startup, más daño, más empuje, más recuperación (castigable si lo bloquean)"
- S8: "Revisar las cadenas de combos con los 4 botones"
- S9: "Actualizar ayuda en pantalla y README"

### Issue #6 — X-ray: carga más lenta y activación con K + I
"Hoy se carga demasiado rápido y sale sin querer."
- S10: "La barra se llena más o menos una vez por round; carga más al recibir que al pegar"
- S11: "Activación solo con K + I juntos (ventana de ~80 ms) y barra llena"
- S12: "Se puede bloquear o no: definir (hoy no se puede)". Decisión del usuario (L2): imbloqueable pero esquivable. Arranca con un golpe de apertura; si conecta, entra la cinemática y hace el daño; si falla (el rival saltó o estaba lejos), se gasta la barra y queda castigable.
- S13: "Daño ~30%, igual para todos"

## Contrato compartido (rama `feat/contrato-4-6`)
`src/engine/types.ts` agrega: eventos `xray_start` / `xray_hit` / `xray_whiff` / `xray_end`, `FighterSnapshot.meter?` (0..1), `MatchState.cinematic?` (`{ kind: 'xray', attacker, tick, length }`, congela la pelea mientras dura) y `InputSource = (state, player) => InputFrame` para teclado, IA o red. Los campos son opcionales para que las ramas en paralelo compilen; el motor los llena siempre.

## Tasks
- T1 [contrato] inline — rama `feat/contrato-4-6`: contrato + este documento. Commit: a2e46ce
- T2 [S6-S8, S10-S13] writer motor — worktree `.worktrees/motor`, rama `feat/5-6-golpes-xray`. Commit: 4d70c4e
- T3 [S5 (IA)] writer IA — worktree `.worktrees/ia`, rama `feat/4-ia`, solo `src/engine/ai.ts`. Commit: 78030e8
- T4 [S1-S5] writer juego — worktree `.worktrees/juego`, rama `feat/4-juego`: loop, render de bloques, HUD, menú, selección, cinemáticas, finales, Esmeralda. Commit: a2905f2
- T5 [S9, integración] inline — unir T2+T3+T4, barra y cinemática de X-ray en pantalla, ayuda en pantalla, README, prueba jugando en el navegador (la hace el usuario, L3). Commit: ver log de `feat/4-juego`

## Log
- L1 (usuario): "ahora sigue con las issues 4, 5 y 6"
- L2 (usuario, decisión de #6): "Imbloqueable, pero esquivable (recomendado)" — "Arranca con un golpe de apertura. Si conecta, entra la cinemática y hace 30%. Si falla (el rival saltó o estaba lejos), se gasta la barra y queda castigable."
- L3 (usuario): "no lo pruebes, lo que tengas abierto por comandos para probarlo cerralo porque lo pruebo yo cuando ya este el codigo"
- L4: Integración: rival = `createAi`; Juan `punch_heavy` blockstun 12 → 10 (queda -4, castigable, S7); la ayuda y el README describen lo que existe (sin bloqueo con atrás ni tirar objetos todavía). 239 tests, lint, tipos y build OK.
- L5: Pendiente conocido: secuencias de X-ray por personaje (barril, papas), tirar objetos con H, voces y música, elegir dificultad en el menú.
