/**
 * Junta en una o dos mallas todo lo fijo que tiene adentro (paredes, escritorios, sillas...): se ve
 * igual y la placa recibe dos dibujos en vez de cientos. Se funden los materiales mate lisos; lo
 * que tiene textura, brilla o es transparente queda como estaba. En la pelea 3D, lo que se puede
 * romper (`Rompible`) va en mallas aparte, para poder sacarlo.
 */
import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { BufferAttribute, Matrix4, Mesh, MeshLambertMaterial } from 'three';
import type { BufferGeometry, Group, Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { useSeRompe } from './seRompe';

/** Geometría suelta con la posición y el color ya aplicados, lista para unir. */
function hornear(malla: Mesh, material: MeshLambertMaterial, aGrupo: Matrix4): BufferGeometry {
  const base = malla.geometry as BufferGeometry;
  const g = base.index ? base.toNonIndexed() : base.clone();
  for (const nombre of Object.keys(g.attributes))
    if (nombre !== 'position' && nombre !== 'normal') g.deleteAttribute(nombre);
  g.clearGroups();
  g.applyMatrix4(new Matrix4().multiplyMatrices(aGrupo, malla.matrixWorld));
  const n = g.attributes.position!.count;
  const color = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) material.color.toArray(color, i * 3);
  g.setAttribute('color', new BufferAttribute(color, 3));
  return g;
}

interface Lotes {
  conSombra: BufferGeometry[];
  sinSombra: BufferGeometry[];
}

/** El `Rompible` que tiene adentro a `o`, sin salir de `raiz`; si no hay, `raiz`. */
function duenoDe(o: Object3D, raiz: Group): Object3D {
  for (let g = o.parent; g && g !== raiz; g = g.parent) if (g.userData.rompible) return g;
  return raiz;
}

export function Fundido({ children }: { children: ReactNode }) {
  const seRompe = useSeRompe();
  const grupo = useRef<Group>(null);
  useLayoutEffect(() => {
    const raiz = grupo.current;
    if (!raiz) return;
    raiz.updateWorldMatrix(true, true);
    const mallas = new Map<Object3D, Lotes>();
    const ocultas: Mesh[] = [];
    raiz.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const material: unknown = o.material;
      if (!(material instanceof MeshLambertMaterial) || material.map || material.transparent)
        return;
      const dueno = seRompe ? duenoDe(o, raiz) : raiz;
      const lotes = mallas.get(dueno) ?? { conSombra: [], sinSombra: [] };
      mallas.set(dueno, lotes);
      const aGrupo = new Matrix4().copy(dueno.matrixWorld).invert();
      lotes[o.castShadow ? 'conSombra' : 'sinSombra'].push(hornear(o, material, aGrupo));
      ocultas.push(o);
    });
    const material = new MeshLambertMaterial({ vertexColors: true });
    const fundidas = [...mallas].flatMap(([dueno, lotes]) =>
      [lotes.conSombra, lotes.sinSombra].flatMap((geos) => {
        const union = geos.length ? mergeGeometries(geos) : null;
        geos.forEach((g) => g.dispose());
        if (!union) return [];
        const m = new Mesh(union, material);
        m.castShadow = geos === lotes.conSombra;
        m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        dueno.add(m);
        return [m];
      }),
    );
    if (fundidas.length) for (const o of ocultas) o.visible = false;
    return () => {
      for (const o of ocultas) o.visible = true;
      for (const m of fundidas) {
        m.removeFromParent();
        m.geometry.dispose();
      }
      material.dispose();
    };
  }, [seRompe]);
  return <group ref={grupo}>{children}</group>;
}
