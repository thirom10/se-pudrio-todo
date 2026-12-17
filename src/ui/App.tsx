import { useEffect } from 'react';
import { obtenerPersonaje } from '../characters/registro';
import type { Ficha } from '../characters/ficha';
import { obtenerEscenario } from '../stages/registro';
import { Arena } from '../scenes/Arena';
import { Hud } from './HudPelea';
import { PanelMovimientos } from './PanelMovimientos';
import { Intro, Menu, Pausa, Resultado, Seleccion } from './Pantallas';
import { useGameStore } from './store';
import { usePelea } from './usePelea';
import './app.css';

function Pelea({ p1, p2 }: { p1: Ficha; p2: Ficha }) {
  const escenario = obtenerEscenario('oficina');
  if (!escenario) throw new Error('Falta el escenario «oficina»');
  const modo = useGameStore((s) => s.flujo.modo);
  const dificultad = useGameStore((s) => s.flujo.dificultad);
  usePelea(p1, p2, escenario, modo, dificultad);
  const pausado = useGameStore((s) => s.pausado);
  const verMovimientos = useGameStore((s) => s.verMovimientos);
  const alternar = useGameStore((s) => s.alternarPausa);
  const alternarMovimientos = useGameStore((s) => s.alternarMovimientos);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.code === 'Escape') alternar();
      if (e.code === 'Tab' && modo === 'practica') {
        e.preventDefault();
        alternarMovimientos();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [alternar, alternarMovimientos, modo]);
  return (
    <>
      <Hud p1={p1} p2={p2} />
      {modo === 'practica' && verMovimientos && !pausado && (
        <PanelMovimientos ficha={p1} className="flotante" />
      )}
      {pausado && <Pausa ficha={p1} />}
    </>
  );
}

export function App() {
  const flujo = useGameStore((s) => s.flujo);
  const p1 = flujo.p1 ? obtenerPersonaje(flujo.p1) : undefined;
  const p2 = flujo.p2 ? obtenerPersonaje(flujo.p2) : undefined;
  return (
    <main className="app" data-screen={flujo.pantalla}>
      <Arena />
      {flujo.pantalla === 'menu' && <Menu />}
      {flujo.pantalla === 'seleccion' && <Seleccion />}
      {flujo.pantalla === 'intro' && p1 && p2 && <Intro p1={p1} p2={p2} />}
      {flujo.pantalla === 'pelea' && p1 && p2 && <Pelea p1={p1} p2={p2} />}
      {flujo.pantalla === 'resultado' && p1 && p2 && (
        <Resultado
          ganador={flujo.ganador === 2 ? p2 : p1}
          perdedor={flujo.ganador === 2 ? p1 : p2}
          empate={flujo.ganador === 0}
        />
      )}
    </main>
  );
}
