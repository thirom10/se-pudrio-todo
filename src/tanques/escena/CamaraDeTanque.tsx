/** Lleva la cámara a la toma de `camara.ts`: la vista de arriba al empezar, atrás del tanque al jugar. */
import { useMemo, useRef } from 'react';
import { PerspectiveCamera } from 'three';
import { vueltaCorta } from '../../carreras/motor/azar';
import { fovPara } from '../../local/division';
import { useCamaraDe } from '../../local/porVista';
import { crearLector, useTanques } from '../estado';
import { miradas } from '../mirada';
import { TICKS_CUENTA } from '../motor/constantes';
import { FOV, lugarAtras, mezclar, tomaAlrededor, tomaDeArriba, tomaDeTanque } from './camara';
import type { Toma } from './camara';
import { dondeSeVe } from './visto';

/** La cuenta: qué parte se ve todo de arriba y cuándo la cámara ya llegó al tanque. */
const DE_ARRIBA = 0.38;
const LLEGA = 0.86;

export function CamaraDeTanque({ vista = 0 }: { vista?: number }) {
  const leer = useMemo(() => crearLector(), []);
  const d = useRef({ rumbo: 0, lejos: 0, quien: -1, ronda: 0, temblor: 0, alza: 0 }).current;

  useCamaraDe(vista, ({ camera, clock, size }, dtReal) => {
    const { partida: s, vistas, pausado } = useTanques.getState();
    const suya = vistas[vista];
    if (!s || !suya) return;
    const { mirando, yo, atras } = suya;
    const mirada = miradas[vista]!;
    const aspecto = size.width / Math.max(1, size.height);
    const fov = fovPara(aspecto, FOV);
    const t = s.tanques[mirando]!;
    const v = dondeSeVe(t);
    const dt = pausado ? 0 : Math.min(dtReal, 0.1);
    leer((x) => {
      const donde = 'x' in x ? Math.hypot(x.x - v.x, x.z - v.z) : 99;
      if (x.tipo === 'tiro' && x.de === mirando) d.temblor = Math.max(d.temblor, 0.12);
      if (x.tipo === 'laser' && x.de === mirando) d.temblor = 0.25;
      if (x.tipo === 'estalla') d.temblor = Math.max(d.temblor, 0.5 * (1 - donde / 14));
      if (x.tipo === 'baja') d.temblor = Math.max(d.temblor, x.a === yo ? 0.8 : 0.6 - donde / 20);
    });

    // Detrás del tanque propio; mirando a otro, para donde apunta.
    const sigue = mirando === yo ? v.rumbo : v.torreta;
    if (d.quien !== mirando || d.ronda !== s.ronda) {
      Object.assign(d, { quien: mirando, ronda: s.ronda, rumbo: sigue, lejos: 1 });
    }
    // Llega un poco tarde al giro, así se siente el peso del tanque.
    if (mirada.suelta) d.rumbo = mirada.rumbo;
    else d.rumbo += vueltaCorta(sigue - d.rumbo) * (1 - Math.exp(-dt * 11));
    mirada.camara = d.rumbo;
    d.alza += (mirada.alza - d.alza) * (1 - Math.exp(-dt * 24));
    const rumbo = atras && t.vive ? d.rumbo + Math.PI : d.rumbo;
    // Se acerca de golpe, para no pasar por adentro de una pared, y se aleja de a poco.
    const hay = lugarAtras(s.lab, v.x, v.z, rumbo);
    d.lejos = Math.min(hay, d.lejos + (hay - d.lejos) * (1 - Math.exp(-dt * 5)));

    let toma: Toma;
    if (s.fase === 'fin' || (!t.vive && s.fase !== 'cuenta')) {
      const giro = clock.elapsedTime * 0.7;
      toma = tomaAlrededor(s.lab, v.x, v.z, giro, s.fase === 'fin' ? 5 : 4.6, 2.7);
    } else toma = tomaDeTanque(v.x, v.z, rumbo, d.lejos, d.alza);
    if (s.fase === 'cuenta') {
      const q = (s.faseTicks / TICKS_CUENTA - DE_ARRIBA) / (LLEGA - DE_ARRIBA);
      const k = Math.max(0, Math.min(1, q));
      d.lejos = hay;
      toma = mezclar(
        tomaDeArriba(s.lab, aspecto, fov),
        tomaDeTanque(v.x, v.z, rumbo, hay),
        k * k * (3 - 2 * k),
      );
    }

    camera.position.set(toma.x, toma.y, toma.z);
    if (d.temblor > 0.004) {
      // Sacude la mirada y no el lugar: moviéndola se metería en la pared.
      const f = d.temblor * 0.35;
      toma.mx += Math.sin(clock.elapsedTime * 91) * f;
      toma.my += Math.sin(clock.elapsedTime * 113 + 1) * f;
      d.temblor *= Math.exp(-dt * 7);
    }
    camera.lookAt(toma.mx, toma.my, toma.mz);
    if (camera instanceof PerspectiveCamera && Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}
