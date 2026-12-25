import { useEffect } from 'react';
import { obtenerPersonaje } from '../characters/registro';
import type { Ficha } from '../characters/ficha';
import { escenarioDeUrl, obtenerEscenario } from '../stages/registro';
import { Arena } from '../scenes/Arena';
import { Hud } from './HudPelea';
import { PanelMovimientos } from './PanelMovimientos';
import { Menu } from './MenuPrincipal';
import { Intro, Pausa } from './Pantallas';
import { Selector } from './Selector';
import { SelectorMapa } from './SelectorMapa';
import { Victoria } from './Victoria';
import { useGameStore } from './store';
import { useMandoMenu } from './useMandoMenu';
import { useMandos } from './useMandos';
import { useMusica } from './useMusica';
import { usePelea } from './usePelea';
import './app.css';
import './menu.css';

function Pelea({ p1, p2 }: { p1: Ficha; p2: Ficha }) {
  const id = useGameStore((s) => s.flujo.escenario);
  const escenario = obtenerEscenario(id);
  if (!escenario) throw new Error(`Falta el escenario «${id}»`);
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

/** "Joystick conectado" un ratito, estés donde estés. */
function AvisoDeMando() {
  const aviso = useMandos((s) => s.aviso);
  return aviso ? (
    <div key={aviso.n} className="aviso-mando" role="status">
      {aviso.texto}
    </div>
  ) : null;
}

export function App() {
  useMusica();
  useMandoMenu();
  const despachar = useGameStore((s) => s.despachar);
  // Para probar un escenario sin pasar por el selector: `?escenario=escuela`.
  useEffect(() => {
    const id = escenarioDeUrl(window.location.search);
    if (id) despachar({ tipo: 'escenario', id });
  }, [despachar]);
  const flujo = useGameStore((s) => s.flujo);
  const p1 = flujo.p1 ? obtenerPersonaje(flujo.p1) : undefined;
  const p2 = flujo.p2 ? obtenerPersonaje(flujo.p2) : undefined;
  return (
    <main className="app" data-screen={flujo.pantalla}>
      <Arena />
      {flujo.pantalla === 'menu' && <Menu />}
      {flujo.pantalla === 'seleccion' && <Selector />}
      {flujo.pantalla === 'mapa' && p1 && p2 && <SelectorMapa p1={p1} p2={p2} />}
      {flujo.pantalla === 'intro' && p1 && p2 && (
        <Intro p1={p1} p2={p2} hayPuerta={!!obtenerEscenario(flujo.escenario)?.puerta} />
      )}
      {flujo.pantalla === 'pelea' && p1 && p2 && <Pelea p1={p1} p2={p2} />}
      {flujo.pantalla === 'victoria' && p1 && p2 && (
        <Victoria p1={p1} p2={p2} hayPuerta={!!obtenerEscenario(flujo.escenario)?.puerta} />
      )}
      <AvisoDeMando />
    </main>
  );
}
