/** Lo que anda suelto por el laberinto: balas, misiles, granadas, esquirlas, minas y cajas de poder. */
import { useRef } from 'react';
import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MeshBasicMaterial, MeshLambertMaterial, Object3D, SphereGeometry } from 'three';
import type { BufferGeometry, InstancedMesh, Material } from 'three';
import { MATE } from '../../carreras/escena/mate';
import { Obra } from '../../carreras/escena/obra';
import { unaVez } from '../../scenes/geometria';
import { usePorVista } from '../../local/porVista';
import { colorDe, useTanques } from '../estado';
import { DT } from '../motor/constantes';
import { PODERES, TIROS } from '../motor/poderes';
import type { Partida, TipoDePoder, Tiro } from '../motor/tipos';
import { ALTO_DE_TIRO } from './modeloTanque';

const pieza = new Object3D();
const color = new Color();

const armar = (clave: string, hacer: (o: Obra) => void) => () =>
  unaVez(`tanques-${clave}`, () => {
    const o = new Obra();
    hacer(o);
    return o.una();
  });

const misil = armar('misil', (o) => {
  const acostado: [number, number, number] = [Math.PI / 2, 0, 0];
  o.cilindro([0, 0, 0], 0.17, 0.17, 0.7, '#e9e7e0', 10, acostado);
  o.cono([0, 0, 0.5], 0.17, 0.34, '#ff5a2e', 10, acostado);
  for (const s of [1, -1]) {
    o.caja([s * 0.2, 0, -0.28], [0.22, 0.03, 0.2], '#ff5a2e');
    o.caja([0, s * 0.2, -0.28], [0.03, 0.22, 0.2], '#ff5a2e');
  }
  o.cono([0, 0, -0.52], 0.12, 0.4, '#ffd166', 8, [-Math.PI / 2, 0, 0]);
});
const granada = armar('granada', (o) => {
  o.esfera([0, 0, 0], 0.33, '#4c7a37');
  for (const y of [-0.12, 0.1]) o.cilindro([0, y, 0], 0.33, 0.33, 0.05, '#33551f', 14);
  o.cilindro([0, 0.36, 0], 0.09, 0.09, 0.14, '#8d939b', 8);
});
const mina = armar('mina', (o) => {
  o.cilindro([0, 0.07, 0], 0.46, 0.56, 0.14, '#2f333a', 14);
  o.cilindro([0, 0.16, 0], 0.22, 0.26, 0.06, '#4b515b', 12);
});
/** Un cajón de madera; adentro de la tapa se ve el color del poder. */
const cajon = armar('cajon', (o) => {
  o.caja([0, 0, 0], [0.96, 0.96, 0.96], '#c98d4f');
  for (const s of [1, -1])
    for (const q of [1, -1]) {
      o.caja([s * 0.46, q * 0.46, 0], [0.12, 0.12, 1.04], '#8a5a2e');
      o.caja([s * 0.46, 0, q * 0.46], [0.12, 1.04, 0.12], '#8a5a2e');
      o.caja([0, s * 0.46, q * 0.46], [1.04, 0.12, 0.12], '#8a5a2e');
    }
});

const BALA = new MeshLambertMaterial({ emissive: '#5a4a30' });
const BRILLO = new MeshBasicMaterial();
/** Las minas de otro, ya armadas, casi no se ven. */
const FANTASMA = new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.16 });
const bolita = () => unaVez('tanques-bolita', () => new SphereGeometry(1, 12, 8));

const MAX = { balas: 48, chicas: 240, misiles: 8, minas: 24, cajas: 4 } as const;

export function Cosas() {
  const balas = useRef<InstancedMesh>(null);
  const chicas = useRef<InstancedMesh>(null);
  const misiles = useRef<InstancedMesh>(null);
  const granadas = useRef<InstancedMesh>(null);
  const minas = useRef<InstancedMesh>(null);
  const ajenas = useRef<InstancedMesh>(null);
  const luces = useRef<InstancedMesh>(null);
  const cajas = useRef<InstancedMesh>(null);
  const bochas = useRef<InstancedMesh>(null);

  useFrame(({ clock }) => {
    const { partida: s, alfa } = useTanques.getState();
    if (!s) return;
    const reloj = clock.elapsedTime;
    /** Entre el tick anterior y este. El rebote queda un pelito cortado: a 60 por segundo no se nota. */
    const donde = (b: Tiro, y = ALTO_DE_TIRO) =>
      pieza.position.set(b.x - b.vx * DT * (1 - alfa), y, b.z - b.vz * DT * (1 - alfa));
    const de = (...tipos: Tiro['tipo'][]) => s.tiros.filter((b) => tipos.includes(b.tipo));

    poner(balas.current, de('bala'), (b, i, m) => {
      donde(b);
      // Al final se achica: avisa que ya no va a estar.
      pieza.scale.setScalar(0.2 * Math.min(1, (TIROS.bala.vida - b.edad) / 24));
      m.setColorAt(i, color.set(colorDe(b.duenio)));
    });
    poner(chicas.current, de('rafaga', 'esquirla'), (b, i, m) => {
      donde(b);
      pieza.scale.setScalar(TIROS[b.tipo].radio * 1.1);
      m.setColorAt(i, color.set(b.tipo === 'rafaga' ? '#ffe14d' : '#ffb347'));
    });
    poner(misiles.current, de('misil'), (b) => {
      donde(b, ALTO_DE_TIRO + Math.sin(reloj * 9 + b.id) * 0.05);
      pieza.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
    });
    poner(granadas.current, de('granada'), (b) => {
      // Pica mientras rueda.
      donde(b, 0.36 + Math.abs(Math.sin(b.edad / 9)) * 0.7);
      pieza.rotation.set(b.edad / 7, Math.atan2(b.vx, b.vz), 0);
    });

    const flota = (c: { x: number; z: number; id: number }, y: number) => {
      pieza.position.set(c.x, y + Math.sin(reloj * 2.6 + c.id) * 0.1, c.z);
      pieza.rotation.set(0, reloj * 1.2 + c.id, 0);
    };
    poner(cajas.current, s.cajas, (c) => flota(c, 0.85));
    poner(bochas.current, s.cajas, (c, i, malla) => {
      flota(c, 1.75);
      pieza.scale.setScalar(0.26 + Math.sin(reloj * 5 + c.id) * 0.03);
      malla.setColorAt(i, color.set(PODERES[c.tipo as TipoDePoder].color));
    });
  });

  // Las minas de los demás casi no se ven: cambia según quién mira.
  usePorVista(({ vista, clock }) => {
    const { partida: s, vistas } = useTanques.getState();
    if (!s) return;
    const yo = vistas[vista]?.yo;
    const reloj = clock.elapsedTime;
    const seVe = (m: Partida['minas'][number]) => m.duenio === yo || m.falta > 0;
    const enPiso = (m: { x: number; z: number }) => void pieza.position.set(m.x, 0, m.z);
    poner(minas.current, s.minas.filter(seVe), enPiso);
    poner(
      ajenas.current,
      s.minas.filter((m) => !seVe(m)),
      enPiso,
    );
    poner(luces.current, s.minas.filter(seVe), (m, i, malla) => {
      const prende = m.falta > 0 ? Math.sin(reloj * 24) > 0 : Math.sin(reloj * 5) > 0;
      pieza.position.set(m.x, 0.22, m.z);
      pieza.scale.setScalar(0.08);
      malla.setColorAt(i, color.set(prende ? '#ff3b2e' : '#5a1512'));
    });
  });

  return (
    <>
      <Tanda malla={balas} geometria={bolita()} material={BALA} cuantas={MAX.balas} sombra />
      <Tanda malla={chicas} geometria={bolita()} material={BRILLO} cuantas={MAX.chicas} />
      <Tanda malla={misiles} geometria={misil()} cuantas={MAX.misiles} sombra />
      <Tanda malla={granadas} geometria={granada()} cuantas={MAX.misiles} sombra />
      <Tanda malla={minas} geometria={mina()} cuantas={MAX.minas} sombra />
      <Tanda malla={ajenas} geometria={mina()} material={FANTASMA} cuantas={MAX.minas} />
      <Tanda malla={luces} geometria={bolita()} material={BRILLO} cuantas={MAX.minas} />
      <Tanda malla={cajas} geometria={cajon()} cuantas={MAX.cajas} sombra />
      <Tanda malla={bochas} geometria={bolita()} material={BRILLO} cuantas={MAX.cajas} />
    </>
  );
}

function poner<T>(
  malla: InstancedMesh | null,
  lista: readonly T[],
  acomodar: (o: T, i: number, malla: InstancedMesh) => void,
): void {
  if (!malla) return;
  const n = Math.min(lista.length, malla.instanceMatrix.count);
  malla.count = n;
  for (let i = 0; i < n; i++) {
    pieza.rotation.set(0, 0, 0);
    pieza.scale.setScalar(1);
    acomodar(lista[i]!, i, malla);
    pieza.updateMatrix();
    malla.setMatrixAt(i, pieza.matrix);
  }
  malla.instanceMatrix.needsUpdate = true;
  if (malla.instanceColor) malla.instanceColor.needsUpdate = true;
}

function Tanda({
  malla,
  geometria,
  material = MATE,
  cuantas,
  sombra = false,
}: {
  malla: RefObject<InstancedMesh | null>;
  geometria: BufferGeometry;
  material?: Material;
  cuantas: number;
  sombra?: boolean;
}) {
  return (
    <instancedMesh
      ref={malla}
      args={[geometria, material, cuantas]}
      castShadow={sombra}
      frustumCulled={false}
    />
  );
}
