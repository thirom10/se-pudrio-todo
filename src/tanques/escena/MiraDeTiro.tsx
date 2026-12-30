/**
 * Unos puntitos que muestran por dónde va a salir el tiro y su primer rebote. Desde atrás del tanque no se ve el
 * ángulo de las paredes como desde arriba: sin esto, pegarle a alguien de rebote sería pura suerte.
 */
import { useRef } from 'react';
import { MeshBasicMaterial, Object3D, SphereGeometry } from 'three';
import type { InstancedMesh } from 'three';
import { unaVez } from '../../scenes/geometria';
import { usePorVista } from '../../local/porVista';
import { useTanques } from '../estado';
import { CANON } from '../motor/constantes';
import { trazar } from '../motor/choques';
import { TIROS } from '../motor/poderes';
import { ALTO_DE_TIRO } from './modeloTanque';
import { dondeSeVe } from './visto';

const CADA = 0.85;
const CUANTOS = 46;
/** Después de rebotar se ve hasta acá nomás: que haya que calcular. */
const REBOTE = 13;
const PUNTO = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 });
const pieza = new Object3D();

export function MiraDeTiro() {
  const malla = useRef<InstancedMesh>(null);
  // Cada uno ve solo la suya.
  usePorVista(({ vista, clock }) => {
    const m = malla.current;
    const { partida: s, vistas } = useTanques.getState();
    const suya = vistas[vista];
    if (!m || !s || !suya) return;
    const { yo, mirando, atras } = suya;
    const t = s.tanques[yo]!;
    m.count = 0;
    if (!t.vive || mirando !== yo || atras || s.fase !== 'ronda' || t.poder === 'minas') return;
    const { x, z, torreta } = dondeSeVe(t);
    const largo = CADA * CUANTOS;
    const camino = trazar(s.lab, { x, z }, Math.sin(torreta), Math.cos(torreta), {
      ...{ largo, rebotes: 1 },
      radio: t.poder ? (t.poder === 'laser' ? 0 : TIROS[t.poder].radio) : TIROS.bala.radio,
    });
    let n = 0;
    // Van corriendo hacia adelante, para que se lea para dónde.
    let falta = CANON + 0.3 + ((clock.elapsedTime * 1.6) % 1) * CADA;
    for (let i = 1; i < camino.length; i++) {
      const [[ax, az], [bx, bz]] = [camino[i - 1]!, camino[i]!];
      const mide = Math.hypot(bx - ax, bz - az);
      const hasta = i === 1 ? mide : Math.min(mide, REBOTE);
      for (; falta < hasta && n < CUANTOS; falta += CADA) {
        const k = falta / mide;
        const lejos = i === 1 ? 1 - falta / (largo * 1.3) : 0.7 * (1 - falta / REBOTE);
        pieza.position.set(ax + (bx - ax) * k, ALTO_DE_TIRO, az + (bz - az) * k);
        pieza.scale.setScalar(0.03 + 0.045 * lejos);
        pieza.updateMatrix();
        m.setMatrixAt(n++, pieza.matrix);
      }
      falta -= mide;
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={malla}
      args={[unaVez('tanques-punto', () => new SphereGeometry(1, 8, 6)), PUNTO, CUANTOS]}
      frustumCulled={false}
    />
  );
}
