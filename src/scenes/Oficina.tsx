/**
 * La oficina provisoria, de noche: alfombra y pasillo de madera, paredes, ventanas con la ciudad,
 * pizarrón del sprint, póster "NO SE DEPLOYA LOS VIERNES", escritorios con monitores, sillas,
 * plantas, dispenser, servidores y un cartel de neón. Las luces están en `Luces.tsx`.
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, CanvasTexture, Object3D, RepeatWrapping, SRGBColorSpace } from 'three';
import type { InstancedMesh, MeshBasicMaterial } from 'three';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { Fundido } from './Fundido';
import { Rompible } from './Rompibles';
import { bloque } from './geometria';
import { Luces } from './Luces';
import { leerSismo, saltoPorOnda } from './sismo';
import type { Sismo } from './sismo';

type Dibujo = (g: CanvasRenderingContext2D, w: number, h: number) => void;

function textura(w: number, h: number, dibujar: Dibujo): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) dibujar(g, w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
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
    // Alfombra en baldosas: 4 x 4 por repetición, con tonos y pelo distintos.
    const alfombra = textura(512, 512, (g, w) => {
      const n = 4;
      const l = w / n;
      for (let i = 0; i < n * n; i++) {
        const x = (i % n) * l;
        const y = Math.floor(i / n) * l;
        const v = 46 + Math.floor(r() * 12);
        g.fillStyle = `rgb(${v},${v + 9},${v + 30})`;
        g.fillRect(x, y, l, l);
        for (let k = 0; k < 1500; k++) {
          g.fillStyle = r() < 0.5 ? '#ffffff12' : '#00000026';
          const largo = 2 + r() * 5;
          g.fillRect(x + r() * l, y + r() * l, i % 2 ? largo : 1.5, i % 2 ? 1.5 : largo);
        }
        g.strokeStyle = '#00000059';
        g.strokeRect(x, y, l, l);
      }
    });
    alfombra.wrapS = alfombra.wrapT = RepeatWrapping;
    alfombra.repeat.set(6, 4);
    // Pasillo de la pelea: tablas de madera a lo largo.
    const madera = textura(1024, 512, (g, w, h) => {
      const filas = 8;
      const alto = h / filas;
      for (let f = 0; f < filas; f++) {
        let x = -r() * 260;
        while (x < w) {
          const largo = 220 + r() * 220;
          const v = r();
          g.fillStyle = `rgb(${126 + v * 34},${84 + v * 24},${52 + v * 16})`;
          g.fillRect(x, f * alto, largo, alto);
          for (let k = 0; k < 16; k++) {
            g.fillStyle = r() < 0.6 ? '#2a140820' : '#ffe0b014';
            g.fillRect(x, f * alto + r() * alto, largo, 0.6 + r() * 1.8);
          }
          g.fillStyle = '#1a0c06a0';
          g.fillRect(x, f * alto, 1.6, alto);
          x += largo;
        }
        g.fillStyle = '#1a0c0690';
        g.fillRect(0, f * alto, w, 1.6);
      }
    });
    madera.wrapS = madera.wrapT = RepeatWrapping;
    madera.repeat.set(5, 1);
    const cieloraso = textura(256, 256, (g, w, h) => {
      g.fillStyle = '#8d8f98';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) {
        g.fillStyle = r() < 0.5 ? '#ffffff20' : '#00000030';
        g.fillRect(r() * w, r() * h, 2, 2);
      }
      g.strokeStyle = '#3c3f49';
      g.lineWidth = 8;
      g.strokeRect(0, 0, w, h);
    });
    cieloraso.wrapS = cieloraso.wrapT = RepeatWrapping;
    cieloraso.repeat.set(15, 10);
    const neon = textura(512, 256, (g, w) => {
      g.textAlign = 'center';
      g.lineJoin = 'round';
      const tubo = (texto: string, y: number, color: string, px: number) => {
        g.font = `italic 900 ${px}px "Trebuchet MS", sans-serif`;
        g.shadowColor = color;
        g.shadowBlur = 26;
        g.strokeStyle = color;
        g.lineWidth = 7;
        g.strokeText(texto, w / 2, y);
        g.shadowBlur = 0;
        g.strokeStyle = '#fff';
        g.lineWidth = 2;
        g.strokeText(texto, w / 2, y);
      };
      tubo('Hola', 105, '#ff3d8b', 104);
      tubo('MUNDO;', 205, '#35c8ff', 88);
    });
    const halo = textura(128, 128, (g, w, h) => {
      const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      gr.addColorStop(0, '#fff');
      gr.addColorStop(0.4, '#666');
      gr.addColorStop(1, '#000');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
    const servidor = textura(128, 320, (g, w, h) => {
      g.fillStyle = '#0a0c11';
      g.fillRect(0, 0, w, h);
      for (let y = 8; y < h - 14; y += 20) {
        g.fillStyle = '#1b1f29';
        g.fillRect(6, y, w - 12, 15);
        g.fillStyle = '#05060a';
        for (let x = 44; x < w - 14; x += 6) g.fillRect(x, y + 3, 3, 9);
      }
    });
    const leds = [0, 1, 2].map(() =>
      textura(128, 320, (g, w, h) => {
        g.fillStyle = '#000';
        g.fillRect(0, 0, w, h);
        for (let y = 8; y < h - 14; y += 20)
          for (let x = 12; x < 40; x += 8)
            if (r() < 0.55) {
              g.fillStyle = r() < 0.7 ? '#39ff88' : r() < 0.6 ? '#ffb020' : '#38b6ff';
              g.fillRect(x, y + 5, 4, 4);
            }
      }),
    );
    const ciudad = textura(1024, 614, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#070b22');
      gr.addColorStop(0.62, '#28285e');
      gr.addColorStop(1, '#8a4470');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`;
        g.fillRect(r() * w, r() * h * 0.45, 1.6, 1.6);
      }
      // Tres capas de edificios, de lejos (violeta) a cerca (casi negro).
      const capas = ['#2b2550', '#191a3a', '#0a0c1c'];
      capas.forEach((tono, c) => {
        for (let x = -20; x < w;) {
          const bw = 46 + r() * 74;
          const bh = h * (0.62 - c * 0.13) * (0.55 + r() * 0.6);
          g.fillStyle = tono;
          g.fillRect(x, h - bh, bw, bh);
          if (r() < 0.3) g.fillRect(x + bw / 2, h - bh - 26, 3, 26);
          for (let yy = h - bh + 12; yy < h - 8; yy += 15)
            for (let xx = x + 7; xx < x + bw - 9; xx += 13)
              if (r() < 0.16 + c * 0.1) {
                g.fillStyle = r() < 0.8 ? '#ffcf73' : '#9fdcff';
                g.globalAlpha = 0.35 + c * 0.3;
                g.fillRect(xx, yy, 6, 8);
                g.globalAlpha = 1;
              }
          x += bw + r() * 8;
        }
      });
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
    return {
      codigo,
      error,
      alfombra,
      madera,
      cieloraso,
      neon,
      halo,
      servidor,
      leds,
      ciudad,
      pizarron,
      poster,
    };
  }, []);
}

type Texturas = ReturnType<typeof useTexturas>;

/** Más de 1 a propósito: las pantallas y las ventanas brillan en el posproceso. */
const PANTALLA: [number, number, number] = [1.15, 1.15, 1.15];
const VENTANA: [number, number, number] = [1.15, 1.15, 1.2];

function Escritorio({
  posicion,
  rotacion = 0,
  tex,
  error = false,
  lugar,
}: {
  posicion: [number, number, number];
  rotacion?: number;
  tex: Texturas;
  error?: boolean;
  /** Qué escritorio de la pelea 3D es: él y su silla se rompen por separado. */
  lugar?: number;
}) {
  const mesa = (
    <>
      <mesh position-y={0.74} castShadow receiveShadow>
        <primitive object={bloque(1.5, 0.05, 0.8, 0.012)} attach="geometry" />
        <meshLambertMaterial color="#a8733f" />
      </mesh>
      {[
        [-0.7, -0.35],
        [0.7, -0.35],
        [-0.7, 0.35],
        [0.7, 0.35],
      ].map(([a, b]) => (
        <mesh key={`${a}${b}`} position={[a ?? 0, 0.36, b ?? 0]}>
          <boxGeometry args={[0.05, 0.72, 0.05]} />
          <meshLambertMaterial color="#2b2f3a" />
        </mesh>
      ))}
      <group position={[0, 0.77, -0.2]}>
        <mesh position-y={0.12}>
          <boxGeometry args={[0.04, 0.24, 0.04]} />
          <meshLambertMaterial color="#2b2f3a" />
        </mesh>
        <mesh position-y={0.44}>
          <boxGeometry args={[0.74, 0.44, 0.04]} />
          <meshLambertMaterial color="#2b2f3a" />
        </mesh>
        <mesh position={[0, 0.44, 0.021]}>
          <planeGeometry args={[0.7, 0.4]} />
          <meshBasicMaterial map={error ? tex.error : tex.codigo} color={PANTALLA} />
        </mesh>
      </group>
      <mesh position={[0, 0.785, 0.18]}>
        <boxGeometry args={[0.5, 0.025, 0.16]} />
        <meshLambertMaterial color="#22252e" />
      </mesh>
      <mesh position={[-0.55, 0.82, 0.05]}>
        <cylinderGeometry args={[0.04, 0.035, 0.1, 12]} />
        <meshLambertMaterial color="#e5383b" />
      </mesh>
    </>
  );
  const silla = <Silla posicion={[0, 0, 0.78]} />;
  return (
    <group position={posicion} rotation-y={rotacion}>
      {lugar === undefined ? (
        <>
          {mesa}
          {silla}
        </>
      ) : (
        <>
          <Rompible id={`escritorio-${lugar}`}>{mesa}</Rompible>
          <Rompible id={`silla-${lugar}`}>{silla}</Rompible>
        </>
      )}
    </group>
  );
}

function Silla({ posicion }: { posicion: [number, number, number] }) {
  return (
    <group position={posicion}>
      <mesh position-y={0.25}>
        <cylinderGeometry args={[0.025, 0.025, 0.38, 8]} />
        <meshLambertMaterial color="#555b66" />
      </mesh>
      <mesh position-y={0.47} castShadow>
        <primitive object={bloque(0.48, 0.08, 0.46, 0.03)} attach="geometry" />
        <meshLambertMaterial color="#2a3142" />
      </mesh>
      <mesh position={[0, 0.78, 0.22]} castShadow>
        <primitive object={bloque(0.46, 0.5, 0.07, 0.03)} attach="geometry" />
        <meshLambertMaterial color="#2a3142" />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position-y={0.05} rotation-y={(i * Math.PI * 2) / 5}>
          <boxGeometry args={[0.04, 0.035, 0.5]} />
          <meshLambertMaterial color="#555b66" />
        </mesh>
      ))}
    </group>
  );
}

function Planta({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.22}>
        <cylinderGeometry args={[0.22, 0.16, 0.45, 12]} />
        <meshLambertMaterial color="#b5651d" />
      </mesh>
      {Array.from({ length: 13 }, (_, i) => (
        <group key={i} position-y={0.42} rotation-y={i * 2.4}>
          <mesh
            position={[0, 0.3 + (i % 3) * 0.05, 0.1 + (i % 4) * 0.035]}
            rotation-x={0.2 + (i % 4) * 0.2}
            scale={[1, 1, 0.25]}
            castShadow
          >
            <coneGeometry args={[0.075, 0.62 + (i % 3) * 0.12, 6]} />
            <meshLambertMaterial color={i % 2 ? '#2f8f4e' : '#3fae62'} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export interface PropsOficina {
  ficha: FichaEscenario;
  /** En el menú los dos escritorios del medio están en su lugar; en las entradas y la pelea ya volaron. */
  escritoriosEnPie: boolean;
  /** Pantallas con "BUILD FAILED" (después de que se cae producción). */
  produccionCaida: boolean;
}

const PARED = '#8f8a86';
const BORDE = '#26324a';

export function Oficina({ ficha, escritoriosEnPie, produccionCaida }: PropsOficina) {
  const tex = useTexturas();
  return (
    <group>
      <color attach="background" args={[ficha.colores.fondo]} />
      {ficha.colores.niebla && <fog attach="fog" args={[ficha.colores.niebla, 10, 26]} />}
      <Luces ficha={ficha} alarma={produccionCaida} />
      <mesh rotation-x={-Math.PI / 2} position-z={0.5} receiveShadow>
        <planeGeometry args={[18, 12]} />
        <meshLambertMaterial map={tex.alfombra} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.004, 0.1]} receiveShadow>
        <planeGeometry args={[17, 3.3]} />
        <meshLambertMaterial map={tex.madera} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position={[0, 3.8, 0.5]}>
        <planeGeometry args={[18, 12]} />
        <meshLambertMaterial map={tex.cieloraso} emissiveMap={tex.cieloraso} emissive="#3b4256" />
      </mesh>
      {/* Cambia de clave con los escritorios para volver a fundir lo que quedó en escena. */}
      <Fundido key={escritoriosEnPie ? 'en-pie' : 'volcados'}>
        <Fijos tex={tex} produccionCaida={produccionCaida} escritoriosEnPie={escritoriosEnPie} />
      </Fundido>
      <Resplandor tex={tex} posicion={[6.7, 2.6, -4.93]} tam={[5.2, 3.6]} color="#ff4f9a" k={0.3} />
      <mesh position={[6.7, 2.6, -4.9]}>
        <planeGeometry args={[2.1, 1.05]} />
        <meshBasicMaterial
          map={tex.neon}
          color={[1.1, 1.1, 1.1]}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
      {produccionCaida &&
        [-3.55, 3.55].map((x) => (
          <Resplandor
            key={x}
            tex={tex}
            posicion={[x, 1.2, -4.9]}
            tam={[4.6, 2.2]}
            color="#ff2a1f"
            k={0.34}
          />
        ))}
      <Rompible id="dispenser">
        <mesh position={[-1.3, 1.23, -4.65]}>
          <cylinderGeometry args={[0.16, 0.16, 0.45, 20]} />
          <meshLambertMaterial color="#5fb8ff" transparent opacity={0.6} />
        </mesh>
      </Rompible>
      {!escritoriosEnPie && <Papeles />}
    </group>
  );
}

/** Halo pintado sobre la pared: hace de luz de color sin sumar una luz de verdad. */
function Resplandor({
  tex,
  posicion,
  tam,
  color,
  k,
}: {
  tex: Texturas;
  posicion: [number, number, number];
  tam: [number, number];
  color: string;
  k: number;
}) {
  return (
    <mesh position={posicion}>
      <planeGeometry args={tam} />
      <meshBasicMaterial
        map={tex.halo}
        color={color}
        transparent
        opacity={k}
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </mesh>
  );
}

/** Todo lo que no se mueve. Lo funde `Fundido` en una sola malla. */
function Fijos({
  tex,
  produccionCaida,
  escritoriosEnPie,
}: {
  tex: Texturas;
  produccionCaida: boolean;
  escritoriosEnPie: boolean;
}) {
  return (
    <>
      {[-1.55, 1.75].map((z) => (
        <mesh key={z} position={[0, 0.008, z]}>
          <boxGeometry args={[17, 0.02, 0.05]} />
          <meshLambertMaterial color="#8d8f98" />
        </mesh>
      ))}
      <mesh position={[0, 2, -5.1]}>
        <boxGeometry args={[18, 4, 0.2]} />
        <meshLambertMaterial color={PARED} />
      </mesh>
      <mesh position={[0, 0.45, -5.08]}>
        <boxGeometry args={[18, 0.9, 0.22]} />
        <meshLambertMaterial color={BORDE} />
      </mesh>
      <mesh position={[0, 0.92, -4.95]}>
        <boxGeometry args={[18, 0.05, 0.06]} />
        <meshLambertMaterial color="#c08a4e" />
      </mesh>
      {[-8.5, 8.5].map((x) => (
        <group key={x}>
          <mesh position={[x, 2, -0.5]}>
            <boxGeometry args={[0.2, 4, 12]} />
            <meshLambertMaterial color={PARED} />
          </mesh>
          <mesh position={[x, 0.45, -0.5]}>
            <boxGeometry args={[0.24, 0.9, 12]} />
            <meshLambertMaterial color={BORDE} />
          </mesh>
        </group>
      ))}
      {[-3.7, 3.7].map((x) => (
        <Ventana key={x} x={x} tex={tex} />
      ))}
      <mesh position={[0, 2.25, -4.96]}>
        <primitive object={bloque(2.52, 1.32, 0.05, 0.02)} attach="geometry" />
        <meshLambertMaterial color="#aeb2bb" />
      </mesh>
      <mesh position={[0, 2.25, -4.93]}>
        <planeGeometry args={[2.4, 1.2]} />
        <meshLambertMaterial map={tex.pizarron} color="#c9ccd6" />
      </mesh>
      <mesh position={[-1.8, 2.2, -4.985]}>
        <planeGeometry args={[0.55, 0.77]} />
        <meshLambertMaterial map={tex.poster} />
      </mesh>
      <Rompible id="servidores">
        <Servidores x={-6.6} tex={tex} />
      </Rompible>
      {/* Dispenser de agua y fotocopiadora */}
      <Rompible id="dispenser">
        <mesh position={[-1.3, 0.5, -4.65]} castShadow>
          <primitive object={bloque(0.38, 1, 0.38, 0.04)} attach="geometry" />
          <meshLambertMaterial color="#cfd3d9" />
        </mesh>
      </Rompible>
      <Rompible id="fotocopiadora">
        <mesh position={[1.4, 0.45, -4.7]} castShadow>
          <primitive object={bloque(0.9, 0.9, 0.5, 0.03)} attach="geometry" />
          <meshLambertMaterial color="#4a5060" />
        </mesh>
        <mesh position={[1.4, 0.93, -4.7]}>
          <primitive object={bloque(0.86, 0.07, 0.48, 0.02)} attach="geometry" />
          <meshLambertMaterial color="#cfd3da" />
        </mesh>
      </Rompible>
      {[-7.6, 7.6].flatMap((x) =>
        [-4.2, 2.2].map((z) => (
          <Rompible
            key={`${x}${z}`}
            id={`planta${x < 0 ? '-izq' : '-der'}${z < 0 ? '-fondo' : '-frente'}`}
          >
            <Planta x={x} z={z} />
          </Rompible>
        )),
      )}
      {[-4.4, -2.7, 2.7, 4.4].map((x, i) => (
        <Escritorio
          key={x}
          posicion={[x, 0, -4.25]}
          tex={tex}
          error={produccionCaida}
          lugar={i + 1}
        />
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
          {/* Los escritorios que se tiraron quedan volcados al fondo. */}
          <Rompible id="volcado-izq">
            <group position={[-6.4, 0.4, -2.6]} rotation={[0, 0.5, 1.6]}>
              <Escritorio posicion={[0, 0, 0]} tex={tex} error />
            </group>
          </Rompible>
          <Rompible id="volcado-der">
            <group position={[6.4, 0.4, -2.6]} rotation={[0, -0.5, -1.6]}>
              <Escritorio posicion={[0, 0, 0]} tex={tex} error />
            </group>
          </Rompible>
        </>
      )}
    </>
  );
}

function Ventana({ x, tex }: { x: number; tex: Texturas }) {
  const marco = <meshLambertMaterial color={BORDE} />;
  return (
    <group position={[x, 2.25, -4.98]}>
      <mesh position-z={0.03}>
        <planeGeometry args={[2.3, 1.4]} />
        <meshBasicMaterial map={tex.ciudad} color={VENTANA} />
      </mesh>
      {[-1.18, 0, 1.18].map((px) => (
        <mesh key={px} position={[px, 0, 0.06]}>
          <boxGeometry args={[px ? 0.09 : 0.045, 1.5, 0.12]} />
          {marco}
        </mesh>
      ))}
      {[-0.72, 0.72].map((py) => (
        <mesh key={py} position={[0, py, 0.06]}>
          <boxGeometry args={[2.45, 0.09, 0.12]} />
          {marco}
        </mesh>
      ))}
      <mesh position={[0, -0.8, 0.1]}>
        <boxGeometry args={[2.6, 0.05, 0.24]} />
        <meshLambertMaterial color="#c08a4e" />
      </mesh>
    </group>
  );
}

/** Rack de servidores con lucecitas que titilan. */
function Servidores({ x, tex }: { x: number; tex: Texturas }) {
  const luces = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const m = luces.current;
    if (m) m.map = tex.leds[Math.floor(clock.elapsedTime * 4) % tex.leds.length] ?? null;
  });
  return (
    <group position={[x, 1.05, -4.6]}>
      <mesh castShadow>
        <primitive object={bloque(0.84, 2.1, 0.6, 0.02)} attach="geometry" />
        <meshLambertMaterial color="#12151d" />
      </mesh>
      <mesh position-z={0.303}>
        <planeGeometry args={[0.76, 1.98]} />
        <meshLambertMaterial map={tex.servidor} />
      </mesh>
      <mesh position-z={0.306}>
        <planeGeometry args={[0.76, 1.98]} />
        <meshBasicMaterial
          ref={luces}
          map={tex.leds[0]!}
          color={[2, 2, 2]}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

const CANTIDAD_PAPELES = 26;

const PAPELES = (() => {
  const r = azar(23);
  return Array.from({ length: CANTIDAD_PAPELES }, (_, i) => {
    const atras = i % 4 !== 0;
    return {
      x: (r() - 0.5) * 12,
      y: 0.013 + i * 0.0004,
      z: atras ? -0.9 - r() * 2.4 : 1.1 + r() * 0.6,
      giro: r() * Math.PI,
    };
  });
})();
const papel = new Object3D();
function acomodar(m: InstancedMesh, s: Sismo): void {
  PAPELES.forEach((p, i) => {
    const { y, k } = saltoPorOnda(s, p.x, p.z);
    papel.position.set(p.x, p.y + y, p.z);
    // Da una vuelta en el aire y cae como estaba.
    papel.rotation.set(-Math.PI / 2 + k * Math.PI * 2, k * Math.sin(k * 9) * 0.7, p.giro);
    papel.updateMatrix();
    m.setMatrixAt(i, papel.matrix);
  });
  m.instanceMatrix.needsUpdate = true;
}

/** Papeles que volaron con los escritorios, a los costados del pasillo. La onda los levanta. */
function Papeles() {
  const malla = useRef<InstancedMesh>(null);
  const volando = useRef(false);
  useLayoutEffect(() => {
    if (malla.current) acomodar(malla.current, leerSismo());
  }, []);
  useFrame(() => {
    const s = leerSismo();
    if (!malla.current || (s.onda <= 0 && !volando.current)) return;
    volando.current = s.onda > 0;
    acomodar(malla.current, s);
  });
  return (
    <instancedMesh
      ref={malla}
      args={[undefined, undefined, CANTIDAD_PAPELES]}
      receiveShadow
      frustumCulled={false}
    >
      <planeGeometry args={[0.21, 0.297]} />
      <meshLambertMaterial color="#8d8a82" />
    </instancedMesh>
  );
}
