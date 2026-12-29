/**
 * Controles → Joystick: muestra qué hace cada botón, lo prende al apretarlo y deja ponerlos a gusto
 * (se recuerdan por modelo). Mientras está abierta, el joystick no maneja el menú.
 */
import { useEffect, useRef, useState } from 'react';
import { sonarEfecto } from '../audio/blips';
import {
  ACCIONES,
  apretado,
  botonesDe,
  esDeCruceta,
  guardarBotones,
  leerMenu,
  mandosConectados,
  nombreDeBoton,
  nombreDeMando,
  nombresDe,
  tienePropios,
} from './mandos';
import type { Accion, Botones, EstadoMando } from './mandos';
import { useMandos } from './useMandos';

const apretadosDe = (m: EstadoMando): number[] =>
  m.buttons.flatMap((_, i) => (apretado(m, i) && !esDeCruceta(m, i) ? [i] : []));

const FLECHAS = [
  ['left', '←'],
  ['up', '↑'],
  ['down', '↓'],
  ['right', '→'],
] as const;

export function Joystick({ salir }: { salir: () => void }) {
  const hay = useMandos((s) => s.lista.length > 0);
  const { probar, refrescar } = useMandos.getState();
  /** El último que apretó algo. */
  const [cual, setCual] = useState(0);
  const mando = useMandos((s) => s.lista[cual] ?? s.lista[0]);
  /** Lo que está apretado ahora: números de botón y direcciones. */
  const [vivo, setVivo] = useState('');
  /** Lo elegido hasta ahora; `null` si no se está configurando. */
  const [paso, setPaso] = useState<Partial<Record<Accion, number>> | null>(null);
  const [repetido, setRepetido] = useState(false);
  const pasoAhora = useRef(paso);
  useEffect(() => {
    pasoAhora.current = paso;
  }, [paso]);

  useEffect(() => {
    probar(true);
    return () => probar(false);
  }, [probar]);

  useEffect(() => {
    /** Botón nuevo: si se está configurando, va a la acción que toca. */
    const elegir = (m: EstadoMando, boton: number) => {
      const hechos = pasoAhora.current;
      if (!hechos) return;
      if (Object.values(hechos).includes(boton)) {
        sonarEfecto('menu_negado');
        setRepetido(true);
        return;
      }
      const falta = ACCIONES.find(([a]) => hechos[a] === undefined);
      if (!falta) return;
      const nuevos = { ...hechos, [falta[0]]: boton };
      setRepetido(false);
      sonarEfecto('menu_elegir');
      const listo = ACCIONES.every(([a]) => nuevos[a] !== undefined);
      if (listo) {
        guardarBotones(m.id ?? '', nuevos as Botones);
        refrescar();
      }
      pasoAhora.current = listo ? null : nuevos;
      setPaso(pasoAhora.current);
    };
    // El primer cuadro solo anota: puede seguir apretado el botón con el que se entró.
    let antes: Set<string> | null = null;
    let frame = requestAnimationFrame(function cuadro() {
      frame = requestAnimationFrame(cuadro);
      const ahora = new Set<string>();
      mandosConectados().forEach((m, n) => {
        const botones = apretadosDe(m);
        const orden = leerMenu(m);
        const lados = FLECHAS.filter(([l]) => orden.has(l)).map(([l]) => l);
        if (botones.length + lados.length > 0) setCual(n);
        for (const b of botones) {
          const clave = `${n}:${b}`;
          ahora.add(clave);
          if (!antes || antes.has(clave)) continue;
          if (pasoAhora.current) elegir(m, b);
          else if (b === botonesDe(m).pausa) salir();
        }
        for (const l of lados) ahora.add(`${n}:${l}`);
      });
      antes = ahora;
      setVivo([...ahora].join(' '));
    });
    return () => cancelAnimationFrame(frame);
  }, [refrescar, salir]);

  // Esc corta la configuración, sin salir de la pantalla.
  const configurando = paso !== null;
  useEffect(() => {
    if (!configurando) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      e.stopImmediatePropagation();
      setPaso(null);
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [configurando]);

  if (!hay || !mando)
    return (
      <div className="joystick">
        <p className="joystick-buscando">Enchufalo o conectalo por Bluetooth y apretá un botón.</p>
        <p className="nota">El navegador recién lo ve cuando le apretás algo.</p>
        <p className="nota">¿No tenés? En el menú, Conectar un celular.</p>
      </div>
    );

  const botones = paso ?? botonesDe(mando);
  const nombres = nombresDe(mando);
  const toca = paso ? ACCIONES.find(([a]) => paso[a] === undefined)?.[0] : undefined;
  const prendido = (que: string | number) => vivo.split(' ').some((v) => v.endsWith(`:${que}`));
  return (
    <div className="joystick">
      <p className="joystick-nombre">
        {nombreDeMando(mando.id)}
        <span className="joystick-cruz" aria-hidden>
          {FLECHAS.map(([lado, flecha]) => (
            <i key={lado} className={prendido(lado) ? 'prendido' : ''}>
              {flecha}
            </i>
          ))}
        </span>
      </p>
      <ul className="joystick-botones">
        {ACCIONES.map(([accion, nombre]) => {
          const b = botones[accion];
          const clase = accion === toca ? 'toca' : b !== undefined && prendido(b) ? 'prendido' : '';
          return (
            <li key={accion} className={clase}>
              {nombre}
              <kbd>{b === undefined ? '…' : paso ? nombreDeBoton(mando, b) : nombres[accion]}</kbd>
            </li>
          );
        })}
      </ul>
      {toca ? (
        <p className="joystick-pide" aria-live="polite">
          {repetido ? 'Ese ya lo usaste. ' : ''}Apretá el botón para{' '}
          <b>{ACCIONES.find(([a]) => a === toca)![1]}</b> · <kbd>Esc</kbd> cancela
        </p>
      ) : (
        <>
          <p className="nota">
            Probalo acá: lo que aprietes se prende. {nombres.pausa} para salir.
          </p>
          <div className="eleccion">
            {!mando.celular && (
              <button
                className="secundario"
                onClick={() => {
                  setRepetido(false);
                  setPaso({});
                }}
              >
                Configurar botones
              </button>
            )}
            {tienePropios(mando) && (
              <button
                className="secundario"
                onClick={() => {
                  guardarBotones(mando.id ?? '', null);
                  refrescar();
                }}
              >
                Volver a los de fábrica
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
