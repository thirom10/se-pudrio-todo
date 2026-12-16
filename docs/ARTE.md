# Guía de arte (Blender → juego)

Pensada para trabajar en Blender sin tocar código.

## Formato
- Exportar **glTF Binary (`.glb`)**, con *Apply Modifiers* y *+Y Up*.
- Escala: **1 unidad = 1 metro**. Un personaje mide entre 1,6 y 2 m.
- El personaje mira hacia **+Y en Blender** (en el juego queda mirando hacia adelante) y tiene los pies en el origen.

## Esqueleto compartido
Todos los personajes usan **el mismo esqueleto, con los mismos nombres de huesos**. Así una animación sirve para cualquiera.
Propuesta: esqueleto compatible con **Mixamo** (`Hips`, `Spine`, `Spine1`, `Spine2`, `Neck`, `Head`,
`LeftArm`, `LeftForeArm`, `LeftHand`, `RightArm`… `LeftUpLeg`, `LeftLeg`, `LeftFoot`…).
A definir con Pollo en el issue del pipeline.

## Animaciones (dentro del `.glb`, con estos nombres exactos)
| Nombre | Qué es |
|---|---|
| `idle` | guardia, en loop |
| `walk_fwd`, `walk_back` | caminar |
| `crouch`, `jump` | agacharse, saltar |
| `block`, `block_crouch` | bloquear |
| `punch_light`, `punch_heavy` | puños |
| `kick_light`, `kick_heavy` | patadas |
| `crouch_punch`, `crouch_kick` | gancho, barrida |
| `grab`, `throw_item` | agarre, tirar objeto |
| `special` | movimiento especial |
| `hit_high`, `hit_low`, `knockdown`, `getup`, `ko` | recibir golpes, caer, levantarse |
| `xray_*` | partes del X-ray (por ejemplo `xray_grab`, `xray_finish`) |
| `win`, `intro` | victoria y entrada |

Si falta una animación, el juego usa la de bloques provisoria, así que se puede entregar de a partes.

## Presupuesto
- Personaje: hasta ~15.000 triángulos.
- Texturas: 1024×1024 por personaje (máximo 2048 para el cuerpo entero), PNG o JPG.
- Materiales: Principled BSDF (base color, roughness, metallic, normal).

## Escenarios
- Un `.glb` por escenario, con *empties* (Empty → Plain Axes) con estos nombres:
  - `spawn_p1`, `spawn_p2` — dónde arranca cada jugador
  - `camera` — posición sugerida de la cámara
  - `prop_<nombre>` — objetos que se pueden agarrar y tirar
- La pelea ocurre sobre la línea **Y = 0** de Blender, entre X = -5 y X = 5. Dejar ese pasillo libre.

## Archivos
```
src/characters/<nombre>/modelo.glb
src/stages/<nombre>/escenario.glb
```
Nombres en minúscula y sin espacios ni tildes.

## Probar sin programar
Abrir el juego en `/visor`, arrastrar el `.glb` y ver cada animación, la escala y las hitboxes.
