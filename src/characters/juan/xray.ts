/**
 * X-ray de Juan (issue #30, S9): veinticuatro piñas con la cámara dando la vuelta entera, la bolsa
 * de papas vista desde el piso y el bolsazo. Ticks de 60/s; +x hacia el rival; los pesos suman 30.
 */
import type { GolpeGuion, Guion, PasoGuion } from '../ficha';

const COMBO = ['pina_der_baja', 'pina_izq_baja', 'pina_der', 'pina_izq'] as const;
const PINAS = 24;
const PRIMERA = 18;
/** Ticks entre piña y piña, y lo que se frena en las que se ven en rayos X. */
const CADA = 7;
const FRENO = 16;
/** Las que se ven en rayos X, por número de piña. */
const FUERTES: Readonly<Record<number, GolpeGuion>> = {
  9: { peso: 4, hueso: 'costillas', rayos: 20 },
  16: { peso: 4, hueso: 'craneo', rayos: 20 },
  24: { peso: 5, hueso: 'craneo', rayos: 24 },
};

function rafaga(): { pasos: PasoGuion[]; fin: number } {
  const pasos: PasoGuion[] = [];
  let t = PRIMERA;
  for (let i = 1; i <= PINAS; i++) {
    const pose = COMBO[(i - 1) % COMBO.length]!;
    const fuerte = FUERTES[i];
    const baja = pose.endsWith('_baja');
    const derecha = pose.startsWith('pina_der');
    pasos.push(
      { desde: t, pose },
      {
        desde: t + 2,
        actor: 'rival',
        pose: baja ? 'doblado' : derecha ? 'sacudido' : 'aturdido',
      },
      {
        desde: t + 2,
        impacto: {
          en: { desde: 'rival', x: -0.17, y: baja ? 1.12 : 1.58, lat: derecha ? 0.05 : -0.05 },
          fuerza: fuerte ? 1.15 : 0.5,
        },
        sonido: fuerte ? 'hueso' : 'pinita',
        ...(fuerte
          ? {
              duracion: FRENO,
              golpe: fuerte,
              efectos: ['camara_lenta', 'temblor'] as const,
            }
          : {}),
      },
    );
    t += CADA + (fuerte ? FRENO : 0);
  }
  return { pasos, fin: t };
}

const { pasos: PINAZOS, fin: FIN } = rafaga();
const GIRO = FIN - 6;
/** Un cuarto de vuelta de cámara: alta cuando pasa por atrás de alguno, baja de costado. */
const cuarto = (i: number, altura: number, alturaHasta: number): PasoGuion => ({
  desde: 6 + Math.round((GIRO * i) / 4),
  duracion: Math.round((GIRO * (i + 1)) / 4) - Math.round((GIRO * i) / 4),
  camara: {
    orbita: {
      desde: i * 90,
      hasta: (i + 1) * 90,
      radio: i % 2 ? 2.4 : 2.65,
      radioHasta: i % 2 ? 2.65 : 2.4,
      altura,
      alturaHasta,
      mira: 1.4,
    },
    de: 'yo',
    con: 'rival',
  },
});

/** Cuándo aparece la bolsa, cuándo la revolea y cuándo pega. */
const BOLSA = FIN + 4;
const REVOLEO = BOLSA + 74;
const BOLSAZO = REVOLEO + 24;
const PISO = BOLSAZO + 34;

export const XRAY: Guion = {
  duracion: PISO + 104,
  pasos: [
    {
      desde: 0,
      duracion: 12,
      mover: { a: { x: -0.88, desde: 'rival' }, caminando: true },
      camara: {
        de: 'yo',
        con: 'rival',
        orbita: { desde: -8, hasta: -8, radio: 2.7, altura: 1.5, mira: 1.4 },
      },
    },
    { desde: 0, actor: 'rival', pose: 'mareado', mirar: { a: 'yo' } },
    cuarto(0, 1.45, 3),
    cuarto(1, 3, 1.1),
    cuarto(2, 1.1, 2.9),
    cuarto(3, 2.9, 1.45),
    ...PINAZOS,

    // Pela la bolsa de papas, vista desde el piso.
    { desde: FIN, duracion: 14, mover: { a: { x: -1.55, desde: 'rival' } }, pose: 'bolsa_atras' },
    { desde: FIN, actor: 'rival', pose: 'mareado' },
    {
      desde: BOLSA,
      duracion: REVOLEO - BOLSA,
      ritmo: 'suave',
      utileria: {
        id: 'papas',
        tipo: 'bolsa_papas',
        accion: 'aparecer',
        de: 'yo',
        cuelga: true,
        giro: 24,
      },
      camara: {
        corte: true,
        de: 'yo',
        lateral: true,
        pos: [1.15, 0.14, 0.62],
        mira: [0, 1.15, 0.2],
        hasta: { pos: [0.98, 0.1, 0.42], mira: [0, 1.62, 0.36] },
        fov: 60,
        inclina: -4,
      },
    },
    { desde: BOLSA + 12, pose: 'bolsa_arriba', sonido: 'silbido' },
    {
      desde: BOLSA + 12,
      duracion: 16,
      ritmo: 'frena',
      utileria: { id: 'papas', accion: 'ajustar', giro: -16 },
    },
    {
      desde: BOLSA + 28,
      duracion: 22,
      ritmo: 'suave',
      utileria: { id: 'papas', accion: 'ajustar', giro: 5 },
    },
    { desde: BOLSA + 30, sonido: 'campanita' },

    // La revolea por arriba y se la parte en la cabeza.
    {
      desde: REVOLEO,
      duracion: BOLSAZO - REVOLEO,
      pose: 'bolsa_carga',
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'rival',
        pos: [0.25, 0.85, 2.55],
        mira: [-0.5, 1.5, 0],
        hasta: { pos: [0.1, 1.0, 2.1], mira: [-0.3, 1.5, 0] },
        fov: 50,
      },
    },
    {
      desde: REVOLEO + 2,
      duracion: 14,
      ritmo: 'suave',
      mover: { a: { x: -1.02, desde: 'rival' } },
      utileria: { id: 'papas', accion: 'ajustar', giro: 135 },
    },
    { desde: REVOLEO + 15, pose: 'bolsa_golpe', sonido: 'silbido' },
    {
      desde: REVOLEO + 15,
      duracion: BOLSAZO - REVOLEO - 15,
      ritmo: 'acelera',
      utileria: { id: 'papas', accion: 'ajustar', giro: 218 },
    },
    {
      desde: BOLSAZO,
      duracion: 34,
      utileria: { id: 'papas', accion: 'romper', en: { desde: 'rival', x: -0.08, y: 2.12 } },
      golpe: { peso: 17, hueso: 'craneo', rayos: 30 },
      efectos: ['flash', 'camara_lenta', 'temblor'],
      sonido: 'bolsazo',
    },
    {
      desde: BOLSAZO,
      impacto: { en: { desde: 'rival', x: -0.05, y: 1.78 }, fuerza: 1.6 },
    },
    {
      desde: BOLSAZO,
      impacto: { en: { desde: 'rival', y: 1.6 }, tipo: 'tierra', fuerza: 0.9 },
    },
    { desde: BOLSAZO + 1, actor: 'rival', pose: 'doblado' },
    { desde: BOLSAZO + 27, actor: 'rival', pose: 'ko_seco' },

    // Las papas pican y ruedan por el piso, con la cámara apoyada ahí.
    {
      desde: PISO,
      duracion: 104,
      ritmo: 'frena',
      sonido: 'papas',
      camara: {
        corte: true,
        de: 'rival',
        pos: [0.15, 0.13, 2.5],
        mira: [0.1, 0.72, 0],
        hasta: { pos: [0.4, 0.24, 2.9], mira: [0.3, 0.55, 0] },
        fov: 46,
      },
    },
    {
      desde: PISO + 14,
      impacto: { en: { desde: 'rival', x: 0.9, y: 0.05 }, tipo: 'polvo', fuerza: 1.1 },
      efectos: ['temblor'],
      sonido: 'caida',
    },
    { desde: PISO + 30, pose: 'festejo_corto' },
    { desde: PISO + 84, duracion: 20, efectos: ['fundido'] },
  ],
};
