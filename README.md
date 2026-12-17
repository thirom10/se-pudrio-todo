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

## Controles (1 jugador contra la CPU)

| Tecla | Acción |
|---|---|
| A / D | moverse |
| W | saltar |
| S | agacharse |
| L | bloquear (S + L bloquea los golpes bajos) |
| J / K | puño normal / puño fuerte |
| U / I | patada normal / patada fuerte |
| H | agarre de cerca |
| K + I juntos | X-ray (con la barra llena) |
| Esc | pausa |

- **Golpe fuerte**: sale más lento, pega más, empuja más y, si te lo bloquean, quedás castigable.
- **Combos**: un golpe liviano que conecta (J o U) se encadena con el otro liviano o con un fuerte (K o I).
- **X-ray**: la barra se llena más o menos una vez por round, más rápido cuando te pegan. Con la barra
  llena, K + I juntos lanza un golpe de apertura imbloqueable: si conecta saca el 30% de la vida;
  si lo esquivan (saltando o desde lejos) se gasta la barra y quedás expuesto.

## Más

- [Cómo agregar un personaje](docs/PERSONAJE.md)
- En construcción: ver los [issues](https://github.com/thirom10/se-pudrio-todo/issues).
