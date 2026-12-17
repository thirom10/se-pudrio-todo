# Se Pudrió Todo

Juego de pelea 3D 1 vs 1 entre amigos, en el navegador (React + Three.js).

- [Plan del proyecto](docs/PLAN.md)
- [Guía de arte para Blender](docs/ARTE.md)
- Prototipo jugable: https://thirom10.github.io/club-de-peleas-de-kaca-kum-klan/

## Jugar en local

```bash
npm ci
npm run dev   # abre http://localhost:5173/se-pudrio-todo/
npm test
```

## Controles

En el menú elegís la dificultad de la CPU (Fácil, Normal, Difícil) o el **modo práctica**.

| Tecla | Acción |
|---|---|
| A / D | moverse |
| W | saltar |
| S | agacharse |
| L o mantener atrás | bloquear (agachado bloquea los golpes bajos) |
| J / K | puño normal / puño fuerte |
| U / I | patada normal / patada fuerte |
| H | de cerca: llave (no se bloquea; el agarrado se escapa apretando H a tiempo). Lejos con un objeto cerca: agarrarlo; H otra vez: tirarlo |
| ↓ → + botón | movimiento especial (Thiago: ↓ → + puño, embestida con el hombro; Juan: ↓ → + patada, barrida rápida) |
| K + I juntos | X-ray (con la barra llena) |
| Esc | pausa |
| Tab | lista de movimientos (modo práctica) |

- **Golpe fuerte**: sale más lento, pega más, empuja más y, si te lo bloquean, quedás castigable.
- **Combos**: un golpe liviano que conecta (J o U) se encadena con el otro liviano o con un fuerte (K o I).
- **Escalado**: cada golpe de un combo saca menos (100%, 90%, 80%… mínimo 40%).
- **Levantarse**: tirado en el piso, sin tocar nada te levantás normal; con atrás o adelante rodás;
  con un botón de ataque te levantás pegando (castigable si lo bloquean).
- **Guardia**: varios bloqueos seguidos la rompen; se recupera si dejás de bloquear un rato.
- **Modo práctica**: el muñeco no ataca (desde la pausa lo hacés bloquear parado o agachado), la vida
  se recupera sola y la barra de X-ray arranca llena.
- **X-ray**: la barra se llena más o menos una vez por round, más rápido cuando te pegan. Con la barra
  llena, K + I juntos lanza un golpe de apertura imbloqueable: si conecta saca el 30% de la vida;
  si lo esquivan (saltando o desde lejos) se gasta la barra y quedás expuesto.

## Más

- [Cómo agregar un personaje](docs/PERSONAJE.md)
- En construcción: ver los [issues](https://github.com/thirom10/se-pudrio-todo/issues).
