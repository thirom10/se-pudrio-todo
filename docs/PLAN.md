# Se Pudrió Todo — Plan

Juego de pelea 3D 1 vs 1 entre amigos, en el navegador. Reescritura seria del prototipo
[club-de-peleas-de-kaca-kum-klan](https://github.com/thirom10/club-de-peleas-de-kaca-kum-klan)
(que queda como referencia de jugabilidad: ataques, X-ray, cinemáticas, IA).

## Equipo
| Quién | Rol en el proyecto |
|---|---|
| Thiago | Líder, motor y arquitectura |
| Juan | Programación (motor, deploy) |
| Pollo | Arte 3D en Blender: personajes, animaciones, escenarios |
| Todos | Voces (se graban ellos mismos) |

## Personajes
| Personaje | Quién es | Idea de estilo |
|---|---|---|
| Thiago | Líder de programación full stack | Grandote y pesado, pega fuerte. X-ray: doble gancho + barril de cerveza |
| Juan | Backend y deploy, trabaja con Thiago | Flaco y rápido. X-ray: lluvia de piñas + bolsa de papas |
| Mateo | Gestor y adicto al helado | Equilibrado; especial: palmazo de sumo. X-ray: piernas, patada y Biblia desde el aire |
| Workill | Programador, vicio de los jueguitos y la birra | El más grandote; especial: panzazo. X-ray: lo baña en birra y lo prende con el cigarro |
| Mariano | Mecánico de autos y motos, instalador de aire acondicionado | Alto, flaco y tramposo: pelea de lejos; especiales: tira la llave fija y el casco. X-ray: piruetas, patada y la moto por arriba de la cabeza |
| Darian | Tiene un emprendimiento de impresión 3D | Por definir (piezas impresas, filamento, cama caliente…) |
| Ezequiel | Ni estudia ni trabaja: juega y come todo el día | Por definir (lento, ataques con comida y joystick…) |
| Esmeralda | Aparece en el final de Juan | No jugable por ahora |
| Jesús | Baja del cielo a tocar la trompeta en el final de Mateo | No jugable |

Vendrán más personajes: el juego no está atado a programadores ni a la oficina.

## Stack
- **Vite + React + TypeScript** — pantallas (menú, selección, HUD, resultados).
- **React Three Fiber + drei** — escena 3D y carga de modelos `.glb`.
- **Zustand** — estado compartido entre el motor y la UI (vida, barras, rounds).
- **Motor de pelea en TypeScript puro** (`src/engine/`), sin React ni Three: estados, hitboxes, daño,
  combos, X-ray, IA. Determinista y testeado con **Vitest**. Pensado para que más adelante sirva online.
- **GitHub Actions** — en cada push a `main`: tests, build y deploy a GitHub Pages.

## Estructura
```
src/
  engine/            motor de pelea (TS puro, con tests)
    fighter.ts  combat.ts  input.ts  ai.ts  meter.ts
  characters/        una carpeta por personaje
    thiago/
      ficha.ts       stats, ataques, especial, X-ray, frases, final
      modelo.glb     modelo de Pollo (o el de bloques provisorio)
      voces/         audios grabados (.mp3/.ogg)
  stages/            una carpeta por escenario
    oficina/
      ficha.ts  escenario.glb
  scenes/            componentes R3F: Arena, Cinematica, Visor
  ui/                componentes React: Menu, Seleccion, HUD, Resultado
  audio/             motor de audio, efectos, música
docs/
  ARTE.md            guía para Pollo (Blender → juego)
  VOCES.md           guía para grabar voces
  PERSONAJE.md       cómo agregar un personaje nuevo
```

## Controles (1 jugador)
| Tecla | Acción |
|---|---|
| A / D | moverse |
| W | saltar |
| S | agacharse |
| L (o atrás) | bloquear |
| J / K | puño normal / puño fuerte |
| U / I | patada normal / patada fuerte |
| H | agarre de cerca, o tirar objeto si hay uno cerca |
| K + I juntos | X-ray (con la barra llena) |

## Reglas de diseño
- Golpe fuerte: más lento, más daño, más empuje y más castigable si te lo bloquean.
- Bloquear siempre saca un poco de vida (~25%). Varios golpes bloqueados seguidos rompen la guardia.
- Barra de X-ray: se llena más o menos una vez por round, carga más al recibir golpes que al pegar.
- Los combos largos escalan el daño hacia abajo.
- Agregar un personaje = copiar una carpeta y completar la ficha, sin tocar el motor.

## Forma de trabajo
- Issues con etiquetas: `motor`, `ui`, `arte`, `audio`, `personaje`, `infra`, `docs`.
- Una rama por issue y Pull Request a `main`. `main` siempre jugable.
- Hasta que estén los modelos de Pollo se usan los personajes de bloques del prototipo.
