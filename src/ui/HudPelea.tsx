/** HUD de la pelea: vidas, rounds, reloj, barra de X-ray, combos, carteles y pantalla de X-ray. */
import { useEffect } from 'react';
import type { Ficha } from '../characters/ficha';
import { anunciar } from '../audio/blips';
import { evaluarGuion } from '../scenes/guion/evaluar';
import { tickGuionXray } from '../scenes/guion/xray';
import { etiquetaDe, teclasXray } from './controles';
import { NOMBRE_DIFICULTAD } from './flujo';
import {
  TICKS_CARTEL_XRAY,
  comboDe,
  porcentajeBarra,
  porcentajeVida,
  segundosRestantes,
  sinReloj,
} from './hud';
import type { EquiposDeFichas } from './fichas';
import { Banco, MiTurno } from './HudEquipos';
import { textoDeEvento } from './practica';
import { nombresDe } from './mandos';
import { useGameStore } from './store';
import { useEquipos } from '../online/useEquipos';
import { useAparato, useMandoDe, useMandos } from './useMandos';

/** Por equipos, quién está manejando al que pelea de ese lado; si no, nada. */
function useQuienPelea(jugador: 1 | 2): { nombre: string; soyYo: boolean } | null {
  const porEquipos = useGameStore((s) => s.flujo.modo === 'equipos');
  const activo = useGameStore((s) => s.partida?.match.teams?.[jugador - 1]?.active ?? 0);
  const puesto = useEquipos((s) => s.puestos?.[jugador - 1]?.[activo]);
  const yo = useEquipos((s) => s.yo);
  if (!porEquipos || !puesto) return null;
  const soyYo = puesto.numero === yo;
  return { nombre: soyYo ? 'VOS' : puesto.nombre.toUpperCase(), soyYo };
}

/** Cartel corto del último especial, llave, zafada u objetazo (se desvanece solo). */
function Destello({ p1, p2 }: { p1: Ficha; p2: Ficha }) {
  const eventos = useGameStore((s) => s.eventos);
  for (let i = eventos.length - 1; i >= 0; i--) {
    const e = eventos[i]!;
    const texto = textoDeEvento(e.ev, p1, p2);
    if (texto)
      return (
        <div key={e.id} className={`destello destello-${e.ev.player}`}>
          {texto}
        </div>
      );
  }
  return null;
}

function Lado({
  ficha,
  jugador,
  equipos,
}: {
  ficha: Ficha;
  jugador: 1 | 2;
  equipos: EquiposDeFichas | null;
}) {
  const partida = useGameStore((s) => s.partida);
  const flujo = useGameStore((s) => s.flujo);
  const quien = useQuienPelea(jugador);
  const etiqueta =
    quien?.nombre ?? etiquetaDe(flujo.modo, jugador, NOMBRE_DIFICULTAD[flujo.dificultad], flujo.yo);
  /** Online, las teclas del rival no se saben. */
  const ajeno = quien ? !quien.soyYo : flujo.modo === 'online' && jugador !== flujo.yo;
  const aparato = useAparato(flujo.modo, jugador);
  const boton = nombresDe(useMandoDe(flujo.modo, jugador)).xray;
  const mandos = useMandos((s) => s.lista.length);
  if (!partida) return null;
  const m = partida.match;
  const f = jugador === 1 ? m.p1 : m.p2;
  const vida = porcentajeVida(f);
  const barra = porcentajeBarra(f);
  const combo = comboDe(m, jugador);
  const victorias = m.roundWins[jugador - 1] ?? 0;
  return (
    <div className={`lado lado-${jugador}`}>
      <div className="nombre" style={{ color: ficha.colores.acento }}>
        {ficha.nombre} <span className="etiqueta">{etiqueta}</span>
        <span className="rounds" hidden={flujo.modo === 'practica'}>
          {Array.from({ length: m.roundsToWin }, (_, i) => (
            <span key={i} className={i < victorias ? 'ganado' : ''} />
          ))}
        </span>
      </div>
      <div className="vida">
        <div className="vida-rastro" style={{ width: `${vida}%` }} />
        <div
          className={`vida-relleno ${vida <= 25 ? 'critica' : ''}`}
          style={{ width: `${vida}%` }}
        />
      </div>
      <div className={`xray ${barra >= 100 ? 'llena' : ''}`}>
        <div className="xray-relleno" style={{ width: `${barra}%` }} />
        <span>
          {barra >= 100 && ajeno
            ? 'X-RAY LISTO'
            : barra >= 100
              ? `X-RAY LISTO (${teclasXray(flujo.modo, jugador, aparato, boton, mandos)})`
              : 'X-RAY'}
        </span>
      </div>
      {combo > 1 && (
        <div key={combo} className="combo">
          <b>{combo}</b> GOLPES
        </div>
      )}
      {equipos && <Banco jugador={jugador} equipos={equipos} />}
    </div>
  );
}

/** S1: el locutor anuncia el X-ray cuando arranca. */
function AnuncioXray() {
  const eventos = useGameStore((s) => s.eventos);
  const ultimo = [...eventos].reverse().find((e) => e.ev.type === 'xray_start');
  const id = ultimo?.id ?? 0;
  useEffect(() => {
    if (id) anunciar('X ray');
  }, [id]);
  return null;
}

/** Si el X-ray terminó fundido a negro, la pelea vuelve aclarándose. */
function VueltaDelXray({ p1, p2 }: { p1: Ficha; p2: Ficha }) {
  const eventos = useGameStore((s) => s.eventos);
  const fin = [...eventos]
    .reverse()
    .find((e) => e.ev.type === 'xray_end' || (e.ev.type === 'tag' && e.ev.quality === 'tag'));
  const guion = (fin?.ev.player === 1 ? p1 : p2).xray.guion;
  // Con un relevo después, el del X-ray ya no es el que está.
  if (fin?.ev.type !== 'xray_end' || !guion?.pasos.some((p) => p.efectos?.includes('fundido')))
    return null;
  return <div key={fin.id} className="fundido vuelve" />;
}

export function Hud({
  p1,
  p2,
  equipos = null,
}: {
  p1: Ficha;
  p2: Ficha;
  equipos?: EquiposDeFichas | null;
}) {
  const partida = useGameStore((s) => s.partida);
  const practica = useGameStore((s) => s.flujo.modo === 'practica');
  if (!partida) return null;
  const m = partida.match;
  const cin = m.cinematic;
  const atacante = cin ? (cin.attacker === 1 ? p1 : p2) : null;
  const guion = atacante?.xray.guion;
  const efectos = cin && guion ? evaluarGuion(guion, tickGuionXray(cin)).efectos : [];
  const flash = efectos.find((e) => e.tipo === 'flash');
  const fundido = efectos.find((e) => e.tipo === 'fundido');
  return (
    <div className="hud">
      <div className="barra-superior">
        <Lado ficha={p1} jugador={1} equipos={equipos} />
        {practica ? (
          <div className="reloj practica">
            ∞<small>PRÁCTICA</small>
          </div>
        ) : (
          // S1: durante el X-ray el reloj del round queda congelado (y se ve).
          <div className={`reloj ${cin ? 'congelado' : ''}`}>
            {sinReloj(m) ? <span aria-label="Sin límite de tiempo">∞</span> : segundosRestantes(m)}
          </div>
        )}
        <Lado ficha={p2} jugador={2} equipos={equipos} />
      </div>
      {equipos && <MiTurno />}
      {partida.cartel && (
        <div key={partida.cartel} className="cartel">
          {partida.cartel}
        </div>
      )}
      <Destello p1={p1} p2={p2} />
      <AnuncioXray />
      <VueltaDelXray p1={p1} p2={p2} />
      {cin && atacante && guion && (
        <div className="xray-cine">
          <div className="cine cine-arriba" />
          <div className="cine cine-abajo" />
          {cin.tick < TICKS_CARTEL_XRAY && (
            <div className="rayos-cartel">
              <div className="rayos-titulo">X-RAY</div>
              <div className="rayos-nombre">{atacante.xray.nombre}</div>
            </div>
          )}
          {flash && <div className="flash" style={{ opacity: 0.8 * (1 - flash.progreso) }} />}
          {fundido && <div className="fundido" style={{ opacity: fundido.progreso }} />}
        </div>
      )}
      {cin && atacante && !guion && (
        <div
          className="rayos"
          style={{
            opacity: Math.min(1, Math.sin((cin.tick / Math.max(1, cin.length)) * Math.PI) * 3),
          }}
        >
          <div className="rayos-titulo">X-RAY</div>
          <div className="rayos-nombre">{atacante.xray.nombre}</div>
        </div>
      )}
    </div>
  );
}
