/**
 * Ficha de Jesús: no jugable, baja del cielo a tocar la trompeta en el final de Mateo.
 *
 * Igual tiene que pasar `validarFicha`, así que lleva el mismo frame data que Esmeralda.
 */
import { definirFicha } from '../ficha';
import type { Ficha } from '../ficha';
import esmeralda from '../esmeralda/ficha';

const ficha: Ficha = {
  id: 'jesus',
  nombre: 'Jesús',
  rol: 'Baja del cielo en el final de Mateo',
  stats: { velocidad: 5, fuerza: 5, aguante: 5 },
  ataques: esmeralda.ataques,
  especial: {
    nombre: 'Solo de trompeta',
    descripcion: 'Toca un tema de jazz que es una bendición.',
    ranura: 'special',
  },
  xray: {
    nombre: 'Jam celestial',
    descripcion: 'Toca hasta que descansan todos en paz.',
    animaciones: ['xray_solo'],
  },
  frases: {
    intro: ['La paz esté con vos.'],
    victoria: ['Descansá, hijo mío.'],
    derrota: ['Te perdono.'],
    golpe: ['¡Ay!'],
  },
  final: { texto: 'Jesús cierra la noche con un solo de trompeta.' },
  colores: {
    primario: '#d3cab6',
    secundario: '#cbc1ac',
    piel: '#b17c55',
    pelo: '#4b2e1b',
    acento: '#ffd166',
  },
  jugable: false,
};

export default definirFicha(ficha);
