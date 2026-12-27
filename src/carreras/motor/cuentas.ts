/**
 * Senos, cosenos y ángulos hechos a mano. `Math.sin` y compañía dan un pelito distinto en cada
 * navegador, y online todas las compus tienen que calcular la misma carrera. Con sumas, multiplicaciones,
 * divisiones y `Math.sqrt` alcanza, y esas dan lo mismo en todos lados.
 */
const MEDIO_PI = Math.PI / 2;

/** Seno y coseno entre -π/4 y π/4 (Taylor: el error es menor que 1e-15). */
function senoChico(x: number): number {
  const q = x * x;
  return (
    x *
    (1 -
      (q / 6) *
        (1 -
          (q / 20) *
            (1 - (q / 42) * (1 - (q / 72) * (1 - (q / 110) * (1 - (q / 156) * (1 - q / 210)))))))
  );
}
function cosenoChico(x: number): number {
  const q = x * x;
  return (
    1 -
    (q / 2) *
      (1 -
        (q / 12) *
          (1 -
            (q / 30) *
              (1 - (q / 56) * (1 - (q / 90) * (1 - (q / 132) * (1 - (q / 182) * (1 - q / 240)))))))
  );
}

/** El seno del ángulo corrido `cuartos` cuartos de vuelta. */
function girar(x: number, cuartos: number): number {
  const n = Math.round(x / MEDIO_PI);
  const r = x - n * MEDIO_PI;
  switch ((((n + cuartos) % 4) + 4) % 4) {
    case 0:
      return senoChico(r);
    case 1:
      return cosenoChico(r);
    case 2:
      return -senoChico(r);
    default:
      return -cosenoChico(r);
  }
}

export const seno = (x: number): number => girar(x, 0);
export const coseno = (x: number): number => girar(x, 1);

/** Arcotangente de `t`, de 0 a 1: se achica dos veces el ángulo y después la serie. */
function arcoChico(t: number): number {
  let x = t;
  for (let i = 0; i < 2; i++) x = x / (1 + Math.sqrt(1 + x * x));
  const q = x * x;
  let suma = 0;
  for (let k = 21; k >= 1; k -= 2) suma = 1 / k - q * suma;
  return 4 * x * suma;
}

/** Como `Math.atan2`. */
export function angulo(y: number, x: number): number {
  const [ay, ax] = [Math.abs(y), Math.abs(x)];
  if (ax === 0 && ay === 0) return 0;
  const a = ay <= ax ? arcoChico(ay / ax) : MEDIO_PI - arcoChico(ax / ay);
  const b = x < 0 ? Math.PI - a : a;
  return y < 0 ? -b : b;
}

/** Como `Math.asin`, entre -1 y 1. */
export const arcoseno = (x: number): number => angulo(x, Math.sqrt(1 - x * x));

export const hipotenusa = (a: number, b: number): number => Math.sqrt(a * a + b * b);

export const cuadrado = (x: number): number => x * x;
