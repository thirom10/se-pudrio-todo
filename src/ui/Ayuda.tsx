/** Tabla de controles de docs/PLAN.md (1 jugador). */
const CONTROLES: readonly [string, string][] = [
  ['A / D', 'moverse'],
  ['W', 'saltar'],
  ['S', 'agacharse'],
  ['L (o atrás)', 'bloquear'],
  ['J / K', 'puño normal / puño fuerte'],
  ['U / I', 'patada normal / patada fuerte'],
  ['H', 'agarre de cerca, o tirar objeto si hay uno cerca'],
  ['K + I juntos', 'X-ray (con la barra llena)'],
  ['Esc', 'pausa'],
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
