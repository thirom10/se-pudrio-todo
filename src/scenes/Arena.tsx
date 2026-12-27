/**
 * El Canvas 3D: una sola escena montada todo el tiempo que cambia de contenido según la pantalla.
 */
import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { obtenerPersonaje, personajesJugables } from '../characters/registro';
import { obtenerEscenario } from '../stages/registro';
import { fichasDeEquipos } from '../ui/fichas';
import type { EquiposDeFichas } from '../ui/fichas';
import { ropaAlternativa } from '../ui/flujo';
import { useGameStore } from '../ui/store';
import { EscenaIntro, EscenaMenu, EscenaPelea } from './Escenas';
import { EscenaMapa } from './EscenaMapa';
import { EscenaSeleccion } from './EscenaSeleccion';
import { EscenaVictoria } from './EscenaVictoria';
import { Fotos } from './Fotos';
import { FotosDeMapas } from './FotosDeMapas';
import { Posproceso } from './Posproceso';
import { FOV_PELEA } from './encuadres';

export function Arena() {
  const flujo = useGameStore((s) => s.flujo);
  const escenario = obtenerEscenario(flujo.escenario);
  if (!escenario) throw new Error(`Falta el escenario «${flujo.escenario}»`);
  const porEquipos = fichasDeEquipos(flujo.equipos);
  const elegido1 = flujo.p1 ? obtenerPersonaje(flujo.p1) : undefined;
  const elegido2 = flujo.p2 ? obtenerPersonaje(flujo.p2) : undefined;
  // Mismo personaje para los dos: el segundo sale con otra ropa.
  const vestido2 = useMemo(
    () => (elegido2 && flujo.p1 === flujo.p2 ? ropaAlternativa(elegido2) : elegido2),
    [elegido2, flujo.p1, flujo.p2],
  );
  const p1 = porEquipos?.[0][flujo.adentro[0]] ?? elegido1;
  const p2 = porEquipos?.[1][flujo.adentro[1]] ?? vestido2;
  const equipos = useMemo(
    (): EquiposDeFichas | null => porEquipos ?? (p1 && p2 ? [[p1], [p2]] : null),
    [porEquipos, p1, p2],
  );

  let contenido;
  if (flujo.pantalla === 'intro' && p1 && p2) {
    contenido = <EscenaIntro key="intro" p1={p1} p2={p2} escenario={escenario} />;
  } else if (flujo.pantalla === 'mapa') {
    contenido = <EscenaMapa key={`mapa-${escenario.id}`} escenario={escenario} />;
  } else if (flujo.pantalla === 'pelea' && equipos) {
    contenido = <EscenaPelea key="pelea" equipos={equipos} escenario={escenario} />;
  } else if (flujo.pantalla === 'victoria' && p1 && p2) {
    contenido = (
      <EscenaVictoria
        key="victoria"
        p1={p1}
        p2={p2}
        ganador={flujo.ganador ?? 0}
        escenario={escenario}
      />
    );
  } else if (flujo.pantalla === 'seleccion') {
    contenido = <EscenaSeleccion key="seleccion" fichas={personajesJugables} />;
  } else {
    contenido = <EscenaMenu key="menu" fichas={personajesJugables} escenario={escenario} />;
  }

  return (
    <Canvas
      shadows="percentage"
      camera={{ position: [0, 1.65, 6], fov: FOV_PELEA, near: 0.05, far: 40 }}
      className="arena"
    >
      {contenido}
      <Fotos fichas={personajesJugables} />
      <FotosDeMapas />
      <Posproceso />
    </Canvas>
  );
}
