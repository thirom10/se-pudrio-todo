/** «Varios en esta compu»: cada uno entra con su control, elige su personaje y avisa que está listo. */
import type { CSSProperties, ReactNode } from 'react';
import { sonarEfecto } from '../audio/blips';
import { useCelulares } from '../celulares/estado';
import { obtenerPersonaje } from '../characters/registro';
import { nombreElegir } from '../ui/mandos';
import { useMandos } from '../ui/useMandos';
import { MAX_LOCALES, esTeclado } from './controles';
import { COLORES_LOCALES } from './division';
import { estanListos, rellenoDe, useLocal } from './estado';
import type { Jugador, Reglas } from './estado';
import { useEntradas } from './entradas';
import { elegirCon, nombreDelControl } from './nombres';
import './local.css';

export function Armado({
  reglas,
  detalle,
  alEmpezar,
  volver,
  children,
}: {
  reglas: Reglas;
  /** Dónde y a qué se va a jugar: lo que se eligió en el menú. */
  detalle: string;
  alEmpezar: () => void;
  volver: () => void;
  /** Las teclas de cada uno cuando el teclado se comparte. */
  children?: ReactNode;
}) {
  const { jugadores, hasta, atender } = useLocal();
  const mandos = useMandos((s) => s.lista);
  const controles = jugadores.map((j) => j.control);
  const empezar = () => {
    sonarEfecto('menu_elegir');
    useLocal.setState({ armando: false });
    alEmpezar();
  };
  useEntradas((p) => {
    const que = atender(p, reglas);
    if (que === 'empezar') return empezar();
    if (que === 'volver') return volver();
    sonarEfecto(p.orden === 'elegir' ? 'menu_elegir' : 'menu_mover');
  }, volver);
  const listos = estanListos(jugadores);
  const cual = rellenoDe(reglas, hasta);
  return (
    <section className="menu-hoja local-hoja" aria-label="Varios en esta compu">
      <h2>Varios en esta compu</h2>
      <p className="local-detalle">{detalle}</p>
      <ol className="local-lugares">
        {Array.from({ length: MAX_LOCALES }, (_, i) => {
          const j = jugadores[i];
          return (
            <li
              key={i}
              className={j ? (j.listo ? 'listo' : 'eligiendo') : ''}
              style={{ '--jugador': COLORES_LOCALES[i] } as CSSProperties}
            >
              <b>J{i + 1}</b>
              {j ? (
                <Lugar
                  j={j}
                  control={nombreDelControl(j.control, controles, mandos)}
                  elegir={elegirCon(j.control, mandos)}
                />
              ) : (
                <small>Libre</small>
              )}
            </li>
          );
        })}
      </ol>
      <p className="local-estado" role="status">
        {listos
          ? '¡Están todos! Cualquiera aprieta otra vez y arranca.'
          : jugadores.length < 2
            ? 'Para entrar, cada uno aprieta en su control:'
            : 'Falta que todos estén listos. Para sumarse:'}
      </p>
      {!listos && jugadores.length < MAX_LOCALES && (
        <ul className="local-entrar">
          <li>
            Joystick: <kbd>{nombreElegir(mandos.find((m) => !m.celular))}</kbd>
          </li>
          <li>
            Celular: <kbd>Elegir</kbd>
          </li>
          <li>
            Teclado: <kbd>Espacio</kbd> (WASD)
          </li>
          <li>
            Otro en el teclado: <kbd>Enter</kbd> (flechas)
          </li>
        </ul>
      )}
      <p className="nota">
        Izquierda y derecha cambian el personaje; arriba y abajo, la CPU:{' '}
        <b>{reglas.relleno.find(([n]) => n === cual)?.[1]}</b>. Para salir: B, Volver, <kbd>X</kbd>{' '}
        o <kbd>Borrar</kbd>.
      </p>
      {controles.filter(esTeclado).length > 1 && children}
      <div className="resultados-botones">
        <button disabled={!listos} onClick={empezar}>
          ¡Empezar!
        </button>
        <button
          className="secundario"
          onClick={(e) => {
            // Que Enter no lo vuelva a abrir: es la tecla de uno.
            e.currentTarget.blur();
            useCelulares.getState().abrirPanel();
          }}
        >
          Conectar un celular
        </button>
        <button className="secundario" onClick={volver}>
          Volver <kbd>Esc</kbd>
        </button>
      </div>
    </section>
  );
}

function Lugar({ j, control, elegir }: { j: Jugador; control: string; elegir: string }) {
  const ficha = obtenerPersonaje(j.personaje);
  return (
    <>
      <strong>
        {!j.listo && <i aria-hidden="true">◀</i>}
        {ficha?.nombre}
        {!j.listo && <i aria-hidden="true">▶</i>}
      </strong>
      <small>{control}</small>
      <small>
        {j.listo ? (
          '¡Listo!'
        ) : (
          <>
            <kbd>{elegir}</kbd> listo
          </>
        )}
      </small>
    </>
  );
}
