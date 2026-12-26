/**
 * Selector de mapa: arriba se ve el escenario (lo dibuja `scenes/EscenaMapa.tsx`) y abajo está la
 * lista. Lo que se está viendo es `flujo.escenario`; los que faltan van con candado.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { anunciar, sonarEfecto } from '../audio/blips';
import type { Ficha } from '../characters/ficha';
import { escenarios } from '../stages/registro';
import { Candado } from './Candado';
import { claveDeMapa, useFotos } from './fotos';
import { armarMapas, moverMapa } from './mapas';
import { useGameStore } from './store';
import { nombreElegir } from './mandos';
import { useMandos } from './useMandos';
import { useOrdenes } from './useSeleccion';
import type { Orden } from './useSeleccion';

const MAPAS = armarMapas(escenarios);
/** Pasando rápido por la lista no se arma cada escenario: se espera a que el cursor pare (ms). */
const PARADO = 130;
/** Lo que se ve "¡A pelear!" antes de arrancar (ms). */
const DESPEDIDA = 1000;

export function SelectorMapa({ p1, p2 }: { p1: Ficha; p2: Ficha }) {
  const despachar = useGameStore((s) => s.despachar);
  const modo = useGameStore((s) => s.flujo.modo);
  const visto = useGameStore((s) => s.flujo.escenario);
  /** Online el mapa lo elige J1, y J2 lo va viendo. */
  const mira = useGameStore((s) => s.flujo.modo === 'online' && s.flujo.yo === 2);
  const fotos = useFotos((s) => s.fotos);
  const mando = useMandos((s) => s.lista[0]);
  const enLista = Math.max(
    0,
    MAPAS.findIndex((m) => m?.id === visto),
  );
  const [mio, setI] = useState(enLista);
  const i = mira ? enLista : mio;
  const [listo, setListo] = useState(false);
  const [rechazos, setRechazos] = useState(0);
  const mapa = MAPAS[i] ?? null;

  const ir = useCallback((n: number) => {
    setI((antes) => {
      if (antes !== n) sonarEfecto('menu_mover');
      return n;
    });
  }, []);
  const elegir = useCallback(
    (n: number) => {
      const elegido = MAPAS[n];
      if (!elegido) {
        sonarEfecto('menu_negado');
        setRechazos((r) => r + 1);
        return;
      }
      sonarEfecto('menu_elegir');
      anunciar(elegido.nombre);
      despachar({ tipo: 'escenario', id: elegido.id });
      setListo(true);
    },
    [despachar],
  );
  const volver = useCallback(() => {
    if (listo) setListo(false);
    else despachar({ tipo: 'volver' });
  }, [listo, despachar]);

  // De a dos, cualquiera de los dos puede elegir.
  useOrdenes(
    modo,
    useCallback(
      (_: 0 | 1, orden: Orden) => {
        if (orden === 'volver') volver();
        else if (listo || mira || orden === 'lados') return;
        else if (orden === 'elegir') elegir(i);
        else ir(moverMapa(MAPAS.length, i, orden === 'abajo' || orden === 'derecha' ? 1 : -1));
      },
      [i, listo, mira, elegir, ir, volver],
    ),
  );

  const id = mapa?.id;
  useEffect(() => {
    if (!id || mira) return;
    const espera = setTimeout(() => despachar({ tipo: 'escenario', id }), PARADO);
    return () => clearTimeout(espera);
  }, [id, mira, despachar]);

  useEffect(() => {
    if (!listo) return;
    const espera = setTimeout(() => despachar({ tipo: 'elegir', p1: p1.id, p2: p2.id }), DESPEDIDA);
    return () => clearTimeout(espera);
  }, [listo, p1.id, p2.id, despachar]);

  const lista = useRef<HTMLDivElement>(null);
  useEffect(() => {
    lista.current?.children[i]?.scrollIntoView({ block: 'nearest' });
  }, [i]);

  return (
    <div className={`selector-mapa ${listo ? 'listo' : ''}`}>
      <div className="mapa-vista">
        {/* Tapa el instante en que se arma el escenario nuevo. */}
        <div key={`corte-${visto}`} className="mapa-corte" />
        {!mapa && (
          <div className="mapa-cerrado">
            <Candado />
          </div>
        )}
        <h2 className="selector-titulo">
          {listo ? '¡A pelear!' : mira ? 'Tu rival elige el mapa' : 'Elegí el mapa'}
        </h2>
        <div className="mapa-nombre" aria-live="polite" key={id ?? 'cerrado'}>
          <strong>{mapa?.nombre ?? '???'}</strong>
          <p>{mapa ? mapa.descripcion : 'Próximamente'}</p>
        </div>
        <p className="mapa-versus">
          <span style={{ color: p1.colores.acento }}>{p1.nombre}</span> contra{' '}
          <span style={{ color: p2.colores.acento }}>{p2.nombre}</span>
        </p>
      </div>
      <div className="mapa-lista" ref={lista}>
        {MAPAS.map((m, n) => {
          const foto = m && fotos[claveDeMapa(m.id)];
          const rechazada = n === i && !m && rechazos > 0;
          return (
            <button
              key={`${m?.id ?? n}${rechazada ? rechazos : ''}`}
              type="button"
              tabIndex={-1}
              className={[
                'mapa-fila',
                m ? '' : 'bloqueado',
                n === i ? 'elegido' : '',
                rechazada ? 'rechazada' : '',
              ].join(' ')}
              style={
                {
                  '--color': m?.colores.piso,
                  ...(foto ? { '--foto': `url(${foto})` } : {}),
                } as CSSProperties
              }
              aria-current={n === i}
              aria-label={m?.nombre ?? 'Bloqueado, próximamente'}
              onMouseEnter={() => !listo && !mira && ir(n)}
              onClick={() => {
                if (listo || mira) return;
                ir(n);
                elegir(n);
              }}
            >
              {m ? <span>{m.nombre}</span> : <Candado />}
            </button>
          );
        })}
      </div>
      <footer className="selector-pie">
        <button className="secundario" onClick={volver}>
          {mira ? 'Salir de la sala' : 'Volver'} <kbd>Esc</kbd>
        </button>
        <p>
          <kbd>W S</kbd> o <kbd>↑ ↓</kbd> para moverte · <kbd>Enter</kbd> o <kbd>Espacio</kbd> para
          elegir
          {mando && (
            <>
              {' '}
              · Joystick: <kbd>{nombreElegir(mando)}</kbd>
            </>
          )}
        </p>
      </footer>
    </div>
  );
}
