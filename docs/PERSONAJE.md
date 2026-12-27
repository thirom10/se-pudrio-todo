# Cómo agregar un personaje

Una ficha es todo lo que el juego necesita saber de un personaje: sus stats, su frame data, el
especial, el X-ray, qué dice, cuál es su final y de qué color es el modelo de bloques provisorio.

**Agregar un personaje = copiar una carpeta y completar `ficha.ts`. Nunca hay que tocar
`src/engine/`.** El registro (`src/characters/registro.ts`) lee solo todas las carpetas con
`import.meta.glob`, así que tampoco hay que inscribir el personaje en ninguna lista.

## Paso a paso

1. Copiá una carpeta existente: `src/characters/juan` → `src/characters/darian`.
2. Cambiá el campo `id` de la ficha para que sea **exactamente** el nombre de la carpeta:
   minúscula, sin tildes, sin espacios, sin guiones bajos (`darian`, no `Darian` ni `ezequiel_2`).
3. Escribí el resto de los campos (abajo está qué significa cada uno).
4. Corré los tests:
   ```bash
   npm test
   ```
   Si la ficha tiene un problema, el error dice la carpeta y qué campo está roto. Con la ficha
   bien, ya aparece sola en la lista de personajes.
5. Cuando Pollo entregue el modelo, tirás `modelo.glb` dentro de la carpeta y, si querés,
   la carpeta `voces/` con los audios grabados. No cambia nada el código.

El cuerpo de bloques sale de los `colores` y la fuerza. Para darle proporciones, peinado, anteojos,
manga corta, bermudas, remera over, jean baggy, tatuajes o túnica, sumá una entrada con su `id` en
`src/scenes/cuerpo.ts`.

En el selector aparece solo, en el primer casillero con candado, con su foto sacada del modelo. Si
querés que tenga algo en la mano o una pose propia, sumá una entrada con su `id` en
`src/scenes/EnLaMano.tsx` y en `src/scenes/posesSeleccion.ts` (sin eso queda parado y festeja con los
brazos arriba).

## La ficha, campo por campo

Todo va tipado por `Ficha` en `src/characters/ficha.ts`. Las unidades son las del motor
(`src/engine/types.ts`): **metros**, **ticks de 1/60 de segundo** y **daño sobre 100 puntos de vida**.

| Campo | Qué es |
| --- | --- |
| `id` | El nombre de la carpeta. |
| `nombre` | Cómo se ve en pantalla (puede llevar tildes y mayúsculas). |
| `rol` | Una línea de quién es, para la selección y los finales. |
| `stats` | `velocidad`, `fuerza`, `aguante`, enteros de **1 a 10** (5 es el promedio). |
| `ataques` | Las ocho ranuras del motor, con su frame data. |
| `especial` | Nombre, descripción y qué ranura usa; si querés, su frame data propio en `datos` (lo lee `ataqueDelEspecial`, si no toma el de `ataques[ranura]`). `entrada` es la secuencia que lo dispara (ver abajo). |
| `xray` | Nombre, descripción y las animaciones `xray_*` en orden. `daño` es opcional y se ignora: el X-ray hace siempre el 30% de la vida máxima del rival. |
| `cadenas` | Opcional. A qué ranuras cancela cada ataque al conectar; reemplaza la tabla default del motor por ranura (ver `src/engine/README.md`). |
| `frases` | `intro`, `victoria`, `derrota`, `golpe` (y `especial` opcional): arrays de strings. |
| `entrada` | Opcional. El guion de su entrada, antes de la pelea (ver "La entrada"). Sin esto entra caminando y dice su primera frase de `intro`. |
| `final` | El texto del final (descripción y respaldo), sus `personajes` por id y el `guion` de la escena de victoria actuada (ver abajo). |
| `colores` | Hex (`#1a2b3c`) del modelo de bloques: `primario` (remera), `secundario` (pantalón), `piel`, `pelo`, `acento` (el color del nombre en el HUD). |
| `jugable` | `false` si el personaje sólo aparece en cinemáticas (como Esmeralda en el final de Juan). |
| `modelo` / `voces` | Opcionales; por convención se llaman `modelo.glb` y `voces/` dentro de la carpeta del personaje. |

Los `stats` van al motor así: `velocidad → speed`, `fuerza → strength`, `aguante → stamina`.
`fichaAFighter(ficha)` hace esa traducción; el resto de la ficha lo consume la UI y las cinemáticas.

## La entrada del especial

`especial.entrada` dice qué secuencia dispara la ranura `special`, con direcciones **relativas a
hacia dónde mira** el personaje (`forward` = hacia el rival):

```ts
especial: {
  nombre: 'Embestida con el hombro',
  descripcion: 'Baja el hombro y se lleva puesto al rival.',
  ranura: 'special',
  pose: 'embestida', // cómo se ve en pelea (opcional)
  entrada: { motion: ['down', 'forward'], button: 'punch' }, // ↓ → + puño
},
```

- Direcciones: `down`, `forward`, `back`, `up`, `down-forward`, `down-back`. Las diagonales del
  joystick cuentan para las rectas (↓ ↘ → vale como ↓ →).
- Botón: `punch` (J o K), `kick` (U o I), o uno exacto: `punchLight`, `punchHeavy`, `kickLight`,
  `kickHeavy`.
- Hay tolerancia: cada paso hasta 10 ticks después del anterior y el botón hasta 6 ticks después
  del último paso. La validación rechaza direcciones o botones que no existen.
- Si el especial tiene que avanzar (una embestida, una barrida), poné `advance` en su frame data:
  metros por tick que avanza durante el startup y la fase activa.
- `especial.pose` (opcional, solo visual) elige la animación del especial en pelea:
  `'embestida'` (inclinado, hombro de adelante al frente y bajo, brazos recogidos, piernas
  empujando; se endereza en el recovery), `'barrida'` (al ras del piso con la pierna estirada),
  `'palma'` (empujón de sumo con la mano abierta), `'panzazo'` (se tira con la panza), `'lanzar'` (tira algo por arriba del hombro), `'revolear'` (lo larga desde abajo, en arco) o `'patada'` (patada alta, la que se usa si falta). La validación rechaza otros valores.
- Un ataque con `knockdown` tira al rival y la caída se frena con la fricción del piso: viaja
  ~1x su `pushback`, no hasta la pared.

Thiago: embestida con el hombro (↓ → + puño, `pose: 'embestida'`, avanza, tira, castigable en
bloqueo). Juan: barrida rápida (↓ → + patada, `pose: 'barrida'`, baja, rápida, tira). Mateo: palmazo
de sumo (↓ → + puño, `pose: 'palma'`, lo manda lejos sin tirarlo). Workill: panzazo (↓ → + puño,
`pose: 'panzazo'`, avanza, tira, castigable en bloqueo). Mariano: llave fija (↓ → + puño,
`pose: 'lanzar'`, con `proyectil`).

## Especiales extra y proyectiles

Además del `especial`, una ficha puede declarar `especiales`: una lista de especiales con su
propia secuencia. `fichaAFighter` los pasa al motor como `extraSpecials`; en pelea corren en la
ranura `special` con su propio frame data y `FighterSnapshot.specialId` vale su `id`.

```ts
especiales: [
  {
    id: 'botella', // minúscula, único, distinto de 'special'
    nombre: 'Botellazo',
    descripcion: 'Saca una botella de cerveza y se la revolea.',
    entrada: { motion: ['down', 'back'], button: 'punch' }, // ↓ ← + puño (relativo al facing)
        pose: 'lanzar', // solo visual, como en `especial.pose`
    datos: ataque({ startup: 14, active: 2, recovery: 20, damage: 8, pushback: 0, hitstun: 0, blockstun: 0 }),
    proyectil: { tipo: 'botella', mancha: 'cerveza' },
  },
],
```

- `entrada` y `datos` son obligatorios. La entrada no puede repetir la de otro especial (ni la de
  `especial.entrada`). Si dos secuencias coinciden a la vez gana la más larga.
- Con `proyectil` (acá o en `especial`), en el primer tick activo sale un objeto de la mano (`kind` =
  `tipo`) que vuela y pega como los objetos del escenario, con el `damage` de `datos` (la cuarta parte si
  lo bloquean). Por eso el ataque puede no tener hitbox. `velocidad` y `arco` cambian cómo vuela: más
  arco es más lento de llegar, pero cae de arriba. El dibujo va por `tipo` en `src/scenes/objetos.ts` y
  `ObjetosTirables.tsx`, y se ve en la mano mientras lleva el brazo para atrás.
- Si no le pega a nadie queda en el piso y lo puede levantar cualquiera de los dos con H; al tirar otro,
  el que había quedado desaparece. Con `mancha: 'cerveza'`, si toca el piso sin pegarle a nadie deja una mancha de
  3 s: el que la pisa (cualquiera, también el que la tiró) se resbala y queda en el piso, donde
  el rival le puede pegar una vez con un golpe bajo.
- Sin `proyectil`, `datos` necesita hitbox como cualquier ataque.

- Si el `especial` es de tirar algo, la CPU pelea de lejos con ese personaje (`zoner` en
  `src/engine/ai.ts`).

Thiago: `botella` (↓ ← + puño). Mariano: `casco` (↓ ← + puño), además de la llave, que es su `especial`.

## Frame data de un ataque

Cada ranura es un `AttackData` del motor. `ataque()` es un atajo para no escribir la estructura
a mano:

```ts
punch_light: ataque({
  startup: 6, // ticks hasta que el golpe puede conectar (6 ticks = 0,1 s)
  active: 4, // ticks en los que la hitbox está viva
  recovery: 11, // ticks de recuperación: si te lo bloquean, te pega gratis en esta parte
  damage: 6, // puntos sobre 100 de vida
  pushback: 0.5, // metros que se corre al rival
  hitstun: 13, // ticks que el rival queda aturdido
  blockstun: 9, // ticks que el rival queda bloqueando
  level: 'mid', // 'high' se esquiva agachado, 'low' se bloquea agachado, 'mid' de las dos formas
  heavy: false, // golpe fuerte
  knockdown: false, // si conecta, tira al piso
  hitbox: { x: 0.4, y: 1.3, w: 0.8, h: 0.34 },
}),
```

Las cajas se miden **desde los pies del luchador, mirando hacia la derecha**: `x` crece hacia
adelante, `y` hacia arriba. `x, y` es la esquina inferior trasera de la caja, `w` el ancho y `h` el
alto. El motor las espeja cuando el luchador mira a la izquierda.

Por defecto la `hitbox` cubre toda la fase activa. Si el ataque tiene varios golpes (una ráfaga de
piñas, una doble patada), escribís las ventanas a mano con `hitboxes`; `from` y `to` son ticks
contados desde el inicio del ataque (tick 0), **inclusive**, y tienen que caer dentro de la fase
activa:

```ts
kick_heavy: ataque({
  startup: 12,
  active: 8, // fase activa: ticks 12 a 19
  recovery: 19,
  damage: 12,
  pushback: 2.0,
  hitstun: 20,
  blockstun: 15,
  heavy: true,
  hitboxes: [
    { from: 12, to: 14, box: { x: 0.4, y: 1.55, w: 0.95, h: 0.4 } },
    { from: 16, to: 19, box: { x: 0.4, y: 1.2, w: 1.0, h: 0.4 } },
  ],
}),
```

Para no inventar de cero, mirá el prototipo jugable
([club-de-peleas-de-kaca-kum-klan](https://thirom10.github.io/club-de-peleas-de-kaca-kum-klan/))
y las fichas de Thiago (grandote y pesado) y Juan (flaco y rápido).

Reglas de diseño de [PLAN.md](PLAN.md) que valida la propia ficha:

- El golpe fuerte (`punch_heavy`, `kick_heavy`) tiene que ser **más lento, con más daño, más
  empuje, más blockstun y más recovery** que su versión liviana. Si lo dejás más rápido que el jabo,
  la validación te lo avisa. Además, el fuerte tiene que ser castigable en bloqueo
  (`blockstun - recovery <= -4`) y el liviano no (`> -4`); lo prueban los tests.
- Cadenas default: liviano → liviano del otro miembro → fuerte, liviano → fuerte, gancho agachado →
  fuerte, fuerte → especial. Para que combee, el `startup` del segundo tiene que ser `<=` al
  `hitstun` del primero.
- El combo fácil (repetir J o U) usa las mismas cadenas: J, U, K, especial, y U, I. Los tests prueban
  que con cada personaje conecte entero.
- Agacharse no bloquea solo. La patada liviana y el gancho agachado tienen que llegarle al que está
  agachado: su caja baja de 0,85 m (lo prueban los tests).
- Los golpes en salto no van en la ficha: salen solos de `punch_light`, `punch_heavy`, `kick_light` y
  `kick_heavy` (mismo daño, tiempos y caja propios en `src/engine/aire.ts`).
- En la pelea 3D sirven los mismos datos: las cajas se miden sobre la línea del que pega y cuánto barre
  cada ranura para los costados sale de `SIDE_REACH` (`src/engine/constants.ts`), igual para todos.
- Un agarre no se bloquea: se suele poner `blockstun: 0`, `hitstun: 0` y `knockdown: true`.
- El X-ray hace el 30% de la vida máxima del rival para todos; la ficha solo pone nombre,
  descripción y animaciones.

### Nombres de animación

Las ranuras son los nombres de animación del `.glb` (ver [ARTE.md](ARTE.md)): `punch_light`,
`punch_heavy`, `kick_light`, `kick_heavy`, `crouch_punch`, `crouch_kick`, `grab`, `special`.
Las del X-ray empiezan con `xray_` (por ejemplo `xray_grab`, `xray_finish`); si ponés una sin el
prefijo, la validación la rechaza.

## El guion de una cinemática

Las escenas actuadas se escriben como datos en la ficha: `entrada` es la de antes de la pelea,
`final.guion` la victoria (issue #31) y `xray.guion` el X-ray (issue #30). Las interpreta `src/scenes/guion/` (`evaluar.ts` es puro y
está testeado; `ReproductorGuion.tsx` lo dibuja). El resultado son datos: sólo números y textos (si es largo, se puede armar con código,
como la ráfaga de `juan/xray.ts`).

**Unidades.** Tiempo en *ticks* (60 = 1 segundo). Distancias en metros, en coordenadas del guion:
el origen es donde está `yo` al empezar, **+x es adelante (hacia el rival)**, -x atrás, `z` hacia
la cámara e `y` hacia arriba. La escena lo espeja sola si ganaste del otro lado.

**Actores.** `'yo'` (el dueño de la ficha), `'rival'` (arranca tirado en el piso, ~1,6 m adelante)
y los ids de `invitados` (arrancan ocultos; aparecen con `visible: true`).

`Guion`: `duracion` (ticks), `invitados?` (ids de carpeta), `callaMusicaDesde?` (tick desde el que se
calla la radio, si el guion trae su música) y `pasos`. Cada paso:

| Campo | Qué hace |
|---|---|
| `desde` | Tick en que empieza. |
| `duracion` | Ticks que dura: caminar/mover, cuánto se ve la frase (default según el largo), golpe y efectos. Sin duración, `mover` es instantáneo. |
| `actor` | A quién afectan `pose`, `visible`, `mover` y `mirar` (default `yo`). |
| `pose` | `stand`, `point`, `win`, `drink`, `cheers`, `wave`, `hug`, `shout`, `ko`... (modelo de bloques). Con los `.glb` de Pollo van los nombres de animación (docs/ARTE.md); uno desconocido queda parado. Se mantiene hasta el próximo `pose`. |
| `visible` | Muestra u oculta al actor. |
| `mover` | `{ a: { x?, y?, z?, lat?, desde? }, caminando? }`: va hasta ese punto en `duracion` ticks. Con `y` queda a esa altura (un salto, arriba de una cama) hasta el próximo `mover`. `lat` es a la derecha (+) o izquierda (-) de `yo`; a diferencia de `z`, respeta con qué mano pega aunque la escena se espeje. Con `desde: 'rival'` el punto es relativo a ese actor. `caminando` pone la animación de caminar y lo hace mirar hacia donde va. |
| `girar` | Gira el cuerpo sobre sí mismo esos grados en `duracion` ticks. |
| `volcar` | Lo vuelca entero alrededor de la cintura: + adelante, - atrás (`-360` es una voltereta para atrás). |
| `tizne` | De 0 a 1: qué tan chamuscado queda, en `duracion` ticks. |
| `ritmo` | Cómo avanzan `mover`, `girar`, la utilería y la cámara del paso: `parejo` (default), `frena`, `acelera` o `suave`. |
| `mirar` | `'adelante'`, `'atras'`, `'camara'` o `{ a: 'rival' }`. |
| `camara` | `{ encuadre?, de?, con?, pos?, mira?, rapidez? }`. Encuadres: `general` (todos), `plano` (plano medio de `de`), `primer_plano` (la cara), `seguir` (lo acompaña al caminar), `dos` (`de` y `con`). `pos`/`mira` son `[x, y, z]` relativos a `de` (o al origen) y pisan el encuadre. Vale hasta el próximo paso con cámara. |
| `camara` (en movimiento) | `hasta: { pos?, mira?, fov? }` viaja hasta ahí en `duracion`; `orbita: { desde, hasta, radio, altura, radioHasta?, alturaHasta?, mira? }` da vueltas (en grados) alrededor del medio entre `de` y `con`; `objeto: 'id'` sigue a la utilería (`pos` y `mira` relativas a ella); `miraDe` mira a otro actor; `lateral: true` hace que la tercera coordenada sea `lat`; `fov` es el zoom, `inclina` ladea la cámara y `corte` entra sin barrido. |
| `linea` | `{ texto, quien?, voz? }`: subtítulo abajo con el nombre de quien habla. `voz` es el nombre del audio en `voces/` (sin extensión); si no está grabado, sólo se ve el texto. |
| `utileria` | `{ id, tipo?, accion, en?, de? }`. `accion`: `aparecer` (en `en`, o en la mano de `de`), `mover` (hasta `en` en `duracion`), `mano`, `romper`, `desaparecer`. `tipo`: `cerveza`, `botella` (en la mano va con `giro: 90`; al `romper` deja vidrios y charco), `tapita`, `corazon`, `biblia` (entre las dos manos), `resplandor`, `aureola`, `cama`, `manta`, `zetas`, `trompeta` (entre las dos manos), `notas`, `luz_cielo`; de las entradas `cielo`, `nubes`, `avion`, `tiburon`, `aleta`, `moto`, `humo_goma`; de Workill `lata` (con `giro: 90`), `chorro_lata`, `espuma`, `cigarrillo`, `cigarrillo_apagado`, `encendedor`, `bocanada`, `tufo`, `fuego`, `humareda`; de Mariano `moto_mariano`, `llave_fija`, `casco_puesto` y `huella` (los dos con `agarre: 'cabeza'`) y `mate` (con `cuelga: true`); `caja`... (los modelos están en `src/scenes/guion/utileria.tsx`; uno desconocido sale como caja). |
| `utileria` (en la mano) | `agarre: 'ambas'` la sostiene entre las dos manos; `'boca'` y `'cabeza'` la ponen ahí; `'montura'` la pega al cuerpo desde los pies, así se mueve, gira y se vuelca con él (la moto, el tiburón, las llamas); `cuelga: true` la hace colgar derecha del puño. `giro` (grados, hacia adelante) se anima con `mover` o con `accion: 'ajustar'`. Al `mover` también valen `salida` (de dónde sale) y `arco` (altura extra a mitad de camino). Suelta en el piso, `rumbo` es para dónde apunta: 0 adelante, y crece para el mismo lado que `girar`. |
| `impacto` | `{ en, tipo?, fuerza?, onda? }`: `chispas` (default), `polvo` o `tierra` en ese punto. `onda` (1 = un gancho de los buenos) suma la onda expansiva: deforma la imagen, barre el piso, levanta polvo y papeles, baja las luces y hace temblar toda la oficina. |
| `golpe` | Sólo X-ray: `{ peso, hueso: 'craneo' \| 'costillas' \| 'pelvis' \| 'ninguno', a?, rayos? }`. Con `ninguno` se ve el esqueleto sano. `rayos` son los ticks que se ve el esqueleto. El motor reparte el daño total según los pesos. |
| `efectos` | `['flash', 'camara_lenta', 'temblor', 'fundido']`. `flash` dura como mucho 12 ticks; `fundido` va a negro (y la pelea vuelve aclarándose). En la victoria la cámara lenta hace avanzar el guion al 40%; en el X-ray es sólo visual (ver abajo). |
| `puerta` | De 0 (cerrada) a 1 (abierta): la puerta del frente de la oficina, la que está detrás de la cámara. Se abre o se cierra en `duracion` ticks y entra la luz del pasillo. El hueco está en `x` de -0.9 a 0.9 y `z` 5.35; las hojas barren hasta `z` 4.3. |
| `sonido` | Efecto sintetizado: `puf`, `glu`, `campanita`, `golpe`, `anuncio` (y los del X-ray: `agarre`, `pinita`, `hueso`, `madera`, `crunch`, `silbido`, `gancho`, `caida`, `bolsazo`, `papas`, `barrilazo`, `eructo`, `pinita_rapida`, `estruendo`; y los de los finales: `puerta`, `portazo`, `beso`, `enamorado`, `chapita`, `botellazo`, `chasquido`, `bostezo`, `resorte`, `ronquido`, `jazz_1` y `jazz_2`; y del X-ray de Mateo: `huevos`, `coro`, `campanada`; de las entradas: `pasos`, `moto_llega`, `moto_regula`, `derrape`, `eructo_fuerte`, `avion`, `viento`, `tarascon`, `zambullida`; y de Workill: `lata`, `lata_cae`, `chorro`, `encendedor`, `pitada`, `exhalar`, `fuego`, `grito`, `toser`, `risa`; y de Mariano: `gong`, `moto_arranca`, `aplastada`, `sacudirse`, `cumbia`, `sorbo`). |

En la victoria la escena se arma siempre igual, en el medio de la oficina: el ganador en `x` 0, el
que perdió tirado en `x` 1.15, `z` -0.4, y la puerta del frente hacia +z. Así cada toma se compone
una sola vez. Los finales de Juan y Thiago están en su `final.ts`. Ejemplo (el de Thiago, resumido):

```ts
export const FINAL: Guion = {
  duracion: 640,
  pasos: [
    { desde: 0, duracion: 140, pose: 'senalar', mirar: 'adelante',
      camara: { corte: true, pos: [3.3, 0.36, 1.2], mira: [0.7, 0.9, -0.25] },
      linea: { texto: '¡Tomá, para que dejes de joder, asmático!' } },
    { desde: 140, pose: 'botella_mostrar', mirar: 'camara',
      utileria: { id: 'botella', tipo: 'botella', accion: 'aparecer', de: 'yo', giro: 90 } },
    { desde: 200, duracion: 120, pose: 'botella_beber', sonido: 'glu',
      camara: { corte: true, pos: [0.6, 3.3, 0.9], mira: [0, 1.7, 0] } },
    { desde: 340, duracion: 40, puerta: 1, sonido: 'puerta' },
    { desde: 340, duracion: 273, pose: 'paseo', mover: { a: { z: 6.6 } } },
  ],
};
```

Poses de los finales (modelo de bloques): `senalar`, `botella_mostrar`, `botella_destapar`,
`botella_beber`, `botella_brindis`, `botella_carga`, `botella_tiro`, `anonadado`, `beso`, `besado`,
`enamorado`, `mano_der`, `mano_izq` (de la mano), `paseo`, `paseo_der`, `paseo_izq` y `camina_ella`.
Las de Mateo y Jesús están en `src/scenes/posesMateo.ts`, las de Workill en `posesWorkill.ts` y las de
Mariano en `posesMariano.ts`, con su rapidez al lado: para otro personaje conviene copiar ese archivo y sumarlo a `posesPropias.ts`.

### La entrada

`entrada` usa los mismos pasos. Primero entra el jugador 1 (solo), después el 2 (con el otro ya parado en
su lugar) y cierra el cartel "¡A PELEAR!"; el orden está en `src/ui/intro.ts`. Para tener en cuenta:

- El origen es el medio del escenario, **+x hacia el rival** y +z hacia el frente. `yo` arranca y **tiene
  que terminar** en `x: ENTRADA_X` (-2), `z` 0, mirando `'adelante'` y en `stand`: ahí empieza la pelea.
- Se escribe para el jugador 1; para el 2 se espeja sola, giros incluidos.
- Pasa en el escenario elegido. Para entrar desde afuera, por el pasillo libre del medio (`x` entre -0,4 y
  0,4) desde +z: en la oficina hay que abrir la `puerta`, y en los otros es la calle.
- La oficina tiene cielo raso a 3,8 m: saltando, los pies no pueden pasar de los 2 m.
- Lo que no pasa en el escenario se arma bien arriba, como el cielo de Mateo (`y: 60`, con `cielo`).
- Que dure menos de diez segundos. `src/scenes/guion/entradas.test.ts` revisa todo esto.

La de Mateo (el avión y el tiburón), la de Workill (la moto) y la de Mariano (la kata) están en su
`entrada.ts`; las de Juan y
Thiago son simples por ahora.

### El guion del X-ray

`xray.guion` usa los mismos pasos, más `golpe` y `efectos` en los impactos, por ejemplo
`{ desde: 48, duracion: 24, pose: 'agarrar_pina', golpe: { peso: 8, hueso: 'craneo' }, efectos: ['flash', 'camara_lenta', 'temblor'], sonido: 'hueso' }`.

- **Motor**: `fichaAFighter` le pasa al motor `xray = { length: guion.duracion, hits }`, con un
  hit `{ tick: paso.desde, weight: golpe.peso }` por cada paso con `golpe`. El motor reparte el
  30% de la vida máxima según los pesos (8 + 8 + 14, 13 + 17...) y emite `xray_strike` en ese
  tick: la barra de vida baja golpe a golpe. Conviene que los pesos sumen 30 para leerlos como
  porcentaje. Sin `xray.guion` el motor usa su X-ray genérico y la escena el zoom de siempre.
- **Reloj**: el tick del guion es el `cinematic.tick` del motor (1 a 1), así el golpe que se ve y
  el daño caen juntos. La pelea y el reloj del round quedan congelados mientras dura.
- **Golpe**: mientras dura el paso (`duracion`, default 20) el que lo recibe (`a`, default
  `rival`) se vuelve celeste translúcido, se ve el esqueleto de bloques y el `hueso`
  (`craneo`, `costillas` o `pelvis`) se pone rojo.
- **Cámara lenta**: es visual. El tiempo del motor sigue a 60 Hz; durante `camara_lenta` las poses
  y los pedazos de utilería se animan al 40%. Para que se sienta, dejá la pose quieta unos ~24
  ticks después de cada golpe (el guion ya trae ese "tiempo lento").
- **Utilería del X-ray**: `barril` (se rompe en duelas, aros que ruedan, espuma y charco),
  `bolsa_papas` (las papas pican y ruedan, la bolsa vacía cae) `punos` (ráfaga de brazos fantasma) y `gotas_cerveza` (el chorro del
  trago). Los pedazos se calculan por fórmula (`pedazos.ts`): dependen sólo del tick.
- **Poses del X-ray** (modelo de bloques): `agarrar`, `agarrar_carga`, `agarrar_pina`,
  `colgado` (levantado del cuello), `tirar`, `sostener`, `tomar_barril`, `sostener_camina`,
  `aplastar`, `pina_der`, `pina_izq`, `pina_der_baja`, `pina_izq_baja`, `aturdido`, `sacudido`,
  `doblado`, `mareado`, `gancho_der_carga`, `gancho_der`, `gancho_izq_carga`, `gancho_izq`,
  `volteado_der`, `volteado_izq`, `tambaleo`, `casi_cae`, `reponerse`, `cayendo`, `ko_seco`,
  `ko_sacudido`, `cargar_barril`, `alzar_barril`, `jadear`, `lanzar_barril_carga`,
  `lanzar_barril`, `sacar`, `bolsa_atras`, `bolsa_arriba`, `bolsa_carga`, `bolsa_golpe`,
  `festejo_corto`, `martillo_carga`, `martillo`, `acribillado`, `como_si_nada`, `agotado`.
- **Dónde se arma**: la escena entra con un corte y se corre hacia el medio de la oficina, así la
  cámara puede dar toda la vuelta sin chocar con nada. Los guiones de Juan y Thiago están en su
  `xray.ts`, que sirven de ejemplo.
- Sin activación: lejos o con el rival en el piso sale "¡ACERCATE!"; si salta, "¡ESQUIVÓ!".

La validación revisa que cada paso termine dentro de la `duracion`, que los actores sean `yo`,
`rival` o un invitado, que las frases no estén vacías, que la utilería tenga `id` (y `tipo` al
aparecer) y que los golpes tengan peso y un hueso conocido.

## Cómo se ven los errores de validación

El registro valida todo al cargar. Si rompés algo, corta con un mensaje que nombra la carpeta:

```
La ficha de «darian» no es válida:
- darian/ficha.ts: el id «Darian» no sirve de nombre de carpeta: minúscula, sin tildes, sin espacios y sin guiones bajos
- darian/ficha.ts: el stat velocidad está fuera de la escala 1-10 (12)
- darian/ficha.ts: punch_light: la hitbox 2..4 está afuera de la fase activa 6..9
- darian/ficha.ts: el color primario «orange» no es un hexadecimal tipo #1a2b3c
- darian/ficha.ts: falta el ataque de la ranura grab
```

Y si dos carpetas se quedan con el mismo id:

```
Dos personajes se llaman «juan»: está en juan/ficha.ts y en juan2/ficha.ts. Renombrá la carpeta o el id.
```

`npm test` corre `src/characters/ficha.test.ts` (validación y traducción al motor) y
`src/characters/registro.test.ts` (registro, orden, duplicados y las fichas reales del repo).

## Agregar un escenario

Igual que con los personajes: una carpeta `src/stages/<id>/` con su `ficha.ts` y listo, el
registro (`src/stages/registro.ts`) lo toma con `import.meta.glob`.

```ts
const ficha: FichaEscenario = {
  id: 'oficina',
  nombre: 'La oficina',
  colores: { piso: '#3a3446', fondo: '#14121a', niebla: '#121522' },
  luz: { ambiental: 0.6, direccional: 1.2, posicion: { x: 3, y: 6, z: 4 } },
  spawnP1: { x: -2, y: 0, z: 0 },
  spawnP2: { x: 2, y: 0, z: 0 },
  camera: { x: 0, y: 1.65, z: 6 },
  limites: { xMin: -5, xMax: 5 },
};
export default definirEscenario(ficha);
```

`spawnP1`, `spawnP2` y `camera` son el **respaldo**: se usan cuando el `.glb` todavía no existe o
cuando al modelo le falta el empty. Cuando Pollo exporta el escenario con sus empties
(`spawn_p1`, `spawn_p2`, `camera`, `prop_<nombre>`), `leerEmpties(gltf.scene, ficha)` toma las
posiciones del mundo del modelo y avisa por escrito qué empty faltó. Como Blender exporta con
**+Y arriba**, las coordenadas ya coinciden con las de three: no hay que girar nada.

El pasillo de pelea va de **X = -5 a X = 5** sobre Y = 0 ([ARTE.md](ARTE.md)), y la validación
rechaza spawns afuera de ese rango.

### Objetos tirables

Los empties `prop_<nombre>` del `.glb` son objetos que se levantan y se tiran con H. Mientras no
haya modelo, la ficha trae el respaldo en `props` (nombre y X dentro del pasillo):

```ts
props: [
  { nombre: 'monitor', x: -3.2 },
  { nombre: 'silla', x: 3.4 },
  { nombre: 'taza', x: 4.3 },
],
```

`propsParaMotor(ficha, lectura.props)` (en `src/stages/fichaEscenario.ts`) devuelve la lista que
va a `createMatch(..., { props })`: usa los `prop_*` del modelo y, si no hay ninguno, los de la
ficha. Conviene dejarlos lejos de los spawns para que no aparezcan bajo los pies de nadie.

### Pelea 3D

Con `pelea3d` en la ficha, el escenario dice hasta dónde se camina y con qué se choca. Sin eso es un patio
vacío de 6 m de fondo. Cómo se arma: [src/stages/README.md](../src/stages/README.md#pelea-3d).

## Checklist antes de commit

- [ ] La carpeta y el `id` son iguales, en minúscula y sin tildes.
- [ ] Los tres `stats` están entre 1 y 10.
- [ ] Las ocho ranuras de `ataques` tienen frame data y hitbox.
- [ ] Los pesados son más lentos, pegan más fuerte, empujan más y castigan más.
- [ ] Hay frases de `intro`, `victoria`, `derrota` y `golpe`.
- [ ] El X-ray tiene al menos una animación `xray_*`.
- [ ] Hay un texto de `final`.
- [ ] Si hay `final.guion`, pasa la validación y las frases son las mismas que `frases.victoria`.
- [ ] `npm test`, `npm run typecheck` y `npm run lint` pasan.
