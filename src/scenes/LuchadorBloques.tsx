/**
 * Luchador de bloques provisorio (el del prototipo), armado con los `colores` de la ficha.
 * Cada frame lee de `leer()` dónde está, para dónde mira y qué pose poner, y acerca las
 * articulaciones a esa pose. En modo rayos X se vuelve transparente y muestra los huesos.
 */
import { useEffect, useRef } from 'react';
import type { ReactNode, Ref } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CanvasTexture,
  Color,
  CylinderGeometry,
  IcosahedronGeometry,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Group, Mesh } from 'three';
import type { Ficha, HuesoGuion } from '../characters/ficha';
import { cuerpoDe } from './cuerpo';
import type { Cuerpo } from './cuerpo';
import { Estela } from './Estela';
import { Aureola } from './guion/Biblia';
import { azar } from './guion/pedazos';
import { tatuaje } from './tatuajes';
import { bloque, torso, tramo, unaVez, unir } from './geometria';
import type { Pieza } from './geometria';
import {
  antebrazoFuerte,
  brazoFuerte,
  canillaFuerte,
  estampaFuerte,
  musloFuerte,
  ruedoFuerte,
  torsoFuerte,
} from './musculos';
import { vueltaCorta } from './marco';
import { apoyo, CADERA_Y, INCLINACION_ACOSTADO } from './pies';
import type { Esqueleto } from './pies';
import { ARTICULACIONES } from './poses';
import type { Articulacion, Gesto, Pose } from './poses';

export interface Lectura {
  x: number;
  y: number;
  z?: number;
  /** 1 mira a +X, -1 a -X, 0 mira a cámara. */
  facing: number;
  /** Pelea 3D: hacia dónde mira, como giro en Y; reemplaza a `facing`. */
  rumbo?: number | undefined;
  /** Giro extra sobre sí mismo (radianes). */
  giro?: number;
  /** Volcado entero alrededor de la cintura, hacia adelante (+) o atrás (-), en radianes. */
  vuelco?: number;
  /** Chamuscado, de 0 a 1. */
  tizne?: number;
  pose: Pose;
  /** Velocidad de interpolación de la pose (más alta en ataques). */
  rapidez?: number;
  /** Qué tan rápido se cae o se levanta (acostarse y pararse). */
  caida?: number;
  rayos?: boolean;
  /** En rayos X, el hueso golpeado que se pone rojo. */
  hueso?: HuesoGuion | null;
  visible?: boolean;
  /** Tiene algo agarrado en la derecha: el objeto trae los dedos, así que se esconde el puño. */
  agarra?: boolean;
  /** Fogonazo blanco al recibir un golpe, 0 a 1. */
  destello?: number;
  /** Codo o rodilla que está pegando: deja una estela. */
  estela?: 'lE' | 'rE' | 'lK' | 'rK' | null;
}

interface Props {
  ficha: Ficha;
  /** Distingue dos luchadores con la misma ficha (p1, p2, final...). */
  clave?: string;
  leer: (t: number) => Lectura;
  /** Lo que tiene en la mano derecha (utilería de los guiones). */
  enMano?: ReactNode;
  /** Lo que sostiene entre las dos manos. */
  entreManos?: ReactNode;
  /** Lo que le cuelga, siempre derecho, de la mano derecha (una bolsa). */
  colgando?: ReactNode;
  /** Lo que tiene en la boca. */
  enBoca?: ReactNode;
  /** Lo que tiene arriba de la cabeza (el origen es la coronilla). */
  enCabeza?: ReactNode;
  /** Lo que lleva pegado al cuerpo, medido desde los pies. */
  montura?: ReactNode;
}

const RAYOS = new Color('#7fe3ff');
const HOLLIN = new Color('#231e1b');
const HUESO = new MeshLambertMaterial({ color: '#eef3ff', emissive: '#6f7a8c' });
const HUESO_ROJO = new MeshLambertMaterial({ color: '#ff3b30', emissive: '#a5120c' });
const HUECO = new MeshBasicMaterial({ color: '#0b1a26' });

/** Hueso largo, con las dos puntas más gordas. */
const huesoLargo = (alto: number) =>
  unir(`hueso${alto}`, () => [
    { g: new CylinderGeometry(0.0145, 0.0145, alto * 0.9, 10), pos: [0, 0, 0] },
    ...[-1, 1].flatMap((lado) =>
      [-1, 1].map((x) => ({
        g: new SphereGeometry(0.021, 10, 8),
        pos: [x * 0.013, (lado * alto) / 2 - lado * 0.012, 0] as const,
      })),
    ),
  ]);

const columna = () =>
  unir('columna', () =>
    Array.from({ length: 11 }, (_, i) => ({
      g: bloque(0.05, 0.034, 0.045, 0.01),
      pos: [0, 0.03 + i * 0.05, -0.045] as const,
    })),
  );

/** Cinco pares de costillas, más anchas en el medio, y el esternón. */
const cajaToracica = (w: number, d: number) =>
  unir(`costillas${w}|${d}`, () => [
    ...[0.74, 0.92, 1, 0.96, 0.82].map((k, i) => ({
      g: new TorusGeometry(w * 0.36 * k, 0.0125, 8, 30, Math.PI * 1.86)
        .rotateZ(Math.PI * 0.57)
        .rotateX(Math.PI / 2)
        .scale(1, 1, (d * 0.4) / (w * 0.36)),
      pos: [0, 0.21 + i * 0.058, 0.005] as const,
      rot: [0.16, 0, 0] as const,
    })),
    { g: bloque(0.04, 0.22, 0.022, 0.01), pos: [0, 0.35, d * 0.4] },
  ]);

const caderaOsea = (w: number) =>
  unir(`pelvis${w}`, () => [
    ...[1, -1].map((s) => ({
      g: bloque(w * 0.32, 0.12, 0.045, 0.022),
      pos: [s * w * 0.18, 0.02, -0.01] as const,
      rot: [0, s * 0.35, s * 0.3] as const,
    })),
    { g: bloque(0.07, 0.11, 0.06, 0.02), pos: [0, 0, -0.03] },
  ]);

/** Calavera de bloques: bóveda, pómulos, mandíbula y dientes. */
const craneoOseo = (hw: number, hh: number, hd: number) =>
  unir('craneo', () => [
    { g: bloque(hw * 0.8, hh * 0.52, hd * 0.82, 0.05), pos: [0, hh * 0.68, -0.005] },
    { g: bloque(hw * 0.66, hh * 0.26, hd * 0.66, 0.025), pos: [0, hh * 0.38, 0.018] },
    { g: bloque(hw * 0.56, hh * 0.13, hd * 0.6, 0.02), pos: [0, hh * 0.13, 0.024] },
    ...[1, -1].map((s) => ({
      g: bloque(0.022, hh * 0.26, 0.05, 0.008),
      pos: [s * hw * 0.27, hh * 0.24, -0.02] as const,
    })),
    ...[-2, -1, 0, 1, 2].map((i) => ({
      g: bloque(0.017, 0.026, 0.014, 0.004),
      pos: [i * 0.0205, hh * 0.225, hd * 0.36] as const,
    })),
  ]);
const huecosDelCraneo = (hw: number, hh: number, hd: number) =>
  unir('huecos', () => [
    ...[1, -1].map((s) => ({
      g: bloque(0.056, 0.05, 0.03, 0.014),
      pos: [s * hw * 0.2, hh * 0.56, hd * 0.4] as const,
    })),
    { g: bloque(0.024, 0.036, 0.02, 0.008), pos: [0, hh * 0.4, hd * 0.385] },
  ]);

/** Cejas (giro y altura) y apertura de los ojos de cada gesto. */
const CARAS: Readonly<Record<Gesto | 'neutra', { ceja: number; sube: number; ojo: number }>> = {
  neutra: { ceja: 0.04, sube: 0, ojo: 1 },
  furia: { ceja: 0.38, sube: -0.012, ojo: 0.8 },
  dolor: { ceja: -0.42, sube: 0, ojo: 0.4 },
  feliz: { ceja: -0.12, sube: 0.012, ojo: 1 },
  asombro: { ceja: -0.16, sube: 0.036, ojo: 1.6 },
  amor: { ceja: -0.24, sube: 0.018, ojo: 0.55 },
  dormido: { ceja: -0.12, sube: 0.006, ojo: 0.1 },
};

/** Trama de tela (relieve), compartida por toda la ropa. */
let trama: CanvasTexture | null = null;
function tela(): CanvasTexture {
  if (trama) return trama;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 4)
      for (let x = 0; x < 64; x += 4) {
        g.fillStyle = (x + y) % 8 ? '#a8a8a8' : '#585858';
        g.fillRect(x, y, 3, 3);
      }
  }
  trama = new CanvasTexture(c);
  trama.wrapS = trama.wrapT = RepeatWrapping;
  trama.repeat.set(5, 5);
  return trama;
}

/** Texto estampado en el pecho, con el color de acento. */
function estampado(texto: string, color: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.font = 'bold 92px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(texto, 128, 66);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function crearMateriales(ficha: Ficha) {
  const m = (color: string) => new MeshLambertMaterial({ color });
  const ropa = (color: string, luz = 0) => {
    const c = new Color(color);
    if (luz) c.lerp(new Color('#ffffff'), luz);
    return new MeshLambertMaterial({
      color: c,
      bumpMap: tela(),
      bumpScale: 0.22,
    });
  };
  const cuerpo = cuerpoDe(ficha);
  return {
    piel: m(ficha.colores.piel),
    tatuado: new MeshLambertMaterial({
      color: ficha.colores.piel,
      map: cuerpo.tatuajes ? tatuaje() : null,
    }),
    ropa: ropa(ficha.colores.primario, 0.07),
    /** Puños, cuello y bolsillos: la misma ropa un poco más clara. */
    ribete: ropa(ficha.colores.primario, 0.17),
    pantalon: ropa(ficha.colores.secundario, 0.03),
    pelo: m(ficha.colores.pelo ?? '#1a120e'),
    /** Barba rala: se le trasluce la piel. */
    vello: new MeshLambertMaterial({
      color: new Color(ficha.colores.pelo ?? '#1a120e').lerp(new Color(ficha.colores.piel), 0.3),
    }),
    iris: m('#2b1a10'),
    suela: m(cuerpo.tunica ? '#5a3a22' : '#d9d6cf'),
    acento: m(ficha.colores.acento ?? '#ffffff'),
    estampa: new MeshLambertMaterial({
      map: cuerpo.estampa ? estampado(cuerpo.estampa, ficha.colores.acento ?? '#ffffff') : null,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    // Con túnica va en sandalias: el pie es piel.
    zapato: m(cuerpo.tunica ? ficha.colores.piel : (cuerpo.zapatos ?? '#161616')),
    media: m('#ecebe6'),
    armazon: m(cuerpo.anteojos ?? '#111111'),
    manto: ropa(cuerpo.tunica ?? '#111111', 0.03),
    oscuro: m('#120c0c'),
    blanco: m('#f2efe8'),
    boca: m(cuerpo.labios ?? '#5a2222'),
    oro: m('#d4a017'),
  };
}
type Lista = ReturnType<typeof crearMateriales>;

interface Materiales {
  lista: Lista;
  originales: (readonly [MeshLambertMaterial, Color, boolean])[];
}

/**
 * Materiales por luchador en pantalla (`clave` separa a p1 de p2 en un espejo). Viven fuera de
 * React porque el modo rayos X los modifica en cada frame.
 */
const cache = new Map<string, Materiales>();
function materialesDe(ficha: Ficha, clave: string): Materiales {
  const id = `${clave}:${ficha.id}:${ficha.colores.primario}`;
  const previo = cache.get(id);
  if (previo) return previo;
  const lista = crearMateriales(ficha);
  const nuevo = {
    lista,
    originales: Object.values(lista).map(
      (mat) => [mat, mat.color.clone(), mat.transparent] as const,
    ),
  };
  cache.set(id, nuevo);
  return nuevo;
}

/** Pasa los materiales a modo rayos X (celeste transparente) o los devuelve a su color. */
function aplicarRayos(materiales: Materiales, rayos: boolean): void {
  for (const [mat, color, transparente] of materiales.originales) {
    mat.color.copy(rayos ? RAYOS : color);
    mat.transparent = rayos || transparente;
    mat.opacity = rayos ? 0.22 : 1;
    mat.depthWrite = !rayos && !transparente;
    // Pasar de opaco a translúcido cambia el programa de la placa: sin esto queda como una estatua.
    mat.needsUpdate = true;
  }
}

/** Oscurece todo el cuerpo menos el blanco de los ojos, que resalta. */
function tiznar(materiales: Materiales, cuanto: number): void {
  const { blanco } = materiales.lista;
  for (const [mat, color] of materiales.originales)
    if (mat !== blanco) mat.color.copy(color).lerp(HOLLIN, cuanto * 0.9);
}

/** Centro del puño, medido desde el codo. */
const PUNO = -0.33;

export function LuchadorBloques({
  ficha,
  leer,
  clave = 'x',
  enMano,
  entreManos,
  colgando,
  enBoca,
  enCabeza,
  montura,
}: Props) {
  const c = cuerpoDe(ficha);
  const materiales = materialesDe(ficha, clave);
  const mats = materiales.lista;
  const hueso = HUESO;

  const raiz = useRef<Group>(null);
  const eje = useRef<Group>(null);
  const centro = useRef<Group>(null);
  const gancho = useRef<Group>(null);
  const punos = useRef([new Vector3(), new Vector3()] as const);
  const cuerpo = useRef<Group>(null);
  const cadera = useRef<Group>(null);
  const boca = useRef<Mesh>(null);
  const rubor = useRef<Group>(null);
  const punoDerecho = useRef<Mesh>(null);
  const punoIzquierdo = useRef<Mesh>(null);
  const palmas = useRef<(Mesh | null)[]>([]);
  const cejas = useRef<(Mesh | null)[]>([]);
  const ojos = useRef<(Group | null)[]>([]);
  const sombra = useRef<Mesh>(null);
  const huesos = useRef<Group>(null);
  const pelvis = useRef<Mesh>(null);
  const j = useRef<Partial<Record<Articulacion, Group | undefined>>>({});
  const rayosAntes = useRef(false);
  const tizneAntes = useRef(0);
  const huesoAntes = useRef<HuesoGuion | null>(null);
  const primerFrame = useRef(true);
  const pegando = useRef<Lectura['estela']>(null);
  const brillo = useRef(0);
  const esqueleto = useRef<Esqueleto>({ rot: {}, hy: 0, inclinacion: 0, ladeo: 0 });
  const craneo = useRef<Mesh>(null);
  const calavera = useRef<Group>(null);
  const costillas = useRef<Mesh>(null);
  const limbs = useRef<Group[]>([]);
  /** Hueso largo de un brazo o una pierna (sólo se ve en rayos X). */
  const largo = (y: number, alto: number) => (
    <group
      ref={(g) => {
        if (g && !limbs.current.includes(g)) limbs.current.push(g);
      }}
      visible={false}
    >
      <mesh material={hueso} geometry={huesoLargo(alto)} position-y={y} />
    </group>
  );

  // Los materiales se comparten por `clave`: si se desmonta en rayos X, que no quede translúcido.
  useEffect(
    () => () => {
      if (rayosAntes.current || tizneAntes.current) aplicarRayos(materiales, false);
    },
    [materiales],
  );

  useFrame((estado, dt) => {
    const t = estado.clock.elapsedTime;
    const l = leer(t);
    if (!raiz.current || !cuerpo.current || !cadera.current) return;
    if (!j.current.torso) {
      for (const nombre of ARTICULACIONES) {
        j.current[nombre] = raiz.current.getObjectByName(nombre) as Group | undefined;
      }
    }
    raiz.current.visible = l.visible !== false;
    raiz.current.position.set(l.x, l.y, l.z ?? 0);
    if (eje.current) eje.current.rotation.x = l.vuelco ?? 0;
    pegando.current = l.visible === false ? null : l.estela;
    // S2: al cambiar de lado gira rápido (pasando de frente a cámara), sin vuelta larga.
    const giro = (l.rumbo ?? (l.facing * Math.PI) / 2) + (l.giro ?? 0);
    const kg = primerFrame.current ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 22);
    const falta =
      l.rumbo === undefined
        ? giro - raiz.current.rotation.y
        : vueltaCorta(raiz.current.rotation.y, giro);
    raiz.current.rotation.y += falta * kg;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * (l.rapidez ?? 14));
    for (const nombre of ARTICULACIONES) {
      const g = j.current[nombre];
      if (!g) continue;
      const r = l.pose[nombre] ?? [0];
      g.rotation.x += (r[0] - g.rotation.x) * k;
      g.rotation.y += ((r[1] ?? 0) - g.rotation.y) * k;
      g.rotation.z += ((r[2] ?? 0) - g.rotation.z) * k;
    }
    cadera.current.position.y += (CADERA_Y + (l.pose.hy ?? 0) - cadera.current.position.y) * k;
    const kk = 1 - Math.exp(-Math.min(dt, 0.1) * Math.max(6, l.caida ?? 0));
    cuerpo.current.rotation.x +=
      ((l.pose.lie ? INCLINACION_ACOSTADO : 0) - cuerpo.current.rotation.x) * kk;
    cuerpo.current.rotation.z += ((l.pose.ladeo ?? 0) - cuerpo.current.rotation.z) * k;
    // S1: apoya el punto más bajo del cuerpo justo en el piso, con la pose real de este frame.
    const e = esqueleto.current;
    for (const nombre of ARTICULACIONES) {
      const g = j.current[nombre];
      if (g) e.rot[nombre] = [g.rotation.x, g.rotation.y, g.rotation.z];
    }
    e.hy = cadera.current.position.y - CADERA_Y;
    e.inclinacion = cuerpo.current.rotation.x;
    e.ladeo = cuerpo.current.rotation.z;
    const alto = apoyo(e, c, l.pose.suelto);
    cuerpo.current.position.y = l.pose.suelto
      ? cuerpo.current.position.y + (alto - cuerpo.current.position.y) * k
      : alto;
    cuerpo.current.position.z += ((l.pose.av ?? 0) - cuerpo.current.position.z) * k;
    primerFrame.current = false;
    if (centro.current || gancho.current) {
      const [izq, der] = punos.current;
      const { lE, rE } = j.current;
      const donde = (g: Group | undefined, v: Vector3) => {
        g?.updateWorldMatrix(true, false);
        return raiz.current!.worldToLocal((g ?? raiz.current!).localToWorld(v.set(0, PUNO, 0)));
      };
      donde(rE, der);
      gancho.current?.position.copy(der);
      if (centro.current) centro.current.position.copy(donde(lE, izq)).lerp(der, 0.5);
    }
    const fogonazo = l.destello ?? 0;
    if (fogonazo !== brillo.current) {
      brillo.current = fogonazo;
      for (const [mat] of materiales.originales)
        mat.emissive.setRGB(0.3 * fogonazo, 0.24 * fogonazo, 0.18 * fogonazo);
    }
    if (boca.current) {
      const g = l.pose.gesto;
      const alto = l.pose.open
        ? g === 'asombro'
          ? 5
          : 4
        : g === 'feliz' || g === 'amor'
          ? 1.8
          : 1;
      boca.current.scale.y += (alto - boca.current.scale.y) * k;
    }
    // Cara: cejas según el gesto, ojos que se achinan de dolor y pestañean cada tanto.
    const gesto = l.pose.gesto;
    const { ceja, sube, ojo } = CARAS[gesto ?? 'neutra'];
    cejas.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.z += ((i ? -ceja : ceja) - g.rotation.z) * k;
      g.position.y += (0.203 + sube - g.position.y) * k;
    });
    const pestaneo = gesto !== 'asombro' && (t + ficha.id.length * 0.7) % 3.4 < 0.11;
    const abierto = pestaneo ? 0.1 : ojo;
    for (const g of ojos.current) if (g) g.scale.y += (abierto - g.scale.y) * Math.max(k, 0.5);
    if (rubor.current) rubor.current.visible = gesto === 'amor';
    const abiertas = !!c.palmas && !!l.pose.palmas;
    if (punoDerecho.current) punoDerecho.current.visible = !l.agarra && !abiertas;
    if (punoIzquierdo.current) punoIzquierdo.current.visible = !abiertas;
    for (const m of palmas.current) if (m) m.visible = abiertas;
    // Sombra de contacto: queda en el piso y se achica al saltar.
    if (sombra.current) {
      const altura = Math.max(0, l.y);
      sombra.current.position.y = 0.012 - l.y;
      sombra.current.scale.setScalar((l.pose.lie ? 1.5 : 1) / (1 + altura * 0.5));
      (sombra.current.material as MeshBasicMaterial).opacity = 0.62 / (1 + altura * 1.6);
    }

    const rayos = !!l.rayos;
    const tizne = l.tizne ?? 0;
    const cambio = rayos !== rayosAntes.current;
    if (cambio) {
      rayosAntes.current = rayos;
      aplicarRayos(materiales, rayos);
      if (huesos.current) huesos.current.visible = rayos;
      if (pelvis.current) pelvis.current.visible = rayos;
      if (calavera.current) calavera.current.visible = rayos;
      for (const g of limbs.current) g.visible = rayos;
    }
    if (!rayos && (tizne !== tizneAntes.current || (cambio && tizne))) {
      tizneAntes.current = tizne;
      tiznar(materiales, tizne);
    }
    const rojo = rayos ? (l.hueso ?? null) : null;
    if (rojo !== huesoAntes.current) {
      huesoAntes.current = rojo;
      if (craneo.current) craneo.current.material = rojo === 'craneo' ? HUESO_ROJO : hueso;
      if (costillas.current) costillas.current.material = rojo === 'costillas' ? HUESO_ROJO : hueso;
      if (pelvis.current) pelvis.current.material = rojo === 'pelvis' ? HUESO_ROJO : hueso;
    }
  });

  const hw = 0.25;
  const hh = 0.3;
  const hd = 0.27;
  const ez = hd / 2 + 0.002;
  const lados = [1, -1] as const;
  const frente = c.d / 2;
  const afuera = c.w / 2 + c.brazo * 0.9;
  const hombro = c.hombro ?? afuera;

  return (
    <>
      <Estela
        color={ficha.colores.acento ?? '#ffffff'}
        leer={() => {
          const cual = pegando.current;
          const g = cual ? j.current[cual] : undefined;
          return g && cual ? { desde: g, largo: cual.endsWith('E') ? 0.33 : 0.5 } : null;
        }}
      />
      <group ref={raiz} scale={c.alto ?? 1}>
        <mesh ref={sombra} rotation-x={-Math.PI / 2} renderOrder={1}>
          <planeGeometry args={[c.w * 2.3, 1]} />
          <meshBasicMaterial map={mancha()} transparent depthWrite={false} toneMapped={false} />
        </mesh>
        <group ref={eje} position-y={CADERA_Y}>
          <group position-y={-CADERA_Y}>
            {montura}
            <group ref={cuerpo}>
              <group ref={cadera} position-y={CADERA_Y}>
                <mesh
                  material={mats.pantalon}
                  geometry={bloque(c.w * 0.9, 0.2, c.d, 0.04)}
                  castShadow
                />
                <mesh
                  material={c.tunica ? mats.oro : mats.oscuro}
                  geometry={
                    c.tunica
                      ? bloque(c.w * 1.01, 0.032, c.d * 1.19, 0.014)
                      : bloque(c.w * 0.92, 0.045, c.d * 1.03, 0.01)
                  }
                  position-y={0.075}
                />
                {c.tunica ? (
                  <>
                    <mesh
                      material={mats.ropa}
                      geometry={falda(c.w, c.d)}
                      castShadow
                      receiveShadow
                    />
                    <mesh material={mats.oro} geometry={soga(frente)} />
                  </>
                ) : (
                  <mesh
                    material={mats.oro}
                    geometry={bloque(0.05, 0.036, 0.012, 0.004)}
                    position={[0, 0.075, frente * 1.04]}
                  />
                )}
                <group name="torso" position-y={0.08}>
                  <mesh
                    material={mats.ropa}
                    geometry={
                      c.over
                        ? remeraOver(c.w, c.d)
                        : c.musculoso
                          ? torsoFuerte(c.w, c.d)
                          : torso(c.w * 1.03, 0.5, c.d, c.panza ? 0.9 : 0.82)
                    }
                    position-y={c.over || c.musculoso ? 0 : 0.28}
                    castShadow
                    receiveShadow
                  />
                  {!c.over && (
                    <mesh
                      material={mats.ribete}
                      geometry={
                        c.musculoso
                          ? ruedoFuerte(c.w, c.d)
                          : bloque(c.w * (c.panza ? 0.95 : 0.87), 0.045, c.d * 0.97, 0.015)
                      }
                      position-y={c.musculoso ? 0 : 0.05}
                    />
                  )}
                  {c.panza && !c.over && (
                    <mesh
                      material={mats.ropa}
                      position={[0, 0.17, c.d * 0.12]}
                      scale={[1.16, 1.02, 0.86]}
                      castShadow
                    >
                      <sphereGeometry args={[0.21, 24, 18]} />
                    </mesh>
                  )}
                  {c.estampa && (
                    <mesh
                      material={mats.estampa}
                      geometry={
                        c.musculoso
                          ? estampaFuerte(c.w, c.d, c.w * 0.56, 0.41)
                          : estampaLisa(c.w * 0.56, 0.41, frente + 0.004)
                      }
                    />
                  )}
                  {c.tunica && <mesh material={mats.manto} geometry={manto(c.w, c.d)} castShadow />}
                  {c.capucha && (
                    <Buzo c={c} ropa={mats.ropa} ribete={mats.ribete} cordon={mats.suela} />
                  )}
                  <mesh material={mats.piel} position-y={0.56} castShadow>
                    <cylinderGeometry args={[0.055 * c.cuello, 0.068 * c.cuello, 0.12, 16]} />
                  </mesh>
                  <mesh material={mats.ribete} position-y={0.528} rotation-x={Math.PI / 2}>
                    <torusGeometry args={[0.072 * c.cuello, 0.016, 8, 22]} />
                  </mesh>
                  <group ref={huesos} visible={false}>
                    <mesh material={hueso} geometry={columna()} />
                    <mesh ref={costillas} material={hueso} geometry={cajaToracica(c.w, c.d)} />
                  </group>
                  <group name="head" position-y={0.6}>
                    <mesh
                      material={mats.piel}
                      geometry={bloque(hw, hh, hd, 0.035)}
                      position-y={hh / 2}
                      castShadow
                    />
                    {lados.map((s, i) => (
                      <group key={s}>
                        <mesh
                          material={mats.piel}
                          geometry={bloque(0.03, 0.07, 0.05, 0.012)}
                          position={[s * (hw / 2 + 0.01), 0.15, -0.01]}
                        />
                        <group
                          position={[s * 0.06, 0.165, ez]}
                          ref={(g) => {
                            ojos.current[i] = g;
                          }}
                        >
                          <mesh
                            material={mats.blanco}
                            geometry={bloque(0.06, 0.036, 0.012, 0.005)}
                          />
                          <mesh
                            material={mats.iris}
                            geometry={bloque(0.027, 0.034, 0.012, 0.005)}
                            position={[-s * 0.004, 0, 0.003]}
                          />
                        </group>
                        <mesh
                          ref={(g) => {
                            cejas.current[i] = g;
                          }}
                          material={mats.pelo}
                          geometry={bloque(0.082, 0.022, 0.022, 0.006)}
                          position={[s * 0.06, 0.203, ez + 0.005]}
                        />
                        {c.aros && (
                          <mesh
                            material={mats.oro}
                            position={[s * (hw / 2 + 0.03), 0.07, 0.01]}
                            rotation-y={Math.PI / 2}
                          >
                            <torusGeometry args={[0.035, 0.006, 6, 18]} />
                          </mesh>
                        )}
                      </group>
                    ))}
                    <mesh
                      material={mats.piel}
                      geometry={bloque(0.046, 0.08, 0.05, 0.014)}
                      position={[0, 0.125, ez + 0.016]}
                    />
                    <mesh ref={boca} material={mats.boca} position={[0, 0.066, ez + 0.006]}>
                      <boxGeometry args={[0.085, 0.014, 0.012]} />
                    </mesh>
                    <group ref={rubor} visible={false}>
                      <Beso hw={hw} ez={ez} />
                    </group>
                    {c.anteojos && <Anteojos mat={mats.armazon} hw={hw} ez={ez} />}
                    {enCabeza && <group position-y={hh + 0.03}>{enCabeza}</group>}
                    {enBoca && (
                      <group position={[-0.024, 0.066, ez + 0.012]} rotation-y={-0.5}>
                        {enBoca}
                      </group>
                    )}
                    {c.barba && (
                      <Barba
                        mat={c.barba === 'chivito' ? mats.vello : mats.pelo}
                        hw={hw}
                        hd={hd}
                        tipo={c.barba}
                      />
                    )}
                    {c.aureola && (
                      <group position={[0, hh + 0.16, -0.02]}>
                        <Aureola />
                      </group>
                    )}
                    <Pelo c={c.peinado} mat={mats.pelo} hw={hw} hh={hh} hd={hd} />
                    <group ref={calavera} visible={false}>
                      <mesh ref={craneo} material={hueso} geometry={craneoOseo(hw, hh, hd)} />
                      <mesh material={HUECO} geometry={huecosDelCraneo(hw, hh, hd)} />
                    </group>
                  </group>
                  {lados.map((s) => (
                    <group key={s} name={s > 0 ? 'lS' : 'rS'} position={[s * hombro, 0.47, 0]}>
                      {c.musculoso ? (
                        <mesh
                          material={mats.ropa}
                          geometry={brazoFuerte(c.brazo, s, afuera - hombro)}
                          castShadow
                        />
                      ) : (
                        <>
                          <mesh material={mats.ropa} castShadow>
                            <sphereGeometry args={[c.brazo * 1.38, 18, 14]} />
                          </mesh>
                          <mesh
                            material={c.mangaCorta ? mats.piel : mats.ropa}
                            geometry={tramo(c.brazo * 1.22, c.brazo, 0.24)}
                            position-y={-0.15}
                            castShadow
                          />
                        </>
                      )}
                      {c.mangaCorta && (
                        <mesh
                          material={mats.ropa}
                          geometry={c.over ? mangaOver(c.brazo) : manga(c.brazo)}
                          castShadow
                        />
                      )}
                      {largo(-0.15, 0.28)}
                      <group name={s > 0 ? 'lE' : 'rE'} position-y={-0.3}>
                        {largo(-0.13, 0.24)}
                        <mesh
                          material={c.mangaCorta ? mats.piel : mats.ropa}
                          geometry={
                            c.musculoso
                              ? antebrazoFuerte(c.brazo)
                              : tramo(c.brazo * 1.04, c.brazo * 0.8, c.mangaCorta ? 0.2 : 0.17)
                          }
                          position-y={c.musculoso ? 0 : -0.1}
                          castShadow
                        />
                        {c.tatuajes && <mesh material={mats.tatuado} geometry={tatuado(c.brazo)} />}
                        {c.reloj && s > 0 && (
                          <>
                            <mesh material={mats.oscuro} geometry={correa(c.brazo)} />
                            <mesh
                              material={mats.suela}
                              geometry={bloque(0.006, 0.03, 0.028, 0.002)}
                              position={[c.brazo * 1.04, -0.205, 0]}
                            />
                          </>
                        )}
                        {c.tunica && (
                          <mesh material={mats.ropa} geometry={mangaAncha(c.brazo)} castShadow />
                        )}
                        {!c.mangaCorta && !c.tunica && (
                          <mesh material={mats.ribete} position-y={-0.215}>
                            <cylinderGeometry args={[c.brazo * 0.92, c.brazo * 0.92, 0.04, 16]} />
                          </mesh>
                        )}
                        <Puno
                          r={c.brazo * 1.05}
                          mat={mats.piel}
                          lado={s}
                          malla={s < 0 ? punoDerecho : punoIzquierdo}
                        />
                        {c.palmas && (
                          <mesh
                            ref={(m) => {
                              palmas.current[s > 0 ? 0 : 1] = m;
                            }}
                            material={mats.piel}
                            geometry={manoAbierta(c.brazo * 1.05, s)}
                            position-y={-0.29}
                            visible={false}
                            castShadow
                          />
                        )}
                        {s < 0 && enMano && <group position-y={PUNO}>{enMano}</group>}
                      </group>
                    </group>
                  ))}
                </group>
                {lados.map((s) => (
                  <group key={s} name={s > 0 ? 'lH' : 'rH'} position={[s * c.w * 0.24, -0.04, 0]}>
                    {largo(-0.22, 0.42)}
                    {(c.bermudas || c.baggy) && (
                      <mesh
                        material={mats.pantalon}
                        geometry={c.baggy ? musloAncho(c.pierna) : bermuda(c.pierna)}
                        castShadow
                      />
                    )}
                    <mesh
                      material={c.bermudas ? mats.piel : mats.pantalon}
                      geometry={
                        c.musculoso
                          ? musloFuerte(c.pierna)
                          : tramo(c.pierna * 1.12, c.pierna * 0.88, 0.38)
                      }
                      position-y={c.musculoso ? 0 : -0.21}
                      castShadow
                    />
                    <group name={s > 0 ? 'lK' : 'rK'} position-y={-0.45}>
                      {largo(-0.22, 0.42)}
                      <mesh
                        material={c.bermudas ? mats.piel : mats.pantalon}
                        geometry={
                          c.musculoso
                            ? canillaFuerte(c.pierna)
                            : tramo(c.pierna * 0.92, c.pierna * (c.bermudas ? 0.62 : 0.78), 0.36)
                        }
                        position-y={c.musculoso ? 0 : -0.2}
                        castShadow
                      />
                      {c.baggy && (
                        <mesh material={mats.pantalon} geometry={botaAncha(c.pierna)} castShadow />
                      )}
                      {c.bermudas && (
                        <mesh material={mats.media} position-y={-0.355}>
                          <cylinderGeometry args={[c.pierna * 0.74, c.pierna * 0.72, 0.075, 16]} />
                        </mesh>
                      )}
                      <mesh
                        material={mats.zapato}
                        geometry={bloque(0.115, 0.07, 0.25, 0.025)}
                        position={[0, -0.443, 0.05]}
                        castShadow
                      />
                      <mesh
                        material={mats.zapato}
                        geometry={bloque(0.1, 0.07, 0.12, 0.025)}
                        position={[0, -0.41, 0]}
                      />
                      <mesh
                        material={mats.suela}
                        geometry={bloque(0.122, 0.024, 0.262, 0.008)}
                        position={[0, -0.4805, 0.05]}
                      />
                      {c.tunica ? (
                        <mesh material={mats.suela} geometry={tiras()} />
                      ) : (
                        <mesh
                          material={mats.acento}
                          geometry={bloque(0.119, 0.014, 0.08, 0.004)}
                          position={[0, -0.435, 0.03]}
                        />
                      )}
                    </group>
                  </group>
                ))}
                <mesh ref={pelvis} material={hueso} geometry={caderaOsea(c.w)} visible={false} />
              </group>
            </group>
          </group>
        </group>
        {entreManos && <group ref={centro}>{entreManos}</group>}
        {colgando && <group ref={gancho}>{colgando}</group>}
      </group>
    </>
  );
}

/** Mancha redonda y difusa para la sombra de contacto. */
let difusa: CanvasTexture | null = null;
function mancha(): CanvasTexture {
  if (difusa) return difusa;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, 'rgba(0,0,0,1)');
    r.addColorStop(0.45, 'rgba(0,0,0,.55)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  }
  difusa = new CanvasTexture(c);
  return difusa;
}

type Mat = MeshLambertMaterial;

/** Puño cerrado de bloques: palma, cuatro nudillos y el pulgar cruzado. */
function Puno({
  r,
  mat,
  lado,
  malla,
}: {
  r: number;
  mat: Mat;
  lado: 1 | -1;
  malla?: Ref<Mesh> | undefined;
}) {
  const geo = unir(`puno${r}|${lado}`, () => [
    { g: bloque(r * 1.7, r * 1.9, r * 1.9, r * 0.45), pos: [0, 0, 0] },
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => ({
      g: bloque(r * 0.42, r * 0.95, r * 0.6, r * 0.2),
      pos: [i * r * 0.42, -r * 0.5, r * 0.85] as const,
    })),
    {
      g: bloque(r * 0.5, r * 1.1, r * 0.5, r * 0.22),
      pos: [-lado * r * 0.75, 0, r * 0.75],
      rot: [0, 0, lado * 0.5],
    },
  ]);
  return <mesh ref={malla} material={mat} geometry={geo} position-y={-0.29} castShadow />;
}

/** Mano abierta, doblada para arriba en la muñeca: palma, cuatro dedos y el pulgar. */
const manoAbierta = (r: number, lado: 1 | -1) =>
  unir(`palma${r}|${lado}`, () => [
    { g: bloque(r * 1.8, r * 0.75, r * 1.9, r * 0.3), pos: [0, -r * 0.45, r * 0.1] },
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => ({
      g: bloque(r * 0.41, r * 0.5, r * (1.55 - Math.abs(i) * 0.16), r * 0.18),
      pos: [i * r * 0.45, -r * 0.42, r * 1.75] as const,
    })),
    {
      g: bloque(r * 0.5, r * 0.5, r * 1.15, r * 0.2),
      pos: [-lado * r * 1.15, -r * 0.42, r * 0.5],
      rot: [0, -lado * 0.6, 0],
    },
  ]);

/** Dibujo del pecho en una remera lisa. */
const estampaLisa = (ancho: number, y: number, z: number) =>
  unaVez(`estampa${ancho}|${y}|${z}`, () => new PlaneGeometry(ancho, ancho / 2).translate(0, y, z));

/** Manga corta: cae suelta sobre el brazo, con el dobladillo más gordo. */
const manga = (r: number) =>
  unir(`manga${r}`, () => [
    { g: new CylinderGeometry(r * 1.3, r * 1.52, 0.16, 18), pos: [0, -0.07, 0] },
    { g: new CylinderGeometry(r * 1.56, r * 1.58, 0.022, 18), pos: [0, -0.148, 0] },
  ]);

/** Medio ancho, frente y espalda de la remera over a cada altura, en proporción al cuerpo. */
const CAIDA = [
  [0.53, 0.43, 0.3, 0.32],
  [0.51, 0.49, 0.42, 0.43],
  [0.45, 0.515, 0.5, 0.49],
  [0.34, 0.525, 0.61, 0.5],
  [0.23, 0.54, 0.79, 0.5],
  [0.13, 0.55, 0.86, 0.51],
  [0.03, 0.555, 0.82, 0.53],
  [-0.06, 0.56, 0.74, 0.55],
  [-0.15, 0.57, 0.7, 0.57],
] as const;
/** Remera over de una pieza: los hombros, la panza y la tela que cae de ahí y tapa el cinto. */
const remeraOver = (w: number, d: number) =>
  unaVez(`remeraOver${w}|${d}`, () => {
    const [arriba, abajo] = [CAIDA[0][0], CAIDA.at(-1)![0]];
    const g = new CylinderGeometry(1, 1, arriba - abajo, 64, 34);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + (arriba + abajo) / 2;
      const [px, pz] = [p.getX(i), p.getZ(i)];
      const r = Math.hypot(px, pz);
      const n = Math.min(
        CAIDA.length - 2,
        Math.max(0, CAIDA.findIndex((f) => f[0] <= y + 1e-6) - 1),
      );
      const [a, b] = [CAIDA[n]!, CAIDA[n + 1]!];
      const q = Math.min(1, Math.max(0, (a[0] - y) / (a[0] - b[0])));
      // Curva suave entre las alturas (Catmull-Rom): con tramos rectos se marcaban los pliegues.
      const [z, c] = [CAIDA[Math.max(0, n - 1)]!, CAIDA[Math.min(CAIDA.length - 1, n + 2)]!];
      const medida = (k: 1 | 2 | 3) =>
        0.5 *
        (2 * a[k] +
          (b[k] - z[k]) * q +
          (2 * z[k] - 5 * a[k] + 4 * b[k] - c[k]) * q * q +
          (3 * a[k] - z[k] - 3 * b[k] + c[k]) * q ** 3);
      // Un cuadrado de cantos muy redondos, no un óvalo: sigue siendo de bloques.
      const [sx, sz] = r > 1e-6 ? [px / r, pz / r] : [0, 0];
      const canto = r > 1e-6 ? (Math.abs(sx) ** 3.6 + Math.abs(sz) ** 3.6) ** (-1 / 3.6) : 0;
      p.setXYZ(
        i,
        sx * canto * r * medida(1) * w,
        y,
        sz * canto * r * (sz > 0 ? medida(2) : medida(3)) * d,
      );
    }
    g.computeVertexNormals();
    return g;
  });

/** Vaina finita con el dibujo, apenas por encima del antebrazo. */
const tatuado = (r: number) =>
  unaVez(`tatuado${r}`, () =>
    new CylinderGeometry(r * 1.035, r * 0.88, 0.22, 20, 1, true).translate(0, -0.125, 0),
  );

/** Correa y caja del reloj, en la muñeca. */
const correa = (r: number) =>
  unir(`correa${r}`, () => [
    { g: new CylinderGeometry(r * 0.94, r * 0.92, 0.026, 18), pos: [0, -0.205, 0] },
    { g: bloque(0.016, 0.044, 0.04, 0.006), pos: [r * 0.92, -0.205, 0] },
  ]);

/** Manga de la remera over: cae ancha hasta el codo. */
const mangaOver = (r: number) =>
  unir(`mangaOver${r}`, () => [
    // Mismos lados en la bola y el tubo: si no, la unión queda en zigzag.
    { g: new SphereGeometry(r * 1.5, 24, 14), pos: [0, -0.01, 0] },
    { g: new CylinderGeometry(r * 1.5, r * 1.78, 0.23, 24), pos: [0, -0.125, 0] },
    { g: new CylinderGeometry(r * 1.81, r * 1.83, 0.022, 24), pos: [0, -0.238, 0] },
  ]);

/** Jean baggy: muslo ancho... */
const musloAncho = (r: number) =>
  unir(`musloAncho${r}`, () => [
    { g: new SphereGeometry(r * 1.24, 18, 12), pos: [0, -0.01, 0] },
    { g: new CylinderGeometry(r * 1.24, r * 1.38, 0.44, 20), pos: [0, -0.23, 0] },
    { g: new SphereGeometry(r * 1.37, 18, 12), pos: [0, -0.45, 0] },
  ]);
/** ...y botamanga que se arruga arriba de la zapatilla. */
const botaAncha = (r: number) =>
  unir(`botaAncha${r}`, () => [
    { g: new CylinderGeometry(r * 1.36, r * 1.44, 0.34, 20), pos: [0, -0.17, 0] },
    { g: new TorusGeometry(r * 1.32, r * 0.2, 8, 22), pos: [0, -0.335, 0.004], rot: [1.45, 0, 0] },
    { g: new TorusGeometry(r * 1.36, r * 0.2, 8, 22), pos: [0, -0.372, 0.01], rot: [1.66, 0, 0] },
    { g: new CylinderGeometry(r * 1.42, r * 1.5, 0.06, 20), pos: [0, -0.392, 0.012] },
  ]);

/** Pierna de la bermuda: ancha, hasta arriba de la rodilla. */
const bermuda = (r: number) =>
  unir(`bermuda${r}`, () => [
    { g: new SphereGeometry(r * 1.24, 18, 12), pos: [0, -0.01, 0] },
    { g: new CylinderGeometry(r * 1.24, r * 1.42, 0.36, 18), pos: [0, -0.19, 0] },
    { g: new CylinderGeometry(r * 1.45, r * 1.46, 0.024, 18), pos: [0, -0.362, 0] },
  ]);

/** Falda de la túnica: cuadrada en la cadera, con pliegues que se abren hasta los tobillos. */
const falda = (w: number, d: number) =>
  unaVez(`falda${w}|${d}`, () => {
    const [arriba, abajo] = [0.1, -0.86];
    const g = new CylinderGeometry(1, 1, arriba - abajo, 96, 14, true);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const k = 0.5 - p.getY(i) / (arriba - abajo);
      // La costura del cilindro queda atrás.
      const a = Math.atan2(p.getX(i), p.getZ(i)) + Math.PI;
      const [x, z] = [Math.sin(a), Math.cos(a)];
      // Arriba tiene que tapar la caja de la cadera; abajo ya es redonda.
      const n = 2 + 5 * (1 - k) ** 2;
      const canto = (Math.abs(x) ** n + Math.abs(z) ** n) ** (-1 / n);
      const pliegue = 1 + k * (Math.cos(a * 12) * 0.075 + Math.cos(a * 5 + 1) * 0.03);
      p.setXYZ(
        i,
        x * canto * (w * 0.49 + k * 0.08) * pliegue,
        p.getY(i) + (arriba + abajo) / 2,
        z * canto * (d * 0.57 + k * 0.09) * pliegue + k * 0.025,
      );
    }
    g.computeVertexNormals();
    return g;
  });

/** Nudo y puntas de la soga que ata la túnica. */
const soga = (frente: number) =>
  unir(`soga${frente}`, () => [
    { g: bloque(0.045, 0.05, 0.035, 0.014), pos: [0.05, 0.072, frente * 1.2] },
    ...[0.034, 0.068].map((x, i) => ({
      g: new CylinderGeometry(0.0085, 0.0085, 0.3 - i * 0.05, 8),
      pos: [x, -0.085 + i * 0.025, frente * 1.2 + 0.022] as const,
      rot: [-0.1, 0, 0] as const,
    })),
    ...[0.034, 0.068].map((x, i) => ({
      g: bloque(0.024, 0.035, 0.024, 0.008),
      pos: [x, -0.24 + i * 0.05, frente * 1.2 + 0.037 - i * 0.004] as const,
    })),
  ]);

/** Manto cruzado: baja del hombro izquierdo a la cadera derecha, por adelante y por atrás. */
const manto = (w: number, d: number) =>
  unir(`manto${w}|${d}`, () => [
    ...[1, -1].flatMap((z) =>
      [-0.045, 0, 0.045].map((x, i) => ({
        g: bloque(0.058, 0.53, 0.03 + (i % 2) * 0.012, 0.014),
        pos: [0.0 + x, 0.3 + x * 0.6, z * d * 0.49] as const,
        rot: [0, 0, -0.62] as const,
      })),
    ),
    { g: bloque(0.17, 0.05, d * 1.06, 0.02), pos: [w * 0.38, 0.527, 0], rot: [0, 0, -0.12] },
    // Da la vuelta por la cadera.
    { g: bloque(0.032, 0.15, d * 0.98, 0.014), pos: [-w * 0.425, 0.105, 0], rot: [0, 0, 0.1] },
  ]);

/** Manga de túnica: se abre hacia la muñeca. */
const mangaAncha = (r: number) =>
  unir(`mangaAncha${r}`, () => [
    { g: new CylinderGeometry(r * 1.2, r * 1.95, 0.2, 20), pos: [0, -0.13, 0] },
    { g: new CylinderGeometry(r * 2, r * 2.02, 0.018, 20), pos: [0, -0.226, 0] },
  ]);

/** Tiras de cuero de la sandalia. */
const tiras = () =>
  unir('tiras', () => [
    { g: bloque(0.121, 0.078, 0.022, 0.008), pos: [0, -0.442, 0.115] },
    { g: bloque(0.121, 0.078, 0.022, 0.008), pos: [0, -0.442, 0.06] },
    { g: bloque(0.108, 0.02, 0.128, 0.006), pos: [0, -0.392, 0] },
  ]);

/** Anteojos finos de marco rectangular, con el borde de arriba más marcado. */
function Anteojos({ mat, hw, ez }: { mat: Mat; hw: number; ez: number }) {
  const [w, h, z] = [0.092, 0.058, ez + 0.027];
  const geo = unir(`anteojos${hw}`, () => [
    ...[1, -1].flatMap((s) => [
      { g: bloque(w + 0.008, 0.0135, 0.013, 0.004), pos: [s * 0.068, 0.158 + h / 2, z] as const },
      { g: bloque(w, 0.0055, 0.009, 0.002), pos: [s * 0.068, 0.158 - h / 2, z] as const },
      ...[1, -1].map((l) => ({
        g: bloque(0.0065, h, 0.009, 0.002),
        pos: [s * 0.068 + (l * w) / 2, 0.158, z] as const,
      })),
      // Patillas hasta la oreja.
      {
        g: bloque(0.007, 0.013, 0.17, 0.003),
        pos: [s * (hw / 2 + 0.007), 0.158 + h / 2, z - 0.084] as const,
      },
    ]),
    { g: bloque(0.05, 0.009, 0.01, 0.003), pos: [0, 0.158 + h * 0.36, z + 0.012] },
  ]);
  return <mesh material={mat} geometry={geo} />;
}

/** Cachetes colorados y la marca del beso en el derecho. */
function Beso({ hw, ez }: { hw: number; ez: number }) {
  return (
    <>
      {[1, -1].map((s) => (
        <mesh key={s} position={[s * 0.088, 0.105, ez + 0.0015]}>
          <planeGeometry args={[0.052, 0.03]} />
          <meshBasicMaterial color="#ff4d63" transparent opacity={0.42} depthWrite={false} />
        </mesh>
      ))}
      <group position={[-(hw / 2 + 0.0015), 0.085, 0.066]} rotation={[0.25, -Math.PI / 2, 0]}>
        {[0.0065, -0.0065].map((y) => (
          <mesh key={y} position-y={y} scale={[1, y > 0 ? 0.8 : 1, 1]}>
            <circleGeometry args={[0.018, 14, y > 0 ? 0 : Math.PI, Math.PI]} />
            <meshBasicMaterial color="#d3123c" transparent opacity={0.85} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}

/** Capucha caída, bolsillo canguro y cordones. */
function Buzo({ c, ropa, ribete, cordon }: { c: Cuerpo; ropa: Mat; ribete: Mat; cordon: Mat }) {
  return (
    <>
      <mesh
        material={ropa}
        geometry={bloque(c.w * 0.82, 0.16, 0.15, 0.06)}
        position={[0, 0.51, -c.d * 0.5]}
        rotation-x={-0.25}
        castShadow
      />
      <mesh material={ribete} position={[0, 0.535, -0.005]} rotation-x={Math.PI / 2 - 0.25}>
        <torusGeometry args={[c.w * 0.27, 0.032, 8, 24]} />
      </mesh>
      <mesh
        material={ribete}
        geometry={bloque(c.w * 0.62, 0.14, 0.02, 0.01)}
        position={[0, 0.15, c.d * 0.45]}
      />
      {[1, -1].map((s) => (
        <mesh
          key={s}
          material={cordon}
          position={[s * 0.035, 0.42, c.d / 2 + 0.006]}
          rotation-z={s * 0.05}
        >
          <capsuleGeometry args={[0.0055, 0.12, 4, 8]} />
        </mesh>
      ))}
    </>
  );
}

function Barba({
  mat,
  hw,
  hd,
  tipo,
}: {
  mat: Mat;
  hw: number;
  hd: number;
  tipo: NonNullable<Cuerpo['barba']>;
}) {
  if (tipo === 'chivito')
    return (
      <mesh
        material={mat}
        geometry={unir('chivito', () => [
          // El bigotito, partido al medio y caído en las puntas.
          ...[1, -1].map((s) => ({
            g: bloque(0.046, 0.011, 0.012, 0.004),
            pos: [s * 0.0265, 0.0865, hd / 2 + 0.005] as const,
            rot: [0, 0, -s * 0.16] as const,
          })),
          // Unos pelos abajo del labio y en la pera.
          { g: bloque(0.02, 0.016, 0.008, 0.003), pos: [0, 0.043, hd / 2 + 0.002] },
          { g: bloque(0.07, 0.022, 0.018, 0.007), pos: [0, 0.013, hd / 2 - 0.002] },
          { g: bloque(0.044, 0.022, 0.024, 0.008), pos: [0, 0, hd / 2 - 0.002] },
        ])}
      />
    );
  const larga = tipo === 'larga';
  const geo = unir(`barba${hw}|${hd}|${larga}`, () => [
    { g: bloque(hw + 0.02, 0.075, hd * 0.72, 0.02), pos: [0, 0.018, hd * 0.18] },
    ...[1, -1].map((s) => ({
      g: bloque(0.03, 0.13, 0.1, 0.01),
      pos: [s * (hw / 2 + 0.002), 0.085, 0.065] as const,
    })),
    { g: bloque(0.125, 0.022, 0.024, 0.008), pos: [0, 0.088, hd / 2 + 0.008] },
    ...(larga
      ? [
          { g: bloque(hw * 0.84, 0.075, 0.1, 0.022), pos: [0, -0.035, hd * 0.36] as const },
          { g: bloque(hw * 0.54, 0.075, 0.075, 0.022), pos: [0, -0.08, hd * 0.38] as const },
        ]
      : []),
  ]);
  return <mesh material={mat} geometry={geo} castShadow />;
}

function piezasDePelo(c: Cuerpo['peinado'], hw: number, hh: number, hd: number): Pieza[] {
  if (c === 'rodete')
    return [
      { g: bloque(hw + 0.026, 0.075, hd + 0.026, 0.028), pos: [0, hh + 0.005, 0] },
      { g: bloque(hw + 0.026, 0.2, 0.06, 0.02), pos: [0, 0.215, -hd / 2] },
      // Mechones tirantes hacia atrás.
      ...[-0.09, -0.045, 0, 0.045, 0.09].map((x) => ({
        g: bloque(0.03, 0.02, hd * 0.95, 0.009),
        pos: [x, hh + 0.043, 0] as const,
      })),
      { g: new IcosahedronGeometry(0.076, 2), pos: [0, 0.31, -hd / 2 - 0.065] },
      {
        g: new TorusGeometry(0.036, 0.014, 8, 18),
        pos: [0, 0.29, -hd / 2 - 0.02],
        rot: [0.25, 0, 0],
      },
    ];
  if (c === 'largo')
    return [
      { g: bloque(hw + 0.034, 0.08, hd + 0.034, 0.03), pos: [0, hh + 0.008, 0] },
      { g: bloque(hw + 0.05, 0.5, 0.07, 0.025), pos: [0, 0.08, -hd / 2 - 0.012] },
      ...[1, -1].map((s) => ({
        g: bloque(0.035, 0.38, hd * 0.7, 0.014),
        pos: [s * (hw / 2 + 0.014), 0.13, -0.05] as const,
      })),
    ];
  if (c === 'flequillo') {
    // Pelo lacio y pesado arriba, con el flequillo cayendo para un costado; abajo, bien cortito.
    const r = azar(23);
    const mecha = (
      x: number,
      y: number,
      z: number,
      largo: number,
      caida: number,
      lado: number,
    ): Pieza => ({
      g: bloque(0.052 + r() * 0.012, 0.034, largo, 0.012),
      pos: [x + (r() - 0.5) * 0.012, y + (r() - 0.5) * 0.012, z],
      rot: [caida + (r() - 0.5) * 0.16, lado + (r() - 0.5) * 0.24, (r() - 0.5) * 0.3],
    });
    return [
      { g: bloque(hw + 0.036, 0.1, hd + 0.034, 0.036), pos: [0, hh + 0.012, -0.004] },
      // La parte rapada: apenas asoma de la cabeza.
      { g: bloque(hw + 0.008, 0.16, 0.04, 0.012), pos: [0, 0.2, -hd / 2 + 0.018] },
      ...[1, -1].flatMap((s): Pieza[] => [
        { g: bloque(0.012, 0.09, hd * 0.66, 0.005), pos: [s * (hw / 2 + 0.001), 0.225, -0.03] },
        { g: bloque(0.03, 0.06, hd * 0.9, 0.012), pos: [s * (hw / 2 + 0.008), hh - 0.012, -0.012] },
      ]),
      ...[-0.112, -0.066, -0.02, 0.026, 0.072, 0.114].flatMap((x, i): Pieza[] => [
        mecha(x, hh + 0.064 - Math.abs(x) * 0.12, 0.03, 0.2, 0.12, 0.35),
        mecha(x, hh + 0.052 - Math.abs(x) * 0.14, -0.08, 0.15, -0.25, 0.3),
        // El flequillo: más largo de un lado, cae sobre la frente y deja ver las cejas.
        {
          g: bloque(0.05, 0.07 + i * 0.011, 0.026, 0.01),
          pos: [x * 1.02, hh - 0.006 - i * 0.0055, hd / 2 + 0.014 + (i % 2) * 0.006],
          rot: [0.06, 0, 0.42 + (r() - 0.5) * 0.24],
        },
      ]),
    ];
  }
  if (c === 'melena') {
    // Raya al medio y mechones largos y ondulados hasta los hombros; la cara queda despejada.
    const r = azar(7);
    return [
      { g: bloque(hw + 0.05, 0.42, 0.075, 0.03), pos: [0, 0.1, -hd / 2 - 0.012] },
      ...[1, -1].flatMap((s): Pieza[] => [
        {
          g: bloque(hw / 2 + 0.034, 0.075, hd + 0.04, 0.03),
          pos: [s * 0.072, hh + 0.008, -0.002],
          rot: [0, 0, -s * 0.14],
        },
        // El mechón que enmarca la frente.
        {
          g: bloque(0.06, 0.12, 0.035, 0.014),
          pos: [s * 0.108, hh - 0.05, hd / 2 + 0.004],
          rot: [0, 0, s * 0.42],
        },
        ...[-0.115, -0.065, -0.015, 0.035, 0.08].map((z, i): Pieza => {
          const largo = 0.4 - i * 0.022 + r() * 0.03;
          return {
            g: bloque(0.044 + r() * 0.012, largo, 0.062, 0.02),
            pos: [s * (hw / 2 + 0.02 + r() * 0.008), hh - largo / 2 + 0.012, z],
            rot: [(r() - 0.5) * 0.12, 0, s * (0.03 + r() * 0.05)],
          };
        }),
      ]),
      ...[-0.1, -0.035, 0.035, 0.1].map((x): Pieza => ({
        g: bloque(0.07, 0.4 + r() * 0.05, 0.05, 0.02),
        pos: [x, 0.08, -hd / 2 - 0.04],
        rot: [0.04, 0, (r() - 0.5) * 0.12],
      })),
    ];
  }
  if (c === 'rulos') {
    // Rulos cortos y apretados, con más volumen adelante; los costados y la nuca, bien cortitos.
    const r = azar(41);
    const rulo = (x: number, y: number, z: number, tam: number): Pieza => ({
      g: new IcosahedronGeometry(tam * (0.9 + r() * 0.24), 1),
      pos: [x + (r() - 0.5) * 0.016, y + (r() - 0.5) * 0.016, z + (r() - 0.5) * 0.016],
      rot: [r() * 3, r() * 3, r() * 3],
    });
    const cinco = [-0.112, -0.057, 0, 0.057, 0.112];
    return [
      { g: bloque(hw + 0.024, 0.09, hd + 0.024, 0.036), pos: [0, hh + 0.004, -0.004] },
      { g: bloque(hw + 0.01, 0.17, 0.04, 0.014), pos: [0, 0.205, -hd / 2 + 0.016] },
      ...[1, -1].map((s) => ({
        g: bloque(0.012, 0.1, hd * 0.72, 0.005),
        pos: [s * (hw / 2 + 0.002), 0.232, -0.026] as const,
      })),
      // El volumen de arriba, que crece hacia la frente.
      ...[-0.115, -0.062, -0.008, 0.046, 0.1].flatMap((z, j) =>
        cinco.map((x) => rulo(x, hh + 0.044 + j * 0.007 - Math.abs(x) * 0.2, z, 0.037)),
      ),
      ...[-0.05, 0.004, 0.056].flatMap((z) =>
        [-0.045, 0.045].map((x) => rulo(x, hh + 0.079 + z * 0.12, z, 0.034)),
      ),
      ...[1, -1].flatMap((s) =>
        [-0.1, -0.045, 0.01, 0.065].map((z) => rulo(s * (hw / 2 + 0.006), hh + 0.008, z, 0.031)),
      ),
      // Los que se le caen en la frente.
      ...[-0.1, -0.062, -0.022, 0.02, 0.06, 0.1].map((x, i) =>
        rulo(x, hh - 0.012 - (i % 2) * 0.014 + (i === 1 ? -0.012 : 0), hd / 2 + 0.012, 0.028),
      ),
    ];
  }
  if (c === 'ondas') {
    // Mucho volumen arriba, en mechones ondulados que caen un poco sobre la frente; los costados cortos.
    const r = azar(11);
    const mechon = (x: number, y: number, z: number, tam: number, caida: number): Pieza => ({
      g: bloque(tam, tam * 0.72, tam * 1.15, tam * 0.3),
      pos: [x + (r() - 0.5) * 0.012, y + (r() - 0.5) * 0.016, z + (r() - 0.5) * 0.012],
      rot: [caida + (r() - 0.5) * 0.5, (r() - 0.5) * 1.1, (r() - 0.5) * 0.6],
    });
    return [
      { g: bloque(hw + 0.03, 0.085, hd + 0.03, 0.035), pos: [0, hh + 0.012, -0.004] },
      { g: bloque(hw + 0.018, 0.17, 0.05, 0.02), pos: [0, 0.225, -hd / 2 + 0.008] },
      ...[1, -1].map((s) => ({
        g: bloque(0.016, 0.085, hd * 0.74, 0.007),
        pos: [s * (hw / 2 + 0.004), 0.246, -0.022] as const,
      })),
      ...[-0.108, -0.055, 0, 0.055, 0.108].flatMap((x, i) =>
        [-0.115, -0.04, 0.035, 0.1].map((z) =>
          mechon(x, hh + 0.056 - Math.abs(x) * 0.14, z, 0.078 + ((i * 7) % 3) * 0.006, 0),
        ),
      ),
      // El flequillo, más grande hacia un costado.
      ...[-0.112, -0.068, -0.022, 0.024, 0.07, 0.112].map((x, i) =>
        mechon(x, hh - 0.004 - (i % 2) * 0.012, hd / 2 + 0.012, 0.062, 0.7),
      ),
      ...[1, -1].flatMap((s) =>
        [-0.09, -0.02, 0.05].map((z) => mechon(s * (hw / 2 + 0.008), hh + 0.012, z, 0.062, 0)),
      ),
    ];
  }
  return [
    { g: bloque(hw + 0.018, 0.055, hd + 0.018, 0.02), pos: [0, hh - 0.002, 0] },
    { g: bloque(hw + 0.016, 0.17, 0.05, 0.015), pos: [0, 0.225, -hd / 2 + 0.012] },
    // Jopo corto y desprolijo.
    ...[-0.095, -0.055, -0.015, 0.025, 0.065, 0.1].map((x, i) => ({
      g: bloque(0.046, 0.04, 0.15, 0.01),
      pos: [x, hh + 0.016 + (i % 2) * 0.012, 0.07 - (i % 3) * 0.014] as const,
      rot: [-0.32 - (i % 3) * 0.12, (i - 2.5) * 0.08, 0] as const,
    })),
  ];
}

function Pelo({
  c,
  mat,
  hw,
  hh,
  hd,
}: {
  c: Cuerpo['peinado'];
  mat: Mat;
  hw: number;
  hh: number;
  hd: number;
}) {
  const geo = unir(`pelo${c}|${hw}|${hh}|${hd}`, () => piezasDePelo(c, hw, hh, hd));
  return <mesh material={mat} geometry={geo} castShadow />;
}
