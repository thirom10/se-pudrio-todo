# Se Pudrió Todo

Juegos 3D entre amigos, en el navegador (React + Three.js): peleas 1 vs 1, todos contra todos, carreras de
karts y tanques en un laberinto, con los mismos personajes.

- [Plan del proyecto](docs/PLAN.md)
- [Guía de arte para Blender](docs/ARTE.md)
- Prototipo jugable: [https://thirom10.github.io/club-de-peleas-de-kaca-kum-klan/](https://thirom10.github.io/se-pudrio-todo/)

## Jugar en local

```bash
npm ci
npm run dev   # abre http://localhost:5173/se-pudrio-todo/
npm test
```

Al entrar pregunta **¿A qué jugamos?**: Peleas, Todos contra todos, Carreras o Tanques. Desde el menú de cada uno,
**Cambiar de juego** vuelve a esa pregunta. Con `?juego=carreras`, `?juego=bardo` o
`?juego=tanques` se entra directo.

## Todos contra todos

Hasta ocho a la vez, cada uno en su compu, y gana el que queda en pie. En **Online** uno crea la sala y pasa el
link; cada uno elige su personaje, y el que la creó, el lugar, el tiempo (o sin límite) y con cuántos se completa
con la CPU. También se puede practicar contra la CPU.

| Acción | Teclado | Joystick |
|---|---|---|
| Moverse para cualquier lado | W A S D / flechas | stick o cruceta |
| Correr | dos toques o Shift | dos toques o L3 |
| Saltar | Espacio | stick derecho |
| Puño / fuerte | J / K | X / Y |
| Patada / fuerte | U / I | A / B |
| Cubrirse (de frente); justo a tiempo, devolver el golpe | L | RB |
| Gancho / barrida | L + J / L + U | RB + X / RB + A |
| Especiales | L + K / L + I | RB + Y / RB + B |
| Agarrar a uno, o levantar y tirar algo | H | LB |
| Cambiar de rival | Q | LT |
| ¡Se pudrió! (barra llena) | K + I | RT |

- **Con uno agarrado**: caminando lo arrastrás; J o U, rodillazo; K, al piso; H o I, lo tirás para donde
  apretás. Contra una pared o un mueble duele el triple, y al que está en el camino se lo lleva puesto.
- **Para zafar**: agarrar enseguida, o apretar de todo.
- **En rojo** (un cuarto de la vida) solo te baja un golpe fuerte, un especial, un objeto o una pared. Si zafás un
  rato, recuperás algo.
- **Con algo en la mano**, J y K pegan con eso hasta que se rompe; H lo tira.
- En la escuela y la plaza no hay paredes: hay gente mirando, que te agarra un segundo y te devuelve de un empujón.
  Contra el borde, con H, te alcanza algo para pegar.
- **A mitad de la pelea el lugar cambia** y empiezan a caer cosas: hay que salir de los círculos.
- El que cae mira a los demás; con Q (o LT) cambia a quién. Al que se le corta lo maneja la CPU hasta que vuelva.

Cómo está hecho: [src/bardo/README.md](src/bardo/README.md).

## Carreras

Se elige corredor, pista, modo y rivales. En **Carrera** son tres vueltas contra los demás personajes; en
**Eliminación**, en cada vuelta queda afuera el último; y **Contra el reloj** es solo, contra el fantasma de tu
mejor vuelta. Los mejores tiempos y el fantasma quedan guardados en el navegador.

| Acción | Teclado | Joystick |
|---|---|---|
| Acelerar | W / ↑ | A o RT |
| Frenar y marcha atrás | S / ↓ | B o LT |
| Doblar | A D / ← → | stick o cruceta |
| Saltar; doblando y manteniendo, derrapar | Espacio | RB |
| Turbo del derrape | K / X | LB |
| Usar el poder | J / Z | X |
| Tirarlo para atrás | L / C | Y, o X con el stick para abajo |
| Pausa | Esc | Start |

- **Derrape**: mientras derrapás se llena una barra. Tocá el turbo cuando está en rojo y salís empujado, hasta
  tres veces seguidas sin soltar. Si se llena del todo, se ahoga.
- **Largada**: acelerá justo antes del verde para salir con turbo. Si acelerás desde el principio, se ahoga.
- **Trucos**: en una rampa, saltá de nuevo en el aire. Si llegás a terminarlo, caés con un turbo grande.
- **Rebufo**: andá pegado atrás de otro y salís empujado. Las flechas del piso también dan turbo.
- **Niveles**: un turbo arriba de otro te lleva más rápido, hasta ×3. Se pierde al chocar fuerte o frenar.
- **Defensa**: la birra en el piso o un barril para atrás frenan al bug que te persigue.
- **Empanadas**: cada una te hace un poco más rápido, y con diez los poderes salen recargados. Un golpe te saca tres.
- **Poderes**: hotfix, bug, barril, birra derramada, firewall y lag. A los de atrás les tocan los mejores.

Cómo está hecho y cómo sumar pistas o poderes: [src/carreras/README.md](src/carreras/README.md). Para sumar
otro juego: [src/juegos/README.md](src/juegos/README.md).

## Tanques

Cada uno arriba de su tanque, en un laberinto donde las balas rebotan, visto desde atrás. Hasta ocho online,
cada uno en su compu, o contra la CPU. El último que queda gana la ronda, y gana la partida el primero que junta
tres, cinco o diez.

| Acción | Teclado | Joystick |
|---|---|---|
| Avanzar y marcha atrás | W S / ↑ ↓ | stick o cruceta |
| Doblar (en reversa, como un auto) | A D / ← → | stick o cruceta |
| Mover la cámara y apuntar | mouse | stick derecho |
| Disparar o usar el poder | clic / Espacio / J | A, X o RT |
| Volver la mira al frente | R | R3 |
| Mirar para atrás | C / K | RB |
| Ver el mapa entero | M | Select |
| Ya sin tanque, mirar a otro | Q | LT |

- **La torreta** apunta a donde mira la cámara, vaya para donde vaya el tanque. El mouse se activa con un clic y Esc
  lo suelta; en la pausa se elige qué tan rápido va. Sin mouse ni stick derecho, el cañón va siempre al frente.
- **Las balas** rebotan cinco segundos y bajan al que tocan, también al que las tiró. Hay hasta cinco por vez.
- **Los poderes** salen en cajas y se guardan veinte segundos: láser, misil teledirigido, ametralladora, granada
  y minas.
- **Para ubicarse**: cada ronda empieza mostrando el laberinto de arriba, que tiene cuatro zonas de color con algo
  gigante en cada esquina. El radar muestra al que ves, al que tenés cerca y al que acaba de disparar; pasado un
  minuto, a todos. Una flecha roja avisa por dónde viene un tiro.

Cómo está hecho: [src/tanques/README.md](src/tanques/README.md).

## Varios en esta compu

Las carreras, los tanques y el todos contra todos se juegan de a dos, tres o cuatro en la misma compu, con la pantalla
dividida. En el menú de cada uno: **Varios en esta compu**.

1. Cada uno entra apretando en su control: A en el joystick, Elegir en el celular, `Espacio` el del teclado y `Enter`
   el segundo en el teclado. El celular se conecta antes, con el [QR](#el-celular-de-joystick).
2. Con izquierda y derecha elige su personaje, y con el mismo botón avisa que está listo. Arriba y abajo cambian con
   cuántos se completa con la CPU.
3. Cuando están todos listos, cualquiera aprieta otra vez y arranca.

- **Para salir**: B, Volver, `X` o `Borrar`. También en la pausa, con **Cambiar quién juega**.
- **Si a alguien se le va el control**, se pausa. Puede volver a conectarlo, seguir con otro que esté libre o pasar al
  teclado desde la pausa. Mientras tanto lo maneja la CPU.
- **En los tanques** el mouse es del que tiene el teclado entero. Si lo comparten, la torreta se gira con dos teclas.
- **En las carreras** nadie repite personaje, y no hay contra el reloj ni se guardan récords.
- Va sin brillos, y si la compu no llega se van solas las sombras y después baja la resolución.

Dos en el mismo teclado:

| Carreras | El primero | El segundo |
|---|---|---|
| Acelerar, frenar y doblar | W A S D | flechas |
| Saltar y derrapar | Espacio | L o Num 0 |
| Turbo | F | K o Num 2 |
| Poder / para atrás | G / H | J / I o Num 1 / 3 |

| Tanques | El primero | El segundo |
|---|---|---|
| Moverse | W A S D | flechas |
| Disparar | Espacio o F | L o Num 0 |
| Girar la torreta / al frente | Q E / R | U O / P o Num 4 6 / 5 |
| Mirar para atrás / mapa | G / T | K / I o Num 2 / 8 |
| Ya sin tanque, mirar a otro | H | J o Num 1 |

| Todos contra todos | El primero | El segundo |
|---|---|---|
| Moverse | W A S D | flechas |
| Saltar / correr | E / C | P / N o Num 6 / 9 |
| Puño / fuerte | F / G | J / K o Num 1 / 2 |
| Patada / fuerte | R / T | U / I o Num 4 / 5 |
| Cubrirse | Espacio | L o Num 0 |
| Agarrar, levantar y tirar | H | O o Num 3 |
| Cambiar de rival | Q | Y o Num 7 |
| ¡Se pudrió! (barra llena) | G + T | K + I o Num 2 + 5 |

Las mismas tablas salen en el juego cuando dos comparten el teclado. Las peleas ya son de a dos en una sola pantalla, y
los mini juegos, de todos en la misma. Cómo está hecho: [src/local/README.md](src/local/README.md).

## Mini juegos

Hasta ocho en una sola pantalla, con el celular de joystick: se escanea el QR y se entra desde el navegador, sin
instalar nada. Hay catorce, de sumo de escritorio a un impostor. También **online**: con **Jugar online** se copia un
link, y cada amigo lo abre en su compu, ve el juego en su pantalla y juega con el teclado o con su celular. Sin celulares se juega con el teclado contra la CPU. El que abre la web en un celular ve solo el
joystick. Se prueba en casa con `npm run celulares`. Cómo está hecho: [src/minis/README.md](src/minis/README.md).

## Controles de las peleas

En el menú están **Jugar** (contra la CPU), **2 jugadores**, **Online**, **Práctica**, **Música**, **Opciones**
(dificultad de la CPU, volumen y pantalla completa) y **Controles**. Se recorre con W/S, las flechas, el
mouse o el joystick; Esc vuelve.

Después viene el **selector de personajes**: WASD o flechas para moverse, Enter o Espacio para elegir y
Esc para deshacer. El signo de pregunta elige al azar y los casilleros con candado son los personajes que
faltan.

Y al final el **selector de mapa**: abajo la lista (W/S o flechas, Enter para elegir) y arriba una vuelta
en cámara lenta por el escenario. Un escenario nuevo aparece solo en la lista, con su foto. Ahí mismo se
elige la **modalidad** con A/D o ←/→: clásica o 3D (también está en el menú, en **Pelea**).

Con **O** (o Select en el joystick) se abren las **opciones de la pelea**, que también están en el menú, en
**Opciones**. Valen para la clásica, la 3D y las de equipos; la práctica no tiene rounds ni reloj.

| Opción | Se puede elegir |
|---|---|
| Rounds | uno solo, al mejor de 3 (como viene) o al mejor de 5 |
| Tiempo por round | corto (60 s), normal (99 s, como viene), largo (180 s) o sin límite |

Por equipos el tiempo crece con la gente: por cada peleador después del primero son 40, 60 o 120 segundos.
Un round empatado no suma para nadie y se juega otro, salvo que la pelea sea a uno solo.

| Tecla | Acción |
|---|---|
| A / D | moverse; dos toques hacia el rival: correr; dos toques para atrás: esquivar |
| W | saltar; un toque cortito: salto corto |
| S | agacharse (para bloquear, sumale L o atrás) |
| L o mantener atrás | bloquear (con S, los golpes bajos) |
| J / K / U / I en el aire | golpe en salto |
| J / K | puño normal / puño fuerte |
| U / I | patada normal / patada fuerte |
| H | con un objeto cerca: agarrarlo; H otra vez: tirarlo |
| ↓ → + botón | movimiento especial (Thiago: ↓ → + puño, embestida con el hombro; Juan: ↓ → + patada, barrida rápida; Mateo: ↓ → + puño, palmazo de sumo; Workill: ↓ → + puño, panzazo; Mariano: ↓ → + puño, llave fija, y ↓ ← + puño, el casco) |
| K + I juntos | X-ray (con la barra llena) |
| Q | pasarle la pelea a un compañero (online, por equipos) |
| Esc | pausa |
| Tab | lista de movimientos (modo práctica) |

### Pelea 3D

La misma pelea, pero por todo el piso: se camina también para los costados, la cámara gira con los dos y se
choca contra lo que hay en cada lugar. Anda contra la CPU, de a dos, en práctica y online, también por equipos.

| | Teclado entero | J1 a medias | J2 a medias | Joystick |
|---|---|---|---|---|
| Paso al fondo / al frente | W / S cortito, o E / C | W / S cortito, o E / C | ↑ / ↓ cortito, o Y / N, o 9 / 6 | arriba / abajo cortito, o stick derecho |
| Caminar de costado | tocar y volver a apretar, manteniendo | igual | igual | igual, o mantener el stick derecho |

- Para **saltar** en el lugar hay que mantener W un instante; en diagonal salta enseguida. Agacharse sale en el
  momento.
- Los **puños** y lo que se tira van derecho: se esquivan con un paso al costado. Las **patadas** barren y
  agarran al que camina de costado. Mientras se camina de costado no se bloquea.
- Los **objetos** y los bordes frenan. Si un golpe fuerte te manda contra uno, saca 4 de vida y te deja
  aturdido un rato más, así que conviene arrinconar. Ese choque nunca deja K.O.
- Los **muebles se rompen**: aguantan entre dos y cinco golpes livianos (un fuerte vale por dos, y correr contra
  algo o tirarle un objeto, por uno). Un especial, como la embestida, o alguien que cae volando encima los rompe
  de una. Antes de romperse se van ladeando. Quedan rotos hasta que termina la pelea; en la práctica se arman
  solos a los 8 segundos. Las paredes, los árboles, los postes y la parada no se rompen, y el perro no se toca.
- **Contra la pared** te quedás ahí: ni los golpes ni los empujones te corren. Se sale caminando de costado,
  saltando o empujando para adelante. A los 7 golpes seguidos caés al piso y se corta.
- Lo que se tira pasa por arriba de lo bajo y se cae contra lo alto.
- De lo que queda entre la cámara y la pelea se ve solo la parte de abajo.

### 2 jugadores

En el menú, **2 jugadores**: eligen los dos a la vez (si eligen el mismo, el segundo va con otra ropa).
Según lo que haya enchufado:

- **Un joystick**: J1 juega con el joystick y J2 con todo el teclado, con las mismas teclas que contra la
  CPU. En el selector, Tab (o Select) los cambia de lado.
- **Dos joysticks**: uno cada uno.
- **Ninguno**: el teclado se parte al medio, como en la tabla. J1 elige con WASD y F, y J2 con las flechas
  y J o Enter.

| Acción | J1 | J2 | Joystick |
|---|---|---|---|
| Moverse | A D | ← → | stick o cruceta |
| Correr / esquivar | dos toques | dos toques | dos toques |
| Saltar / agacharse | W / S | ↑ / ↓ | arriba / abajo |
| Puño / fuerte | F / G | J / K (o 1 / 2 del numérico) | X / Y |
| Patada / fuerte | R / T | U / I (o 4 / 5) | A / B |
| Bloquear | Espacio | L (o 0) | RB |
| Objeto | H | O (o 3) | LB |
| X-ray | G + T | K + I (o 2 + 5) | RT |
| Relevo (online, por equipos) | | Q, con todo el teclado | LT |

### Online

En el menú, **Online**: uno crea la sala y le pasa el link o el código al otro. Cada uno juega en su compu
con los controles de siempre, teclado o joystick. El mapa, la modalidad (clásica o 3D), los
rounds y el tiempo los elige el que creó la sala, y el otro los ve antes de pelear. No hay pausa.

#### Por equipos

En **Online → Por equipos** entran hasta seis, cada uno en su compu, con su personaje y su barra de vida. Se
arman equipos de uno a tres, parejos o no: 2 contra 2, 2 contra 1, 3 contra 2… El que creó la sala empieza la
pelea y elige el mapa, la modalidad, los rounds y el tiempo.

- Pelea uno por lado. Con **Q** (o **LT**) el que está peleando le pasa la pelea al compañero que sigue, que
  cae desde arriba. Hay que esperar 2 segundos entre un relevo y otro, y no sale en medio de un golpe.
- El que sale guarda su vida y su barra de X-ray como estaban. Si cae uno, entra el siguiente.
- Pierde el round el equipo que se queda sin nadie. Si se acaba el tiempo, lo gana el que conserva mayor
  parte de su vida.
- En el round siguiente vuelven todos con la vida llena, arranca el primero de cada equipo y cada uno
  conserva su barra de X-ray. Los objetos rotos de la 3D siguen rotos.
- Los que esperan ven la pelea en vivo. Si alguien se desconecta, su personaje queda afuera hasta el
  final y sigue un compañero; si se va un equipo entero, gana el otro.

**Probar solo cómo se siente el lag** juega contra la CPU con la demora de una conexión real, sin
necesitar a nadie. Cómo funciona y cómo se mantiene: [docs/ONLINE.md](docs/ONLINE.md).

### Joystick

Se enchufa (o se conecta por Bluetooth) y se le aprieta un botón: recién ahí lo ve el navegador. Sirve en
todos los modos y en los menús: A o Start eligen, B vuelve y Start pausa. Contra la CPU anda a la vez que
el teclado. Si se desconecta en plena pelea, el juego se pausa.

Reconoce los de Xbox, PlayStation y Nintendo, y supone el orden más común en los USB genéricos. Si algún
botón no cae donde tiene que caer, en **Controles → Joystick** se prueban y se configuran; se recuerda por modelo.

### El celular de joystick

Para jugar en la misma compu sin joystick: **Conectar un celular**, en cualquier menú o en la pausa, muestra un QR.
El celular que lo escanea pasa a ser un joystick más, en los menús y en todos los juegos, y muestra los botones de lo
que se está jugando. Se pasa de un juego a otro, mini juegos incluidos, sin volver a escanear.

- **Peleas, 2 jugadores**: el primer celular es J1 y el segundo, J2. Con uno solo, el otro usa el teclado o un
  joystick.
- **Carreras, tanques y todos contra todos**: en [Varios en esta compu](#varios-en-esta-compu) cada celular es un
  jugador. Si juega uno solo y conectan varios, manejan al mismo.
- Si se corta el que está jugando, se pausa y le guarda el lugar.

Cómo está hecho: [src/celulares/README.md](src/celulares/README.md).

### Reglas

- **Golpe fuerte**: sale más lento, pega más, empuja más y, si te lo bloquean, quedás castigable.
- **Combo fácil**: si el golpe entra, repetir J sigue solo (J, U, K y el especial) y repetir U remata con
  I. Pega un 20% menos que encadenar a mano y no sale contra una guardia.
- **Correr**: mientras mantengas la dirección. Podés pegar o saltar desde la corrida; bloquear, recién
  después del arranque.
- **Esquivar para atrás**: al principio no te pegan, pero hasta que termina no podés hacer nada.
- **Combos**: un golpe liviano que conecta (J o U) se encadena con el otro liviano o con un fuerte (K o I).
- **Alturas**: las barridas se bloquean agachado y los golpes en salto, de pie. Agachado te pasan por
  arriba las piñas y la patada fuerte, pero te entran la patada liviana (U), el gancho (S + J) y la barrida
  (S + U) si no te cubrís.
- **Golpes en salto**: valen como golpe de arriba solo bajando de un salto entero; subiendo o en un salto
  corto se tapan de las dos formas. Uno por salto, sin perder el envión. Si conecta, al caer podés seguir el combo.
- **Escalado**: cada golpe de un combo saca menos (100%, 90%, 80%… mínimo 40%).
- **Levantarse**: tirado en el piso, sin tocar nada te levantás normal; con atrás o adelante rodás;
  con un botón de ataque te levantás pegando (castigable si lo bloquean).
- **Guardia**: varios bloqueos seguidos la rompen; se recupera si dejás de bloquear un rato.
- **Modo práctica**: el muñeco no ataca (desde la pausa lo hacés bloquear parado o agachado), la vida
  se recupera sola y la barra de X-ray arranca llena.
- **X-ray**: la barra se llena más o menos una vez por round, más rápido cuando te pegan. Con la barra
  llena, K + I juntos arranca la cinemática de X-ray del personaje (Thiago: gancho de derecha,
  gancho de izquierda y un barril de cerveza en la cabeza; Juan: más de 70 piñas que no hacen nada y una bolsa de papas; Mateo: piernas, patada y Biblia; Workill:
    lo baña en birra y lo prende con el cigarro; Mariano: piruetas, patada en la cara y le pasa la moto por
  arriba de la cabeza). No se
  bloquea y saca el 30% de la vida, repartido en los golpes, con efecto de rayos X en cada impacto.
  Si el rival salta, lo esquiva («¡ESQUIVÓ!») y se gasta la barra. Si está lejos (más de 2,5 m) o en
  el piso, no sale («¡ACERCATE!») y la barra se conserva.
- **Entradas**: antes de la pelea entra cada uno a su manera, en el escenario elegido (se saltean con Enter
  o Espacio). Mateo se tira de un avión montado en un tiburón y Workill llega en moto, se toma una birra y
  eructa; Mariano hace una kata y convida un mate; las de Thiago y Juan son simples por ahora.
- **Victoria**: el ganador actúa su escena (se puede saltar con Enter o Espacio). Thiago se toma una
  botella de cerveza, la revienta contra el piso y se va; a Juan lo viene a buscar Esmeralda; Mateo se duerme la
    siesta, Workill se prende un pucho y se ríe y Mariano festeja con las manos y se toma un mate. Al terminar:
  **Revancha** (misma pelea, sin la intro) o **Elegir personaje**.

## Gráficos, impacto y sonido

- **Calidad automática** (`src/scenes/calidad.ts`): si el equipo no llega a ~45 fps, baja la resolución y
  después apaga los efectos.
- **Pausa de impacto** (`src/ui/impacto.ts`): al conectar, la pelea se frena unos ticks (2 a 4 al bloquear,
  4 el liviano, 8 el fuerte, 18 el K.O.). Es de la partida, no del motor, que sigue determinístico.
- **Balance** (`src/ui/balance.test.ts`): CPU contra CPU con semillas fijas; avisa si alguien queda sin chances.
- **Sonido** (`src/audio/`): efectos por código y una radio en el menú y la pausa, con cinco
  estaciones originales (`estaciones.ts`), "al azar" y archivos propios. Los archivos quedan guardados en
  el navegador de cada uno, no se suben a ningún lado.
- **Rendimiento**: los materiales son mate (sin reflejos) y `src/scenes/Fundido.tsx` junta los muebles en
  una sola malla.

## Escenarios

Cada uno es una carpeta en `src/stages/` ([cómo agregar uno](src/stages/README.md)). El elegido está en
`flujo.escenario` (por defecto, la oficina). Para probar uno sin pasar por el menú:
`http://localhost:5173/se-pudrio-todo/?escenario=escuela`.

## Más

- [Cómo agregar un personaje](docs/PERSONAJE.md)
- [Cómo funciona el online](docs/ONLINE.md) y [cómo instalar el servidor de salas](servidor/README.md)
- En construcción: ver los [issues](https://github.com/thirom10/se-pudrio-todo/issues).
