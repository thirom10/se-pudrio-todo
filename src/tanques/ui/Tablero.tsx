/** Lo que se lee mientras se juega: el radar, las rondas de cada uno, el poder que uno lleva y la crónica. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { mandosConectados, nombresDe as botonesDe } from '../../ui/mandos';
import { colorDe, crearLector, useTanques } from '../estado';
import { mirada } from '../mirada';
import { dondeSeVe, etiquetas } from '../escena/visto';
import { MAX_BALAS } from '../motor/constantes';
import { cuantosViven } from '../motor/partida';
import { PODERES } from '../motor/poderes';
import { loQueViene } from '../motor/radar';
import type { Partida, Tanque } from '../motor/tipos';
import { bajadaDe, cartelDe, cronicaDe } from './avisos';
import { dibujarRadar, lugarDe } from './radar';
import type { Vista } from './radar';

/** Lee algo de la partida; solo vuelve a dibujar si cambió. */
function useDe<T extends string | number | boolean | null>(leer: (s: Partida) => T, si: T): T {
  return useTanques((s) => (s.partida ? leer(s.partida) : si));
}
const useDeUno = <T extends string | number | boolean | null>(
  i: number,
  leer: (t: Tanque) => T,
  si: T,
): T => useDe((s) => (s.tanques[i] ? leer(s.tanques[i]) : si), si);

const pintado = (i: number) => ({ '--acento': colorDe(i) }) as CSSProperties;

export function Tablero() {
  const cantidad = useTanques((s) => s.puestos.length);
  const mirando = useTanques((s) => s.mirando);
  return (
    <div className="tanques">
      <div className="tanques-etiquetas" aria-hidden="true">
        {Array.from({ length: cantidad }, (_, i) => (
          <Etiqueta key={i} i={i} />
        ))}
      </div>
      <Peligros />
      <Puntos cantidad={cantidad} />
      <Radar />
      <Cronica />
      <Mio i={mirando} />
      <Cartel />
      <PedirMouse />
      <MapaEntero />
    </div>
  );
}

function Etiqueta({ i }: { i: number }) {
  const nombre = useTanques((s) => s.nombres[i]);
  return (
    <span
      className="tanques-etiqueta"
      style={pintado(i)}
      ref={(e) => {
        etiquetas[i] = e;
      }}
    >
      {nombre}
    </span>
  );
}

function Puntos({ cantidad }: { cantidad: number }) {
  const meta = useDe((s) => s.meta, 0);
  const quedan = useDe(cuantosViven, 0);
  return (
    <div className="tanques-puntos">
      <small>
        A {meta} rondas · {quedan === 1 ? 'queda uno' : `quedan ${quedan}`}
      </small>
      <ol aria-label="Rondas ganadas">
        {Array.from({ length: cantidad }, (_, i) => (
          <Renglon key={i} i={i} />
        ))}
      </ol>
    </div>
  );
}

function Renglon({ i }: { i: number }) {
  const nombre = useTanques((s) => s.nombres[i]);
  const cpu = useTanques((s) => s.puestos[i]?.lugar === null);
  const mio = useTanques((s) => s.yo === i);
  const ganadas = useDeUno(i, (t) => t.ganadas, 0);
  const vive = useDeUno(i, (t) => t.vive, true);
  return (
    <li className={[mio && 'yo', !vive && 'afuera'].filter(Boolean).join(' ')} style={pintado(i)}>
      <span>
        {nombre}
        {cpu && <small> CPU</small>}
      </span>
      <b>{ganadas}</b>
    </li>
  );
}

const LADO = 260;

/** Vuelve a dibujar un canvas en cada cuadro de la partida. */
function useLienzo(dibujar: (g: CanvasRenderingContext2D, s: Partida) => void) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const como = useRef(dibujar);
  useEffect(() => {
    como.current = dibujar;
  });
  useEffect(() => {
    let visto = -1;
    return useTanques.subscribe(({ partida, cuadro }) => {
      // Con uno de cada dos cuadros se ve igual.
      if (!partida || cuadro === visto || cuadro % 2) return;
      visto = cuadro;
      const g = lienzo.current?.getContext('2d');
      if (g) como.current(g, partida);
    });
  }, []);
  return lienzo;
}

function vistaDe(s: Partida, quien: number, entero: boolean): Vista {
  const { x, z, rumbo: casco, torreta } = dondeSeVe(s.tanques[quien]!);
  return { quien, x, z, rumbo: mirada.camara, casco, torreta, entero };
}

function Radar() {
  const mirando = useTanques((s) => s.mirando);
  const lugar = useDe((s) => lugarDe(s.lab, s.tanques[mirando]!.x, s.tanques[mirando]!.z), '');
  const lienzo = useLienzo((g, s) => {
    const { mirando: quien } = useTanques.getState();
    dibujarRadar(g, s, vistaDe(s, quien, false), LADO);
  });
  return (
    <div className="tanques-radar">
      <canvas ref={lienzo} width={LADO} height={LADO} role="img" aria-label="Radar" />
      <small>{lugar}</small>
    </div>
  );
}

const LADO_MAPA = 620;
function MapaEntero() {
  const abierto = useTanques((s) => s.mapa);
  return abierto ? <Mapa /> : null;
}
function Mapa() {
  const lienzo = useLienzo((g, s) => {
    const { mirando: quien } = useTanques.getState();
    dibujarRadar(g, s, vistaDe(s, quien, true), LADO_MAPA);
  });
  return (
    <canvas
      ref={lienzo}
      className="tanques-mapa"
      width={LADO_MAPA}
      height={LADO_MAPA}
      role="img"
      aria-label="El laberinto entero"
    />
  );
}

const LADO_PELIGRO = 420;
/** Flechas rojas alrededor del medio: por dónde viene algo que te va a pegar, aunque no lo estés mirando. */
function Peligros() {
  const lienzo = useLienzo((g, s) => {
    g.clearRect(0, 0, LADO_PELIGRO, LADO_PELIGRO);
    const { yo, mirando, atras } = useTanques.getState();
    const t = s.tanques[yo]!;
    if (!t.vive || mirando !== yo) return;
    const medio = LADO_PELIGRO / 2;
    for (const p of loQueViene(s, t).slice(0, 4)) {
      const de = Math.atan2(p.x - t.x, p.z - t.z) - mirada.camara - (atras ? Math.PI : 0);
      g.save();
      g.translate(medio, medio);
      g.rotate(-de);
      g.globalAlpha = Math.max(0.35, 1 - p.falta);
      g.fillStyle = '#ff3b2e';
      g.beginPath();
      g.moveTo(0, -medio + 6);
      g.lineTo(26, -medio + 44);
      g.lineTo(0, -medio + 34);
      g.lineTo(-26, -medio + 44);
      g.closePath();
      g.fill();
      g.restore();
    }
  });
  return (
    <canvas
      ref={lienzo}
      className="tanques-peligros"
      width={LADO_PELIGRO}
      height={LADO_PELIGRO}
      aria-hidden="true"
    />
  );
}

/** El poder que llevo o las balas que me quedan. Ya sin tanque, a quién miro. */
function Mio({ i }: { i: number }) {
  const yo = useTanques((s) => s.yo);
  const online = useTanques((s) => s.enLinea !== null);
  const nombre = useTanques((s) => s.nombres[i]);
  const vivo = useDeUno(yo, (t) => t.vive, true);
  const poder = useDeUno(i, (t) => t.poder, null);
  const usos = useDeUno(i, (t) => t.usos, 0);
  const queda = useDeUno(i, (t) => Math.ceil(t.queda / 60), 0);
  const granada = useDeUno(i, (t) => t.granada !== null, false);
  const balas = useDe(
    (s) => MAX_BALAS - s.tiros.filter((b) => b.duenio === i && b.tipo === 'bala').length,
    MAX_BALAS,
  );
  const mandos = mandosConectados();
  const n = botonesDe(mandos[0]);
  const capturado = useTanques((s) => s.capturado);
  const boton = mandos.length ? n.kickLight : capturado ? 'Clic' : 'Espacio';
  if (!vivo)
    return (
      <div className="tanques-mio" style={pintado(i)}>
        <strong>{i === yo ? 'Te bajaron' : `Mirando a ${nombre}`}</strong>
        <p>
          <kbd>{mandos.length ? n.tag : 'Q'}</kbd> mirar a otro
          {!online && i !== yo && (
            <>
              {' · '}
              <kbd>{boton}</kbd> apurar la ronda
            </>
          )}
        </p>
      </div>
    );
  if (granada)
    return (
      <div
        className="tanques-mio poder"
        style={{ '--acento': PODERES.granada.color } as CSSProperties}
      >
        <strong>Granada en el aire</strong>
        <p>
          <kbd>{boton}</kbd> ¡ahora!
        </p>
      </div>
    );
  if (poder)
    return (
      <div
        className="tanques-mio poder"
        style={{ '--acento': PODERES[poder].color } as CSSProperties}
      >
        <strong>
          {PODERES[poder].nombre}
          {usos > 1 && <i> × {usos}</i>}
        </strong>
        <p>
          {PODERES[poder].ayuda} · {queda} s
        </p>
      </div>
    );
  return (
    <div className="tanques-mio" style={pintado(i)}>
      <div className="tanques-balas" role="meter" aria-label="Balas" aria-valuenow={balas}>
        {Array.from({ length: MAX_BALAS }, (_, k) => (
          <i key={k} className={k < balas ? 'lista' : ''} />
        ))}
      </div>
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
    const soltar = useTanques.subscribe(({ partida, nombres }) => {
      if (!partida) return;
      leer((s) => {
        const texto = cronicaDe(s, nombres, partida.tick);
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
    <ul className="tanques-cronica" aria-live="polite">
      {lineas.map((l) => (
        <li key={l.id}>{l.texto}</li>
      ))}
    </ul>
  );
}

/** El navegador da el mouse recién después de un clic. Con un joystick enchufado no hace falta. */
function PedirMouse() {
  const falta = useTanques((s) => !s.capturado && !s.pausado && !s.menu);
  if (!falta || mandosConectados().length) return null;
  return (
    <p className="tanques-pedir">
      <kbd>Clic</kbd> para apuntar con el mouse
    </p>
  );
}

function Cartel() {
  const texto = useTanques((s) => (s.partida ? cartelDe(s.partida, s.yo, s.nombres) : null));
  const abajo = useTanques((s) => (s.partida ? bajadaDe(s.partida, s.yo) : null));
  // Esperando a que carguen todos, la cuenta no arrancó.
  const quieta = useTanques((s) => !!s.enLinea?.quieta);
  if (quieta) return null;
  return (
    <>
      {texto && (
        <div className="cartel tanques-cartel" key={texto}>
          {texto}
        </div>
      )}
      {abajo && <div className="tanques-bajada">{abajo}</div>}
    </>
  );
}
