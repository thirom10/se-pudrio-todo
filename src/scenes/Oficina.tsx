/**
 * La oficina provisoria (portada del prototipo): alfombra, paredes, ventanas con la ciudad,
 * pizarrón del sprint, póster "NO SE DEPLOYA LOS VIERNES", escritorios con monitores, sillas,
 * plantas, dispenser y el barril. Colores y luz de respaldo salen de la ficha del escenario.
 */
import { useMemo } from 'react';
import { CanvasTexture, RepeatWrapping } from 'three';
import type { FichaEscenario } from '../stages/fichaEscenario';

type Dibujo = (g: CanvasRenderingContext2D, w: number, h: number) => void;

function textura(w: number, h: number, dibujar: Dibujo): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) dibujar(g, w, h);
  return new CanvasTexture(c);
}

/** Azar determinístico, para que la oficina no cambie en cada render. */
function azar(semilla: number) {
  let s = semilla;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function useTexturas() {
  return useMemo(() => {
    const r = azar(7);
    const colores = ['#c792ea', '#82aaff', '#c3e88d', '#f78c6c', '#89ddff', '#ffcb6b'];
    const codigo = textura(256, 148, (g, w, h) => {
      g.fillStyle = '#1b1e2b';
      g.fillRect(0, 0, w, h);
      for (let y = 18; y < h - 4; y += 8) {
        let x = 10 + Math.floor(r() * 4) * 12;
        for (let i = 0; i < 1 + Math.floor(r() * 4); i++) {
          const ww = 10 + r() * 36;
          g.fillStyle = colores[Math.floor(r() * colores.length)] ?? '#fff';
          g.fillRect(x, y, ww, 4);
          x += ww + 5;
        }
      }
    });
    const error = textura(256, 148, (g, w) => {
      g.fillStyle = '#7a0d12';
      g.fillRect(0, 0, w, 148);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.font = 'bold 28px sans-serif';
      g.fillText('BUILD FAILED', w / 2, 62);
      g.font = '16px monospace';
      g.fillText('prod: 500 Internal Error', w / 2, 92);
      g.fillText('git blame → ???', w / 2, 116);
    });
    const alfombra = textura(128, 128, (g, w, h) => {
      g.fillStyle = '#3d4558';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2500; i++) {
        g.fillStyle = r() < 0.5 ? '#ffffff0d' : '#0000001a';
        g.fillRect(r() * w, r() * h, 2, 2);
      }
      g.strokeStyle = '#00000040';
      g.lineWidth = 2;
      g.strokeRect(0, 0, w, h);
    });
    alfombra.wrapS = alfombra.wrapT = RepeatWrapping;
    alfombra.repeat.set(9, 6);
    const ciudad = textura(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#0a1230');
      gr.addColorStop(1, '#2a2f5c');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w;) {
        const bw = 30 + r() * 40;
        const bh = 80 + r() * 140;
        g.fillStyle = '#090d1d';
        g.fillRect(x, h - bh, bw, bh);
        for (let yy = h - bh + 8; yy < h - 6; yy += 12)
          for (let xx = x + 5; xx < x + bw - 6; xx += 10)
            if (r() < 0.35) {
              g.fillStyle = r() < 0.8 ? '#ffd36b' : '#8fd3ff';
              g.fillRect(xx, yy, 5, 6);
            }
        x += bw + 2 + r() * 6;
      }
    });
    const pizarron = textura(512, 256, (g, w, h) => {
      g.fillStyle = '#f7f7f2';
      g.fillRect(0, 0, w, h);
      g.font = 'bold 34px Comic Sans MS, cursive';
      g.fillStyle = '#1d4ed8';
      g.fillText('SPRINT 42', 24, 48);
      g.fillStyle = '#c81e1e';
      g.font = 'bold 26px Comic Sans MS, cursive';
      g.fillText('Deadline: HOY', 24, 90);
      g.fillStyle = '#222';
      g.font = '22px Comic Sans MS, cursive';
      g.fillText('☐ arreglar prod', 24, 132);
      g.fillText('☐ code review', 24, 166);
      g.fillText('☑ café', 24, 200);
      g.strokeStyle = '#c81e1e';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(300, 80);
      g.lineTo(360, 95);
      g.lineTo(400, 90);
      g.lineTo(440, 150);
      g.lineTo(490, 70);
      g.stroke();
    });
    const poster = textura(160, 224, (g, w, h) => {
      g.fillStyle = '#ffc93c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#111';
      g.textAlign = 'center';
      g.font = 'bold 30px sans-serif';
      ['NO', 'SE', 'DEPLOYA', 'LOS', 'VIERNES'].forEach((t, i) =>
        g.fillText(t, w / 2, 44 + i * 38),
      );
    });
    return { codigo, error, alfombra, ciudad, pizarron, poster };
  }, []);
}

type Texturas = ReturnType<typeof useTexturas>;

function Escritorio({
  posicion,
  rotacion = 0,
  tex,
  error = false,
}: {
  posicion: [number, number, number];
  rotacion?: number;
  tex: Texturas;
  error?: boolean;
}) {
  return (
    <group position={posicion} rotation-y={rotacion}>
      <mesh position-y={0.74} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.05, 0.8]} />
        <meshStandardMaterial color="#b98b5e" roughness={0.78} />
      </mesh>
      {[
        [-0.7, -0.35],
        [0.7, -0.35],
        [-0.7, 0.35],
        [0.7, 0.35],
      ].map(([a, b]) => (
        <mesh key={`${a}${b}`} position={[a ?? 0, 0.36, b ?? 0]}>
          <boxGeometry args={[0.05, 0.72, 0.05]} />
          <meshStandardMaterial color="#2b2f3a" metalness={0.4} roughness={0.5} />
        </mesh>
      ))}
      <group position={[0, 0.77, -0.2]}>
        <mesh position-y={0.12}>
          <boxGeometry args={[0.04, 0.24, 0.04]} />
          <meshStandardMaterial color="#2b2f3a" />
        </mesh>
        <mesh position-y={0.44}>
          <boxGeometry args={[0.74, 0.44, 0.04]} />
          <meshStandardMaterial color="#2b2f3a" />
        </mesh>
        <mesh position={[0, 0.44, 0.021]}>
          <planeGeometry args={[0.7, 0.4]} />
          <meshBasicMaterial map={error ? tex.error : tex.codigo} />
        </mesh>
      </group>
      <mesh position={[0, 0.785, 0.18]}>
        <boxGeometry args={[0.5, 0.025, 0.16]} />
        <meshStandardMaterial color="#22252e" />
      </mesh>
      <mesh position={[-0.55, 0.82, 0.05]}>
        <cylinderGeometry args={[0.04, 0.035, 0.1, 12]} />
        <meshStandardMaterial color="#e5383b" />
      </mesh>
      <Silla posicion={[0, 0, 0.78]} />
    </group>
  );
}

function Silla({ posicion }: { posicion: [number, number, number] }) {
  return (
    <group position={posicion}>
      <mesh position-y={0.25}>
        <cylinderGeometry args={[0.025, 0.025, 0.38, 8]} />
        <meshStandardMaterial color="#555b66" metalness={0.5} />
      </mesh>
      <mesh position-y={0.47} castShadow>
        <boxGeometry args={[0.48, 0.07, 0.46]} />
        <meshStandardMaterial color="#1f2430" />
      </mesh>
      <mesh position={[0, 0.78, 0.22]} castShadow>
        <boxGeometry args={[0.46, 0.5, 0.06]} />
        <meshStandardMaterial color="#1f2430" />
      </mesh>
    </group>
  );
}

function Planta({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.22}>
        <cylinderGeometry args={[0.22, 0.16, 0.45, 12]} />
        <meshStandardMaterial color="#b5651d" />
      </mesh>
      {[-0.4, 0, 0.4, 0.8, -0.8].map((a, i) => (
        <mesh
          key={i}
          position={[Math.sin(i * 2) * 0.1, 0.75, Math.cos(i * 2) * 0.1]}
          rotation={[a, 0, -a]}
        >
          <coneGeometry args={[0.09, 0.7, 5]} />
          <meshStandardMaterial color="#2f8f4e" />
        </mesh>
      ))}
    </group>
  );
}

export interface PropsOficina {
  ficha: FichaEscenario;
  /** En la intro los dos escritorios del medio están en su lugar; en la pelea ya volaron. */
  escritoriosEnPie: boolean;
  /** Pantallas con "BUILD FAILED" (después de que se cae producción). */
  produccionCaida: boolean;
}

export function Oficina({ ficha, escritoriosEnPie, produccionCaida }: PropsOficina) {
  const tex = useTexturas();
  const pared = '#cfc8b8';
  const borde = '#2f3b52';
  return (
    <group>
      <color attach="background" args={[ficha.colores.fondo]} />
      {ficha.colores.niebla && <fog attach="fog" args={[ficha.colores.niebla, 9, 22]} />}
      <ambientLight intensity={ficha.luz.ambiental} />
      <directionalLight
        position={[ficha.luz.posicion.x, ficha.luz.posicion.y, ficha.luz.posicion.z]}
        intensity={ficha.luz.direccional}
        castShadow
      />
      <mesh rotation-x={-Math.PI / 2} position-z={-0.5} receiveShadow>
        <planeGeometry args={[18, 12]} />
        <meshStandardMaterial map={tex.alfombra} color="#ffffff" />
      </mesh>
      <mesh position={[0, 2, -5.1]} receiveShadow>
        <boxGeometry args={[18, 4, 0.2]} />
        <meshStandardMaterial color={pared} />
      </mesh>
      <mesh position={[0, 0.45, -5.08]}>
        <boxGeometry args={[18, 0.9, 0.22]} />
        <meshStandardMaterial color={borde} />
      </mesh>
      {[-8.5, 8.5].map((x) => (
        <mesh key={x} position={[x, 2, -0.5]}>
          <boxGeometry args={[0.2, 4, 12]} />
          <meshStandardMaterial color={pared} />
        </mesh>
      ))}
      <mesh rotation-x={Math.PI / 2} position={[0, 3.8, -0.5]}>
        <planeGeometry args={[18, 12]} />
        <meshStandardMaterial color="#2a2d36" />
      </mesh>
      {[-4, 0, 4].map((x) => (
        <mesh key={x} position={[x, 3.77, -1.5]}>
          <boxGeometry args={[1.6, 0.04, 0.5]} />
          <meshBasicMaterial color="#f2f6ff" />
        </mesh>
      ))}
      {[-3.7, 3.7].map((x) => (
        <group key={x} position={[x, 2.25, -4.98]}>
          <mesh>
            <boxGeometry args={[2.4, 1.5, 0.08]} />
            <meshStandardMaterial color={borde} />
          </mesh>
          <mesh position-z={0.05}>
            <planeGeometry args={[2.25, 1.35]} />
            <meshBasicMaterial map={tex.ciudad} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.25, -4.94]}>
        <planeGeometry args={[2.4, 1.2]} />
        <meshStandardMaterial map={tex.pizarron} roughness={0.4} />
      </mesh>
      <mesh position={[-1.75, 2.2, -4.99]}>
        <planeGeometry args={[0.55, 0.77]} />
        <meshStandardMaterial map={tex.poster} />
      </mesh>
      {/* Dispenser de agua y fotocopiadora */}
      <mesh position={[-1.3, 0.5, -4.65]}>
        <boxGeometry args={[0.38, 1, 0.38]} />
        <meshStandardMaterial color="#e9ecef" />
      </mesh>
      <mesh position={[-1.3, 1.23, -4.65]}>
        <cylinderGeometry args={[0.16, 0.16, 0.45, 12]} />
        <meshStandardMaterial color="#7cc7ff" transparent opacity={0.7} />
      </mesh>
      <mesh position={[1.4, 0.45, -4.7]}>
        <boxGeometry args={[0.9, 0.9, 0.5]} />
        <meshStandardMaterial color="#3a3f4b" />
      </mesh>
      {[-7.6, 7.6].flatMap((x) => [-4.3, 2].map((z) => <Planta key={`${x}${z}`} x={x} z={z} />))}
      {[-4.4, -2.7, 2.7, 4.4].map((x) => (
        <Escritorio key={x} posicion={[x, 0, -4.25]} tex={tex} error={produccionCaida} />
      ))}
      {escritoriosEnPie ? (
        <>
          <Escritorio
            posicion={[-1.55, 0, 0]}
            rotacion={-Math.PI / 2}
            tex={tex}
            error={produccionCaida}
          />
          <Escritorio
            posicion={[1.55, 0, 0]}
            rotacion={Math.PI / 2}
            tex={tex}
            error={produccionCaida}
          />
        </>
      ) : (
        <>
          {/* Los escritorios que se tiraron en la intro quedan volcados al fondo. */}
          <group position={[-6.4, 0.4, -2.6]} rotation={[0, 0.5, 1.6]}>
            <Escritorio posicion={[0, 0, 0]} tex={tex} error />
          </group>
          <group position={[6.4, 0.4, -2.6]} rotation={[0, -0.5, -1.6]}>
            <Escritorio posicion={[0, 0, 0]} tex={tex} error />
          </group>
        </>
      )}
      <Barril posicion={[-5.6, 0, -3.4]} />
    </group>
  );
}

function Barril({ posicion }: { posicion: [number, number, number] }) {
  return (
    <group position={posicion}>
      <mesh position-y={0.33}>
        <cylinderGeometry args={[0.2, 0.2, 0.66, 14]} />
        <meshStandardMaterial color="#8a5a2b" />
      </mesh>
      {[0.1, 0.33, 0.56].map((y) => (
        <mesh key={y} position-y={y}>
          <cylinderGeometry args={[0.21, 0.21, 0.025, 14]} />
          <meshStandardMaterial color="#3b3b40" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}
