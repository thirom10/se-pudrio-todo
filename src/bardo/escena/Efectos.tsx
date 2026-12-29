/**
 * Chispas, polvo, vidrios y destellos de lo que pasa. Son dos mallas instanciadas y un par de planos, haya
 * los que haya peleando. También mueve el sismo: con los golpazos tiembla todo el escenario.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, Object3D } from 'three';
import type { InstancedMesh, Mesh, MeshBasicMaterial } from 'three';
import type { AttackSlot } from '../../engine/types';
import { dibujoDeGolpe } from '../../scenes/dibujos';
import { pisoEn } from '../../scenes/marco';
import { ponerSismo, sismoDe } from '../../scenes/sismo';
import type { Sismo } from '../../scenes/sismo';
import type { FichaEscenario } from '../../stages/fichaEscenario';
import { ALTURA_ZONA, ZONAS } from '../../ui/impacto';
import { useBardo } from '../estado';
import type { Suceso } from '../motor/tipos';
import { crearLector } from './visto';
import type { Visto } from './visto';

const CHISPAS = 150;
const POLVO = 70;
const DESTELLOS = 5;
const colores = (...c: string[]) => c.map((x) => new Color(x));
const GOLPE = colores('#ffffff', '#ffe08a', '#ff9a3c', '#ff5a2a');
const BLOQUEO = colores('#ffffff', '#9fe0ff', '#4cc9f0');
const BRASA = colores('#ffd08a', '#ff7a2c', '#ff3a14');
const ASTILLAS = colores('#d8c3a0', '#a98256', '#f0e9da', '#7d6248');
const COHETE = colores('#ff5c8a', '#ffe08a', '#6fe0ff', '#9dff8a', '#ffffff');
const VIDRIO = colores('#5fae55', '#8fd083', '#f2c14e');

interface Pizca {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  vida: number;
  total: number;
  piso: number;
  /** Cuánto la tira para abajo; negativo sube, como las brasas. */
  peso: number;
}
const apagada = (): Pizca => ({
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  vida: 0,
  total: 1,
  piso: 0,
  peso: 11,
});

/** Lo que hace temblar el escenario entero, y cuánto. */
const SISMO: Readonly<Partial<Record<Suceso['tipo'], number>>> = {
  estampar: 0.55,
  choque: 0.6,
  furia: 0.8,
  rompe: 0.5,
  eliminado: 0.45,
  contra: 0.3,
  cae: 0.35,
  cambia: 1,
};

export function Efectos({
  escenario,
  vistos,
}: {
  escenario: FichaEscenario;
  vistos: readonly Visto[];
}) {
  const texturas = useMemo(() => dibujoDeGolpe(), []);
  const leer = useMemo(() => crearLector(), []);
  const guia = useMemo(() => new Object3D(), []);
  const mallaChispas = useRef<InstancedMesh>(null);
  const mallaPolvo = useRef<InstancedMesh>(null);
  const planos = useRef<(Mesh | null)[]>([]);
  const datos = useRef({
    chispas: Array.from({ length: CHISPAS }, apagada),
    polvo: Array.from({ length: POLVO }, apagada),
    luces: Array.from({ length: DESTELLOS * 2 }, () => ({ t: 9, dura: 1, tam: 1 })),
    i: 0,
    j: 0,
    k: 0,
    brasa: 0,
    lluvia: 0,
    sismo: null as Sismo | null,
  });
  useEffect(() => () => ponerSismo(null), []);

  useFrame(({ camera }, dtReal) => {
    const d = datos.current;
    const dt = Math.min(dtReal, 0.05);
    const { pelea } = useBardo.getState();
    if (!pelea) return;

    const chispear = (
      n: number,
      paleta: readonly Color[],
      c: { x: number; y: number; z: number; dx?: number; dz?: number; v: number; sube?: number },
    ) => {
      const piso = pisoEn(escenario, c.x, c.z);
      for (let q = 0; q < n; q++) {
        const cual = d.i++ % CHISPAS;
        const a = Math.random() * Math.PI * 2;
        const v = c.v * (0.35 + Math.random() * 0.65);
        const p = d.chispas[cual]!;
        p.x = c.x;
        p.y = c.y + piso;
        p.z = c.z;
        p.vx = (c.dx ?? 0) * v + Math.cos(a) * v * 0.55;
        p.vz = (c.dz ?? 0) * v + Math.sin(a) * v * 0.55;
        p.vy = (Math.random() - 0.25) * v * 0.8 + 1.4 + (c.sube ?? 0);
        p.total = p.vida = 0.22 + Math.random() * 0.3;
        p.piso = piso;
        p.peso = 11;
        mallaChispas.current?.setColorAt(cual, paleta[Math.floor(Math.random() * paleta.length)]!);
      }
      if (mallaChispas.current?.instanceColor)
        mallaChispas.current.instanceColor.needsUpdate = true;
    };
    const empolvar = (n: number, x: number, z: number, radio: number, alto = 0.1) => {
      const piso = pisoEn(escenario, x, z);
      for (let q = 0; q < n; q++) {
        const a = Math.random() * Math.PI * 2;
        const lejos = Math.random() * radio;
        const p = d.polvo[d.j++ % POLVO]!;
        Object.assign(p, {
          x: x + Math.cos(a) * lejos,
          y: piso + 0.05 + Math.random() * alto,
          z: z + Math.sin(a) * lejos,
          vx: Math.cos(a) * (0.6 + Math.random()),
          vy: 0.15 + Math.random() * 0.45,
          vz: Math.sin(a) * (0.6 + Math.random()),
          piso,
        });
        p.total = p.vida = 0.45 + Math.random() * 0.5;
      }
    };
    const iluminar = (
      x: number,
      y: number,
      z: number,
      tam: number,
      color: string,
      aro: boolean,
    ) => {
      const base = d.k++ % DESTELLOS;
      for (const [cual, dura] of [
        [base * 2, 0.1 + tam * 0.05],
        [base * 2 + 1, 0.28],
      ] as const) {
        const m = planos.current[cual];
        const esAro = cual % 2 === 1;
        if (!m || (esAro && !aro)) continue;
        d.luces[cual] = { t: 0, dura, tam: esAro ? tam * 1.35 : tam };
        m.position.set(x, y + pisoEn(escenario, x, z), z);
        m.quaternion.copy(camera.quaternion);
        if (!esAro) m.rotateZ(Math.random() * Math.PI);
        (m.material as MeshBasicMaterial).color.set(color).multiplyScalar(1.5);
      }
    };
    const temblar = (s: Suceso, x: number, z: number) => {
      const onda = SISMO[s.tipo];
      if (!onda || (d.sismo && d.sismo.onda * 0.7 > onda && d.sismo.hace < 20)) return;
      d.sismo = sismoDe(onda, [x, 0.6, z], 0);
    };

    leer((s) => {
      const de = vistos[s.de];
      const a = s.a === undefined ? undefined : vistos[s.a];
      const donde = s.x !== undefined && s.z !== undefined ? { x: s.x, y: 0, z: s.z } : (a ?? de);
      if (!donde) return;
      temblar(s, donde.x, donde.z);
      const zona = ZONAS[s.slot as AttackSlot] ?? 'media';
      const [ex, ez] = [donde.x - (de?.x ?? donde.x), donde.z - (de?.z ?? donde.z)];
      const l = Math.hypot(ex, ez) || 1;
      const hacia = { dx: ex / l, dz: ez / l };
      const y = donde.y + ALTURA_ZONA[zona];
      const fuerza = Math.min(1, (s.danio ?? 4) / 16);
      // El punto de contacto, un poco antes del que lo recibe.
      const [px, pz] = [donde.x - hacia.dx * 0.25, donde.z - hacia.dz * 0.25];
      switch (s.tipo) {
        case 'golpe':
        case 'rodillazo':
        case 'cosazo':
          chispear(Math.round(8 + fuerza * 20), GOLPE, {
            x: px,
            y,
            z: pz,
            v: 4 + fuerza * 6,
            ...hacia,
          });
          iluminar(px, y, pz, 0.55 + fuerza, '#ffc46b', fuerza > 0.4);
          return;
        case 'bloqueo':
        case 'guardia_rota':
          chispear(8, BLOQUEO, {
            x: px,
            y: 1.3 + donde.y,
            z: pz,
            v: 3.4,
            dx: -hacia.dx,
            dz: -hacia.dz,
          });
          iluminar(px, 1.3 + donde.y, pz, s.tipo === 'bloqueo' ? 0.5 : 1, '#6fd3ff', true);
          return;
        case 'contra':
          chispear(26, BLOQUEO, { x: px, y: 1.2 + donde.y, z: pz, v: 7, ...hacia });
          iluminar(px, 1.2 + donde.y, pz, 1.9, '#9fe8ff', true);
          return;
        case 'gastada':
          chispear(18, ASTILLAS, { x: donde.x, y: 1.3, z: donde.z, v: 4.5 });
          empolvar(6, donde.x, donde.z, 0.4, 1.2);
          return;
        case 'regalo':
          iluminar(donde.x, 1.9, donde.z, 0.8, '#ffe08a', true);
          return;
        case 'cambia':
          for (let q = 0; q < 4; q++)
            empolvar(14, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 7, 1.6, 2.4);
          return;
        case 'cae':
          chispear(22, escenario.id === 'plaza-monte-grande' ? COHETE : ASTILLAS, {
            x: donde.x,
            y: 0.2,
            z: donde.z,
            v: 6,
            sube: 2,
          });
          empolvar(12, donde.x, donde.z, 0.9, 0.4);
          iluminar(donde.x, 0.4, donde.z, 1.8, '#ffb35c', true);
          return;
        case 'zafar':
          iluminar(px, 1.2, pz, 0.9, '#6fd3ff', true);
          return;
        case 'estampar':
        case 'eliminado':
          empolvar(s.tipo === 'estampar' ? 18 : 10, donde.x, donde.z, 0.5);
          if (s.tipo === 'estampar') iluminar(donde.x, 0.35, donde.z, 1.5, '#ffb35c', true);
          return;
        case 'choque':
        case 'atropello':
          chispear(16, GOLPE, { x: donde.x, y: 1.1, z: donde.z, v: 5 });
          empolvar(12, donde.x, donde.z, 0.4, 1);
          iluminar(donde.x, 1.1, donde.z, 1.3, '#ffb35c', true);
          return;
        case 'gente':
          empolvar(8, donde.x, donde.z, 0.4);
          return;
        case 'furia':
          chispear(34, BRASA, { x: donde.x, y: 0.9, z: donde.z, v: 7, sube: 1.5 });
          empolvar(16, donde.x, donde.z, 0.9);
          iluminar(donde.x, 1.1, donde.z, 2.6, '#ff6a2c', true);
          return;
        case 'mancha': {
          const m = pelea.manchas.at(-1);
          if (m) chispear(14, VIDRIO, { x: m.x, y: 0.08, z: m.z, v: 2.6, sube: 0.6 });
          return;
        }
        case 'resbala':
          empolvar(6, donde.x, donde.z, 0.3);
          return;
        case 'abolla':
        case 'rompe': {
          const o = escenario.pelea3d?.obstaculos.find((q) => q.id === s.que);
          if (!o) return;
          const radio = o.radio ?? Math.min(o.ancho ?? 0.5, o.fondo ?? 0.5) / 2;
          empolvar(s.tipo === 'rompe' ? 22 : 6, o.x, o.z, radio, Math.min(1.2, o.alto));
          return;
        }
        default:
      }
    });

    // Desde que cambió el lugar, algo sigue cayendo por todos lados.
    d.lluvia += dt;
    if (pelea.cambio > 0 && pelea.fase === 'pelea' && d.lluvia > 0.12) {
      d.lluvia = 0;
      const { xMin, xMax, zMin, zMax } = pelea.arena;
      chispear(1, escenario.id === 'plaza-monte-grande' ? COHETE : ASTILLAS, {
        x: xMin + Math.random() * (xMax - xMin),
        y: 3,
        z: zMin + Math.random() * (zMax - zMin),
        v: 0.6,
      });
      const p = d.chispas[(d.i - 1) % CHISPAS]!;
      p.peso = 5;
      p.total = p.vida = 1.1;
    }

    // Al que está con la furia se le escapan brasas.
    d.brasa += dt;
    if (d.brasa > 0.05) {
      d.brasa = 0;
      pelea.peleadores.forEach((p, i) => {
        const v = vistos[i];
        if (p.furia <= 0 || !v || p.f.state === 'ko') return;
        const antes = d.i;
        chispear(1, BRASA, {
          x: v.x + (Math.random() - 0.5) * 0.6,
          y: v.y + 0.3 + Math.random() * 1.2,
          z: v.z + (Math.random() - 0.5) * 0.6,
          v: 0.5,
        });
        const p2 = d.chispas[antes % CHISPAS]!;
        p2.peso = -1.5;
        p2.total = p2.vida = 0.7;
      });
    }

    d.chispas.forEach((p, i) => {
      p.vida -= dt;
      const k = Math.max(0, p.vida / p.total);
      if (k > 0) {
        p.vy -= p.peso * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.02 + p.piso, p.y + p.vy * dt);
        p.z += p.vz * dt;
      }
      guia.position.set(p.x, p.y, p.z);
      guia.rotation.set(0, 0, Math.atan2(p.vy, p.vx));
      const v = Math.hypot(p.vx, p.vy);
      guia.scale.set(k ? (0.05 + v * 0.026) * k : 0, k ? 0.026 * k : 0, k ? 0.026 * k : 0);
      guia.updateMatrix();
      mallaChispas.current?.setMatrixAt(i, guia.matrix);
    });
    if (mallaChispas.current) mallaChispas.current.instanceMatrix.needsUpdate = true;
    guia.rotation.set(0, 0, 0);
    d.polvo.forEach((p, i) => {
      p.vida -= dt;
      const k = Math.max(0, p.vida / p.total);
      p.x += p.vx * dt * k;
      p.y += p.vy * dt;
      p.z += p.vz * dt * k;
      guia.position.set(p.x, p.y, p.z);
      guia.scale.setScalar(k ? 0.05 + (1 - k) * 0.17 * Math.sqrt(k) : 0);
      guia.updateMatrix();
      mallaPolvo.current?.setMatrixAt(i, guia.matrix);
    });
    if (mallaPolvo.current) mallaPolvo.current.instanceMatrix.needsUpdate = true;

    d.luces.forEach((l, i) => {
      l.t += dt;
      const m = planos.current[i];
      const p = l.t / l.dura;
      if (!m) return;
      m.visible = p < 1;
      if (p >= 1) return;
      const desde = i % 2 ? 0.25 : 0.55;
      m.scale.setScalar(l.tam * (desde + (1 - desde) * Math.sqrt(p)));
      (m.material as MeshBasicMaterial).opacity = (i % 2 ? 0.8 : 1) * (1 - p * p);
    });

    if (d.sismo) {
      d.sismo = sismoDe(d.sismo.onda, d.sismo.centro, d.sismo.hace + dt * 60);
      ponerSismo(d.sismo);
    }
  });

  return (
    <>
      <instancedMesh
        ref={mallaChispas}
        args={[undefined, undefined, CHISPAS]}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshBasicMaterial color={[2.2, 2, 1.8]} />
      </instancedMesh>
      <instancedMesh ref={mallaPolvo} args={[undefined, undefined, POLVO]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshLambertMaterial color="#b9a78f" transparent opacity={0.28} depthWrite={false} />
      </instancedMesh>
      {Array.from({ length: DESTELLOS * 2 }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            planos.current[i] = m;
          }}
          visible={false}
          renderOrder={5}
        >
          <planeGeometry />
          <meshBasicMaterial
            map={i % 2 ? texturas.aro : texturas.estrella}
            transparent
            depthWrite={false}
            depthTest={false}
            blending={AdditiveBlending}
          />
        </mesh>
      ))}
    </>
  );
}
