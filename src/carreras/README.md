# Carreras

Karts con los personajes del juego, contra la CPU u [online](online/README.md): tres vueltas, derrapes con turbo, saltos y poderes.
Entra por **¿A qué jugamos?** o con `?juego=carreras`.

| Carpeta | Qué tiene |
|---|---|
| `motor/` | La física, los poderes, la CPU y las vueltas. TypeScript puro, a 60 ticks por segundo y con azar por semilla: los mismos volantes dan la misma carrera |
| `pistas/` | Una carpeta por pista: trazado, decorado, carteles y ficha |
| `escena/` | El dibujo 3D: la cinta de la pista, los karts, la cámara y las chispas |
| `ui/` | Garage, sala online, tablero, pausa y resultados |
| `online/` | La sala y la carrera entre varias compus: [cómo funciona](online/README.md) |

Los números para ajustar cómo se siente están en `motor/constantes.ts`, y qué tan bien maneja la CPU en
cada dificultad, en `MANEJO` (`motor/cpu.ts`).

## Dónde queda cada cosa

Dentro de la pista un lugar son dos números: `s`, los metros desde la largada, y `d`, los metros desde el
medio, **positivo a la izquierda**. `puntoEn` pasa de ahí al mundo y `ubicar`, al revés.

## Sumar una pista

1. Una carpeta en `pistas/` con el id. Aparece sola en el garage.
2. `datos.ts`: los puntos por donde pasa, en orden y con la largada primero. Sale una curva cerrada.
   Las curvas, de 15 m de radio para arriba, y entre un tramo y otro, 25 m por lo menos.
3. `decorado.ts`: recibe una `Obra` (cajas, cilindros, bochas) y la pista. `Terreno` dice qué lugares quedan
   libres. Todo se une en pocas mallas, así que se puede poner mucho sin perder fps.
4. `carteles.ts`: los dibujos en una sola textura, y dónde va cada uno.
5. `Extras.tsx`: lo que se mueve o lleva dibujo.
6. `ficha.ts`, con `export default`: nombre, colores, luz y bruma.

`npm test` avisa si es muy larga o cerrada, si dos tramos se pisan, si algo quedó en el camino o si un
cartel no entra en la textura.

## Sumar un poder

Su nombre en `Poder` (`motor/tipos.ts`), el texto en `PODERES`, cuánto sale según el puesto en `PESOS` y qué
hace en `usarPoder` (`motor/poderes.ts`). El dibujito va en `ui/IconoDePoder.tsx`. TypeScript marca lo que falte.

## El kart de un personaje nuevo

Un personaje nuevo corre solo, con los colores de su ficha. Lo que lleva atrás (el barril, la bolsa de papas) está
en `escena/modeloKart.ts`. La velocidad de la ficha es la punta, la fuerza es el arranque y cuánto empuja, y el
aguante, qué rápido se repone de un golpe.
