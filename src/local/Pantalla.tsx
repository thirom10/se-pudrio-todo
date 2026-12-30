/**
 * Dibuja la escena: entera con sus efectos (`Posproceso`), o una vez por jugador, cada una en su parte de la pantalla.
 * Dividida va sin brillo ni viñeta, y si la compu no llega primero se van las sombras y después baja la resolución.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera } from 'three';
import { Posproceso } from '../scenes/Posproceso';
import { medir } from '../scenes/calidad';
import { NIVELES_DIVIDIDA, nivelInicial, recuadrosDe } from './division';
import type { Forma } from './division';
import { acomodarLuces, devolver, dibujar } from './dibujar';
import { EnDivision } from './porVista';
import type { Division } from './porVista';

/** Va adentro del Canvas, con la escena adentro. */
export function Pantalla({
  cuantas,
  forma,
  sombraPorVista = true,
  children,
}: {
  cuantas: number;
  forma: Forma;
  /** Las sombras siguen a cada jugador. Si alcanza con las mismas para todos, se calculan una sola vez. */
  sombraPorVista?: boolean;
  children: ReactNode;
}) {
  const division = useMemo<Division | null>(
    () =>
      cuantas < 2
        ? null
        : {
            camaras: Array.from({ length: cuantas }, () => new PerspectiveCamera()),
            medidas: Array.from({ length: cuantas }, () => ({ width: 1, height: 1 })),
            antes: new Set(),
          },
    [cuantas],
  );
  return (
    <EnDivision.Provider value={division}>
      {children}
      {division ? (
        <Dividida key={cuantas} division={division} forma={forma} sombraPorVista={sombraPorVista} />
      ) : (
        <Posproceso />
      )}
    </EnDivision.Provider>
  );
}

/** Cada tantos cuadros se fija si apareció una luz nueva. */
const CADA = 30;

function Dividida({
  division,
  forma,
  sombraPorVista,
}: {
  division: Division;
  forma: Forma;
  sombraPorVista: boolean;
}) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const get = useThree((s) => s.get);
  const setDpr = useThree((s) => s.setDpr);
  const { length: cuantas } = division.camaras;
  const partes = useMemo(() => recuadrosDe(cuantas, forma), [cuantas, forma]);
  const [nivel, setNivel] = useState(() => nivelInicial(cuantas, sombraPorVista));
  const medidor = useRef({ nivel, lento: 0 });
  const cuadro = useRef(0);
  const { dpr, sombras } = NIVELES_DIVIDIDA[nivel]!;

  useEffect(() => setDpr(Math.min(window.devicePixelRatio, dpr)), [dpr, setDpr]);
  useEffect(() => {
    cuadro.current = 0;
  }, [sombras]);
  useEffect(() => () => devolver(gl, scene, get().size), [gl, scene, get]);

  // Prioridad 1: reemplaza el dibujo automático de R3F y corre después de mover todo.
  useFrame(({ camera, size, clock }, dt) => {
    medidor.current = medir(medidor.current, dt, NIVELES_DIVIDIDA.length - 1);
    if (medidor.current.nivel !== nivel) setNivel(medidor.current.nivel);
    // La primera vez hace falta calcularlas aunque después no se vean.
    const falta = cuadro.current++ % CADA === 0 && acomodarLuces(scene, sombras);
    const cuales = !sombras && !falta ? 'ninguna' : sombraPorVista ? 'todas' : 'la primera';
    dibujar(gl, { scene, camera, size, clock, partes, division, sombras: cuales }, dt);
  }, 1);
  return null;
}
