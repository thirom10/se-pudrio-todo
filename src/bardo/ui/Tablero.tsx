/** Lo que se lee mientras se pelea: la vida de todos, la mía con la barra de furia, el reloj y la crónica. */
import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { controlDe } from '../../local/estado';
import type { Lado } from '../../local/controles';
import { useVista } from '../../local/vista';
import { nombresDe as botonesDe } from '../../ui/mandos';
import { useBardo } from '../estado';
import type { VistaDePelea } from '../estado';
import { etiquetas } from '../escena/etiquetas';
import { crearLector } from '../escena/visto';
import { aMano, puedePedir } from '../motor/cosas';
import { enRojo } from '../motor/golpes';
import { cuantosViven, vive } from '../motor/sentidos';
import { ROJO } from '../motor/constantes';
import type { Pelea, Peleador } from '../motor/tipos';
import { alertaDe, cartelDe, cronicaDe, puestoDe, relojDe } from './avisos';

/** Lee algo de la pelea; solo vuelve a dibujar si cambió. */
function useDe<T extends string | number | boolean | null>(leer: (s: Pelea) => T, si: T): T {
  return useBardo((s) => (s.pelea ? leer(s.pelea) : si));
}
const useDeUno = <T extends string | number | boolean | null>(
  i: number,
  leer: (p: Peleador) => T,
  si: T,
): T => useDe((s) => (s.peleadores[i] ? leer(s.peleadores[i]) : si), si);

/** Algo de lo que ve el de esta parte de la pantalla. */
function useMia(que: keyof VistaDePelea): number {
  const vista = useVista();
  return useBardo((s) => (s.vistas[vista] ?? s.vistas[0]!)[que]);
}

/** De a 1%: alcanza para verla bajar y no se dibuja en cada golpe de otro. */
const vidaDe = (p: Peleador): number =>
  p.f.health <= 0 ? 0 : Math.max(1, Math.round((p.f.health / p.f.maxHealth) * 100));

/** Hasta dónde se repone si lo dejan en paz: lo que se ve detrás de la vida. */
const techoDe = (p: Peleador): number =>
  vive(p) ? Math.max(vidaDe(p), Math.round((p.techo / p.f.maxHealth) * 100)) : 0;

const useAcento = (i: number): CSSProperties =>
  ({ '--acento': useBardo((s) => s.fichas[i]?.colores.acento) ?? '#ffc83a' }) as CSSProperties;

export function Tablero() {
  const yo = useMia('yo');
  const mirando = useMia('mirando');
  const cantidad = useBardo((s) => s.puestos.length);
  return (
    <div className="bardo">
      <Etiquetas cantidad={cantidad} />
      <ol className="bardo-todos" aria-label="Cómo viene cada uno">
        {Array.from({ length: cantidad }, (_, i) => (
          <Renglon key={i} i={i} />
        ))}
      </ol>
      <Reloj />
      <Cronica />
      <Mio i={mirando} mio={mirando === yo} />
      <Rival i={mirando} />
      <Cartel />
      <Alerta />
    </div>
  );
}

function Etiquetas({ cantidad }: { cantidad: number }) {
  return (
    <div className="bardo-etiquetas" aria-hidden="true">
      {Array.from({ length: cantidad }, (_, i) => (
        <Etiqueta key={i} i={i} />
      ))}
    </div>
  );
}

/** El nombre y la vida arriba de la cabeza; la escena la corre de lugar en cada cuadro. */
function Etiqueta({ i }: { i: number }) {
  const vista = useVista();
  const nombre = useBardo((s) => s.nombres[i]);
  const mio = useMia('mirando') === i;
  const vida = useDeUno(i, vidaDe, 0);
  const rojo = useDeUno(i, enRojo, false);
  return (
    <div
      className={`bardo-etiqueta ${mio ? 'yo' : ''} ${rojo ? 'rojo' : ''}`}
      style={useAcento(i)}
      ref={(e) => {
        etiquetas[vista]![i] = e;
      }}
    >
      <span>{nombre}</span>
      <i>
        <b style={{ width: `${vida}%` }} />
      </i>
    </div>
  );
}

function Renglon({ i }: { i: number }) {
  const nombre = useBardo((s) => s.nombres[i]);
  const cpu = useBardo((s) => s.puestos[i]?.lugar === null);
  const mio = useMia('yo') === i;
  const vida = useDeUno(i, vidaDe, 0);
  const puesto = useDeUno(i, (p) => p.puesto, null);
  const bajados = useDeUno(i, (p) => p.bajados, 0);
  const furia = useDeUno(i, (p) => p.furia > 0, false);
  const rojo = useDeUno(i, enRojo, false);
  const clases = [mio && 'yo', rojo && 'rojo', vida === 0 && 'afuera', furia && 'furia']
    .filter(Boolean)
    .join(' ');
  return (
    <li className={clases} style={useAcento(i)}>
      <span className="bardo-nombre">
        {nombre}
        {cpu && <small> CPU</small>}
      </span>
      <span className="bardo-bajados" aria-label={`Bajó a ${bajados}`}>
        {vida === 0 && puesto ? puestoDe(puesto) : '✕'.repeat(bajados)}
      </span>
      <i className="bardo-vidita">
        <b style={{ width: `${vida}%` }} />
      </i>
    </li>
  );
}

function Reloj() {
  const reloj = useDe(relojDe, '');
  const quedan = useDe(cuantosViven, 0);
  const apura = useDe(
    (s) => s.fase === 'pelea' && s.limite > 0 && s.limite - s.faseTicks < 60 * 20,
    false,
  );
  return (
    <div className={`bardo-reloj ${apura ? 'apura' : ''}`}>
      <b>{reloj}</b>
      <small>{quedan === 1 ? 'Queda uno' : `Quedan ${quedan}`}</small>
    </div>
  );
}

const TECLA: Readonly<Record<Lado, Botones & { cambia: string; furia: string }>> = {
  entero: { agarrar: 'H', fuerte: 'K', pina: 'J', cambia: 'Q', furia: 'K + I' },
  izquierda: { agarrar: 'H', fuerte: 'G', pina: 'F', cambia: 'Q', furia: 'G + T' },
  derecha: { agarrar: 'O', fuerte: 'K', pina: 'J', cambia: 'Y', furia: 'K + I' },
};

/** Mi vida y mi barra, grandes, abajo. Ya caído, las del que estoy mirando. */
function Mio({ i, mio }: { i: number; mio: boolean }) {
  const nombre = useBardo((s) => s.nombres[i]);
  const vida = useDeUno(i, vidaDe, 0);
  const techo = useDeUno(i, techoDe, 0);
  const barra = useDeUno(i, (p) => Math.round(p.f.meter * 50) * 2, 0);
  const furia = useDeUno(i, (p) => Math.ceil(p.furia / 60), 0);
  const ayuda = useDe((s) => (mio ? ayudaDe(s, i) : null), null);
  const { mando, lado } = controlDe(
    useVista(),
    useBardo((s) => s.vistas.length),
  );
  const n = botonesDe(mando);
  const tecla = TECLA[lado ?? 'entero'];
  const llena = barra >= 100;
  return (
    <div className={`bardo-mio ${furia ? 'furia' : ''}`} style={useAcento(i)}>
      <strong>
        {mio ? nombre : `Mirando a ${nombre}`}
        {!mio && (
          <small>
            {' '}
            <kbd>{mando ? n.tag : tecla.cambia}</kbd> cambia
          </small>
        )}
      </strong>
      <div
        className={`bardo-vida ${vida <= ROJO * 100 ? 'critica' : ''}`}
        role="meter"
        aria-label="Vida"
        aria-valuenow={vida}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <i className="techo" style={{ width: `${techo}%` }} />
        <i className="rastro" style={{ width: `${vida}%` }} />
        <i style={{ width: `${vida}%` }} />
        <b className="bardo-raya" style={{ left: `${ROJO * 100}%` }} />
      </div>
      <div className={`bardo-furia ${llena ? 'llena' : ''}`}>
        <i style={{ width: `${furia ? (furia / 8) * 100 : barra}%` }} />
        <span>
          {furia
            ? '¡Se pudrió!'
            : llena && mio
              ? `${mando ? n.xray : tecla.furia}: ¡que se pudra!`
              : ''}
        </span>
      </div>
      {ayuda && (
        <p className="bardo-ayuda">
          {TEXTO_DE_AYUDA[ayuda as Ayuda](
            mando ? { agarrar: n.grab, fuerte: n.punchHeavy, pina: n.punchLight } : tecla,
          )}
        </p>
      )}
    </div>
  );
}

type Ayuda = 'tiene' | 'preso' | 'cargado' | 'levanta' | 'pide';
interface Botones {
  agarrar: string;
  fuerte: string;
  pina: string;
}
const TEXTO_DE_AYUDA: Readonly<Record<Ayuda, (b: Botones) => string>> = {
  tiene: (b) => `${b.agarrar} y para dónde: lo tirás · ${b.fuerte}: al piso · ${b.pina}: rodillazo`,
  preso: (b) => `${b.agarrar} enseguida, o apretá de todo, para zafar`,
  cargado: (b) => `${b.pina} o ${b.fuerte}: pegás con eso · ${b.agarrar}: lo tirás`,
  levanta: (b) => `${b.agarrar}: lo levantás`,
  pide: (b) => `${b.agarrar}: la gente te alcanza algo`,
};
function ayudaDe(s: Pelea, i: number): Ayuda | null {
  const p = s.peleadores[i];
  if (!p || !vive(p) || s.fase !== 'pelea') return null;
  if (p.preso !== null) return 'preso';
  if (p.agarre) return 'tiene';
  if (p.f.heldProp) return 'cargado';
  if (aMano(s, p.f)) return 'levanta';
  return puedePedir(s, p.f) ? 'pide' : null;
}

/** Al que le apunto. */
function Rival({ i }: { i: number }) {
  const blanco = useDeUno(i, (p) => (vive(p) ? p.blanco : null), null);
  const fijo = useDeUno(i, (p) => p.fijo, false);
  const nombre = useBardo((s) => (blanco === null ? '' : s.nombres[blanco]));
  const vida = useDeUno(blanco ?? -1, vidaDe, 0);
  const rojo = useDeUno(blanco ?? -1, enRojo, false);
  const estilo = useAcento(blanco ?? 0);
  if (blanco === null || vida === 0) return null;
  return (
    <div className={`bardo-rival ${rojo ? 'rojo' : ''}`} style={estilo}>
      <small>{rojo ? '¡Rematalo con un fuerte!' : fijo ? 'Lo elegiste' : 'Apuntás a'}</small>
      <strong>{nombre}</strong>
      <i className="bardo-vidita">
        <b style={{ width: `${vida}%` }} />
      </i>
    </div>
  );
}

const RENGLONES = 4;
/** Cuánto queda cada renglón (ms). */
const DURA = 5000;

function Cronica() {
  const [lineas, setLineas] = useState<{ id: number; texto: string }[]>([]);
  const leer = useMemo(() => crearLector(), []);
  useEffect(() => {
    let n = 0;
    const relojes = new Set<ReturnType<typeof setTimeout>>();
    /** Contra qué se dio cada uno en este rato: si cae, se cuenta. */
    const contra = new Map<number, { que: string; tick: number }>();
    const soltar = useBardo.subscribe(({ pelea, nombres }) => {
      if (!pelea) return;
      leer((s) => {
        if (s.tipo === 'choque' && s.a !== undefined && s.que)
          contra.set(s.a, { que: s.que, tick: pelea.tick });
        const golpe = s.a === undefined ? undefined : contra.get(s.a);
        const recien = golpe && pelea.tick - golpe.tick < 12 ? golpe.que : undefined;
        const texto = cronicaDe(s, nombres, pelea.tick, recien);
        if (!texto) return;
        const id = ++n;
        setLineas((l) => [...l, { id, texto }].slice(-RENGLONES));
        const reloj = setTimeout(() => {
          relojes.delete(reloj);
          setLineas((l) => l.filter((x) => x.id !== id));
        }, DURA);
        relojes.add(reloj);
      });
    });
    return () => {
      soltar();
      for (const r of relojes) clearTimeout(r);
    };
  }, [leer]);
  return (
    <ul className="bardo-cronica" aria-live="polite">
      {lineas.map((l) => (
        <li key={l.id}>{l.texto}</li>
      ))}
    </ul>
  );
}

function Cartel() {
  const yo = useMia('yo');
  const texto = useBardo((s) => (s.pelea ? cartelDe(s.pelea, yo, s.nombres, s.escenario) : null));
  // Esperando a que carguen todos, la cuenta no arrancó.
  const quieta = useBardo((s) => !!s.enLinea?.quieta);
  const puesto = useDeUno(yo, (p) => p.puesto, null);
  const recien = useDeUno(yo, (p) => p.f.state === 'ko' && p.f.stateTicks < 150, false);
  if (quieta) return null;
  const cae = recien && puesto !== null && puesto > 1 ? `Quedaste ${puestoDe(puesto)}` : null;
  const que = texto ?? cae;
  return que ? (
    <div className="cartel bardo-cartel" key={que}>
      {que}
    </div>
  ) : null;
}

/** Las que piden hacer algo ya. */
const URGE = /^¡(Te|Correte)|^En rojo/;

function Alerta() {
  const yo = useMia('yo');
  const texto = useBardo((s) => (s.pelea ? alertaDe(s.pelea, yo, s.nombres) : null));
  return texto ? (
    <div className={`bardo-alerta ${URGE.test(texto) ? 'preso' : ''}`}>{texto}</div>
  ) : null;
}
