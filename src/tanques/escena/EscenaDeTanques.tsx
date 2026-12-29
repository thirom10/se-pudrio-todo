/** Todo lo que se ve en una partida. */
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { useTanques } from '../estado';
import { seVen } from '../motor/choques';
import type { Partida } from '../motor/tipos';
import { CamaraDeTanque } from './CamaraDeTanque';
import { Cosas } from './Cosas';
import { Efectos } from './Efectos';
import { MiraDeTiro } from './MiraDeTiro';
import { Mundo } from './Mundo';
import { TanqueEnEscena } from './TanqueEnEscena';
import { dondeSeVe, etiquetas } from './visto';

const CENTRO = { x: 0, z: 0 };
const foco = () => {
  const { partida, mirando } = useTanques.getState();
  return partida?.tanques[mirando] ?? CENTRO;
};

export function EscenaDeTanques({ partida }: { partida: Partida }) {
  const numero = useTanques((s) => s.numero);
  const fichas = useTanques((s) => s.fichas);
  // Cambia con cada ronda.
  const lab = useTanques((s) => s.partida?.lab) ?? partida.lab;
  return (
    <>
      <Mundo lab={lab} foco={foco} />
      <group key={numero}>
        {fichas.map((f, n) => (
          <TanqueEnEscena key={n} n={n} ficha={f} />
        ))}
        <Cosas />
        <MiraDeTiro />
        <Efectos />
        <CamaraDeTanque />
        <Nombres />
      </group>
    </>
  );
}

const punto = new Vector3();

/** Lleva cada nombre arriba de la cabeza del suyo. Si hay una pared en el medio no se ve: sería espiar. */
function Nombres() {
  const size = useThree((s) => s.size);
  useFrame(({ camera }) => {
    const { partida: s, mirando } = useTanques.getState();
    s?.tanques.forEach((t, i) => {
      const e = etiquetas[i];
      if (!e) return;
      const v = dondeSeVe(t);
      punto.set(v.x, 2.55, v.z).project(camera);
      const adentro = punto.z < 1 && Math.abs(punto.x) < 1.05 && Math.abs(punto.y) < 1.05;
      const ojo = { x: camera.position.x, z: camera.position.z };
      const seVe =
        t.vive && adentro && (s.fase === 'cuenta' || (i !== mirando && seVen(s.lab, ojo, v)));
      e.style.visibility = seVe ? 'visible' : 'hidden';
      if (seVe)
        e.style.transform = `translate(${(((punto.x + 1) / 2) * size.width).toFixed(1)}px, ${(((1 - punto.y) / 2) * size.height).toFixed(1)}px) translate(-50%, -100%)`;
    });
  });
  return null;
}
