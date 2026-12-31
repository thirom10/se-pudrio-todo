# Carreras

Karts con los personajes del juego, contra la CPU u [online](online/README.md): derrapes con turbo, saltos, trucos y
poderes.
Entra por **¿A qué jugamos?** o con `?juego=carreras`.

De a varios en la misma compu va con la pantalla dividida: [`src/local`](../local/README.md).

| Carpeta | Qué tiene |
|---|---|
| `motor/` | La física, los poderes, la CPU y las vueltas. TypeScript puro, a 60 ticks por segundo y con azar por semilla: los mismos volantes dan la misma carrera |
| `pistas/` | Una carpeta por pista: trazado, decorado, carteles y ficha |
| `escena/` | El dibujo 3D: la cinta de la pista, los karts, la cámara y las chispas |
| `ui/` | Garage, sala online, tablero, pausa y resultados |
| `online/` | La sala y la carrera entre varias compus: [cómo funciona](online/README.md) |

## Pistas

| Pista | Qué tiene |
|---|---|
| Vuelta a la manzana | el barrio: lomos de burro, la canchita y el bondi |
| El escritorio | del tamaño de un clip, entre el mate y el teclado |
| Recreo en la Técnica | la escuela de las peleas: se corre por el pasillo de las aulas, el patio en pleno acto y el fondo del taller |
| Monte Grande | al atardecer: la recta de la estación con el tren al lado, la vuelta al tanque, la calle Alem y la vieja colonia |

## Modos

| Modo | Cómo es |
|---|---|
| Carrera | tres vueltas y gana el primero |
| Eliminación | una vuelta por rival: en cada una queda afuera el último |
| Contra el reloj | solo y sin cajas, contra el fantasma de tu mejor vuelta (`fantasma.ts`, se guarda en el navegador) |

Se elige en el garage; online, el que armó la sala elige entre las dos primeras.

## El turbo

Un turbo arriba de otro sube un nivel, hasta ×3: `darTurbo` en `motor/kart.ts` es el único lugar que los da. Salen
del derrape, de un truco (saltar de nuevo en el aire, en una rampa), de ir pegado atrás de otro, de las flechas
del piso, de la largada y del Hotfix. Se pierden al frenar, contra la pared o con un golpe.

Un barril o la birra en el camino frenan al bug y a los barriles de los demás (`frenarTiros`, `motor/poderes.ts`).

Los números para ajustar cómo se siente están en `motor/constantes.ts`, y qué tan bien maneja la CPU en
cada dificultad, en `MANEJO` (`motor/cpu.ts`).

## Dónde queda cada cosa

Dentro de la pista un lugar son dos números: `s`, los metros desde la largada, y `d`, los metros desde el
medio, **positivo a la izquierda**. `puntoEn` pasa de ahí al mundo y `ubicar`, al revés.

## Sumar una pista

1. Una carpeta en `pistas/` con el id. Aparece sola en el garage.
2. `datos.ts`: los puntos por donde pasa, en orden y con la largada primero. Sale una curva cerrada.
   En `flechas`, las de turbo: en una recta y lejos de cajas y rampas. Las curvas, de 15 m de radio para arriba, y entre un tramo y otro, 25 m por lo menos.
3. `decorado.ts`: recibe una `Obra` (cajas, cilindros, bochas) y la pista. `Terreno` dice qué lugares quedan
   libres. Todo se une en pocas mallas, así que se puede poner mucho sin perder fps.
4. `carteles.ts`: los dibujos en una sola textura, y dónde va cada uno.
5. `Extras.tsx`: lo que se mueve o lleva dibujo.
6. `ficha.ts`, con `export default`: nombre, colores, luz y bruma. En `colores.tramos`, los pedazos con otro piso
   (el pasillo, los adoquines, la tierra).

Para no empezar de cero: `escena/calle.ts` (casas, autos, árboles, postes, gente), `escena/Luces.tsx` (lo que
alumbra), `escena/Bandera.tsx` y los dibujos de los escenarios de las peleas (`stages/*/atlas.ts`).

`npm test` avisa si es muy larga o cerrada, si dos tramos se pisan, si algo quedó en el camino o si un
cartel no entra en la textura.

## Sumar un poder

Su nombre en `Poder` (`motor/tipos.ts`), el texto en `PODERES`, cuánto sale según el puesto en `PESOS` y qué
hace en `usarPoder` (`motor/poderes.ts`). El dibujito va en `ui/IconoDePoder.tsx`. TypeScript marca lo que falte.

## El kart de un personaje nuevo

Un personaje nuevo corre solo, con los colores de su ficha. Lo que lleva atrás (el barril, la bolsa de papas) está
en `escena/modeloKart.ts`. La velocidad de la ficha es la punta, la fuerza es el arranque y cuánto empuja, y el
aguante, qué rápido se repone de un golpe.
