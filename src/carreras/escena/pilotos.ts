/**
 * Los personajes sentados al volante. El luchador de bloques son decenas de mallas animadas: con siete
 * en pista es demasiado, así que se lo posa una sola vez y se lo une en una malla para el cuerpo y otra
 * para la cabeza (que mira a la curva). Las saca `Horno.tsx`.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Vector3,
} from 'three';
import type { Material, Object3D } from 'three';
import { create } from 'zustand';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pose } from '../../scenes/poses';

export type PoseDePiloto = 'maneja' | 'golpeado' | 'festeja';

/** Sentado en el piso del kart, con las piernas para adelante. */
const SENTADO: Pose = {
  lH: [-1.36, 0, 0.12],
  lK: [0.5],
  rH: [-1.36, 0, -0.12],
  rK: [0.5],
};

export const POSES: Readonly<Record<PoseDePiloto, Pose>> = {
  maneja: {
    ...SENTADO,
    torso: [-0.1],
    head: [0.08],
    lS: [-0.98, 0, -0.1],
    lE: [-0.62, 0, -0.3],
    rS: [-0.98, 0, 0.1],
    rE: [-0.62, 0, 0.3],
    gesto: 'furia',
  },
  golpeado: {
    ...SENTADO,
    torso: [-0.3, 0.2, 0.15],
    head: [-0.35, 0.2],
    lS: [-2.6, 0, 0.5],
    lE: [-0.5],
    rS: [-2.4, 0, -0.6],
    rE: [-0.7],
    gesto: 'dolor',
    open: true,
  },
  festeja: {
    ...SENTADO,
    torso: [-0.05],
    head: [-0.15],
    lS: [-0.98, 0, -0.1],
    lE: [-0.62, 0, -0.3],
    rS: [-2.85, 0, -0.18],
    rE: [-0.25],
    gesto: 'feliz',
    open: true,
  },
};

export interface PilotoHorneado {
  cuerpo: BufferGeometry;
  cabeza: BufferGeometry;
  /** Dónde se articula la cabeza. */
  cuello: Vector3;
  /** Lo que lleva dibujo (la estampa de la remera), aparte. */
  calcos: { geometria: BufferGeometry; material: Material }[];
}

const hechos = new Map<string, PilotoHorneado>();
export const pilotoDe = (id: string, pose: PoseDePiloto): PilotoHorneado | undefined =>
  hechos.get(`${id}|${pose}`);

/** Cuántos salieron del horno, para redibujar cuando sale otro. */
export const useHorno = create<{ listos: number }>(() => ({ listos: 0 }));

const seVe = (o: Object3D | null, raiz: Object3D): boolean =>
  !o || (o.visible && (o === raiz || seVe(o.parent, raiz)));

function suelta(malla: Mesh, aGrupo: Matrix4, color?: MeshLambertMaterial | MeshBasicMaterial) {
  const base = malla.geometry as BufferGeometry;
  const g = base.index ? base.toNonIndexed() : base.clone();
  for (const nombre of Object.keys(g.attributes))
    if (!['position', 'normal', ...(color ? [] : ['uv'])].includes(nombre))
      g.deleteAttribute(nombre);
  g.clearGroups();
  g.applyMatrix4(new Matrix4().multiplyMatrices(aGrupo, malla.matrixWorld));
  if (color) {
    const n = g.attributes.position!.count;
    const colores = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.color.toArray(colores, i * 3);
    g.setAttribute('color', new BufferAttribute(colores, 3));
  }
  return g;
}

/** Une todo lo que se ve de `raiz`, que tiene que estar ya en pose, y lo guarda. */
export function hornear(id: string, pose: PoseDePiloto, raiz: Object3D): void {
  raiz.updateWorldMatrix(true, true);
  const aGrupo = new Matrix4().copy(raiz.matrixWorld).invert();
  const cabeza = raiz.getObjectByName('head');
  const cuello = new Vector3().setFromMatrixPosition(cabeza?.matrixWorld ?? raiz.matrixWorld);
  cuello.applyMatrix4(aGrupo);
  const partes: Record<'cuerpo' | 'cabeza', BufferGeometry[]> = { cuerpo: [], cabeza: [] };
  const calcos: PilotoHorneado['calcos'] = [];
  const deCabeza = new Set<Object3D>();
  cabeza?.traverse((o) => deCabeza.add(o));
  raiz.traverse((o) => {
    if (!(o instanceof Mesh) || !seVe(o, raiz)) return;
    const material = o.material as Material;
    const liso =
      (material instanceof MeshLambertMaterial || material instanceof MeshBasicMaterial) &&
      !material.transparent;
    if (liso) partes[deCabeza.has(o) ? 'cabeza' : 'cuerpo'].push(suelta(o, aGrupo, material));
    // La sombra de contacto (material básico y transparente) la pone el kart.
    else if (material instanceof MeshLambertMaterial && material.map)
      calcos.push({ geometria: suelta(o, aGrupo), material });
  });
  const unir = (lista: BufferGeometry[]) => mergeGeometries(lista) ?? new BufferGeometry();
  const deLaCabeza = unir(partes.cabeza).translate(-cuello.x, -cuello.y, -cuello.z);
  hechos.set(`${id}|${pose}`, { cuerpo: unir(partes.cuerpo), cabeza: deLaCabeza, cuello, calcos });
  for (const g of [...partes.cuerpo, ...partes.cabeza]) g.dispose();
  useHorno.setState({ listos: hechos.size });
}
