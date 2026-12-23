/**
 * Final de Juan (issue #31, S17): señala al que perdió, se abre la puerta y entra Esmeralda; él se
 * queda anonadado, ella le da un beso en el cachete, lo agarra de la mano y se van juntos, con el
 * otro tirado en el piso de fondo. Ticks de 60/s. La escena se arma en el medio de la oficina: +x
 * hacia el que está en el piso, +z hacia la puerta del frente.
 */
import type { Guion } from '../ficha';

const PUERTA = 150;
/** Primer plano de ella, cara de él, y cuándo llega a su lado. */
const ELLA = PUERTA + 88;
const CARA = ELLA + 78;
const SE_ACERCA = CARA + 66;
const LLEGA = SE_ACERCA + 34;
const BESO = LLEGA + 34;
const MANOS = BESO + 94;
const SALEN = MANOS + 52;
const DE_ATRAS = SALEN + 116;
const CIERRA = SALEN + 256;
const FIN = CIERRA + 90;
/** Lo que caminan: hasta quedar atrás de la puerta (o en la vereda, si el escenario no tiene). */
const PASEO = 278;
/** En el pasillo, del otro lado de la puerta: de dónde sale ella y hasta dónde van los dos. */
const ENTRADA = 6.45;
const AFUERA = 6.4;

export const FINAL: Guion = {
  duracion: FIN,
  invitados: ['esmeralda'],
  pasos: [
    // Al ras del piso, por arriba del que perdió.
    {
      desde: 0,
      duracion: PUERTA,
      pose: 'senalar',
      mirar: 'adelante',
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [3.3, 0.36, 1.2],
        mira: [0.7, 0.92, -0.25],
        hasta: { pos: [3.0, 0.42, 1.25], mira: [0.5, 1.0, -0.2] },
        fov: 42,
      },
      linea: { texto: '¡Tomá, gato de leche! Nadie se mete con mi Linux ni con mi boliviana.' },
    },
    { desde: 0, actor: 'esmeralda', mover: { a: { x: -0.1, z: ENTRADA } } },
    { desde: 0, actor: 'esmeralda', mirar: 'camara', girar: 180 },

    // Se abre la puerta: por encima del hombro de él, ella entra con la luz del pasillo atrás.
    {
      desde: PUERTA,
      duracion: 44,
      ritmo: 'suave',
      puerta: 1,
      sonido: 'puerta',
      pose: 'stand',
      mirar: 'camara',
    },
    {
      desde: PUERTA,
      duracion: ELLA - PUERTA,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [1.35, 1.72, -1.6],
        mira: [-0.95, 1.22, 4.2],
        hasta: { pos: [1.2, 1.66, -1.25], mira: [-0.9, 1.26, 4.2] },
        fov: 38,
      },
    },
    {
      desde: PUERTA,
      duracion: LLEGA - PUERTA,
      actor: 'esmeralda',
      visible: true,
      pose: 'camina_ella',
      mover: { a: { x: -0.47, z: 0.07 } },
    },

    // Ella, en cámara lenta, con la cámara caminando para atrás.
    {
      desde: ELLA,
      duracion: CARA - ELLA,
      camara: {
        corte: true,
        de: 'esmeralda',
        pos: [0.42, 1.5, -1.8],
        mira: [0, 1.56, 0],
        hasta: { pos: [0.28, 1.6, -1.35], mira: [0, 1.7, 0] },
        fov: 36,
      },
    },
    { desde: ELLA + 6, duracion: 36, efectos: ['camara_lenta'] },

    // La cara de él.
    {
      desde: CARA,
      duracion: SE_ACERCA - CARA,
      ritmo: 'frena',
      pose: 'anonadado',
      camara: {
        corte: true,
        pos: [0.2, 1.64, 1.55],
        mira: [0.0, 1.72, 0],
        hasta: { pos: [0.1, 1.7, 1.12], mira: [0, 1.76, 0] },
        fov: 34,
      },
    },
    { desde: CARA + 8, sonido: 'enamorado' },

    // Llega, se pone al lado y le da el beso en el cachete.
    {
      desde: LLEGA,
      duracion: 18,
      ritmo: 'suave',
      actor: 'esmeralda',
      pose: 'stand',
      girar: 90,
    },
    {
      desde: SE_ACERCA,
      duracion: BESO + 16 - SE_ACERCA,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [1.0, 1.15, 3.5],
        mira: [0.7, 1.12, -0.2],
        hasta: { pos: [0.3, 1.62, 2.1], mira: [-0.12, 1.87, 0] },
        fov: 40,
      },
    },
    { desde: BESO - 12, actor: 'esmeralda', pose: 'beso' },
    { desde: BESO, pose: 'besado', sonido: 'beso' },
    {
      desde: BESO + 5,
      utileria: {
        id: 'corazon',
        tipo: 'corazon',
        accion: 'aparecer',
        en: { x: 0, y: 2.08, desde: 'yo' },
      },
      sonido: 'campanita',
    },
    { desde: BESO + 42, actor: 'esmeralda', pose: 'stand' },
    { desde: BESO + 46, pose: 'enamorado' },

    // Lo agarra de la mano: detalle de las manos, con el otro tirado atrás.
    {
      desde: MANOS,
      duracion: SALEN - MANOS,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-1.35, 0.82, 1.15],
        mira: [0.12, 0.72, -0.12],
        hasta: { pos: [-1.2, 0.86, 1.05] },
        fov: 40,
      },
    },
    {
      desde: MANOS,
      duracion: 16,
      ritmo: 'suave',
      actor: 'esmeralda',
      girar: 0,
      mover: { a: { x: -0.64, z: 0 } },
    },
    { desde: MANOS + 12, actor: 'esmeralda', pose: 'mano_izq' },
    { desde: MANOS + 18, pose: 'mano_der' },

    // Y se van juntos hacia la puerta: él, ella, y el otro en el piso de fondo.
    {
      desde: SALEN,
      duracion: PASEO,
      pose: 'paseo_der',
      mover: { a: { x: 0.3, z: AFUERA } },
    },
    {
      desde: SALEN,
      duracion: PASEO,
      actor: 'esmeralda',
      pose: 'paseo_izq',
      mover: { a: { x: -0.34, z: AFUERA } },
    },
    // El corazón los sigue y se queda latiendo en la puerta.
    {
      desde: SALEN,
      duracion: 190,
      utileria: { id: 'corazon', accion: 'mover', en: { x: 0.25, y: 2.0, z: 4.4 } },
    },
    {
      desde: SALEN,
      duracion: DE_ATRAS - SALEN,
      camara: {
        corte: true,
        pos: [0.95, 1.1, 3.2],
        mira: [0.35, 1.32, -0.1],
        hasta: { pos: [1.1, 1.25, 4.25], mira: [0.5, 1.32, 0.6] },
        fov: 52,
      },
    },
    // Al ras del piso, por arriba del que perdió: se van a contraluz con el corazón encima.
    {
      desde: DE_ATRAS,
      duracion: FIN - DE_ATRAS,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [1.75, 0.5, -1.8],
        mira: [0.1, 1.05, 5],
        hasta: { pos: [1.5, 0.5, -1.95], mira: [0.1, 1.02, 5] },
        fov: 40,
      },
    },
    {
      desde: CIERRA + 8,
      duracion: 60,
      ritmo: 'suave',
      utileria: { id: 'corazon', accion: 'mover', en: { x: 0, y: 1.85, z: 4.4 } },
    },
    { desde: CIERRA, duracion: 40, ritmo: 'suave', puerta: 0, sonido: 'puerta' },
    { desde: SALEN + PASEO, pose: 'mano_der' },
    { desde: SALEN + PASEO, actor: 'esmeralda', pose: 'mano_izq' },
  ],
};
