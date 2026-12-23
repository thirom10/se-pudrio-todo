/**
 * Ficha del trompetista: no jugable, aparece en el final de Mateo. Es un personaje inventado.
 *
 * Igual tiene que pasar `validarFicha`, así que lleva el mismo frame data que Esmeralda.
 */
import { definirFicha } from '../ficha';
import type { Ficha } from '../ficha';
import esmeralda from '../esmeralda/ficha';

const ficha: Ficha = {
  id: 'trompetista',
  nombre: 'El trompetista',
  rol: 'Aparece en el final de Mateo',
  stats: { velocidad: 5, fuerza: 5, aguante: 5 },
  ataques: esmeralda.ataques,
  especial: {
    nombre: 'Solo de trompeta',
    descripcion: 'Toca un tema de jazz y no lo para nadie.',
    ranura: 'special',
  },
  xray: {
    nombre: 'Jam session',
    descripcion: 'Toca hasta que se duermen todos.',
    animaciones: ['xray_solo'],
  },
  frases: {
    intro: ['Un, dos, tres, va.'],
    victoria: ['Gracias, estamos hasta el domingo.'],
    derrota: ['Se cortó la jam.'],
    golpe: ['¡Fa sostenido!'],
  },
  final: { texto: 'El trompetista cierra el show con un solo.' },
  colores: {
    primario: '#262d55',
    secundario: '#1c2143',
    piel: '#8a5a3c',
    pelo: '#15100d',
    acento: '#ffd166',
  },
  jugable: false,
};

export default definirFicha(ficha);
