/** Todo lo que se ve en un todos contra todos. */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { Extras3d } from '../../stages/comun/Extras3d';
import { Fondo, Frente } from '../../stages/Decorado';
import type { FichaEscenario } from '../../stages/fichaEscenario';
import { ALTO_AFUERA, ALTO_CONTRA_EL_BORDE, ALTO_RECORTE, Recorte } from '../../scenes/Recorte';
import type { Corte } from '../../scenes/Recorte';
import { Rompibles } from '../../scenes/Rompibles';
import { Sacudido } from '../../scenes/Sacudido';
import { pisoEn } from '../../scenes/marco';
import type { Ficha } from '../../characters/ficha';
import { usePorVista } from '../../local/porVista';
import { useBardo } from '../estado';
import { seFue } from '../motor/pelea';
import { vive } from '../motor/sentidos';
import { CamaraDePelea } from './CamaraDePelea';
import { CosasTirables } from './CosasTirables';
import { Efectos } from './Efectos';
import { CartelesDeOficina, Gente } from './Gente';
import { Marcas } from './Marcas';
import { Peligros } from './Peligros';
import { PeleadorEnEscena } from './PeleadorEnEscena';
import { etiquetas } from './etiquetas';
import { anotarSuceso, crearLector, pisoDeBardo, suavizar } from './visto';
import type { Visto } from './visto';

export function EscenaDeBardo({ escenario }: { escenario: FichaEscenario }) {
  const numero = useBardo((s) => s.numero);
  return (
    <>
      {/* En la revancha sigue armado: los muebles se levantan solos. */}
      <Lugar key={escenario.id} escenario={escenario} />
      <Pelea key={numero} escenario={escenario} />
    </>
  );
}

/** El escenario de la pelea 3D, con lo de adelante cortado para que se vea. */
function Lugar({ escenario }: { escenario: FichaEscenario }) {
  /** Uno por cada parte de la pantalla. */
  const bordes = useRef<number[]>([]);
  const cortado = useRef<Corte | null>(null);
  const corte = (vista: number): Corte | null => {
    const { pelea, vistas } = useBardo.getState();
    const yo = pelea?.peleadores[vistas[vista]?.mirando ?? 0]?.f;
    if (!pelea || !yo) return (cortado.current = null);
    const cerca = Math.max(0, Math.min(1, (2.6 - (pelea.arena.zMax - yo.z)) / 1.4));
    const antes = bordes.current[vista] ?? 0;
    const borde = antes + (cerca - antes) * 0.1;
    bordes.current[vista] = borde;
    const alto = ALTO_RECORTE + (ALTO_CONTRA_EL_BORDE - ALTO_RECORTE) * borde;
    return (cortado.current = {
      x: yo.x,
      // Un poquito de aire adelante, salvo que ya esté contra el borde.
      z: yo.z + 0.35 * (1 - borde),
      nx: 0,
      nz: 1,
      alto: pisoEn(escenario, yo.x, yo.z) + alto,
    });
  };
  // Se dibuja después de `corte`, así que lee el del mismo cuadro.
  const corteDeAfuera = (): Corte | null =>
    cortado.current && { ...cortado.current, alto: ALTO_AFUERA };
  return (
    <>
      <Sacudido>
        <Rompibles ficha={escenario} leer={pisoDeBardo}>
          <Recorte cual={corte}>
            <Fondo ficha={escenario} escritoriosEnPie={false} produccionCaida />
            <Extras3d ficha={escenario} />
          </Recorte>
          <Recorte cual={corteDeAfuera}>
            <Frente id={escenario.id} />
          </Recorte>
        </Rompibles>
        {escenario.id === 'oficina' && <CartelesDeOficina />}
      </Sacudido>
      <Gente escenario={escenario} />
    </>
  );
}

function Pelea({ escenario }: { escenario: FichaEscenario }) {
  const fichas = useBardo((s) => s.fichas);
  const cuantas = useBardo((s) => s.vistas.length);
  const vistos = useMemo<Visto[]>(() => [], []);
  const leer = useMemo(() => crearLector(), []);
  // Antes que todo lo demás: los que siguen leen dónde quedó cada uno.
  useFrame((_, dt) => {
    const { pelea, enLinea } = useBardo.getState();
    if (!pelea) return;
    suavizar(vistos, pelea, escenario, enLinea?.linea.corrimientos ?? null, Math.min(dt, 0.1));
    leer((s) => anotarSuceso(vistos, s));
  }, -1);
  return (
    <>
      {fichas.map((f: Ficha, i) => (
        <PeleadorEnEscena key={i} i={i} ficha={f} vistos={vistos} />
      ))}
      <CosasTirables escenario={escenario} vistos={vistos} />
      <Peligros escenario={escenario} />
      <Marcas vistos={vistos} />
      <Efectos escenario={escenario} vistos={vistos} />
      {Array.from({ length: cuantas }, (_, i) => (
        <CamaraDePelea key={i} vista={i} escenario={escenario} />
      ))}
      <Nombres vistos={vistos} />
    </>
  );
}

const punto = new Vector3();

/** Lleva cada nombre arriba de la cabeza del suyo. */
function Nombres({ vistos }: { vistos: readonly Visto[] }) {
  usePorVista(({ vista, camera, size }) => {
    const { pelea } = useBardo.getState();
    vistos.forEach((v, i) => {
      const e = etiquetas[vista]?.[i];
      const p = pelea?.peleadores[i];
      if (!e || !p) return;
      const enPiso = p.f.state === 'knockdown' || p.f.state === 'ko' || p.f.state === 'getup';
      punto.set(v.x, v.y + v.piso + (enPiso ? 0.85 : 2.2), v.z).project(camera);
      const seVe = !seFue(p) && punto.z < 1 && Math.abs(punto.x) < 1.05 && Math.abs(punto.y) < 1.05;
      e.style.visibility = seVe ? 'visible' : 'hidden';
      e.style.opacity = vive(p) ? '1' : '0.4';
      if (seVe)
        e.style.transform = `translate(${(((punto.x + 1) / 2) * size.width).toFixed(1)}px, ${(((1 - punto.y) / 2) * size.height).toFixed(1)}px) translate(-50%, -100%)`;
    });
  });
  return null;
}
