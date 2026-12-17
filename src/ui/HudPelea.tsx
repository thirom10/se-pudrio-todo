/** HUD de la pelea: vidas, rounds, reloj, barra de X-ray, combos, carteles y pantalla de X-ray. */
import type { Ficha } from '../characters/ficha';
import { comboDe, porcentajeBarra, porcentajeVida, segundosRestantes } from './hud';
import { useGameStore } from './store';

function Lado({ ficha, jugador }: { ficha: Ficha; jugador: 1 | 2 }) {
  const partida = useGameStore((s) => s.partida);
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
        {ficha.nombre} <span className="etiqueta">{jugador === 1 ? 'VOS' : 'CPU'}</span>
        <span className="rounds">
          {Array.from({ length: m.roundsToWin }, (_, i) => (
            <span key={i} className={i < victorias ? 'ganado' : ''} />
          ))}
        </span>
      </div>
      <div className="vida">
        <div className="vida-relleno" style={{ width: `${vida}%` }} />
      </div>
      <div className={`xray ${barra >= 100 ? 'llena' : ''}`}>
        <div className="xray-relleno" style={{ width: `${barra}%` }} />
        <span>{barra >= 100 ? 'X-RAY LISTO (K + I)' : 'X-RAY'}</span>
      </div>
      {combo > 1 && <div className="combo">{combo} GOLPES</div>}
    </div>
  );
}

export function Hud({ p1, p2 }: { p1: Ficha; p2: Ficha }) {
  const partida = useGameStore((s) => s.partida);
  if (!partida) return null;
  const m = partida.match;
  const cin = m.cinematic;
  const atacante = cin ? (cin.attacker === 1 ? p1 : p2) : null;
  return (
    <div className="hud">
      <div className="barra-superior">
        <Lado ficha={p1} jugador={1} />
        <div className="reloj">{segundosRestantes(m)}</div>
        <Lado ficha={p2} jugador={2} />
      </div>
      {partida.cartel && (
        <div key={partida.cartel} className="cartel">
          {partida.cartel}
        </div>
      )}
      {cin && atacante && (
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
