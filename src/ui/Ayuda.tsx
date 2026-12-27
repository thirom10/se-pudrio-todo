import { ayudaDeADos } from './controles';
import { nombresDe } from './mandos';
import { useMandos } from './useMandos';

/** Tabla de controles de docs/PLAN.md (1 jugador). */
const CONTROLES: readonly [string, string][] = [
  ['A / D', 'moverse · dos toques: correr / esquivar'],
  ['W', 'saltar · un toque cortito: salto corto'],
  ['S', 'agacharse (para bloquear, sumale L o atrás)'],
  ['L / atrás', 'bloquear (agachado con S + L para los bajos)'],
  ['Golpe en el aire', 'le entra al que bloquea agachado'],
  ['J / K', 'puño normal / puño fuerte'],
  ['U / I', 'patada normal / patada fuerte'],
  ['H', 'agarrar un objeto cercano · H otra vez: tirarlo'],
  ['J J J J / U U', 'combo fácil: repetí el botón si entra'],
  ['Liviano → fuerte', 'combo a mano, pega más: J o U y K o I'],
  ['W / S cortito', 'pelea 3D: paso al costado · otra vez y mantener: caminar de costado'],
  ['E / C', 'pelea 3D: lo mismo, al fondo / al frente, sin tocar el salto'],
  ['K + I juntos', 'X-ray (con la barra llena)'],
  ['Q', 'online por equipos: pasarle la pelea a un compañero'],
  ['Esc', 'pausa'],
  ['Tab', 'práctica: mostrar u ocultar los movimientos'],
];

export function Ayuda() {
  const n = nombresDe(useMandos((s) => s.lista[0]));
  const mando =
    `${n.punchLight} ${n.punchHeavy} puños · ${n.kickLight} ${n.kickHeavy} patadas · ` +
    `${n.block} bloquear · ${n.grab} objeto · ${n.xray} X-ray · ${n.tag} relevo · ${n.pausa} pausa · stick derecho: costados (3D)`;
  return (
    <table className="ayuda">
      <tbody>
        {[...CONTROLES, ['Joystick', mando] as const].map(([tecla, accion]) => (
          <tr key={tecla}>
            <td>
              <kbd>{tecla}</kbd>
            </td>
            <td>{accion}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Controles de los dos jugadores, según haya joystick o no. */
export function AyudaDeADos() {
  const mandos = useMandos((s) => s.lista);
  const cambiado = useMandos((s) => s.cambiado);
  const { columnas, filas } = ayudaDeADos(mandos.length, cambiado, nombresDe(mandos[0]));
  return (
    <table className="ayuda ayuda-dos">
      <thead>
        <tr>
          <th />
          {columnas.map((c) => (
            <th key={c}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.map(([accion, ...teclas]) => (
          <tr key={accion}>
            <th scope="row">{accion}</th>
            {teclas.map((t, i) => (
              <td key={i}>{t}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
