/**
 * El tanque de agua de Monte Grande: fuste pintado, copa de hormigón con los rayos y las letras de la
 * rosa de los vientos, y la antena. El mural es inventado (un hornero que programa, el tren y el sol):
 * no copia el de verdad, que es obra de sus autores. Con los golpes que hacen temblar todo, chorrea.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, LatheGeometry, Object3D, SRGBColorSpace, Vector2 } from 'three';
import type { InstancedMesh } from 'three';
import { unaVez } from '../../scenes/geometria';
import { azar } from '../../scenes/guion/pedazos';
import { leerSismo } from '../../scenes/sismo';
import type { G } from '../comun/pinceles';
import { TANQUE } from './medidas';

/** Perfil del tanque: radio y altura, de abajo a arriba. */
const PERFIL: readonly (readonly [radio: number, alto: number])[] = [
  [1.42, 0],
  [1.3, 1.2],
  [1.22, 3],
  [1.2, 4.6],
  [1.26, 5.8],
  [1.46, 6.8],
  [1.86, 7.6],
  [2.55, 8.45],
  [3.45, 9.3],
  [4.35, 10.1],
  [4.62, 10.4],
  [4.62, 11],
];
/** Hasta dónde sube el mural (fracción de la textura); de ahí para arriba, hormigón. */
const MURAL = 0.6;
const RADIO = 4.62;
const BORDE = 10.4;

const W = 2048;
const H = 1400;

/** Un lado del mural, de `w` de ancho. Se repite dos veces para que siempre haya uno mirando. */
function mural(g: G, w: number, h: number, r: () => number) {
  const cielo = g.createLinearGradient(0, 0, 0, h);
  cielo.addColorStop(0, '#152a5e');
  cielo.addColorStop(0.3, '#5a3a8e');
  cielo.addColorStop(0.55, '#d2527a');
  cielo.addColorStop(0.78, '#f59a3c');
  cielo.addColorStop(1, '#ffd166');
  g.fillStyle = cielo;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`;
    const l = 2 + r() * 3;
    g.fillRect(r() * w, r() * h * 0.34, l, l);
  }
  // Sol con rayos.
  g.save();
  g.translate(w * 0.5, h * 0.69);
  g.fillStyle = '#ffe08a';
  for (let i = 0; i < 18; i++) {
    g.rotate(Math.PI / 9);
    g.beginPath();
    g.moveTo(-15, 120);
    g.lineTo(0, 200 + (i % 2) * 50);
    g.lineTo(15, 120);
    g.fill();
  }
  g.beginPath();
  g.arc(0, 0, 128, 0, 7);
  g.fill();
  g.restore();
  // Cintas de color que suben enroscadas por el fuste.
  const cintas = ['#e63946', '#2a9d8f', '#ff7b39', '#3a86ff', '#ffbe0b', '#7b2cbf'];
  cintas.forEach((color, i) => {
    const lado = i % 2 ? 1 : -1;
    const x = w * (0.5 + lado * (0.3 + (i >> 1) * 0.075));
    g.strokeStyle = color;
    g.lineWidth = 50 - i * 3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, h + 30);
    g.bezierCurveTo(x + lado * 90, h * 0.766, x - lado * 170, h * 0.56, x + lado * 20, h * 0.36);
    g.bezierCurveTo(x + lado * 130, h * 0.22, x - lado * 60, h * 0.1, x - lado * 10, -30);
    g.stroke();
  });
  // El tren, que sale del sol.
  g.fillStyle = '#17325c';
  g.beginPath();
  g.roundRect(w * 0.5 - 98, h * 0.76, 196, 190, [54, 54, 14, 14]);
  g.fill();
  g.fillStyle = '#bfe3f5';
  g.beginPath();
  g.roundRect(w * 0.5 - 74, h * 0.76 + 34, 148, 62, 18);
  g.fill();
  g.fillStyle = '#ffd166';
  for (const x of [-60, 60]) {
    g.beginPath();
    g.arc(w * 0.5 + x, h * 0.76 + 138, 14, 0, 7);
    g.fill();
  }
  g.fillStyle = '#e63946';
  g.fillRect(w * 0.5 - 98, h * 0.76 + 158, 196, 14);
  g.strokeStyle = '#40322a';
  g.lineWidth = 13;
  g.beginPath();
  g.moveTo(w * 0.5 - 70, h * 0.76 + 190);
  g.lineTo(w * 0.5 - 170, h);
  g.moveTo(w * 0.5 + 70, h * 0.76 + 190);
  g.lineTo(w * 0.5 + 170, h);
  g.stroke();
  // Hornero con anteojos, parado en su nido de barro.
  g.save();
  g.translate(w * 0.5, h * 0.36);
  const halo = g.createRadialGradient(0, -10, 30, 0, -10, 250);
  halo.addColorStop(0, '#ffd9a0');
  halo.addColorStop(0.55, '#ff9f7acc');
  halo.addColorStop(1, '#ff9f7a00');
  g.fillStyle = halo;
  g.fillRect(-250, -260, 500, 500);
  g.scale(1.62, 1.62);
  g.fillStyle = '#7d4a28';
  g.beginPath();
  g.ellipse(0, 86, 112, 80, 0, 0, 7);
  g.fill();
  g.fillStyle = '#2f1a0f';
  g.beginPath();
  g.ellipse(30, 92, 40, 52, 0.2, 0, 7);
  g.fill();
  g.fillStyle = '#ffe9c4';
  g.font = '900 44px monospace';
  g.textAlign = 'center';
  g.fillText('</>', -52, 104);
  g.fillStyle = '#a8501f';
  g.beginPath();
  g.ellipse(-6, -44, 78, 54, -0.32, 0, 7);
  g.fill();
  g.beginPath();
  g.moveTo(-60, -28);
  g.lineTo(-150, 26);
  g.lineTo(-122, -34);
  g.fill();
  g.fillStyle = '#e9c79c';
  g.beginPath();
  g.ellipse(22, -28, 44, 34, -0.4, 0, 7);
  g.fill();
  g.fillStyle = '#a8501f';
  g.beginPath();
  g.arc(58, -88, 38, 0, 7);
  g.fill();
  g.fillStyle = '#3a2a1c';
  g.beginPath();
  g.moveTo(90, -98);
  g.lineTo(136, -84);
  g.lineTo(90, -76);
  g.fill();
  g.strokeStyle = '#14110e';
  g.lineWidth = 6;
  g.fillStyle = '#fff';
  for (const x of [54, 82]) {
    g.beginPath();
    g.arc(x, -94, 13, 0, 7);
    g.fill();
    g.stroke();
  }
  g.restore();
}

let hecha: CanvasTexture | null = null;
function textura(): CanvasTexture {
  if (hecha) return hecha;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (g) {
    const r = azar(47);
    const corte = H * (1 - MURAL);
    // Hormigón de la copa, con las marcas del encofrado.
    g.fillStyle = '#b39c7f';
    g.fillRect(0, 0, W, corte + 60);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() < 0.5 ? '#ffffff12' : '#3b2a1a1c';
      g.fillRect(r() * W, r() * (corte + 40), 3 + r() * 16, 2 + r() * 5);
    }
    for (let i = 0; i < 64; i++) {
      g.fillStyle = i % 8 ? '#5a463224' : '#4a382890';
      g.fillRect((i / 64) * W - 2, corte * 0.1, i % 8 ? 3 : 6, corte * 0.72);
    }
    for (const y of [0.2, 0.42]) {
      g.fillStyle = '#4a382866';
      g.fillRect(0, corte * y, W, 4);
    }
    // Rosa de los vientos, cerca del borde.
    g.fillStyle = '#3f2f22';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    ['S', 'SE', 'E', 'NE', 'N', 'NO', 'O', 'SO'].forEach((letra, i) => {
      g.font = `900 ${letra.length > 1 ? 50 : 72}px Arial, sans-serif`;
      g.fillText(letra, ((i + 0.5) / 8) * W, corte * 0.31);
    });
    // Borde de arriba, más claro y chorreado.
    g.fillStyle = '#b7b5ae';
    g.fillRect(0, 0, W, corte * 0.1);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = '#4b473f2e';
      g.fillRect(r() * W, 0, 3 + r() * 9, corte * (0.04 + r() * 0.07));
    }
    for (const lado of [0, 1]) {
      g.save();
      g.translate((lado * W) / 2, corte);
      g.beginPath();
      g.rect(0, 0, W / 2, H - corte);
      g.clip();
      mural(g, W / 2, H - corte, r);
      g.restore();
    }
    // El mural termina en llamaradas sobre el hormigón.
    for (const [tono, alto, paso] of [
      ['#ff9f3c', 150, 62],
      ['#e63946', 115, 50],
      ['#5a3a8e', 78, 44],
      ['#152a5e', 48, 38],
    ] as const)
      for (let x = -20; x < W + 40; x += paso * (0.7 + r() * 0.6)) {
        const sube = alto * (0.5 + r() * 0.6);
        const cae = (r() - 0.5) * 46;
        g.fillStyle = tono;
        g.beginPath();
        g.moveTo(x - paso, corte + 16);
        g.bezierCurveTo(
          x - paso * 0.3,
          corte - sube * 0.2,
          x,
          corte - sube * 0.5,
          x + cae,
          corte - sube,
        );
        g.bezierCurveTo(
          x + paso * 0.5,
          corte - sube * 0.4,
          x + paso * 0.4,
          corte,
          x + paso,
          corte + 16,
        );
        g.fill();
      }
    // Ventanitas del fuste.
    g.fillStyle = '#14161c';
    for (const x of [0.02, 0.27, 0.52, 0.77])
      for (let i = 0; i < 4; i++)
        g.fillRect(x * W + (i % 2) * 34, corte + (H - corte) * (0.12 + i * 0.23), 13, 34);
  }
  hecha = new CanvasTexture(c);
  hecha.colorSpace = SRGBColorSpace;
  hecha.anisotropy = 8;
  return hecha;
}

/** Torno con la textura repartida por largo de perfil, para que el mural no se estire. */
const cuerpo = () =>
  unaVez('plaza-tanque', () => {
    const puntos = PERFIL.map(([r, y]) => new Vector2(r, y));
    const g = new LatheGeometry(puntos, 48);
    const largos = [0];
    puntos.slice(1).forEach((p, i) => largos.push(largos[i]! + p.distanceTo(puntos[i]!)));
    // El mural llega hasta donde se abre la copa (sexto punto).
    const [medio, total] = [largos[6]!, largos[largos.length - 1]!];
    const uv = g.attributes.uv!;
    for (let i = 0; i < uv.count; i++) {
      const l = largos[i % puntos.length]!;
      uv.setY(
        i,
        l <= medio ? (l / medio) * MURAL : MURAL + ((l - medio) / (total - medio)) * (1 - MURAL),
      );
    }
    return g;
  });

const GOTAS = 60;
const gota = new Object3D();

/** Después de un golpe pesado cae agua del borde de la copa. */
function Goteo() {
  const malla = useRef<InstancedMesh>(null);
  const desde = useRef(-99);
  const salidas = useMemo(() => {
    const r = azar(9);
    return Array.from({ length: GOTAS }, () => ({
      a: r() * Math.PI * 2,
      radio: RADIO - 0.05 - r() * 0.5,
      sale: r() * 1.3,
      largo: 0.6 + r() * 0.9,
    }));
  }, []);
  useFrame(({ clock }) => {
    const m = malla.current;
    if (!m) return;
    const t = clock.elapsedTime;
    if (leerSismo().fuerza > 0.45) desde.current = t;
    const hace = t - desde.current;
    m.visible = hace < 3.2;
    if (!m.visible) return;
    salidas.forEach((s, i) => {
      const k = hace - s.sale;
      const y = BORDE - 4.9 * k * k;
      const cae = k > 0 && y > 0.1;
      gota.position.set(Math.sin(s.a) * s.radio, cae ? y : -5, Math.cos(s.a) * s.radio);
      gota.scale.set(0.05, 0.05 + Math.min(0.5, k * 0.4) * s.largo, 0.05);
      gota.updateMatrix();
      m.setMatrixAt(i, gota.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={malla} args={[undefined, undefined, GOTAS]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 5]} />
      <meshLambertMaterial color="#bfe0f2" />
    </instancedMesh>
  );
}

export function Tanque() {
  return (
    <group position={[TANQUE.x, 0.1, TANQUE.z]} scale={TANQUE.escala}>
      {/* Medio dibujo girado: queda un mural entero de frente. */}
      <mesh geometry={cuerpo()} rotation-y={-Math.PI / 2}>
        <meshLambertMaterial map={textura()} />
      </mesh>
      <Goteo />
    </group>
  );
}

/** Tapa, antena, puerta y base: lo liso del tanque, para fundir con el resto. */
export function TanqueLiso() {
  return (
    <group position={[TANQUE.x, 0.1, TANQUE.z]} scale={TANQUE.escala}>
      <mesh position-y={11.1}>
        <cylinderGeometry args={[4.5, 4.62, 0.22, 48]} />
        <meshLambertMaterial color="#a6a39b" />
      </mesh>
      <mesh position-y={11.95}>
        <cylinderGeometry args={[0.02, 0.05, 1.5, 6]} />
        <meshLambertMaterial color="#8b8f94" />
      </mesh>
      {[11.7, 12.1, 12.45].map((y, i) => (
        <mesh key={y} position-y={y}>
          <boxGeometry args={[0.5 - i * 0.12, 0.025, 0.025]} />
          <meshLambertMaterial color="#8b8f94" />
        </mesh>
      ))}
      <mesh position-y={0.2}>
        <cylinderGeometry args={[2, 2.15, 0.4, 32]} />
        <meshLambertMaterial color="#9b968b" />
      </mesh>
      <mesh position={[1.36, 0.95, 0]}>
        <boxGeometry args={[0.14, 1.3, 0.62]} />
        <meshLambertMaterial color="#2c2f33" />
      </mesh>
    </group>
  );
}
