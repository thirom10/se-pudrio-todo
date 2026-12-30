/**
 * La gente alrededor: arma la ronda, salta con los golpazos y es contra la que se rebota. En la oficina hay
 * paredes, así que ahí solo quedan los carteles. Cada montoncito es una sola malla que sube y baja.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { Fundido } from '../../scenes/Fundido';
import { pisoEn } from '../../scenes/marco';
import { Persona, Taco } from '../../stages/comun/Persona';
import type { Aspecto, Pose } from '../../stages/comun/Persona';
import { Pintado } from '../../stages/comun/Pintado';
import type { Plano } from '../../stages/comun/Pintado';
import type { FichaEscenario } from '../../stages/fichaEscenario';
import { usePorVista } from '../../local/porVista';
import { useBardo } from '../estado';
import type { Suceso } from '../motor/tipos';
import { CARTELES, PARA_LLEVAR } from './carteles';
import { armarRonda, estorban } from './ronda';
import type { Montoncito, Parado } from './ronda';
import { crearLector } from './visto';

const PIELES = ['#d9a47c', '#c98f68', '#e3b48f', '#a9714d'];
const ROPAS = [
  '#8c2f2b',
  '#2f4d73',
  '#3c6b45',
  '#d8d2c4',
  '#4a4f57',
  '#7a5a9a',
  '#c98a2b',
  '#23262d',
];
const PANTALONES = ['#2b3f5c', '#3a3d42', '#5a4a3a', '#23262d'];
const PELOS = ['#1d1613', '#3a261a', '#6b6258', '#17120f', '#8a5a2c'];
const PEINADOS = ['corto', 'largo', 'corto', 'rodete', 'gorro', 'pelado'] as const;
/** Casi todos filmando: nadie separa. */
const POSES: readonly Pose[] = [
  'celular',
  'celular',
  'charla',
  'celular',
  'brazos-cruzados',
  'mate',
];

const uno = <T,>(lista: readonly T[], dado: number, salto: number): T =>
  lista[Math.floor(dado * 997 * salto) % lista.length]!;

const aspectoDe = (d: number): Aspecto => ({
  piel: uno(PIELES, d, 1),
  ropa: uno(ROPAS, d, 3),
  pantalon: uno(PANTALONES, d, 5),
  pelo: uno(PELOS, d, 7),
  peinado: uno(PEINADOS, d, 11),
  ...(d > 0.6 ? { detalle: uno(ROPAS, d, 13) } : {}),
  ...(d < 0.25 ? { barba: true } : {}),
});

/** Uno de cada tantos lleva un cartel. */
const llevaCartel = (p: Parado): boolean => p.dado > 0.78;

/** Cuánto entusiasma cada cosa. */
const ANIMA: Readonly<Partial<Record<Suceso['tipo'], number>>> = {
  golpe: 0.08,
  rodillazo: 0.12,
  estampar: 0.7,
  lanzar: 0.35,
  choque: 0.7,
  atropello: 0.6,
  gente: 0.8,
  furia: 1,
  rompe: 0.6,
  eliminado: 1,
  contra: 0.5,
  regalo: 0.6,
  cambia: 1.2,
  arranca: 1,
  fin: 1,
};

export function Gente({ escenario }: { escenario: FichaEscenario }) {
  const ronda = useMemo(() => armarRonda(escenario), [escenario]);
  const leer = useMemo(() => crearLector(), []);
  const animo = useRef(0.6);
  useFrame((_, dt) => {
    leer((s) => {
      animo.current = Math.min(1.2, animo.current + (ANIMA[s.tipo] ?? 0));
    });
    const { pelea } = useBardo.getState();
    const piso = pelea?.fase === 'fin' ? 0.8 : 0.12;
    animo.current += (piso - animo.current) * (1 - Math.exp(-Math.min(dt, 0.1) * 0.9));
  });
  return ronda.map((m, i) => (
    <Monton key={i} n={i} monton={m} escenario={escenario} animo={animo} />
  ));
}

function Monton({
  n,
  monton: { lado, gente },
  escenario,
  animo,
}: {
  n: number;
  monton: Montoncito;
  escenario: FichaEscenario;
  animo: { readonly current: number };
}) {
  const g = useRef<Group>(null);
  const planos = useMemo(
    () =>
      gente.filter(llevaCartel).map((p): Plano<(typeof PARA_LLEVAR)[number]> => ({
        dibujo: uno(PARA_LLEVAR, p.dado, 17),
        pos: [
          p.x + Math.sin(p.giro) * 0.2,
          pisoEn(escenario, p.x, p.z) + 2.28,
          p.z + Math.cos(p.giro) * 0.2,
        ],
        tam: [0.82, 0.52],
        giro: [0, p.giro, 0],
      })),
    [gente, escenario],
  );
  useFrame(({ clock }) => {
    const o = g.current;
    if (!o) return;
    const t = clock.elapsedTime;
    // Cada montoncito a su tiempo.
    const salto = Math.abs(Math.sin(t * (4.2 + (n % 3) * 0.6) + n * 1.7));
    o.position.y = salto * 0.2 * Math.min(1, animo.current);
    o.rotation.z = Math.sin(t * 1.3 + n) * 0.004;
  });
  usePorVista(({ vista, camera }) => {
    const o = g.current;
    if (!o || lado !== 'frente') return;
    // La cámara mira al que uno maneja, un poco más o menos.
    const { pelea, vistas } = useBardo.getState();
    const yo = pelea?.peleadores[vistas[vista]?.mirando ?? 0]?.f;
    o.visible = !yo || !estorban(camera.position, { y: 0.95, z: yo.z }, gente[0]!.z);
  });
  return (
    <group ref={g}>
      <Fundido>
        {gente.map((p) => (
          <group key={`${p.x}|${p.z}`}>
            <Persona
              a={aspectoDe(p.dado)}
              pos={[p.x, pisoEn(escenario, p.x, p.z), p.z]}
              giro={p.giro}
              escala={p.escala}
              pose={llevaCartel(p) ? 'charla' : uno(POSES, p.dado, 19)}
            />
            {llevaCartel(p) && (
              <Taco
                tam={[0.04, 1.2, 0.04]}
                pos={[
                  p.x + Math.sin(p.giro) * 0.17,
                  pisoEn(escenario, p.x, p.z) + 1.55,
                  p.z + Math.cos(p.giro) * 0.17,
                ]}
                color="#8a6a44"
              />
            )}
          </group>
        ))}
      </Fundido>
      {planos.length > 0 && <Pintado atlas={CARTELES} planos={planos} />}
    </group>
  );
}

const DE_LA_OFICINA: readonly Plano<'dias' | 'apuestas'>[] = [
  { dibujo: 'dias', pos: [-5.1, 2.35, -4.86], tam: [1.15, 0.75] },
  { dibujo: 'apuestas', pos: [5.55, 2.3, -4.86], tam: [1.15, 0.75], giro: [0, 0, -0.04] },
];
export const CartelesDeOficina = () => <Pintado atlas={CARTELES} planos={DE_LA_OFICINA} />;
