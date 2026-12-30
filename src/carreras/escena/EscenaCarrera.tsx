/** Todo lo que se ve en la carrera. */
import { useMemo } from 'react';
import { obtenerPersonaje } from '../../characters/registro';
import { miKart, useCarreras } from '../estado';
import type { Carrera } from '../motor/tipos';
import type { FichaPista } from '../pistas/fichaPista';
import { CamaraDeCarrera } from './CamaraDeCarrera';
import { Circuito } from './Circuito';
import { Cosas, Semaforo } from './Cosas';
import { Horno } from './Horno';
import { FantasmaEnPista } from './FantasmaEnPista';
import { KartEnPista } from './KartEnPista';
import { Particulas } from './Particulas';

const CENTRO = { x: 0, y: 0, z: 0 };
const foco = (vista: number) => miKart(useCarreras.getState().carrera, vista) ?? CENTRO;

export function EscenaCarrera({ ficha, carrera }: { ficha: FichaPista; carrera: Carrera }) {
  const fichas = useMemo(
    () => carrera.karts.map((k) => obtenerPersonaje(k.id)).filter((f) => f !== undefined),
    [carrera],
  );
  // El fantasma puede ser de otro personaje: también hay que tenerlo listo.
  const deFantasma = useCarreras((s) => s.fantasma?.corredor ?? null);
  const aHornear = useMemo(() => {
    const otro = obtenerPersonaje(deFantasma ?? '');
    return otro && !fichas.includes(otro) ? [...fichas, otro] : fichas;
  }, [fichas, deFantasma]);
  const numero = useCarreras((s) => s.numero);
  const cuantas = useCarreras((s) => s.vistas.length);
  return (
    <>
      <Circuito ficha={ficha} pista={carrera.pista} foco={foco} />
      <Semaforo pista={carrera.pista} />
      <group key={numero}>
        <Cosas />
        {fichas.map((f, n) => (
          <KartEnPista key={f.id} ficha={f} n={n} />
        ))}
        <FantasmaEnPista />
        <Particulas polvo={ficha.colores.banquina} />
        {Array.from({ length: cuantas }, (_, i) => (
          <CamaraDeCarrera key={i} vista={i} />
        ))}
      </group>
      <Horno fichas={aHornear} />
    </>
  );
}
