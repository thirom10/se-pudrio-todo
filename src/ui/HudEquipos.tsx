/** Lo que se suma al HUD en las peleas por equipos: la vida de los que esperan y a quién le toca. */
import type { EquiposDeFichas } from './fichas';
import { useEquipos } from '../online/useEquipos';
import { TICKS_PER_SECOND } from '../engine/types';
import { porcentajeVida } from './hud';
import { nombresDe } from './mandos';
import { useGameStore } from './store';
import { useMandos } from './useMandos';

/** Los compañeros de un lado, cada uno con su barra. */
export function Banco({ jugador, equipos }: { jugador: 1 | 2; equipos: EquiposDeFichas }) {
  const equipo = useGameStore((s) => s.partida?.match.teams?.[jugador - 1]);
  const puestos = useEquipos((s) => s.puestos?.[jugador - 1]);
  const yo = useEquipos((s) => s.yo);
  if (!equipo || equipo.members.length < 2) return null;
  return (
    <ul className="banco">
      {equipo.members.map((m, i) => {
        const ficha = equipos[jugador - 1]![i];
        const puesto = puestos?.[i];
        const estado = m.retired ? 'se fue' : m.health <= 0 ? 'afuera' : '';
        const vida = porcentajeVida(m);
        return (
          <li
            key={i}
            className={[
              i === equipo.active ? 'peleando' : '',
              estado ? 'caido' : '',
              puesto?.numero === yo ? 'mio' : '',
            ].join(' ')}
          >
            <span className="banco-nombre" style={{ color: ficha?.colores.acento }}>
              {ficha?.nombre}
            </span>
            <span className="banco-quien">
              {puesto?.numero === yo ? 'Vos' : puesto?.nombre}
              {estado && ` · ${estado}`}
            </span>
            <span className="banco-vida" aria-label={`${Math.ceil(vida)}% de vida`}>
              <i className={vida <= 25 ? 'critica' : ''} style={{ width: `${vida}%` }} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Abajo: con qué se hace el relevo si estás peleando, o que estás mirando si te toca esperar. */
export function MiTurno() {
  const yo = useEquipos((s) => s.yo);
  const puestos = useEquipos((s) => s.puestos);
  const lado = useGameStore((s) => (s.flujo.yo === 2 ? 1 : 0));
  const equipo = useGameStore((s) => s.partida?.match.teams?.[lado]);
  const peleando = useGameStore((s) => s.partida?.match.phase === 'fighting');
  const rounds = useGameStore((s) => s.partida?.match.roundsToWin ?? 1);
  const mando = useMandos((s) => s.lista[0]);
  if (!equipo || !puestos || equipo.members.length < 2 || !peleando) return null;
  const mio = puestos[lado].findIndex((p) => p.numero === yo);
  const m = equipo.members[mio];
  if (!m) return null;
  if (mio !== equipo.active)
    return (
      <p className="mi-turno espera">
        {m.health <= 0
          ? `Quedaste afuera${rounds > 1 ? ' de este round' : ''}: bancá a ${puestos[lado][equipo.active]?.nombre}`
          : `Pelea ${puestos[lado][equipo.active]?.nombre} · preparate, que en cualquier momento entrás`}
      </p>
    );
  const hayRelevo = equipo.members.some((x, i) => i !== mio && x.health > 0 && !x.retired);
  if (!hayRelevo) return <p className="mi-turno">¡Sos el último que queda!</p>;
  const tecla = mando ? `Q o ${nombresDe(mando).tag}` : 'Q';
  return (
    <p className="mi-turno">
      ¡Te toca a vos! <kbd>{tecla}</kbd>{' '}
      {equipo.cooldown > 0
        ? `relevo en ${Math.ceil(equipo.cooldown / TICKS_PER_SECOND)}`
        : 'para el relevo'}
    </p>
  );
}
