/** Carteles de la escuela: `comun/Pintado` con su atlas. */
import type { ComponentProps } from 'react';
import { Pintado as PintadoDe } from '../comun/Pintado';
import type { Plano as PlanoDe } from '../comun/Pintado';
import { ATLAS } from './atlas';
import type { Dibujado } from './atlas';

export type Plano = PlanoDe<Dibujado>;

export function Pintado(props: Omit<ComponentProps<typeof PintadoDe<Dibujado>>, 'atlas'>) {
  return <PintadoDe atlas={ATLAS} {...props} />;
}
