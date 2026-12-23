/**
 * Saca una vista panorámica de cada escenario para la lista del selector de mapa, igual que
 * `Fotos.tsx` con los personajes: un escenario nuevo tiene la suya sin que nadie la dibuje.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { PerspectiveCamera, Scene } from 'three';
import { Fondo } from '../stages/Decorado';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { claveDeMapa, useFotos } from '../ui/fotos';
import { ordenarMapas } from '../ui/mapas';
import { escenarios } from '../stages/registro';
import { fotografiar } from './fotografiar';

const ANCHO = 896;
const ALTO = 160;
/** Se espera a que el menú esté andando y después se saca de a una. */
const DEMORA = 900;
const CUADROS = 3;

export function FotosDeMapas() {
  const [i, setI] = useState(-1);
  useEffect(() => {
    const espera = setTimeout(() => setI(0), DEMORA);
    return () => clearTimeout(espera);
  }, []);
  const ficha = ordenarMapas(escenarios)[i];
  return ficha ? <Foto key={ficha.id} ficha={ficha} alTerminar={() => setI(i + 1)} /> : null;
}

function Foto({ ficha, alTerminar }: { ficha: FichaEscenario; alTerminar: () => void }) {
  const escena = useMemo(() => new Scene(), []);
  const cuadros = useRef(0);
  useFrame(({ gl }) => {
    if (++cuadros.current !== CUADROS) return;
    const camara = new PerspectiveCamera(26, ANCHO / ALTO, 0.1, 80);
    camara.position.set(0, 1.9, 6);
    camara.lookAt(0, 2, -4);
    const foto = fotografiar(gl, escena, camara, ANCHO, ALTO);
    if (foto) useFotos.getState().guardar(claveDeMapa(ficha.id), foto);
    alTerminar();
  });
  return createPortal(<Fondo ficha={ficha} escritoriosEnPie={false} produccionCaida />, escena);
}
