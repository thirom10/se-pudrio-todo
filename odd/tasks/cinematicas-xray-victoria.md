# Cinemáticas de X-ray y de victoria (issues #30, #31)

X-ray como cinemática completa por personaje y victorias actuadas con Revancha, sobre un sistema de guiones definido en la ficha.
Fuente: issues #30 y #31 de thirom10/se-pudrio-todo y el prototipo `club-de-peleas-de-kaca-kum-klan` (`endMatch`, `victoryThiago`, `victoryJuan`, `startXray`, `xrayThiago`, `xrayJuan`).

## Specs

### Issue #30 — X-ray como cinemática completa (sistema + Thiago + Juan)
"Hoy existe la barra y la activación (K+I), pero falta la secuencia como en el prototipo."
Sistema (genérico, definido desde la ficha):
- S1: "Al activarse: fase `xray` que congela el tiempo del round, barras negras de cine, cartel \"X-RAY\", sonido y anuncio"
- S2: "Línea de tiempo por personaje en `ficha.ts`: pasos con pose/animación, posición, cámara, golpe (daño + parte del cuerpo) y utilería"
- S3: "**Efecto rayos X** en cada impacto: el cuerpo del rival se vuelve translúcido celeste y se ve el esqueleto; el hueso golpeado (cráneo o costillas) se pone rojo. Flash de pantalla + cámara lenta ~0,4 s + temblor de cámara"
- S4: "Utilería que aparece, se mueve y se rompe (barril → tablas + espuma; bolsa de papas → papas volando y se aplasta)"
- S5: "Al terminar: rival al piso (o K.O. si llegó a 0), limpiar utilería, volver a la pelea"
- S6: "Daño total ~30%, no se puede bloquear"
- S7: "Si el rival está lejos (> ~2,5 m) o en el piso, no se activa (\"¡Acercate!\")"
- S8 Thiago: "lo agarra del cuello y lo levanta → 2 piñas fuertes a la cara (rayos X en el cráneo, 8 + 8) → lo tira al piso → aparece un barril de cerveza, se lo toma (gotas de cerveza) → camina hasta la cabeza, lo levanta y se lo parte en la cabeza (rayos X en el cráneo, 14)."
- S9 Juan: "se acerca y tira ~24 piñas rápidas alternando brazos (≈13 de daño en total, rayos X en las costillas a mitad) → saca una bolsa de papas, la levanta y se la parte en la cabeza (rayos X en el cráneo, ≈17) → las papas vuelan y la bolsa queda aplastada."

### Issue #31 — Cinemáticas de victoria completas + Revancha
"Hoy al ganar sale un cuadro con la escena descrita en texto, que tapa la acción, y la animación queda a medias (Esmeralda llega y se abrazan, pero no se van)."
Sistema:
- S10: "Fase `victoria`: barras de cine, \"¡GANA X!\" con anuncio y luego la escena **actuada**, no narrada"
- S11: "Subtítulos abajo, chicos, con el nombre del que habla (y su voz grabada cuando esté)"
- S12: "El perdedor queda en el piso"
- S13: "Línea de tiempo por personaje en `ficha.ts` (poses, caminar, utilería, cámara, frases)"
- S14: "Recién al terminar: botones **Revancha** (misma pelea, sin cinemática inicial) y **Elegir personaje**"
- S15: "Se puede saltar con Enter / Espacio"
- S16 Thiago: "señala al rival: \"¡Tomá, para que dejes de joder, asmático!\" → aparece una cerveza en la mano, se la toma (glu glu) → la levanta: \"¡Ahhh! Ahora voy por unas trans.\" → se va caminando."
- S17 Juan: "señala al rival: \"¡Tomá, gato de leche! Nadie se mete con mi Linux ni con mi boliviana.\" → entra Esmeralda caminando desde el costado, saluda → se abrazan → se van caminando juntos."

## Decisiones
- D1: El X-ray conserva la decisión de las issues #4-#6: no se bloquea y se esquiva saltando. Con el rival en el aire sale `xray_whiff` y se gasta la barra. Lejos (> 2,5 m) o en el piso (knockdown, getup, ko): `xray_denied`, no se gasta la barra (S7). Si no: arranca la cinemática directamente, sin golpe de apertura que pueda fallar.
- D2: El motor reparte el 30% de la vida máxima entre los golpes del guion según sus pesos (`XrayScript.hits[].weight`); los daños de la ficha (8 + 8 + 14, 13 + 17) son esos pesos. La vida baja golpe a golpe (`xray_strike`); el K.O. se aplica al terminar la cinemática.

## Contrato compartido (rama `feat/contrato-30-31`)
`src/engine/types.ts`: eventos `xray_denied` y `xray_strike` (con `strike` = orden del golpe), `XrayHit`, `XrayScript` y `FighterDefinition.xray?`.

## Tasks
- T1 [contrato] inline. Commit: 93b182e
- T2 [S5-S7, D1, D2] writer motor — worktree `.worktrees/motor`, rama `feat/30-motor`: activación por distancia y piso, guion del motor con golpes repartidos, K.O. al final. Commit: 9dfd917
- T3 [S2, S10-S17] writer guiones y victoria — worktree `.worktrees/victoria`, rama `feat/31-victoria`: tipo `Guion` en `ficha.ts`, reproductor de guiones en la escena, subtítulos, victorias de Thiago y Juan, Revancha. Commit: 89b65e2
- T4 [S1-S4, S8, S9] writer X-ray en escena — después de unir T2 y T3: guiones de X-ray de Thiago y Juan, efecto rayos X, utilería, barras y cartel. Rama `feat/30-xray-escena`. Commit: ver log
- T5 integración: ayuda, README, PRs. Sin prueba en navegador: la hace el usuario. Commit: ver log

## Log
- L1 (usuario): "volve a revisar la issue 16 y despues hace las issues del 30 al 31"
- L2: #16 revisada: PR #29 mergeado, issue cerrada, CI de main OK, roles correctos en las fichas.
- L3 (usuario): "continua, me habia quedado sin tokens" — el writer de T4 cortó por límite de uso y se retomó desde sus cambios parciales.
- L4: Cámara lenta solo visual (el tick del guion es el `cinematic.tick` del motor, el daño cae en el tick de `xray_strike`). Preguntas abiertas: repartir las 13 de las piñas de Juan en varios golpes; que Thiago rodee el cuerpo en vez de atravesarlo.
