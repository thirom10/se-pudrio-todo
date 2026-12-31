/** Lo de la escuela que lleva dibujo, alumbra o se mueve. */
import { useMemo } from 'react';
import type { V3 } from '../../../scenes/encuadres';
import { Pintado } from '../../../stages/comun/Pintado';
import type { Plano } from '../../../stages/comun/Pintado';
import { ATLAS } from '../../../stages/escuela/atlas';
import type { Dibujado } from '../../../stages/escuela/atlas';
import { Bandera } from '../../escena/Bandera';
import { Carteles } from '../../escena/Carteles';
import { PISO } from '../../escena/cinta';
import { Luces } from '../../escena/Luces';
import { Terreno } from '../../escena/terreno';
import { puntoEn } from '../../motor/pista';
import type { Pista } from '../../motor/tipos';
import { ATLAS_RECREO, CARTELES_ESCUELA } from './carteles';
import { PASILLO } from './datos';
import { tubosDelPasillo } from './pasillo';
import {
  ACTO,
  FRENTE,
  KIOSCO,
  MASTIL,
  MODULO,
  MURAL,
  PARED,
  TALLER,
  lugarDelFrente,
} from './lugares';

/** Pegado al frente, en sus propias medidas (`frente.ts`). */
const DEL_FRENTE: readonly Plano<Dibujado>[] = [
  { dibujo: 'portero', pos: [-6.3, 1.78, -6.93], tam: [5.2, 2.7] },
  { dibujo: 'aulaAbajo', pos: [4.84, 1.78, -6.93], tam: [5.1, 2.7] },
  { dibujo: 'aulaAbajo', pos: [9, 1.78, -6.93], tam: [2.9, 2.7] },
  { dibujo: 'aula', pos: [-6.3, 5.28, -6.93], tam: [5.2, 2.2] },
  { dibujo: 'aula', pos: [-0.67, 5.28, -6.93], tam: [5.4, 2.2] },
  { dibujo: 'bloqueBlanco', pos: [-12.5, 1.6, -5.48], tam: [6.95, 3.2] },
  { dibujo: 'bloqueGris', pos: [-12.5, 5.1, -5.48], tam: [6.95, 3.8] },
  { dibujo: 'aula', pos: [-13.2, 5.45, -5.46], tam: [4.4, 1.7] },
];
const CALCOS_DEL_FRENTE: readonly Plano<Dibujado>[] = [
  { dibujo: 'letrero', pos: [0.6, 3.72, -6.76], tam: [4.9, 1.03] },
  { dibujo: 'escudo', pos: [-2.5, 3.72, -6.76], tam: [0.82, 0.98] },
  { dibujo: 'tecnica', pos: [-10.6, 3.62, -5.44], tam: [3.4, 1] },
  { dibujo: 'forzado', pos: [13.4, 1.75, -1.18], tam: [5.4, 1.74] },
  { dibujo: 'promo', pos: [13.4, 5.2, -1.18], tam: [3.6, 1.6] },
];
const DEL_KIOSCO: readonly Plano<Dibujado>[] = [
  { dibujo: 'ladrillo', pos: [0, 0.48, 0.02], tam: [6, 0.96] },
  { dibujo: 'golosinas', pos: [0, 1.75, 0.03], tam: [4.4, 1.6] },
  { dibujo: 'kiosco', pos: [0, 3.1, 0.12], tam: [6, 1] },
  { dibujo: 'precios', pos: [2.62, 1.7, 0.04], tam: [0.8, 1.02] },
];

export function ExtrasEscuela({ pista }: { pista: Pista }) {
  const { frente, kiosco, deLaEscuela, delRecreo } = useMemo(() => armar(pista), [pista]);
  return (
    <>
      <Carteles atlas={ATLAS_RECREO} pista={pista} carteles={CARTELES_ESCUELA} largada="largada" />
      <Pintado atlas={ATLAS_RECREO} planos={delRecreo} />
      <Pintado atlas={ATLAS} planos={deLaEscuela} />
      <group position={frente.pos} rotation-y={frente.giro} scale={FRENTE.escala}>
        <Pintado atlas={ATLAS} planos={DEL_FRENTE} />
        <Pintado atlas={ATLAS} planos={CALCOS_DEL_FRENTE} tipo="calco" />
        <Bandera pos={[-7.6, 0, -2.2]} alto={9.4} ancho={3.4} />
      </group>
      <group position={kiosco.pos} rotation-y={kiosco.giro}>
        <Pintado atlas={ATLAS} planos={DEL_KIOSCO} />
      </group>
      <Bandera pos={MASTIL} alto={13} ancho={5.4} giro={0.3} />
      <Luces pista={pista} armar={tubosDelPasillo} />
    </>
  );
}

function armar(pista: Pista) {
  const t = new Terreno(pista);
  const enPista = (s: number, y: number): { pos: V3; giro: V3 } => {
    const p = puntoEn(pista, s, 0);
    return { pos: [p.x, p.y + y, p.z], giro: [0, p.rumbo + Math.PI, 0] };
  };
  const deLaEscuela: Plano<Dibujado>[] = [
    { dibujo: 'mural', pos: [MURAL.x, 4.2, MURAL.z], tam: [18, 7.4], giro: [0, Math.PI / 2, 0] },
    // El pasacalle de los egresados, cruzado a la salida del pasillo.
    { dibujo: 'pasacalle', ...enPista(238, 7.6), tam: [14, 3.4] },
  ];
  // Los pizarrones de las aulas, atrás de los ventanales del pasillo.
  for (let s = PASILLO.desde + MODULO * 1.5, i = 0; s < PASILLO.hasta; s += MODULO * 2, i++)
    for (const lado of [1, -1] as const) {
      const { x, z, giro } = t.costado(s, lado, PARED);
      deLaEscuela.push({
        dibujo: (i + (lado > 0 ? 1 : 0)) % 5 === 2 ? 'portero' : 'aula',
        pos: [x + Math.sin(giro) * 0.03, PISO + 3, z + Math.cos(giro) * 0.03],
        tam: [3, 1.8],
        giro: [0, giro, 0],
      });
    }
  const delRecreo: Plano<Parameters<typeof ATLAS_RECREO.planoDe>[0]>[] = [
    { dibujo: 'salida', ...enPista(PASILLO.hasta - 4, 6.4), tam: [6, 1.5] },
    ...[1, -1].map((l) => ({
      dibujo: 'taller' as const,
      pos: [TALLER.x, TALLER.alto - 0.6, TALLER.z + l * (TALLER.fondo / 2 + 0.16)] as V3,
      tam: [14, 2.1] as const,
      giro: [0, l > 0 ? 0 : Math.PI, 0] as V3,
    })),
    // El de cartón mira al patio.
    {
      dibujo: 'cabildo',
      pos: [ACTO.x, 5.1, ACTO.z + 14.34],
      tam: [4.6, 1.1],
      giro: [0, Math.PI, 0],
    },
  ];
  const k = t.costado(KIOSCO.s, KIOSCO.lado, 4);
  return {
    frente: lugarDelFrente(pista),
    kiosco: { pos: [k.x, PISO, k.z] as V3, giro: k.giro },
    deLaEscuela,
    delRecreo,
  };
}
