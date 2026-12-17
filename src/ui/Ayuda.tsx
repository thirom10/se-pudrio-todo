/** Tabla de controles de docs/PLAN.md (1 jugador). */
const CONTROLES: readonly [string, string][] = [
  ['A / D', 'moverse'],
  ['W', 'saltar'],
  ['S', 'agacharse'],
  ['L', 'bloquear (agachado con S + L para los bajos)'],
  ['J / K', 'puño normal / puño fuerte'],
  ['U / I', 'patada normal / patada fuerte'],
  ['H', 'agarre de cerca'],
  ['Liviano → fuerte', 'combo: encadená J o U con K o I cuando el golpe conecta'],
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
