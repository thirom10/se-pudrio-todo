# Escenarios

Una carpeta por escenario. Aparece sola en el registro: no hay que inscribir nada a mano.

| Archivo | Qué es |
|---|---|
| `ficha.ts` | nombre, colores, luz, dónde arrancan y objetos tirables |
| `Fondo.tsx` | lo que se ve en la pelea, con piso, cielo o techo y luces (exporta el componente por defecto) |
| `Frente.tsx` | lo que queda a espaldas de la cámara: sólo se ve en los X-ray y los finales |
| `escenario.glb` | el modelo de Blender, cuando esté (docs/ARTE.md) |

Las escenas dibujan `<Fondo>` y `<Frente>` de `Decorado.tsx`, que buscan los del escenario elegido.

## Elegir escenario

- `escenarios` (`registro.ts`) es la lista de fichas para mostrar: `id`, `nombre` y `descripcion`.
- `despachar({ tipo: 'escenario', id })` lo elige, desde el menú o la selección. Queda en
  `flujo.escenario` y se conserva al volver.
- `?escenario=<id>` en la dirección arranca con ese.

## Reglas

- **Centro libre**: nada entre x -6 y 6, z -3 y 3, hasta 3,6 m de alto.
- **Finales**: el ganador se va caminando hacia +z, por x entre -0,4 y 0,4, hasta z = 6,5; eso tiene que
  estar libre. Si hay una puerta, `puerta: true` en la ficha y `Frente.tsx` la abre con la prop `puerta`
  (de 0 a 1). Si hay un cordón en el camino, `cordon: { z, alto }`, para que pisen bien.
- **Fondo completo**: en los X-ray la cámara gira 360°.
- **`Fondo.tsx` no puede tapar la cámara de la pelea**, que se aleja hasta z = 13,4: lo que estorbe va en
  `Frente.tsx`.
- **Entradas**: `spawnP1` y `spawnP2` van en x = ±2, que es donde terminan. Algunas llegan por el mismo
  camino de los finales, desde z = 11, así que tiene que estar libre (la moto de Workill).
- **Menú**: con `escritoriosEnPie` tiene que haber dos asientos en x = ±2,33 (asiento a 0,5 m) y algo adelante
  de cada uno; en las entradas y en la pelea ya volaron.
- **Temblor**: lo suelto reacciona leyendo `scenes/sismo.ts`.
- **Luces**: una de ambiente con el nombre `AMBIENTE` (`scenes/Luces.tsx`) y una sola con sombra.
- **Rendimiento**: materiales mate, lo fijo adentro de `<Fundido>` y los carteles en un atlas
  (`comun/crearAtlas.ts`).

## Pelea 3D

En la modalidad 3D se camina por todo el piso y la cámara da la vuelta, así que se dibujan `Fondo` y `Frente` a
la vez. De lo que queda entre la cámara y la pelea se corta la parte de arriba (`scenes/Recorte.tsx`). Los datos
van en `pelea3d`, en la ficha:

- `limites`: el rectángulo hasta donde llega el cuerpo, y `borde`, con qué choca ahí («la pared»).
- `obstaculos`: redondos (`radio`) o rectangulares derechos (`ancho` en x, `fondo` en z), con su `alto` para lo
  que se tira. El `nombre` va con artículo, porque sale en el cartel: «¡CONTRA EL METEGOL!». Sin nombre, frena
  pero no lastima (el perro).
- `aguante`, en cada obstáculo: cuántos golpes livianos soporta antes de romperse (una silla 2, un rack 5). Sin
  esto no se rompe nunca: es lo que va en paredes, árboles y postes. Lo que se rompe tiene que estar dibujado
  adentro de un `<Rompible id="...">` con el mismo `id` (lo de `mueble` ya lo está). Así `Fundido` lo deja en su
  propia malla y `scenes/Rompibles.tsx` lo ladea, lo saca y arma los pedazos con sus mismas piezas y colores.
  Puede haber varios `<Rompible>` con el mismo `id`, para lo que tiene partes con textura en otro lado.
- `mueble`: algo que el decorado no trae y se dibuja solo en la 3D (`comun/Extras3d.tsx`). Conviene poner un par
  a unos 4 m del medio, para que haya contra qué chocar sin tapar el lugar donde arrancan.
- `pisos`: zonas más altas, como escalones y veredas. Es solo dibujo: el motor no se entera.
- `cinta`: tramos de cinta de peligro donde el límite no se ve solo.

Entre dos cosas a menos de 0,7 m no se pasa. `pelea3d.test.ts` revisa que en todos los escenarios haya lugar, que
nadie quede encerrado y que nada se atraviese.

## Los que hay

- `oficina`: la oficina de noche. El decorado está en `scenes/Oficina.tsx` y `scenes/Frente.tsx`.
- `escuela`: la vereda de la Escuela Técnica Nº1 "Malvinas Argentinas", con el kiosco de enfrente. Está
  hecha a partir de fotos del lugar.
- `plaza-monte-grande`: la calle de la plaza de Monte Grande, con el tanque de agua atrás y la estación
  enfrente. También sale de fotos.

En `comun/` está lo que comparten: cajas, gente, palomas, cosas sueltas, cielo, luz de día y el atlas de
carteles.
