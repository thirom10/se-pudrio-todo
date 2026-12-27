/**
 * Capa 2D de la fase `victoria` (issue #31): barras de cine, cartel "¡GANA X!" con anuncio,
 * subtítulos chicos con el nombre de quien habla y, recién al terminar (o al saltar con
 * Enter / Espacio), los botones Revancha y Elegir personaje. La escena actuada la dibuja
 * `scenes/EscenaVictoria.tsx` con el mismo reloj (`tickVictoria` del store).
 */
import { useEffect, useMemo } from 'react';
import type { ActorGuion, Ficha } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { anunciar, sonarEfecto } from '../audio/blips';
import { reproducirVoz } from '../audio/voces';
import { evaluarGuion, pasosEntre, ritmoDeGuion } from '../scenes/guion/evaluar';
import { useEquipos } from '../online/useEquipos';
import { useGameStore } from './store';
import { TICKS_CARTEL, duracionVictoria, faseVictoria } from './faseVictoria';

export function Victoria({
  p1,
  p2,
  hayPuerta = true,
}: {
  p1: Ficha;
  p2: Ficha;
  /** Si el escenario no tiene puerta, los pasos que la mueven no suenan. */
  hayPuerta?: boolean;
}) {
  const ganador = useGameStore((s) => s.flujo.ganador);
  const terminada = useGameStore((s) => s.flujo.escenaTerminada);
  const tick = useGameStore((s) => s.tickVictoria);
  const despachar = useGameStore((s) => s.despachar);
  const porEquipos = useGameStore((s) => s.flujo.modo === 'equipos');
  const empate = ganador !== 1 && ganador !== 2;
  const yo = ganador === 2 ? p2 : p1;
  const rival = ganador === 2 ? p1 : p2;
  const guion = empate ? null : (yo.final.guion ?? null);
  const fichaDe = useMemo(
    () =>
      (actor: ActorGuion): Ficha | undefined =>
        actor === 'yo' ? yo : actor === 'rival' ? rival : obtenerPersonaje(actor),
    [yo, rival],
  );

  // S10: el locutor anuncia al ganador (o el empate) al entrar.
  useEffect(() => {
    anunciar(empate ? 'Empate' : `¡Gana ${yo.nombre}!`);
  }, [empate, yo]);

  // Reloj de la escena: avanza a 60 ticks/s (más lento con cámara lenta) hasta el final.
  useEffect(() => {
    if (terminada) return;
    const store = useGameStore.getState;
    let t = store().tickVictoria;
    let antes = performance.now();
    let frame = requestAnimationFrame(function cuadro(ahora) {
      const dt = Math.min(0.1, Math.max(0, (ahora - antes) / 1000));
      antes = ahora;
      const previo = t;
      const fase = faseVictoria(t, guion, false);
      const ritmo = guion && !fase.cartel ? ritmoDeGuion(guion, fase.tickGuion) : 1;
      t += dt * 60 * ritmo;
      if (guion) {
        const a = Math.floor(previo) - TICKS_CARTEL;
        const b = Math.floor(t) - TICKS_CARTEL;
        for (const p of pasosEntre(guion, a, b)) {
          if (p.sonido && (hayPuerta || p.puerta === undefined)) sonarEfecto(p.sonido);
          const voz = p.linea?.voz;
          const quien = fichaDe(p.linea?.quien ?? p.actor ?? 'yo');
          if (voz && quien) reproducirVoz(quien.id, voz);
        }
      }
      if (Math.floor(t) !== Math.floor(previo)) store().fijarTickVictoria(Math.floor(t));
      if (t >= duracionVictoria(guion)) {
        store().despachar({ tipo: 'victoriaTerminada' });
        return;
      }
      frame = requestAnimationFrame(cuadro);
    });
    // S15: Enter / Espacio saltan al final.
    const saltar = (e: KeyboardEvent) => {
      if (e.code !== 'Enter' && e.code !== 'Space') return;
      e.preventDefault();
      store().despachar({ tipo: 'victoriaTerminada' });
    };
    window.addEventListener('keydown', saltar);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', saltar);
    };
  }, [terminada, guion, fichaDe, hayPuerta]);

  const fase = faseVictoria(tick, guion, terminada);
  const sub =
    guion && !fase.cartel && !fase.fin ? evaluarGuion(guion, fase.tickGuion).subtitulo : null;
  const habla = sub ? fichaDe(sub.quien) : undefined;
  const deAVarios = useGameStore((s) => (s.flujo.equipos?.flat().length ?? 0) > 2);
  const titulo = empate
    ? 'EMPATE'
    : deAVarios
      ? `¡GANA EL EQUIPO ${ganador}!`
      : `¡GANA ${yo.nombre.toUpperCase()}!`;

  return (
    <div className="victoria">
      <div className="cine cine-arriba" />
      <div className="cine cine-abajo" />
      {fase.cartel && (
        <div className="cartel" style={{ color: yo.colores.acento }}>
          {titulo}
        </div>
      )}
      {sub && (
        <div className="subtitulo-cine">
          {habla && <strong style={{ color: habla.colores.acento }}>{habla.nombre}:</strong>}{' '}
          {sub.texto}
        </div>
      )}
      {!fase.fin && <div className="saltar">Enter / Espacio para saltar</div>}
      {fase.fin && (
        <div className="panel fin-victoria">
          <h2 style={empate ? undefined : { color: yo.colores.acento }}>{titulo}</h2>
          {!empate && !guion && <p className="final">{yo.final.texto}</p>}
          <button autoFocus onClick={() => despachar({ tipo: 'revancha' })}>
            Revancha
          </button>
          <button className="secundario" onClick={() => despachar({ tipo: 'elegirPersonaje' })}>
            Elegir personaje
          </button>
          {porEquipos && (
            <button className="secundario" onClick={() => useEquipos.getState().votar('sala')}>
              Cambiar los equipos
            </button>
          )}
        </div>
      )}
    </div>
  );
}
