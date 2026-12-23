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
    { nombre: 'monitor', x: -3.2 },
    { nombre: 'silla', x: 3.4 },
    { nombre: 'taza', x: 4.3 },
  ],
};

export default definirEscenario(ficha);
