import { Suspense, lazy, useEffect } from 'react';
import type { ComponentType } from 'react';
import { useJuego } from '../juegos/estado';
import type { IdJuego } from '../juegos/registro';
import { obtenerPersonaje } from '../characters/registro';
import type { Ficha } from '../characters/ficha';
import { escenarioDeUrl, obtenerEscenario } from '../stages/registro';
import { PanelDeCelulares } from '../celulares/PanelDeCelulares';
import { Arena } from '../scenes/Arena';
import { fichasDeEquipos, useAdentro } from './fichas';
import type { EquiposDeFichas } from './fichas';
import { Hud } from './HudPelea';
import { PanelMovimientos } from './PanelMovimientos';
import { Menu } from './MenuPrincipal';
import { MenuDeJuegos } from './MenuDeJuegos';
import { AvisosOnline } from './PantallaOnline';
import { Intro, Pausa } from './Pantallas';
import { Selector } from './Selector';
import { SelectorMapa } from './SelectorMapa';
import { Victoria } from './Victoria';
import { useGameStore } from './store';
import { useMandoMenu } from './useMandoMenu';
import { useMandos } from './useMandos';
import { useMusica } from './useMusica';
import { useEquipos } from '../online/useEquipos';
import { useOnline } from '../online/useOnline';
import { usePelea } from './usePelea';
import { usePeleaEquipos } from './usePeleaEquipos';
import { usePeleaOnline } from './usePeleaOnline';
import './app.css';
import './menu.css';

interface Luchadores {
  p1: Ficha;
  p2: Ficha;
}

/** La pelea en esta compu. */
function PeleaAca({ p1, p2 }: Luchadores) {
  const id = useGameStore((s) => s.flujo.escenario);
  const escenario = obtenerEscenario(id);
  if (!escenario) throw new Error(`Falta el escenario «${id}»`);
  const modo = useGameStore((s) => s.flujo.modo);
  const dificultad = useGameStore((s) => s.flujo.dificultad);
  const estilo = useGameStore((s) => s.flujo.estilo);
  const opciones = useGameStore((s) => s.flujo.opciones);
  usePelea(p1, p2, escenario, modo, dificultad, estilo, opciones);
  return <Pelea p1={p1} p2={p2} />;
}

/** Contra alguien en otra compu, o la CPU con lag de prueba. */
function PeleaOnline({ p1, p2 }: Luchadores) {
  const escenario = useGameStore((s) => s.flujo.escenario);
  const dificultad = useGameStore((s) => s.flujo.dificultad);
  const estilo = useGameStore((s) => s.flujo.estilo);
  const opciones = useGameStore((s) => s.flujo.opciones);
  usePeleaOnline(p1, p2, escenario, dificultad, estilo, opciones);
  return <Pelea p1={p1} p2={p2} />;
}

/** Por equipos, cada uno en su compu: `p1` y `p2` van cambiando con los relevos. */
function PeleaEquipos({ equipos }: { equipos: EquiposDeFichas }) {
  usePeleaEquipos();
  const [a, b] = useAdentro();
  return <Pelea p1={equipos[0][a]!} p2={equipos[1][b]!} equipos={equipos} />;
}

function Pelea({ p1, p2, equipos }: Luchadores & { equipos?: EquiposDeFichas }) {
  const modo = useGameStore((s) => s.flujo.modo);
  const yo = useGameStore((s) => s.flujo.yo);
  const numero = useEquipos((s) => s.yo);
  const puestos = useEquipos((s) => s.puestos);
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
  // En la pausa van los movimientos del mío: por equipos puede no ser el que está peleando.
  const lado = yo === 2 ? 1 : 0;
  const mio = equipos?.[lado][puestos?.[lado].findIndex((p) => p.numero === numero) ?? 0];
  return (
    <>
      <Hud p1={p1} p2={p2} equipos={equipos} />
      {modo === 'practica' && verMovimientos && !pausado && (
        <PanelMovimientos ficha={p1} className="flotante" />
      )}
      {pausado && <Pausa ficha={mio ?? (yo === 2 ? p2 : p1)} />}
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

/** Las peleas. Sin elegir juego todavía, su escena del menú queda de fondo de la pregunta. */
function JuegoDePeleas() {
  const flujo = useGameStore((s) => s.flujo);
  const eligiendo = useJuego((s) => s.actual === null);
  const conLag = useOnline((s) => s.lag !== null);
  const QuePelea = flujo.modo === 'online' || conLag ? PeleaOnline : PeleaAca;
  const equipos = fichasDeEquipos(flujo.equipos);
  const deEquipo = (lado: 0 | 1) => equipos?.[lado][flujo.adentro[lado]];
  const p1 = deEquipo(0) ?? (flujo.p1 ? obtenerPersonaje(flujo.p1) : undefined);
  const p2 = deEquipo(1) ?? (flujo.p2 ? obtenerPersonaje(flujo.p2) : undefined);
  return (
    <>
      <Arena />
      {flujo.pantalla === 'menu' && (eligiendo ? <MenuDeJuegos /> : <Menu />)}
      {flujo.pantalla === 'seleccion' && <Selector />}
      {flujo.pantalla === 'mapa' && p1 && p2 && <SelectorMapa p1={p1} p2={p2} />}
      {flujo.pantalla === 'intro' && p1 && p2 && (
        <Intro p1={p1} p2={p2} hayPuerta={!!obtenerEscenario(flujo.escenario)?.puerta} />
      )}
      {flujo.pantalla === 'pelea' &&
        p1 &&
        p2 &&
        (equipos ? <PeleaEquipos equipos={equipos} /> : <QuePelea p1={p1} p2={p2} />)}
      {flujo.pantalla === 'victoria' && p1 && p2 && (
        <Victoria p1={p1} p2={p2} hayPuerta={!!obtenerEscenario(flujo.escenario)?.puerta} />
      )}
      <AvisosOnline />
    </>
  );
}

/** La pantalla de cada juego que no son las peleas. Se bajan recién cuando se eligen. */
const PANTALLAS: Readonly<Record<Exclude<IdJuego, 'peleas'>, ComponentType>> = {
  bardo: lazy(() => import('../bardo/ui/JuegoDeBardo')),
  carreras: lazy(() => import('../carreras/ui/JuegoDeCarreras')),
  tanques: lazy(() => import('../tanques/ui/JuegoDeTanques')),
  minis: lazy(() => import('../minis/ui/JuegoDeMinis')),
};

export function App() {
  useMusica();
  useMandoMenu();
  const despachar = useGameStore((s) => s.despachar);
  // Para probar un escenario sin pasar por el selector: `?escenario=escuela`.
  useEffect(() => {
    const id = escenarioDeUrl(window.location.search);
    if (id) despachar({ tipo: 'escenario', id });
  }, [despachar]);
  const pantalla = useGameStore((s) => s.flujo.pantalla);
  const actual = useJuego((s) => s.actual);
  const Otro = actual && actual !== 'peleas' ? PANTALLAS[actual] : null;
  return (
    <main className="app" data-screen={Otro ? actual! : pantalla}>
      {Otro ? (
        <Suspense fallback={<p className="cargando">Cargando…</p>}>
          <Otro />
        </Suspense>
      ) : (
        <JuegoDePeleas />
      )}
      <PanelDeCelulares />
      <AvisoDeMando />
    </main>
  );
}
