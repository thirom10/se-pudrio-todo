# Carreras online

Uno arma la sala, pasa el link y corren hasta seis, cada uno en su compu. Los lugares libres los puede
llenar la CPU.

```
 invitado ── volantes ──▶ jefe ──▶ volantes confirmados de todos ──▶ cada invitado
```

El **jefe** es el que armó la sala. Todos se conectan directo con él (WebRTC, en estrella) con lo mismo que
usan las peleas de más de dos: [`grupo.ts`](../../online/grupo.ts) y el [servidor de salas](../../../servidor/README.md).

## Por qué no se siente el lag

El motor es determinístico: con los mismos volantes da siempre la misma carrera. Por eso no viajan
posiciones, solo volantes (2 bytes por persona y por tick), y cada compu calcula todo.

1. Tu kart responde al instante: no espera a nadie.
2. De los demás se supone que siguen igual. Cuando llega lo que hicieron de verdad y era otra cosa, se
   rehace desde ahí y el kart se acomoda de a poco, sin saltar.
3. El jefe confirma cada tick con los volantes de todos. Si a los 200 ms falta alguno, repite lo último que
   apretó, y pasado medio segundo lo maneja la CPU hasta que vuelva.

Así una conexión mala perjudica solo al que la tiene, y las carreras no se frenan.

## Qué pasa si…

| | |
|---|---|
| se corta uno | sigue la CPU con su kart, y si vuelve lo agarra donde está |
| se va uno | sigue la CPU; su lugar en la sala queda libre |
| entra alguien en plena carrera | espera en la sala y corre la próxima |
| se va el jefe | cada uno termina su carrera contra la CPU y la sala se cierra |
| el jefe mira otra pestaña | la carrera sigue ([`latido.ts`](../../online/enVivo/latido.ts)) |
| dos compus calculan distinto | se nota por la huella, cada dos segundos, y el jefe manda su carrera entera |

## Qué hay en cada archivo

| Archivo | Qué hace |
|---|---|
| `volantes.ts` | el volante en bits |
| `corrida.ts` | qué hay que saber de una carrera para jugarla en vivo |
| `mensajes.ts`, `useSala.ts` | lo que se dicen y el estado de la sala |

Lo que no sabe de carreras está en `src/online/enVivo`, y lo usa también el
[todos contra todos](../../bardo/README.md):

| Archivo | Qué hace |
|---|---|
| `corrida.ts` | los dos lados: el que confirma (jefe) y los demás |
| `linea.ts` | la partida confirmada y la que se ve, y cómo se corrige |
| `paquetes.ts` | los paquetes que viajan |
| `latido.ts` | un reloj que anda con la pestaña tapada |

## Mantenerlo

Pistas, poderes y ajustes de manejo no necesitan nada especial, salvo que `motor/` dé lo mismo en todos los
navegadores: nada de `Math.random`, relojes ni `Math.sin`, `Math.pow` y parecidas. Para ángulos está
[`cuentas.ts`](../motor/cuentas.ts). Lo cuida `pureza.test.ts`.

Si al estado de la carrera se le suma una lista o un objeto que cambia por adentro, hay que copiarlo en
[`copiar.ts`](../motor/copiar.ts); la prueba avisa si falta.
