import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { Mesh } from 'three';
import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import { cuarto, partidaDe, pasoDe } from '../../escena/ayudas';
import type { Leer } from '../../escena/comunes';
import { PATEA, RETADO, tropieza } from '../../escena/poses';
import { ARCO, CANCHA, ESQUINA, FALTA, PATADA, PELOTA } from './motor';
import type { Futbol } from './motor';

const COLOR_DE_EQUIPO = ['#ff4d4d', '#4c9bff'] as const;

const cancha = (o: Obra) => {
  cuarto(o, 11, -CANCHA.z - 2.4, '#56627c');
  const linea = (x: number, z: number, w: number, d: number) =>
    o.caja([x, 0.022, z], [w, 0.012, d], '#f2efe6');
  // El pasto, en franjas de dos verdes; en las puntas se angosta con la curva de las esquinas.
  const PASTO = 98;
  for (let k = 0; k < PASTO; k++) {
    const ancho = (CANCHA.x * 2) / PASTO;
    const x = -CANCHA.x + (k + 0.5) * ancho;
    const dx = Math.max(0, Math.abs(x) - (CANCHA.x - ESQUINA));
    o.caja(
      [x, 0.005, 0],
      [ancho, 0.02, (CANCHA.z - ESQUINA + Math.sqrt(ESQUINA ** 2 - dx ** 2)) * 2],
      Math.floor((k * 8) / PASTO) % 2 ? '#3f9a4c' : '#378c44',
    );
  }
  for (const s of [-1, 1]) {
    linea(0, s * (CANCHA.z - 0.05), (CANCHA.x - ESQUINA) * 2, 0.08);
    linea(s * (CANCHA.x - 0.05), 0, 0.08, (CANCHA.z - ESQUINA) * 2);
    linea(s * (CANCHA.x - 1.7), 0, 0.08, 4.6);
    for (const z of [-2.3, 2.3]) linea(s * (CANCHA.x - 0.85), z, 1.7, 0.08);
    // Los tabiques hacen de baranda, con el hueco del arco.
    o.bloque(
      [0, 0, s * (CANCHA.z + 0.1)],
      [(CANCHA.x - ESQUINA) * 2, s > 0 ? 0.25 : 0.7, 0.18],
      '#c9935c',
    );
    const tramo = CANCHA.z - ESQUINA - ARCO.z;
    for (const z of [-1, 1])
      o.bloque([s * (CANCHA.x + 0.1), 0, z * (ARCO.z + tramo / 2)], [0.18, 0.7, tramo], '#c9935c');
    // El arco, del color del que ataca para ahí.
    const color = COLOR_DE_EQUIPO[s > 0 ? 0 : 1];
    for (const z of [-1, 1])
      o.bloque([s * CANCHA.x, 0, z * ARCO.z], [0.12, ARCO.alto, 0.12], color);
    o.caja([s * CANCHA.x, ARCO.alto, 0], [0.12, 0.12, ARCO.z * 2 + 0.12], color);
    for (let k = 0; k <= 6; k++)
      o.bloque(
        [s * (CANCHA.x + ARCO.fondo), 0, (k / 3 - 1) * ARCO.z],
        [0.03, ARCO.alto * 0.8, 0.03],
        '#e8e4da',
      );
    for (let k = 1; k < 5; k++)
      o.caja([s * (CANCHA.x + ARCO.fondo), k * 0.27, 0], [0.03, 0.03, ARCO.z * 2], '#e8e4da');
  }
  // Las esquinas, redondas: la baranda y la línea acompañan la curva.
  const PARTES = 7;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (let k = 0; k < PARTES; k++) {
        const a = ((k + 0.5) / PARTES) * (Math.PI / 2);
        const [x, z] = [sx * Math.cos(a), sz * Math.sin(a)];
        const giro = Math.atan2(x, z);
        const largo = (radio: number) => (radio * Math.PI) / 2 / PARTES + 0.05;
        const alto = sz > 0 ? 0.25 : 0.7;
        const en = (radio: number, y: number): [number, number, number] => [
          sx * (CANCHA.x - ESQUINA) + x * radio,
          y,
          sz * (CANCHA.z - ESQUINA) + z * radio,
        ];
        o.caja(en(ESQUINA + 0.1, alto / 2), [largo(ESQUINA + 0.19), alto, 0.18], '#c9935c', [
          0,
          giro,
          0,
        ]);
        o.caja(en(ESQUINA - 0.05, 0.022), [largo(ESQUINA), 0.012, 0.08], '#f2efe6', [0, giro, 0]);
      }
  linea(0, 0, 0.08, CANCHA.z * 2);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    o.caja([Math.cos(a) * 1.3, 0.022, Math.sin(a) * 1.3], [0.08, 0.012, 0.35], '#f2efe6', [
      0,
      -a,
      0,
    ]);
  }
};

const leer: Leer<Futbol> = (s, i, t) => {
  const c = s.gente[i]!;
  const base = { x: c.x, z: c.z, rumbo: c.rumbo, aro: COLOR_DE_EQUIPO[c.equipo] };
  if (s.fase === 'fin')
    return s.puestos![i] === 1
      ? { ...base, rumbo: 0, pose: {}, festeja: true }
      : { ...base, rumbo: 0, pose: RETADO };
  if (c.tumbado > 0)
    return c.tumbado > FALTA.tumba - 12
      ? { ...base, pose: tropieza(t), rapidez: 34 }
      : { ...base, pose: poseEscena('ko', t), caida: 10 };
  if (s.festejo > 0 && s.ultimo === c.equipo)
    return { ...base, rumbo: 0, pose: poseEscena('win', t + i * 0.2) };
  if (c.espera > PATADA.espera - 10) return { ...base, pose: PATEA, rapidez: 40 };
  return { ...base, pose: pasoDe(c, t) };
};

let cuero: CanvasTexture | null = null;
/** Pelota de papel abollado con cinta: es una oficina. */
function texturaDePelota(): CanvasTexture {
  if (cuero) return cuero;
  const c = document.createElement('canvas');
  [c.width, c.height] = [128, 64];
  const g = c.getContext('2d')!;
  g.fillStyle = '#fdfaf2';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#22242b';
  for (const [x, y] of [
    [16, 16],
    [58, 12],
    [100, 18],
    [36, 40],
    [80, 42],
    [120, 46],
  ] as const) {
    g.beginPath();
    g.arc(x, y, 8, 0, Math.PI * 2);
    g.fill();
  }
  cuero = new CanvasTexture(c);
  cuero.colorSpace = SRGBColorSpace;
  return cuero;
}

function Pelota() {
  const malla = useRef<Mesh>(null);
  useFrame((_, dt) => {
    const s = partidaDe<Futbol>();
    const { current: m } = malla;
    if (!s || !m) return;
    const p = s.pelota;
    const k = Math.hypot(m.position.x - p.x, m.position.z - p.z) > 2 ? 1 : Math.min(1, dt * 40);
    m.position.x += (p.x - m.position.x) * k;
    m.position.z += (p.z - m.position.z) * k;
    m.position.y = p.y + PELOTA;
    if (s.fase === 'cuenta') return;
    m.rotation.x += (p.vz / PELOTA) * dt;
    m.rotation.z -= (p.vx / PELOTA) * dt;
  });
  return (
    <mesh ref={malla} castShadow>
      <sphereGeometry args={[PELOTA, 24, 16]} />
      <meshLambertMaterial map={texturaDePelota()} />
    </mesh>
  );
}

export function EscenaDeFutbol() {
  return (
    <>
      <Decorado armar={cancha} />
      <Pelota />
      <Gente leer={leer} />
      <Efectos<Futbol>
        // El festejo del gol sale del arco, no del que la metió.
        donde={(s, i) => (s.festejo > 95 ? s.pelota : s.gente[i]!)}
      />
      <Camara centro={[0, 0, 0]} medioX={CANCHA.x + 0.8} medioZ={CANCHA.z} grados={50} />
    </>
  );
}
