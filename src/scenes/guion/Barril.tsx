/**
 * Barril de cerveza: duelas de roble con panza, cuatro aros de hierro remachados, la marca pintada
 * y la espuma asomando por arriba. Al romperse vuelan las duelas, ruedan los aros y queda el
 * charco. El origen es el centro del barril.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  LatheGeometry,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  Vector2,
} from 'three';
import type { Group, InstancedMesh, Mesh, MeshLambertMaterial } from 'three';
import { unaVez, unir } from '../geometria';
import type { Pieza } from '../geometria';
import type { PropsModelo } from './modelo';
import { azar, vuelo } from './pedazos';

const ALTO = 0.56;
const PANZA = 0.225;
const BOCA = 0.175;
const DUELAS = 18;
/** Altura de los aros respecto del centro. */
const AROS = [-0.235, -0.11, 0.11, 0.235] as const;

/** Radio del barril a la altura `y` (la panza). */
const radio = (y: number) => PANZA - (PANZA - BOCA) * (Math.abs(y) / (ALTO / 2)) ** 1.8;

/** Perfil de las duelas, de abajo hacia arriba. */
const perfil = (sobra = 0, desde = -ALTO / 2, hasta = ALTO / 2, pasos = 14) =>
  Array.from({ length: pasos + 1 }, (_, i) => {
    const y = desde + ((hasta - desde) * i) / pasos;
    return new Vector2(radio(y) + sobra, y);
  });

let pintura: { madera: CanvasTexture; relieve: CanvasTexture; tapa: CanvasTexture } | null = null;

/** Madera con vetas, juntas entre duelas y la marca; el relieve usa las mismas juntas. */
function texturas() {
  if (pintura) return pintura;
  const W = 1024;
  const H = 512;
  const r = azar(17);
  const lienzo = (w: number, h: number, dibujar: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) dibujar(g);
    return new CanvasTexture(c);
  };
  const ancho = W / DUELAS;
  const madera = lienzo(W, H, (g) => {
    for (let i = 0; i < DUELAS; i++) {
      const v = r();
      const x = i * ancho;
      const luz = g.createLinearGradient(x, 0, x + ancho, 0);
      const tono = (k: number) =>
        `rgb(${(150 + v * 34) * k},${(92 + v * 24) * k},${(46 + v * 16) * k})`;
      luz.addColorStop(0, tono(0.62));
      luz.addColorStop(0.18, tono(1));
      luz.addColorStop(0.75, tono(0.95));
      luz.addColorStop(1, tono(0.6));
      g.fillStyle = luz;
      g.fillRect(x, 0, ancho + 1, H);
      for (let k = 0; k < 26; k++) {
        g.strokeStyle = r() < 0.65 ? 'rgba(58,28,10,.28)' : 'rgba(255,214,150,.16)';
        g.lineWidth = 0.6 + r() * 1.8;
        const vx = x + 4 + r() * (ancho - 8);
        g.beginPath();
        g.moveTo(vx, 0);
        g.bezierCurveTo(vx + r() * 7 - 3, H * 0.3, vx + r() * 7 - 3, H * 0.7, vx, H);
        g.stroke();
      }
      if (r() < 0.45) {
        // Nudo de la madera.
        const ny = 60 + r() * (H - 120);
        g.fillStyle = 'rgba(52,24,8,.55)';
        g.beginPath();
        g.ellipse(x + ancho / 2, ny, 5, 9, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(24,10,3,.9)';
      g.fillRect(x, 0, 3, H);
    }
    // Puntas más oscuras y manchadas.
    const puntas = g.createLinearGradient(0, 0, 0, H);
    puntas.addColorStop(0, 'rgba(30,12,4,.55)');
    puntas.addColorStop(0.2, 'rgba(30,12,4,0)');
    puntas.addColorStop(0.8, 'rgba(30,12,4,0)');
    puntas.addColorStop(1, 'rgba(30,12,4,.55)');
    g.fillStyle = puntas;
    g.fillRect(0, 0, W, H);
    // La marca, a fuego, en los dos frentes.
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const cx of [W * 0.25, W * 0.75]) {
      g.strokeStyle = g.fillStyle = 'rgba(36,14,4,.88)';
      g.lineWidth = 6;
      g.beginPath();
      g.ellipse(cx, H / 2, 112, 74, 0, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(cx, H / 2, 101, 64, 0, 0, Math.PI * 2);
      g.stroke();
      g.font = '900 54px Impact, "Arial Black", sans-serif';
      g.fillText('BIRRA', cx, H / 2 - 6);
      g.font = '700 21px Georgia, serif';
      g.fillText('· de oficina ·', cx, H / 2 + 34);
    }
  });
  madera.colorSpace = SRGBColorSpace;
  madera.wrapS = RepeatWrapping;
  madera.anisotropy = 8;
  const relieve = lienzo(W, 8, (g) => {
    for (let i = 0; i < DUELAS; i++) {
      const luz = g.createLinearGradient(i * ancho, 0, (i + 1) * ancho, 0);
      luz.addColorStop(0, '#000');
      luz.addColorStop(0.12, '#ddd');
      luz.addColorStop(0.5, '#fff');
      luz.addColorStop(0.9, '#ddd');
      luz.addColorStop(1, '#000');
      g.fillStyle = luz;
      g.fillRect(i * ancho, 0, ancho + 1, 8);
    }
  });
  relieve.wrapS = RepeatWrapping;
  // La marca queda de frente (+z) y atrás.
  madera.offset.x = relieve.offset.x = 0.25;
  const tapa = lienzo(256, 256, (g) => {
    for (let i = 0; i < 7; i++) {
      const v = r();
      g.fillStyle = `rgb(${120 + v * 30},${74 + v * 20},${38 + v * 12})`;
      g.fillRect(i * 37, 0, 37, 256);
      g.fillStyle = 'rgba(24,10,3,.85)';
      g.fillRect(i * 37, 0, 3, 256);
    }
  });
  tapa.colorSpace = SRGBColorSpace;
  pintura = { madera, relieve, tapa };
  return pintura;
}

/** Aro de hierro con sus remaches. */
function aro(y: number): BufferGeometry {
  return unir(`aro${y}`, () => {
    const alto = 0.036;
    const banda = new LatheGeometry(
      [
        new Vector2(radio(y - alto / 2) - 0.002, y - alto / 2),
        new Vector2(radio(y - alto / 2) + 0.008, y - alto / 2),
        new Vector2(radio(y + alto / 2) + 0.008, y + alto / 2),
        new Vector2(radio(y + alto / 2) - 0.002, y + alto / 2),
      ],
      40,
    );
    const remaches: Pieza[] = [0, 0.13, Math.PI, Math.PI + 0.13].map((a) => ({
      g: new SphereGeometry(0.0075, 8, 6),
      pos: [Math.sin(a) * (radio(y) + 0.009), y, Math.cos(a) * (radio(y) + 0.009)],
    }));
    return [{ g: banda, pos: [0, 0, 0] }, ...remaches];
  });
}

/** Espuma que asoma por la boca y chorrea un poco por afuera. */
function espuma(): BufferGeometry {
  return unir('espuma-barril', () => {
    const r = azar(5);
    const copos: Pieza[] = Array.from({ length: 26 }, () => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * (BOCA - 0.03);
      const tam = 0.034 + r() * 0.03;
      return {
        g: new SphereGeometry(tam, 9, 7),
        pos: [Math.sin(a) * d, ALTO / 2 - 0.012 + r() * 0.018, Math.cos(a) * d],
      };
    });
    const chorreado: Pieza[] = [0.4, 1.7, 2.9, 4.3, 5.4].flatMap((a, i) =>
      [0, 1, 2].slice(0, 1 + (i % 3)).map((k) => {
        const y = ALTO / 2 - k * 0.036;
        return {
          g: new SphereGeometry(0.03 - k * 0.006, 8, 6),
          pos: [Math.sin(a) * (radio(y) + 0.002), y, Math.cos(a) * (radio(y) + 0.002)] as const,
        };
      }),
    );
    return [...copos, ...chorreado];
  });
}

const HIERRO = '#767d88';

export function Barril({ roto, reloj, altura }: PropsModelo) {
  return roto ? <BarrilRoto reloj={reloj} altura={altura} /> : <BarrilEntero />;
}

function BarrilEntero() {
  const { madera, relieve, tapa } = texturas();
  const cuerpo = unaVez('barril-cuerpo', () => new LatheGeometry(perfil(), 54));
  const interior = unaVez('barril-tapa', () => new CircleGeometry(BOCA - 0.004, 32));
  return (
    <group>
      <mesh geometry={cuerpo} castShadow>
        <meshLambertMaterial map={madera} bumpMap={relieve} bumpScale={2.4} side={DoubleSide} />
      </mesh>
      {AROS.map((y) => (
        <mesh key={y} geometry={aro(y)} castShadow>
          <meshLambertMaterial color={HIERRO} side={DoubleSide} />
        </mesh>
      ))}
      <mesh geometry={interior} rotation-x={Math.PI / 2} position-y={-ALTO / 2 + 0.022}>
        <meshLambertMaterial map={tapa} />
      </mesh>
      <mesh geometry={interior} rotation-x={-Math.PI / 2} position-y={ALTO / 2 - 0.02}>
        <meshLambertMaterial color="#e2a02c" />
      </mesh>
      <mesh geometry={espuma()}>
        <meshLambertMaterial color="#fff6e2" emissive="#3a3428" />
      </mesh>
    </group>
  );
}

const TABLAS = 14;
const ESPUMA = 70;
const GOTAS = 90;

/** Duela suelta, curva como estaba en el barril. */
function duela(): BufferGeometry {
  return unir('duela', () => {
    const a = (Math.PI * 2) / TABLAS;
    const afuera = new LatheGeometry(perfil(), 3, -a / 2, a * 0.94);
    const adentro = new LatheGeometry(perfil(-0.018), 3, -a / 2, a * 0.94);
    // Cada duela lleva sólo su tira de madera, no el barril entero.
    for (const g of [afuera, adentro]) {
      const uv = g.attributes.uv!;
      for (let i = 0; i < uv.count; i++) uv.setX(i, 0.78 + uv.getX(i) / DUELAS);
    }
    // Centrada en su propio eje para que gire sobre sí misma.
    return [afuera, adentro].map((g) => ({ g, pos: [0, 0, -PANZA] as const }));
  });
}

/** Para dónde sale cada pedazo: siempre igual. */
const DATOS = (() => {
  const r = azar(29);
  const salto = (fuerza: number, arriba: number) => {
    const a = r() * Math.PI * 2;
    const v = (0.35 + r() * 0.65) * fuerza;
    return {
      vx: Math.cos(a) * v,
      vz: Math.sin(a) * v,
      vy: (0.35 + r() * 0.65) * arriba,
      ex: (r() - 0.5) * 0.5,
      ey: (r() - 0.5) * 0.3,
      giro: r() * 6.28,
      tam: 0.5 + r(),
    };
  };
  return {
    tablas: Array.from({ length: TABLAS }, (_, i) => {
      const a = (i / TABLAS) * Math.PI * 2;
      return { ...salto(0.03, 0.075), vx: Math.cos(a) * 0.03, vz: Math.sin(a) * 0.026 };
    }),
    aros: AROS.map((_, i) => ({ ...salto(0.03, 0.06), lado: i % 2 ? 1 : -1 })),
    copos: Array.from({ length: ESPUMA }, () => salto(0.042, 0.08)),
    gotas: Array.from({ length: GOTAS }, () => salto(0.062, 0.1)),
  };
})();

const guia = new Object3D();
/** Pone cada copo o gota donde va en el tick `t`. */
function sembrar(
  m: InstancedMesh | null,
  lista: typeof DATOS.copos,
  t: number,
  piso: number,
  base: number,
  rebote: number,
  dura: number,
): void {
  if (!m) return;
  lista.forEach((d, i) => {
    const v = vuelo({ y0: 0.05, piso: piso + 0.012, vy: d.vy, rebote, rueda: 5 }, t);
    guia.position.set(d.vx * v.avance, v.y, d.vz * v.avance);
    guia.rotation.set(0, 0, 0);
    const k = Math.max(0, 1 - t / dura);
    const tam = base * d.tam * Math.sqrt(k);
    guia.scale.set(tam, v.quieto ? tam * 0.35 : tam, tam);
    guia.updateMatrix();
    m.setMatrixAt(i, guia.matrix);
  });
  m.instanceMatrix.needsUpdate = true;
}

function BarrilRoto({ reloj, altura }: Pick<PropsModelo, 'reloj' | 'altura'>) {
  const { madera } = texturas();
  const tablas = useRef<Group>(null);
  const aros = useRef<Group>(null);
  const copos = useRef<InstancedMesh>(null);
  const gotas = useRef<InstancedMesh>(null);
  const charco = useRef<Mesh>(null);
  const borde = unaVez('charco', () => {
    const g = new CircleGeometry(1, 72);
    const p = g.attributes.position!;
    for (let i = 1; i < p.count; i++) {
      const a = Math.atan2(p.getY(i), p.getX(i));
      const k =
        0.86 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7) + 0.03 * Math.sin(a * 13);
      p.setXY(i, p.getX(i) * k, p.getY(i) * k);
    }
    return g;
  });

  useFrame(() => {
    const t = reloj?.() ?? 0;
    const piso = -(altura?.() ?? 0.35);
    tablas.current?.children.forEach((g, i) => {
      const d = DATOS.tablas[i]!;
      const v = vuelo({ y0: 0, piso: piso + 0.02, vy: d.vy, rebote: 0.32, rueda: 8 }, t);
      g.position.set(d.vx * v.avance, v.y, d.vz * v.avance);
      // Gira en el aire y termina acostada.
      const k = Math.min(1, t / 34);
      g.rotation.set(
        v.quieto ? Math.PI / 2 : d.ex * t * 0.55 * (1 - k) + (Math.PI / 2) * k,
        d.giro,
        v.quieto ? 0 : d.ey * t * 0.4 * (1 - k),
      );
    });
    aros.current?.children.forEach((g, i) => {
      const d = DATOS.aros[i]!;
      const r = radio(AROS[i]!);
      const v = vuelo({ y0: 0, piso: piso + r, vy: d.vy, rebote: 0.45, rueda: 46 }, t);
      const x = d.lado * 0.026 * v.avance;
      // Rueda parado y al final se acuesta.
      const cae = Math.max(0, Math.min(1, (t - 70) / 22));
      g.position.set(x, v.y - (r - 0.02) * cae * cae, d.vz * v.avance * 0.7);
      g.rotation.set(Math.PI / 2 - (Math.PI / 2) * cae * cae, 0, -x / r);
    });
    sembrar(copos.current, DATOS.copos, t, piso, 0.026, 0.05, 190);
    sembrar(gotas.current, DATOS.gotas, t, piso, 0.018, 0.2, 100);
    if (charco.current) {
      const k = 1 - Math.exp(-t / 26);
      charco.current.position.y = piso + 0.009;
      charco.current.scale.set(0.95 * k, 0.6 * k, 1);
      (charco.current.material as MeshLambertMaterial).opacity = 0.72 * Math.min(1, t / 8);
    }
  });

  return (
    <group>
      <group ref={tablas}>
        {DATOS.tablas.map((_, i) => (
          <mesh key={i} geometry={duela()} castShadow>
            <meshLambertMaterial map={madera} side={DoubleSide} />
          </mesh>
        ))}
      </group>
      <group ref={aros}>
        {AROS.map((y) => (
          <group key={y}>
            <mesh geometry={aro(y)} position-y={-y} castShadow>
              <meshLambertMaterial color={HIERRO} side={DoubleSide} />
            </mesh>
          </group>
        ))}
      </group>
      <instancedMesh ref={copos} args={[undefined, undefined, ESPUMA]} frustumCulled={false}>
        <sphereGeometry args={[1, 9, 7]} />
        <meshLambertMaterial color="#fff6e2" emissive="#3a3428" />
      </instancedMesh>
      <instancedMesh ref={gotas} args={[undefined, undefined, GOTAS]} frustumCulled={false}>
        <sphereGeometry args={[1, 7, 6]} />
        <meshLambertMaterial color="#f0ac2e" emissive="#4a2c06" />
      </instancedMesh>
      <mesh ref={charco} geometry={borde} rotation-x={-Math.PI / 2}>
        <meshLambertMaterial color="#d9952a" transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

const SALPICA = 26;
const ORO = ['#ffd06a', '#f0ac2e', '#fff3d6'].map((c) => new Color(c));

/**
 * El trago: chorro que cae de la boca del barril y salpica en la cara. El origen es de donde cae.
 */
export function ChorroCerveza() {
  const chorro = useRef<Mesh>(null);
  const gotas = useRef<InstancedMesh>(null);
  const geo = useMemo(() => new CylinderGeometry(0.034, 0.022, 1, 14, 1, true), []);
  const datos = useMemo(() => {
    const r = azar(11);
    return Array.from({ length: SALPICA }, () => ({
      a: r() * Math.PI * 2,
      v: 0.25 + r() * 0.75,
      fase: r(),
      tam: 0.006 + r() * 0.012,
    }));
  }, []);
  const LARGO = 0.24;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (chorro.current) {
      const ancho = 1 + Math.sin(t * 31) * 0.12;
      chorro.current.scale.set(ancho, LARGO, 1 + Math.sin(t * 27 + 1) * 0.14);
      chorro.current.position.y = -LARGO / 2;
    }
    const m = gotas.current;
    if (!m) return;
    datos.forEach((d, i) => {
      const f = (t * 1.9 + d.fase) % 1;
      guia.position.set(
        Math.cos(d.a) * d.v * 0.34 * f,
        -LARGO + 0.1 * f * d.v - 1.15 * f * f,
        Math.sin(d.a) * d.v * 0.34 * f,
      );
      guia.scale.setScalar(d.tam);
      guia.updateMatrix();
      m.setMatrixAt(i, guia.matrix);
      m.setColorAt(i, ORO[i % ORO.length]!);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <group>
      <mesh ref={chorro} geometry={geo}>
        <meshLambertMaterial color="#f2b136" emissive="#5a3608" transparent opacity={0.92} />
      </mesh>
      <instancedMesh ref={gotas} args={[undefined, undefined, SALPICA]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshLambertMaterial emissive="#3a2406" />
      </instancedMesh>
    </group>
  );
}
