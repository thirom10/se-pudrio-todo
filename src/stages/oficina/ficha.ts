/**
 * Escenario: la oficina del proyecto (docs/PLAN.md). Todavía no está el `.glb` de Pollo,
 * así que la pelea se arma con los valores de respaldo de esta ficha.
 */
import { definirEscenario } from '../fichaEscenario';
import type { FichaEscenario } from '../fichaEscenario';

const ficha: FichaEscenario = {
  id: 'oficina',
  nombre: 'La oficina',
  descripcion: 'Dos escritorios, sillas, el barril de cerveza y el pasillo entre las mesas.',
  // Cuando Pollo entregue el modelo, agregar src/stages/oficina/escenario.glb y poner:
  // modelo: './escenario.glb',
  colores: {
    piso: '#3a3446',
    fondo: '#14121a',
    niebla: '#121522',
  },
  luz: {
    ambiental: 0.6,
    direccional: 1.2,
    posicion: { x: 3, y: 6, z: 4 },
  },
  puerta: true,
  spawnP1: { x: -2, y: 0, z: 0 },
  spawnP2: { x: 2, y: 0, z: 0 },
  camera: { x: 0, y: 1.65, z: 6 },
  // El pasillo libre de docs/ARTE.md: la pelea ocurre entre X = -5 y X = 5.
  limites: { xMin: -5, xMax: 5 },
  // Respaldo de los prop_* (los objetos de los escritorios del prototipo), lejos de los spawns.
  props: [
    { nombre: 'monitor', x: -3.2, z: -1.5 },
    { nombre: 'silla', x: 3.4, z: 1.6 },
    { nombre: 'taza', x: 4.3, z: -0.7 },
  ],
  pelea3d: {
    limites: { xMin: -8.38, xMax: 8.38, zMin: -4.92, zMax: 5.28 },
    borde: 'la pared',
    obstaculos: [
      ...[-4.4, -2.7, 2.7, 4.4].flatMap((x, i) => [
        {
          id: `escritorio-${i + 1}`,
          nombre: 'el escritorio',
          x,
          z: -4.25,
          ancho: 1.5,
          fondo: 0.8,
          alto: 0.77,
        },
        { id: `silla-${i + 1}`, nombre: 'la silla', x, z: -3.47, radio: 0.27, alto: 1 },
      ]),
      {
        id: 'fotocopiadora',
        nombre: 'la fotocopiadora',
        x: 1.4,
        z: -4.7,
        ancho: 0.9,
        fondo: 0.5,
        alto: 0.97,
      },
      {
        id: 'dispenser',
        nombre: 'el dispenser',
        x: -1.3,
        z: -4.65,
        ancho: 0.38,
        fondo: 0.38,
        alto: 1.45,
      },
      {
        id: 'servidores',
        nombre: 'producción',
        x: -6.6,
        z: -4.6,
        ancho: 0.84,
        fondo: 0.6,
        alto: 2.1,
      },
      ...[-7.6, 7.6].flatMap((x) =>
        [-4.2, 2.2].map((z) => ({
          id: `planta${x < 0 ? '-izq' : '-der'}${z < 0 ? '-fondo' : '-frente'}`,
          nombre: 'la planta',
          x,
          z,
          radio: 0.25,
          alto: 1.1,
        })),
      ),
      { id: 'volcado-izq', nombre: 'el escritorio', x: -6.81, z: -2.09, radio: 0.75, alto: 1.2 },
      { id: 'volcado-der', nombre: 'el escritorio', x: 6.81, z: -2.09, radio: 0.75, alto: 1.2 },
      {
        id: 'biblioteca',
        nombre: 'la biblioteca',
        x: 3.1,
        z: 5.13,
        ancho: 1.7,
        fondo: 0.36,
        alto: 1.9,
      },
      {
        id: 'gaseosas',
        nombre: 'la máquina de gaseosas',
        x: -3,
        z: 5.01,
        ancho: 1.05,
        fondo: 0.72,
        alto: 1.95,
      },
      { id: 'sillon', nombre: 'el sillón', x: 5.8, z: 4.8, ancho: 2.1, fondo: 0.85, alto: 0.8 },
      {
        id: 'metegol',
        nombre: 'el metegol',
        x: 4.2,
        z: 2.9,
        ancho: 1.4,
        fondo: 0.8,
        alto: 0.95,
        mueble: 'metegol',
      },
      {
        id: 'cajas',
        nombre: 'las cajas de producción',
        x: -4.3,
        z: 2.6,
        ancho: 1.1,
        fondo: 0.9,
        alto: 1.15,
        mueble: 'cajas',
      },
    ],
  },
};

export default definirEscenario(ficha);
