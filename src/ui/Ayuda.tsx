import { AYUDA_DE_A_DOS } from './controles';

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
  ['K + I juntos', 'X-ray (con la barra llena)'],
  ['Esc', 'pausa'],
  ['Joystick', 'X Y puños · A B patadas · RB bloquear · LB objeto · RT X-ray · Start pausa'],
  ['Tab', 'práctica: mostrar u ocultar los movimientos'],
];

export function Ayuda() {
  return (
    <table className="ayuda">
      <tbody>
        {CONTROLES.map(([tecla, accion]) => (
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

/** Controles de los dos jugadores y del joystick, lado a lado. */
export function AyudaDeADos() {
  return (
    <table className="ayuda ayuda-dos">
      <thead>
        <tr>
          <th />
          <th>J1</th>
          <th>J2</th>
          <th>Joystick</th>
        </tr>
      </thead>
      <tbody>
        {AYUDA_DE_A_DOS.map(([accion, ...teclas]) => (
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
