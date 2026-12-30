/**
 * La cámara: atrás y arriba del kart, un poco tarde en las curvas y más abierta con el turbo. En la
 * largada baja desde el arco, y cuando se llega da vueltas alrededor.
 */
import { useRef } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import { fovPara } from '../../local/division';
import { useCamaraDe } from '../../local/porVista';
import { miKart, useCarreras } from '../estado';
import { vueltaCorta } from '../motor/azar';
import { TICKS_LARGADA, VEL_MAX } from '../motor/constantes';
import { finDe } from '../motor/kart';
import { alturaEn } from '../motor/pista';
import { entre } from './entre';

const ATRAS = 5.1;
const ALTO = 2.35;
const FOV = 66;

export function CamaraDeCarrera({ vista = 0 }: { vista?: number }) {
  const rumbo = useRef<number | null>(null);
  const alto = useRef(0);
  const temblor = useRef(0);
  const visto = useRef(0);
  const mira = useRef(new Vector3());
  const destino = useRef(new Vector3());

  useCamaraDe(vista, ({ camera, size, clock }, delta) => {
    const { carrera: c, alfa, sucesos, pausado, enLinea } = useCarreras.getState();
    const k = miKart(c, vista);
    if (!c || !k) return;
    const dt = pausado ? 0 : Math.min(delta, 0.1);
    const p = entre(k, alfa, enLinea?.linea.corrimientos[k.n]);
    // En el derrape mira un poco hacia adentro, que es a donde se va.
    const quiere = p.rumbo + k.desvio * 0.35;
    if (rumbo.current === null) {
      rumbo.current = quiere;
      alto.current = p.y;
    }
    rumbo.current += vueltaCorta(quiere - rumbo.current) * (1 - Math.exp(-dt * 7.5));
    // En los saltos sube con retraso: se nota más el vuelo.
    alto.current += (p.y - alto.current) * (1 - Math.exp(-dt * (k.enPiso ? 11 : 5)));

    for (const { id, s } of sucesos) {
      if (id <= visto.current) continue;
      visto.current = id;
      if (!('kart' in s) || s.kart !== k.n) continue;
      if (s.tipo === 'golpe') temblor.current = 0.5;
      if (s.tipo === 'pared') temblor.current = Math.max(temblor.current, s.fuerza * 0.35);
      if (s.tipo === 'aterriza' && s.aire > 24) temblor.current = Math.max(temblor.current, 0.16);
    }

    const fin = finDe(k);
    const rapidez = Math.max(0, k.vel) / VEL_MAX;
    let a = rumbo.current;
    let lejos = ATRAS + rapidez * 0.5 + (k.turbo > 0 ? 0.5 : 0);
    let sube = ALTO;
    if (c.fase === 'largada') {
      // Baja girando desde arriba del kart hasta su lugar.
      const q = Math.min(1, c.tick / (TICKS_LARGADA * 0.62));
      const falta = (1 - q) ** 2;
      a += falta * 2.6;
      lejos += falta * 4.5;
      sube += falta * 3;
    } else if (fin !== null) {
      const t = (c.tick - fin) / 60;
      a += Math.min(Math.PI, t * 1.4) + Math.max(0, t - Math.PI / 1.4) * 0.25;
      lejos = ATRAS + 0.6;
      sube = 1.9;
    }
    destino.current.set(p.x - Math.sin(a) * lejos, alto.current + sube, p.z - Math.cos(a) * lejos);
    // Nunca abajo del piso: al bajar una loma, lo de atrás queda más alto.
    const piso = alturaEn(c.pista, k.s - lejos, k.d);
    destino.current.y = Math.max(destino.current.y, piso + 1.1);
    camera.position.copy(destino.current);
    const adelante = fin !== null || c.fase === 'largada' ? 0.6 : 3.4;
    mira.current.set(
      p.x + Math.sin(rumbo.current) * adelante,
      alto.current + 1.05,
      p.z + Math.cos(rumbo.current) * adelante,
    );
    if (temblor.current > 0.004) {
      const t = clock.elapsedTime;
      camera.position.x += Math.sin(t * 91) * temblor.current * 0.3;
      camera.position.y += Math.sin(t * 113 + 1) * temblor.current * 0.3;
      temblor.current *= Math.exp(-dt * 7);
    }
    camera.lookAt(mira.current);
    if (camera instanceof PerspectiveCamera) {
      const quieta = fovPara(size.width / Math.max(1, size.height), FOV);
      const fov = quieta + rapidez * 5 + (k.turbo > 0 ? 5 + k.nivel * 4 : 0);
      const nuevo = camera.fov + (fov - camera.fov) * (1 - Math.exp(-dt * 5));
      if (Math.abs(nuevo - camera.fov) > 0.005) {
        camera.fov = nuevo;
        camera.updateProjectionMatrix();
      }
    }
  });
  return null;
}
