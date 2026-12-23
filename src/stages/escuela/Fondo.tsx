/** La escuela como se ve en la pelea: edificio, vereda, calle, cielo, luces y lo que se mueve. */
import { Fundido } from '../../scenes/Fundido';
import type { PropsFondo } from '../decorados';
import { Aire } from '../comun/Aire';
import { Calle } from './Calle';
import { Edificio } from './Edificio';
import { LucesDeDia } from '../comun/LucesDeDia';
import { CIELO_DE_TARDE } from '../comun/cielo';
import { Pupitre } from './Pupitre';
import { Vivos } from './Vivos';

export default function Escuela({ ficha, escritoriosEnPie, produccionCaida }: PropsFondo) {
  return (
    <group>
      <Aire niebla={ficha.colores.niebla ?? ficha.colores.fondo} opciones={CIELO_DE_TARDE} />
      <LucesDeDia ficha={ficha} />
      <Calle />
      <Edificio />
      <Vivos sueltos={!escritoriosEnPie} />
      {/* Cambia de clave con los pupitres para volver a fundirlos donde quedaron. */}
      <Fundido key={escritoriosEnPie ? 'en-pie' : 'volcados'}>
        {escritoriosEnPie ? (
          <>
            <Pupitre pos={[-1.55, 0, 0]} giro={[0, -Math.PI / 2, 0]} error={produccionCaida} />
            <Pupitre pos={[1.55, 0, 0]} giro={[0, Math.PI / 2, 0]} error={produccionCaida} />
          </>
        ) : (
          <>
            <Pupitre pos={[-7.5, 0.58, -1.5]} giro={[0, 0.5, 1.62]} error />
            <Pupitre pos={[7.3, 0.58, -1.6]} giro={[0, -0.5, -1.62]} error />
          </>
        )}
      </Fundido>
    </group>
  );
}
