/**
 * El lado de la oficina que en la pelea queda a espaldas de la cámara: pared, puerta con el cartel
 * de salida, estantería, máquina de gaseosas, corcho y reloj. Sólo se ve en las cinemáticas, que
 * dan la vuelta alrededor de los personajes.
 */
import { useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { Fundido } from './Fundido';
import { bloque } from './geometria';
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

export function Frente() {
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
        <mesh position={[0, 2, -0.1]}>
          <boxGeometry args={[18, 4, 0.2]} />
          <meshLambertMaterial color={PARED} />
        </mesh>
        <mesh position={[0, 0.45, 0.01]}>
          <boxGeometry args={[18, 0.9, 0.06]} />
          <meshLambertMaterial color={BORDE} />
        </mesh>
        <mesh position={[0, 0.92, 0.05]}>
          <boxGeometry args={[18, 0.05, 0.06]} />
          <meshLambertMaterial color="#c08a4e" />
        </mesh>
        {/* Puerta doble */}
        <mesh position={[0, 1.16, 0.05]}>
          <primitive object={bloque(1.96, 2.36, 0.08, 0.02)} attach="geometry" />
          <meshLambertMaterial color="#3a4152" />
        </mesh>
        {[-0.46, 0.46].map((x) => (
          <group key={x} position={[x, 1.12, 0.1]}>
            <mesh>
              <primitive object={bloque(0.88, 2.2, 0.05, 0.02)} attach="geometry" />
              <meshLambertMaterial color="#8b5e3c" />
            </mesh>
            <mesh position={[0, 0.42, 0.03]}>
              <boxGeometry args={[0.46, 0.9, 0.02]} />
              <meshLambertMaterial color="#1a2236" />
            </mesh>
            <mesh position={[-Math.sign(x) * 0.36, -0.05, 0.05]}>
              <boxGeometry args={[0.03, 0.34, 0.04]} />
              <meshLambertMaterial color="#c9ccd1" />
            </mesh>
          </group>
        ))}
        {/* Estantería con carpetas */}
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
        {/* Gaseosas */}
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
      </Fundido>
      <mesh position={[2.9, 1.2, 0.7]}>
        <planeGeometry args={[0.66, 1.4]} />
        <meshBasicMaterial map={tex.maquina} />
      </mesh>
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
