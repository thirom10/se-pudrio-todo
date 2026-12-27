/** La plaza de Monte Grande como se ve en la pelea, con el tanque de agua atrás. */
import { Fundido } from '../../scenes/Fundido';
import { Rompible } from '../../scenes/Rompibles';
import { Aire } from '../comun/Aire';
import { LucesDeDia } from '../comun/LucesDeDia';
import type { OpcionesCielo } from '../comun/cielo';
import type { PropsFondo } from '../decorados';
import { MesaDeAjedrez } from './Muebles';
import { Plaza } from './Plaza';
import { Tanque } from './Tanque';
import { Vivos } from './Vivos';

const MEDIODIA: OpcionesCielo = {
  tonos: ['#2f74c4', '#5f9fe0', '#a9cdec', '#d6e4ea'],
  nubes: 8,
  techos: [44, 26],
  semilla: 64,
};

export default function PlazaMonteGrande({ ficha, escritoriosEnPie, produccionCaida }: PropsFondo) {
  return (
    <group>
      <Aire niebla={ficha.colores.niebla ?? ficha.colores.fondo} opciones={MEDIODIA} />
      <LucesDeDia ficha={ficha} />
      <Plaza />
      <Tanque />
      <Vivos sueltos={!escritoriosEnPie} />
      {/* Cambia de clave con las mesas para volver a fundirlas donde quedaron. */}
      <Fundido key={escritoriosEnPie ? 'en-pie' : 'volcadas'}>
        {escritoriosEnPie ? (
          <>
            <MesaDeAjedrez
              pos={[-1.55, 0, 0]}
              giro={[0, -Math.PI / 2, 0]}
              error={produccionCaida}
            />
            <MesaDeAjedrez pos={[1.55, 0, 0]} giro={[0, Math.PI / 2, 0]} error={produccionCaida} />
          </>
        ) : (
          <>
            <Rompible id="volcada-izq">
              <MesaDeAjedrez pos={[-7.4, 0.5, -1.7]} giro={[0, 0.5, 1.6]} error />
            </Rompible>
            <Rompible id="volcada-der">
              <MesaDeAjedrez pos={[7.6, 0.5, -1.5]} giro={[0, -0.4, -1.6]} error />
            </Rompible>
          </>
        )}
      </Fundido>
    </group>
  );
}
