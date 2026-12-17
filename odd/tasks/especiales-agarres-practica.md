# Especiales, agarres, levantarse y práctica (issues #7, #8, #9, #10)

Movimientos especiales por secuencia, llaves y objetos tirables, bloqueo hacia atrás, escalado de combos, formas de levantarse, dificultad de la CPU y modo práctica.
Fuente: issues #7-#10 de thirom10/se-pudrio-todo, `docs/PLAN.md` y el prototipo `club-de-peleas-de-kaca-kum-klan` (un `index.html`).

## Specs

### Issue #7 — Movimiento especial por personaje
"Entrada tipo ↓ → + botón, definido en la ficha."
- S1: "Lector de secuencias de entrada (buffer con tolerancia)"
- S2: "Especial de Thiago (por ejemplo, embestida con el hombro) y de Juan (por ejemplo, barrida rápida)"

### Issue #8 — Agarre, tirar objetos y botón de bloqueo
- S3: "H cerca del rival: llave (no se bloquea, se escapa apretando H a tiempo)"
- S4: "H lejos con un objeto cerca: agarrarlo y tirarlo (como en el prototipo)"
- S5: "Bloquear con L o manteniendo hacia atrás"
- S6: "Objetos tirables definidos por el escenario (`prop_*`)"

### Issue #9 — Escalado de daño en combos y levantarse
- S7: "Cada golpe de un combo saca un poco menos (por ejemplo 100%, 90%, 80%… mínimo 40%)"
- S8: "Después de caer: levantarse normal, rodando o con ataque"
- S9: "Guard break: varios bloqueos seguidos rompen la guardia (ya está en el prototipo)"

### Issue #10 — Dificultad de la máquina y modo práctica
- S10: "IA con niveles fácil / normal / difícil"
- S11: "Modo práctica: muñeco que no ataca, vida infinita, lista de movimientos del personaje en pantalla"

## Contrato compartido (rama `feat/contrato-7-10`)
`src/engine/types.ts` agrega: eventos `special`, `throw`, `throw_tech`, `prop_pickup`, `prop_throw`, `prop_hit`, `getup`; `MotionDirection`, `ButtonName`, `SpecialInput`, `GetupKind`; `FighterDefinition.specialInput?`; `MatchOptions.props?: PropSpawn[]` y `practice?`; `PropSpawn`, `PropSnapshot`; `FighterSnapshot.getupKind?`, `heldProp?`, `grabbed?`; `MatchState.props?` y `practice?`. `src/characters/ficha.ts` agrega `FichaEspecial.entrada?: SpecialInput`.
Todo es opcional para que las ramas en paralelo compilen; el motor lo llena siempre.

## Tasks
- T1 [contrato] inline — rama `feat/contrato-7-10`. Commit: 60ae5c2
- T2 [S1-S9] writer motor — worktree `.worktrees/motor`, rama `feat/7-8-9-motor`: lector de secuencias y especiales, llave con escape, objetos tirables, bloqueo hacia atrás, escalado 100/90/80… mín. 40%, levantarse normal/rodando/con ataque, guard break verificado, modo práctica en el motor. Commit: f3098cb
- T3 [S10, S11, S4/S6 visual] writer juego — worktree `.worktrees/juego`, rama `feat/10-practica`: elegir dificultad en el menú, modo práctica (muñeco, vida infinita, lista de movimientos), dibujar objetos tirables y poses de llave/levantarse. Commit: 15bca9d
- T4 [integración] inline — unir T2 y T3, props del escenario conectados, ayuda y README. Sin prueba en navegador: la hace el usuario. Commit: ver `feat/10-practica`

## Log
- L1 (usuario): "ahora necesito que hagas la issue 7, 8, 9 y 10"
- L2 (usuario, sesión anterior): "no lo pruebes, lo que tengas abierto por comandos para probarlo cerralo porque lo pruebo yo cuando ya este el codigo"
- L3: Integración: `opcionesDePartida` pasa `propsParaMotor(escenario)` al motor (oficina: monitor, silla, taza). README con especiales, llave, objetos, bloqueo atrás, escalado, levantarse y práctica.
- L4: Desvíos aceptados: la llave tira hacia adelante (no cambia de lado); los objetos hacen 8 de daño fijo; levantar y tirar objetos es instantáneo. Pendiente: un luchador en knockdown se desliza sin fricción.
