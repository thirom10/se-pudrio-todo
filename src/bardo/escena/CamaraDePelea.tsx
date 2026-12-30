/** Lleva la cámara a la toma de `encuadre.ts`, con el temblor de los golpes de cerca. */
import { useMemo, useRef } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import { pisoEn } from '../../scenes/marco';
import type { FichaEscenario } from '../../stages/fichaEscenario';
import { useCamaraDe } from '../../local/porVista';
import { useBardo } from '../estado';
import { distancia } from '../motor/sentidos';
import type { Suceso } from '../motor/tipos';
import { tomaDe } from './encuadre';
import { crearLector, pesoDe } from './visto';

/** Cuánto sacude cada cosa si le pasa al que uno mira; de lejos, menos. */
const SACUDE: Readonly<Partial<Record<Suceso['tipo'], number>>> = {
  golpe: 0.12,
  bloqueo: 0.05,
  guardia_rota: 0.3,
  rodillazo: 0.2,
  estampar: 0.5,
  choque: 0.5,
  atropello: 0.4,
  gente: 0.25,
  cosazo: 0.25,
  furia: 0.45,
  rompe: 0.35,
  eliminado: 0.6,
  contra: 0.35,
  cae: 0.35,
  cambia: 0.9,
};

export function CamaraDePelea({
  escenario,
  vista = 0,
}: {
  escenario: FichaEscenario;
  vista?: number;
}) {
  const leer = useMemo(() => crearLector(), []);
  const datos = useRef({
    primera: true,
    temblor: 0,
    empuje: 0,
    lejos: 0,
    alto: 0,
    mira: new Vector3(),
    va: new Vector3(),
  });
  useCamaraDe(vista, ({ camera, size }, dtReal) => {
    const { pelea, vistas } = useBardo.getState();
    const mirando = vistas[vista]?.mirando;
    if (!pelea || mirando === undefined) return;
    const d = datos.current;
    const dt = Math.min(dtReal, 0.1);
    const yo = pelea.peleadores[mirando]!;
    leer((s) => {
      // Los fuertes sacuden más.
      const fuerza = (SACUDE[s.tipo] ?? 0) + (s.tipo === 'golpe' ? (s.danio ?? 0) / 90 : 0);
      const donde =
        s.x !== undefined && s.z !== undefined
          ? { f: { x: s.x, z: s.z } }
          : pelea.peleadores[s.a ?? s.de];
      if (!fuerza || !donde) return;
      const mio =
        s.tipo === 'cambia' || ((s.de === mirando || s.a === mirando) && s.x === undefined);
      const cerca = mio ? 1 : Math.max(0, 0.7 - distancia(yo.f, donde.f) / 7);
      d.temblor = Math.max(d.temblor, fuerza * cerca);
      if (mio) d.empuje = Math.max(d.empuje, pesoDe(s) / 0.13);
    });
    const t = tomaDe(pelea, mirando, size.width / Math.max(1, size.height));
    const k = d.primera ? 1 : 1 - Math.exp(-dt * t.k);
    d.primera = false;
    const piso = pisoEn(escenario, t.x, t.z);
    d.mira.lerp(d.va.set(t.x, t.y + piso, t.z), k);
    // La posición sale de la mira, así las dos llegan juntas y el cuadro no se inclina.
    const zoom = k === 1 ? 1 : 1 - Math.exp(-dt * 2.4);
    d.lejos += (t.lejos - d.lejos) * zoom;
    d.alto += (t.alto - d.alto) * zoom;
    camera.position.set(d.mira.x, d.mira.y + d.alto, d.mira.z + d.lejos);
    // En los golpazos míos la cámara se tira un poquito encima.
    if (d.empuje > 0.01) {
      camera.position.lerp(d.mira, 0.055 * d.empuje);
      d.empuje *= Math.exp(-dt * 9);
    }
    if (d.temblor > 0.004) {
      camera.position.x += (Math.random() - 0.5) * d.temblor * 0.3;
      camera.position.y += (Math.random() - 0.5) * d.temblor * 0.3;
      d.temblor *= Math.exp(-dt * 8);
    }
    camera.lookAt(d.mira);
    if (camera instanceof PerspectiveCamera && Math.abs(camera.fov - 45) > 0.01) {
      camera.fov = 45;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}
