/**
 * Lo que se suma al decorado en la pelea 3D: muebles más cerca del medio, para que haya contra qué
 * chocar, y la cinta de peligro donde el límite no se ve solo. Salen de `pelea3d` en la ficha.
 */
import { CanvasTexture, CylinderGeometry, RepeatWrapping, SRGBColorSpace } from 'three';
import { Fundido } from '../../scenes/Fundido';
import { Rompible } from '../../scenes/Rompibles';
import type { V3 } from '../../scenes/encuadres';
import { bloque, unaVez } from '../../scenes/geometria';
import { altoDelPiso } from '../fichaEscenario';
import type { FichaEscenario, Mueble3d } from '../fichaEscenario';
import { Caja } from './Caja';

const FIERRO = '#4b545c';
const MADERA = '#b98a52';

/** Texto pintado una sola vez, en una textura chica. */
const letreros = new Map<string, CanvasTexture>();
function letrero(
  clave: string,
  w: number,
  h: number,
  dibujar: (g: CanvasRenderingContext2D) => void,
) {
  let t = letreros.get(clave);
  if (!t) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) dibujar(g);
    t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    letreros.set(clave, t);
  }
  return t;
}

/** Una o más líneas de texto centradas sobre un fondo liso. */
function Letrero({
  lineas,
  fondo,
  color,
  pos,
  tam,
  giro = [0, 0, 0],
}: {
  lineas: readonly string[];
  fondo: string;
  color: string;
  pos: V3;
  tam: [number, number];
  giro?: V3;
}) {
  const [w, h] = [256, Math.round((256 * tam[1]) / tam[0])];
  const mapa = letrero(lineas.join('|') + fondo, w, h, (g) => {
    g.fillStyle = fondo;
    g.fillRect(0, 0, w, h);
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const alto = h / lineas.length;
    const largo = Math.max(...lineas.map((l) => l.length));
    g.font = `bold ${Math.floor(Math.min(alto * 0.72, (w * 1.55) / largo))}px sans-serif`;
    lineas.forEach((l, i) => g.fillText(l, w / 2, alto * (i + 0.5)));
  });
  return (
    <mesh position={pos} rotation={giro}>
      <planeGeometry args={tam} />
      <meshLambertMaterial map={mapa} />
    </mesh>
  );
}

/** Del bar de la oficina. Los muñecos son los dos equipos de siempre: backend y frontend. */
function Metegol() {
  const barras = [-0.45, -0.15, 0.15, 0.45];
  return (
    <>
      <Fundido>
        <Caja pos={[0, 0.72, 0]} tam={[1.36, 0.24, 0.72]} color="#6b3f22" sombra />
        <Caja pos={[0, 0.846, 0]} tam={[1.24, 0.012, 0.6]} color="#3b8a4a" />
        <Caja pos={[0, 0.854, 0]} tam={[0.012, 0.006, 0.6]} color="#e8efe6" />
        {[-0.35, 0.35].map((z) => (
          <Caja key={z} pos={[0, 0.89, z]} tam={[1.4, 0.1, 0.04]} color="#8a5630" />
        ))}
        {[-0.68, 0.68].map((x) => (
          <Caja key={x} pos={[x, 0.89, 0]} tam={[0.04, 0.1, 0.74]} color="#8a5630" />
        ))}
        {[-0.58, 0.58].flatMap((x) =>
          [-0.28, 0.28].map((z) => (
            <Caja key={`${x}${z}`} pos={[x, 0.3, z]} tam={[0.09, 0.6, 0.09]} color="#4a2b17" />
          )),
        )}
        {barras.map((x, i) => (
          <group key={x} position-x={x}>
            <Caja pos={[0, 0.92, i % 2 ? 0.08 : -0.08]} tam={[0.02, 0.02, 1]} color="#c9ccce" />
            <Caja pos={[0, 0.92, i % 2 ? 0.55 : -0.55]} tam={[0.04, 0.04, 0.1]} color="#1d1f21" />
            {[-0.2, 0, 0.2].map((z) => (
              <Caja
                key={z}
                pos={[0, 0.9, z]}
                tam={[0.04, 0.09, 0.05]}
                color={i % 2 ? '#2563a8' : '#c0392b'}
              />
            ))}
          </group>
        ))}
      </Fundido>
      <Letrero
        lineas={['BACK 0 - FRONT 0', 'en desarrollo']}
        fondo="#f4e9cf"
        color="#3a2413"
        pos={[0, 0.72, 0.362]}
        tam={[0.7, 0.18]}
      />
    </>
  );
}

/** Cajas de servidores que nadie se anima a tocar. */
function Cajas() {
  const carton = ['#b98a55', '#a87a48', '#c49a66'];
  const cajas: readonly { pos: V3; tam: V3 }[] = [
    { pos: [-0.27, 0.3, 0], tam: [0.52, 0.6, 0.8] },
    { pos: [0.28, 0.27, 0.02], tam: [0.5, 0.54, 0.76] },
    { pos: [-0.05, 0.86, 0], tam: [0.62, 0.5, 0.6] },
  ];
  return (
    <>
      <Fundido>
        {cajas.map((c, i) => (
          <group key={i}>
            <Caja pos={c.pos} tam={c.tam} color={carton[i]!} sombra />
            <Caja
              pos={[c.pos[0], c.pos[1] + 0.003, c.pos[2]]}
              tam={[0.07, c.tam[1], c.tam[2] + 0.006]}
              color="#d9c49a"
            />
          </group>
        ))}
      </Fundido>
      <Letrero
        lineas={['NO TOCAR', 'PRODUCCIÓN']}
        fondo="#c0392b"
        color="#ffffff"
        pos={[-0.05, 0.88, 0.306]}
        tam={[0.42, 0.24]}
      />
      <Letrero
        lineas={['frágil', '(como el deploy)']}
        fondo="#efe6d2"
        color="#7a2c20"
        pos={[-0.27, 0.32, 0.41]}
        tam={[0.36, 0.16]}
      />
    </>
  );
}

/** Valla de obra, de las que quedan años. */
function Valla() {
  return (
    <>
      <Fundido>
        {[-0.7, 0.7].map((x) => (
          <group key={x} position-x={x}>
            <Caja
              pos={[0, 0.48, 0.09]}
              tam={[0.06, 0.98, 0.05]}
              color="#8c8f8a"
              giro={[-0.17, 0, 0]}
            />
            <Caja
              pos={[0, 0.48, -0.09]}
              tam={[0.06, 0.98, 0.05]}
              color="#8c8f8a"
              giro={[0.17, 0, 0]}
            />
          </group>
        ))}
        {[0.8, 0.45].flatMap((y) =>
          Array.from({ length: 8 }, (_, i) => (
            <Caja
              key={`${y}${i}`}
              pos={[-0.7 + i * 0.2, y, 0]}
              tam={[0.2, 0.2, 0.05]}
              color={i % 2 ? '#e9e6dd' : '#d2542c'}
              sombra
            />
          )),
        )}
      </Fundido>
      {[1, -1].map((l) => (
        <Letrero
          key={l}
          lineas={['OBRA TERMINADA', '99 %']}
          fondo="#f0c419"
          color="#1d1f21"
          pos={[0, 0.625, l * 0.03]}
          tam={[0.62, 0.17]}
          giro={[0, l > 0 ? 0 : Math.PI, 0]}
        />
      ))}
    </>
  );
}

/** Un pupitre patas para arriba sobre otro, como quedan a fin de año. */
function Pupitres() {
  const patas = [-0.5, 0.5].flatMap((x) => [-0.24, 0.24].map((z) => [x, z] as const));
  return (
    <>
      <Fundido>
        {[0, 0.77].map((y, i) => (
          <group key={y} position={[i * 0.03, y, 0]}>
            <Caja
              pos={[0, i ? 0.03 : 0.74, 0]}
              tam={[1.15, 0.05, 0.6]}
              color={i ? '#a87a45' : MADERA}
              sombra
            />
            {patas.map(([x, z]) => (
              <Caja
                key={`${x}${z}`}
                pos={[x, i ? 0.38 : 0.36, z]}
                tam={[0.04, 0.7, 0.04]}
                color="#2f5d49"
              />
            ))}
          </group>
        ))}
      </Fundido>
      <Letrero
        lineas={['Rinden en marzo']}
        fondo="#f7f3e6"
        color="#26466e"
        pos={[0, 0.62, 0.302]}
        tam={[0.5, 0.14]}
      />
    </>
  );
}

/** Medio tambor con chorizos: el verdadero dueño de la plaza. */
function Parrilla() {
  const tambor = unaVez(
    'extras-tambor',
    () => new CylinderGeometry(0.3, 0.3, 1.2, 14, 1, false, Math.PI, Math.PI),
  );
  return (
    <>
      <Fundido>
        <mesh geometry={tambor} rotation={[0, 0, Math.PI / 2]} position-y={0.82} castShadow>
          <meshLambertMaterial color="#3a3d40" />
        </mesh>
        <Caja pos={[0, 0.83, 0]} tam={[1.2, 0.02, 0.58]} color="#22262a" />
        {[-0.5, 0.5].flatMap((x) =>
          [-0.2, 0.2].map((z) => (
            <Caja key={`${x}${z}`} pos={[x, 0.35, z]} tam={[0.05, 0.7, 0.05]} color={FIERRO} />
          )),
        )}
        {[-0.42, -0.26, -0.1, 0.06].map((x) => (
          <mesh
            key={x}
            geometry={bloque(0.07, 0.07, 0.36, 0.033)}
            position={[x, 0.875, 0]}
            castShadow
          >
            <meshLambertMaterial color="#8d3b22" />
          </mesh>
        ))}
        <Caja pos={[0.36, 0.87, 0]} tam={[0.34, 0.06, 0.3]} color="#6d2f1d" />
      </Fundido>
      <Letrero
        lineas={['CHORI $1', '(en testing)']}
        fondo="#26352c"
        color="#f4efdf"
        pos={[0, 0.5, 0.24]}
        tam={[0.6, 0.3]}
      />
    </>
  );
}

function Banco() {
  return (
    <Fundido>
      {[-0.16, 0, 0.16].map((z) => (
        <Caja key={z} pos={[0, 0.45, z]} tam={[1.7, 0.05, 0.13]} color="#7c4f2c" sombra />
      ))}
      {[0.62, 0.78].map((y) => (
        <Caja key={y} pos={[0, y, 0.27]} tam={[1.7, 0.12, 0.04]} color="#7c4f2c" sombra />
      ))}
      {[-0.65, 0.65].map((x) => (
        <group key={x} position-x={x}>
          <Caja pos={[0, 0.22, 0]} tam={[0.08, 0.44, 0.44]} color="#d8d4c8" />
          <Caja pos={[0, 0.62, 0.24]} tam={[0.06, 0.5, 0.04]} color="#d8d4c8" />
        </group>
      ))}
    </Fundido>
  );
}

const MUEBLES: Readonly<Record<Mueble3d, () => React.JSX.Element>> = {
  metegol: Metegol,
  cajas: Cajas,
  valla: Valla,
  pupitres: Pupitres,
  parrilla: Parrilla,
  banco: Banco,
};

const ALTO_CINTA = 0.8;
const ANCHO_CINTA = 0.09;
/** Metros de cinta por cada repetición del texto. */
const TRAMO_CINTA = 1.5;
/** Cada cuánto va un parante. */
const ENTRE_PARANTES = 2.6;

function texturaDeCinta(): CanvasTexture {
  const t = letrero('cinta', 512, 32, (g) => {
    g.fillStyle = '#f0c419';
    g.fillRect(0, 0, 512, 32);
    g.fillStyle = '#1d1f21';
    g.font = 'bold 22px sans-serif';
    g.textBaseline = 'middle';
    g.fillText('PELIGRO  -  NO PASAR  -  DEPLOY DE VIERNES', 8, 17, 496);
  });
  t.wrapS = RepeatWrapping;
  return t;
}

/** Un tramo derecho de cinta con sus parantes. */
function Cinta({
  desde: [x0, z0],
  hasta: [x1, z1],
  piso,
}: {
  desde: readonly [number, number];
  hasta: readonly [number, number];
  piso: (x: number, z: number) => number;
}) {
  const [dx, dz] = [x1 - x0, z1 - z0];
  const largo = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(largo / ENTRE_PARANTES));
  const paso = largo / n;
  const giro = Math.atan2(-dz, dx);
  const geometria = unaVez(`cinta${paso.toFixed(3)}`, () => {
    const g = bloque(paso, ANCHO_CINTA, 0.008, 0.001).clone();
    const [p, uv] = [g.attributes.position!, g.attributes.uv!];
    for (let i = 0; i < p.count; i++)
      uv.setXY(i, (p.getX(i) / paso + 0.5) * (paso / TRAMO_CINTA), p.getY(i) / ANCHO_CINTA + 0.5);
    return g;
  });
  const punto = (i: number): V3 => {
    const [x, z] = [x0 + (dx * i) / n, z0 + (dz * i) / n];
    return [x, piso(x, z), z];
  };
  return (
    <>
      <Fundido>
        {Array.from({ length: n + 1 }, (_, i) => {
          const [x, y, z] = punto(i);
          return (
            <group key={i} position={[x, y, z]}>
              <Caja pos={[0, 0.45, 0]} tam={[0.05, 0.9, 0.05]} color="#d2542c" sombra />
              <Caja pos={[0, 0.72, 0]} tam={[0.055, 0.12, 0.055]} color="#efece2" />
              <Caja pos={[0, 0.03, 0]} tam={[0.26, 0.06, 0.26]} color="#2b2e30" />
            </group>
          );
        })}
      </Fundido>
      {Array.from({ length: n }, (_, i) => {
        const [a, b] = [punto(i), punto(i + 1)];
        return (
          <mesh
            key={i}
            geometry={geometria}
            position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + ALTO_CINTA, (a[2] + b[2]) / 2]}
            rotation={[0, giro, Math.atan2(b[1] - a[1], paso)]}
          >
            <meshLambertMaterial map={texturaDeCinta()} />
          </mesh>
        );
      })}
    </>
  );
}

export function Extras3d({ ficha }: { ficha: FichaEscenario }) {
  const p = ficha.pelea3d;
  if (!p) return null;
  const piso = (x: number, z: number) => altoDelPiso(ficha, x, z);
  return (
    <group>
      {p.obstaculos.map((o) => {
        const Mueble = o.mueble && MUEBLES[o.mueble];
        return (
          Mueble && (
            <Rompible key={o.id} id={o.id}>
              <group position={[o.x, piso(o.x, o.z), o.z]}>
                <Mueble />
              </group>
            </Rompible>
          )
        );
      })}
      {(p.cinta ?? []).flatMap((puntos, i) =>
        puntos
          .slice(1)
          .map((hasta, j) => (
            <Cinta key={`${i}-${j}`} desde={puntos[j]!} hasta={hasta} piso={piso} />
          )),
      )}
    </group>
  );
}
