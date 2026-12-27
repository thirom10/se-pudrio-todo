/**
 * El lado de la oficina que en la pelea queda a espaldas de la cámara: pared, puerta con el cartel
 * de salida, estantería, máquina de gaseosas, corcho y reloj. Sólo se ve en las cinemáticas, que
 * dan la vuelta alrededor de los personajes; en los finales la puerta se abre.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  CanvasTexture,
  Color,
  SRGBColorSpace,
} from 'three';
import type { Group, MeshBasicMaterial } from 'three';
import { Fundido } from './Fundido';
import { Rompible } from './Rompibles';
import { bloque, unaVez } from './geometria';
import { azar } from './guion/pedazos';

const Z = 5.35;

function lienzo(w: number, h: number, dibujar: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) dibujar(g);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let pintura: { corcho: CanvasTexture; maquina: CanvasTexture; salida: CanvasTexture } | null = null;
function texturas() {
  if (pintura) return pintura;
  const r = azar(77);
  const corcho = lienzo(512, 256, (g) => {
    g.fillStyle = '#a77a4c';
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = r() < 0.5 ? '#0000001c' : '#ffffff1a';
      g.fillRect(r() * 512, r() * 256, 3, 3);
    }
    const notas = ['#ffe066', '#ff9eb5', '#9be7ff', '#c3f584', '#f7f7f2'];
    const textos = ['TODO', 'FIX', 'HOY', 'bug #404', 'café', 'WIP', 'deploy', 'retro', '¿QA?'];
    for (let i = 0; i < 15; i++) {
      g.save();
      g.translate(50 + (i % 5) * 100 + r() * 20, 46 + Math.floor(i / 5) * 82 + r() * 8);
      g.rotate((r() - 0.5) * 0.24);
      g.fillStyle = notas[i % notas.length]!;
      g.fillRect(-32, -28, 64, 58);
      g.fillStyle = '#26262a';
      g.textAlign = 'center';
      g.font = 'bold 15px Comic Sans MS, cursive';
      g.fillText(textos[i % textos.length]!, 0, 4);
      g.fillStyle = '#d62839';
      g.beginPath();
      g.arc(0, -23, 4, 0, 7);
      g.fill();
      g.restore();
    }
  });
  const maquina = lienzo(256, 512, (g) => {
    const fondo = g.createLinearGradient(0, 0, 0, 512);
    fondo.addColorStop(0, '#eaf6ff');
    fondo.addColorStop(1, '#9fc4dc');
    g.fillStyle = fondo;
    g.fillRect(0, 0, 256, 512);
    const latas = ['#d62839', '#f3b61f', '#2a9d5c', '#2667ff', '#ff7b39', '#7b2cbf'];
    for (let f = 0; f < 6; f++) {
      g.fillStyle = '#3c4654';
      g.fillRect(8, 74 + f * 80, 240, 7);
      for (let c = 0; c < 6; c++) {
        g.fillStyle = latas[(f * 2 + c) % latas.length]!;
        g.fillRect(18 + c * 38, 24 + f * 80, 27, 50);
        g.fillStyle = '#ffffff70';
        g.fillRect(22 + c * 38, 24 + f * 80, 5, 50);
      }
    }
  });
  const salida = lienzo(256, 96, (g) => {
    g.fillStyle = '#0f7a3a';
    g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#eafff1';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 62px Arial, sans-serif';
    g.fillText('SALIDA', 128, 52);
  });
  pintura = { corcho, maquina, salida };
  return pintura;
}

const PARED = '#8f8a86';
const BORDE = '#26324a';
const LOMOS = ['#b23a48', '#3a6ea5', '#e0a63a', '#4f8a5b', '#6d597a', '#d9d6cf'];

/** Medio ancho del hueco de la puerta. */
const VANO = 0.92;

export function Frente({ puerta }: { puerta?: () => number }) {
  const tex = texturas();
  const libros = useMemo(() => {
    const r = azar(13);
    return [0.5, 0.98, 1.46, 1.94].flatMap((y, f) => {
      const fila = [];
      for (let x = -0.72; x < 0.62;) {
        const ancho = 0.035 + r() * 0.035;
        const alto = 0.24 + r() * 0.12;
        // Algún hueco, para que no quede de catálogo.
        if (r() > 0.16)
          fila.push({ x: x + ancho / 2, y, ancho, alto, tono: (f + fila.length) % 6 });
        x += ancho + 0.006;
      }
      return fila;
    });
  }, []);
  return (
    <group position={[0, 0, Z]} rotation-y={Math.PI}>
      <Fundido>
        {/* La pared, con el hueco de la puerta. */}
        {[-1, 1].map((l) => (
          <group key={l} position-x={l * (VANO + 4.05)}>
            <mesh position={[0, 2, -0.1]}>
              <boxGeometry args={[8.1, 4, 0.2]} />
              <meshLambertMaterial color={PARED} />
            </mesh>
            <mesh position={[0, 0.45, 0.01]}>
              <boxGeometry args={[8.1, 0.9, 0.06]} />
              <meshLambertMaterial color={BORDE} />
            </mesh>
            <mesh position={[0, 0.92, 0.05]}>
              <boxGeometry args={[8.1, 0.05, 0.06]} />
              <meshLambertMaterial color="#c08a4e" />
            </mesh>
            {/* Marco */}
            <mesh position={[l * -4.01, 1.17, 0]}>
              <boxGeometry args={[0.08, 2.34, 0.2]} />
              <meshLambertMaterial color="#3a4152" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 3.12, -0.1]}>
          <boxGeometry args={[VANO * 2, 1.76, 0.2]} />
          <meshLambertMaterial color={PARED} />
        </mesh>
        <mesh position={[0, 2.29, 0]}>
          <boxGeometry args={[VANO * 2, 0.1, 0.2]} />
          <meshLambertMaterial color="#3a4152" />
        </mesh>
        {/* Estantería con carpetas */}
        <Rompible id="biblioteca">
          <group position={[-3.1, 0, 0.22]}>
            <mesh position={[0, 1.2, -0.12]}>
              <boxGeometry args={[1.7, 2.4, 0.04]} />
              <meshLambertMaterial color="#5e4128" />
            </mesh>
            {[0.04, 0.46, 0.94, 1.42, 1.9, 2.38].map((y) => (
              <mesh key={y} position={[0, y, 0]}>
                <boxGeometry args={[1.7, 0.04, 0.32]} />
                <meshLambertMaterial color="#8a5f3a" />
              </mesh>
            ))}
            {[-0.84, 0.84].map((x) => (
              <mesh key={x} position={[x, 1.2, 0]}>
                <boxGeometry args={[0.05, 2.4, 0.32]} />
                <meshLambertMaterial color="#8a5f3a" />
              </mesh>
            ))}
            {libros.map((l, i) => (
              <mesh key={i} position={[l.x, l.y - 0.02 + l.alto / 2, 0.02]}>
                <boxGeometry args={[l.ancho, l.alto, 0.2]} />
                <meshLambertMaterial color={LOMOS[l.tono]!} />
              </mesh>
            ))}
          </group>
        </Rompible>
        {/* Gaseosas */}
        <Rompible id="gaseosas">
          <group position={[3, 0, 0.34]}>
            <mesh position-y={0.98}>
              <primitive object={bloque(1.05, 1.96, 0.7, 0.03)} attach="geometry" />
              <meshLambertMaterial color="#b3202c" />
            </mesh>
            <mesh position={[0.36, 1.1, 0.355]}>
              <boxGeometry args={[0.16, 0.5, 0.02]} />
              <meshLambertMaterial color="#1b1f29" />
            </mesh>
            <mesh position={[-0.1, 0.24, 0.355]}>
              <boxGeometry args={[0.6, 0.18, 0.02]} />
              <meshLambertMaterial color="#1b1f29" />
            </mesh>
          </group>
        </Rompible>
        <mesh position={[5.4, 2.05, 0.03]}>
          <primitive object={bloque(2.1, 1.1, 0.05, 0.02)} attach="geometry" />
          <meshLambertMaterial color="#6b4a2c" />
        </mesh>
        <mesh position={[5.4, 2.05, 0.06]}>
          <planeGeometry args={[2, 1]} />
          <meshLambertMaterial map={tex.corcho} />
        </mesh>
        {/* Reloj de pared: las seis menos cinco, siempre */}
        <mesh position={[1.75, 2.75, 0.04]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.24, 0.24, 0.05, 32]} />
          <meshLambertMaterial color="#1b1f29" />
        </mesh>
        <mesh position={[1.75, 2.75, 0.05]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.215, 0.215, 0.05, 32]} />
          <meshLambertMaterial color="#e9e6df" />
        </mesh>
        {[
          [-2.6, 0.13],
          [0.52, 0.18],
        ].map(([giro, largo]) => (
          <group key={giro} position={[1.75, 2.75, 0.085]} rotation-z={giro!}>
            <mesh position-y={largo! / 2}>
              <boxGeometry args={[0.014, largo!, 0.008]} />
              <meshLambertMaterial color="#1b1f29" />
            </mesh>
          </group>
        ))}
        {/* Sillón de la recepción */}
        <Rompible id="sillon">
          <group position={[-5.8, 0, 0.55]}>
            <mesh position-y={0.24}>
              <primitive object={bloque(1.9, 0.36, 0.8, 0.06)} attach="geometry" />
              <meshLambertMaterial color="#2f5d62" />
            </mesh>
            <mesh position={[0, 0.62, -0.3]}>
              <primitive object={bloque(1.9, 0.62, 0.22, 0.06)} attach="geometry" />
              <meshLambertMaterial color="#2f5d62" />
            </mesh>
            {[-0.92, 0.92].map((x) => (
              <mesh key={x} position={[x, 0.42, 0]}>
                <primitive object={bloque(0.2, 0.5, 0.8, 0.06)} attach="geometry" />
                <meshLambertMaterial color="#27494d" />
              </mesh>
            ))}
          </group>
        </Rompible>
      </Fundido>
      <Puerta abierta={puerta} />
      <Rompible id="gaseosas">
        <mesh position={[2.9, 1.2, 0.7]}>
          <planeGeometry args={[0.66, 1.4]} />
          <meshBasicMaterial map={tex.maquina} />
        </mesh>
      </Rompible>
      <mesh position={[0, 2.56, 0.08]}>
        <planeGeometry args={[0.62, 0.23]} />
        <meshBasicMaterial map={tex.salida} color={[1.15, 1.15, 1.15]} />
      </mesh>
      {/* Paneles del techo de este lado */}
      {[-4, 0, 4].map((x) => (
        <mesh key={x} position={[x, 3.77, 2.6]}>
          <boxGeometry args={[1.6, 0.04, 0.5]} />
          <meshBasicMaterial color={[1.12, 1.12, 1.05]} />
        </mesh>
      ))}
    </group>
  );
}

const LARGO = 3;
/** Pasillo que se ve al abrir: una caja vista de adentro, cada vez más clara hacia el fondo. */
const pasillo = () =>
  unaVez('pasillo', () => {
    const g = new BoxGeometry(VANO * 2 - 0.02, 2.22, LARGO, 1, 1, 8);
    const [piso, resto, fondo] = [new Color('#7d4f28'), new Color('#a87a48'), new Color('#ffe3ae')];
    const { position: p, normal: n } = g.attributes;
    const color = new Float32Array(p!.count * 3);
    const c = new Color();
    for (let k = 0; k < p!.count; k++) {
      const hondo = 0.5 - p!.getZ(k) / LARGO;
      c.copy(n!.getY(k) < -0.5 ? piso : resto).lerp(fondo, hondo ** 1.25);
      c.toArray(color, k * 3);
    }
    g.setAttribute('color', new BufferAttribute(color, 3));
    return g;
  });
// Luz que se derrama en el piso, fuerte contra la puerta.
let haz: CanvasTexture | null = null;
const texturaHaz = () =>
  (haz ??= lienzo(256, 256, (g) => {
    const luz = g.createLinearGradient(0, 0, 0, 256);
    luz.addColorStop(0, 'rgba(255,214,150,.95)');
    luz.addColorStop(0.4, 'rgba(255,200,130,.4)');
    luz.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = luz;
    g.filter = 'blur(10px)';
    g.beginPath();
    g.moveTo(84, -20);
    g.lineTo(172, -20);
    g.lineTo(240, 256);
    g.lineTo(16, 256);
    g.fill();
  }));

const HOJA = 0.898;

/** Las dos hojas de la puerta: se abren hacia adentro de la oficina y entra la luz del pasillo. */
function Puerta({ abierta }: { abierta?: (() => number) | undefined }) {
  const hojas = useRef<(Group | null)[]>([]);
  const luz = useRef<Group>(null);
  const derrame = useRef<MeshBasicMaterial>(null);
  useFrame(() => {
    const k = Math.max(0, Math.min(1, abierta?.() ?? 0));
    hojas.current.forEach((h, i) => {
      if (h) h.rotation.y = (i ? 1 : -1) * k * 1.82;
    });
    if (luz.current) luz.current.visible = k > 0.002;
    if (derrame.current) derrame.current.opacity = 0.6 * Math.min(1, k * 1.4);
  });
  return (
    <>
      <group ref={luz} visible={false}>
        <mesh position={[0, 1.12, 0.02 - LARGO / 2]} geometry={pasillo()}>
          <meshBasicMaterial vertexColors side={BackSide} />
        </mesh>
        <mesh position={[0, 0.022, 2.05]} rotation-x={-Math.PI / 2} rotation-z={Math.PI}>
          <planeGeometry args={[4.4, 3.9]} />
          <meshBasicMaterial
            ref={derrame}
            map={texturaHaz()}
            transparent
            opacity={0}
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
      </group>
      {[-1, 1].map((lado, i) => (
        <group
          key={lado}
          ref={(g) => {
            hojas.current[i] = g;
          }}
          position={[lado * 0.905, 1.12, 0.128]}
        >
          <Fundido>
            <group position-x={-lado * 0.451}>
              <mesh>
                <primitive object={bloque(HOJA, 2.2, 0.05, 0.02)} attach="geometry" />
                <meshLambertMaterial color="#8b5e3c" />
              </mesh>
              {[1, -1].map((cara) => (
                <group key={cara}>
                  <mesh position={[0, 0.42, cara * 0.022]}>
                    <boxGeometry args={[0.46, 0.9, 0.02]} />
                    <meshLambertMaterial color="#1a2236" />
                  </mesh>
                  <mesh position={[-lado * 0.36, -0.05, cara * 0.05]}>
                    <boxGeometry args={[0.03, 0.34, 0.04]} />
                    <meshLambertMaterial color="#c9ccd1" />
                  </mesh>
                </group>
              ))}
            </group>
          </Fundido>
        </group>
      ))}
    </>
  );
}
