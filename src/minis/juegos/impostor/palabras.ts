/** Las palabras secretas, por categoría. La categoría la ven todos, el impostor también. */
const lista = (nombre: string, palabras: string) => ({ nombre, palabras: palabras.split(', ') });

export const CATEGORIAS: readonly { nombre: string; palabras: readonly string[] }[] = [
  lista(
    'Comida',
    'asado, pizza, empanada, milanesa, sushi, ñoquis, choripán, ensalada, guiso, hamburguesa, locro, tarta',
  ),
  lista(
    'La oficina',
    'impresora, abrochadora, reunión, cafetera, silla, teclado, jefe, planilla, ascensor, aire acondicionado, pizarra, pasante',
  ),
  lista(
    'Animales',
    'carpincho, pingüino, elefante, gato, cocodrilo, loro, jirafa, tiburón, hormiga, caballo, murciélago, pulpo',
  ),
  lista(
    'Lugares',
    'playa, aeropuerto, hospital, cancha, supermercado, cine, cárcel, gimnasio, boliche, escuela, peluquería, subte',
  ),
  lista(
    'Trabajos',
    'bombero, dentista, programador, colectivero, astronauta, cocinero, mago, abogado, plomero, árbitro, detective, payaso',
  ),
  lista(
    'Deportes y juegos',
    'fútbol, ajedrez, natación, boxeo, truco, tenis, surf, ping pong, escondida, básquet, esgrima, bowling',
  ),
  lista(
    'Cosas de la casa',
    'heladera, espejo, inodoro, almohada, licuadora, escoba, televisor, ducha, horno, cortina, lavarropas, escalera',
  ),
  lista(
    'Fiestas y salidas',
    'cumpleaños, casamiento, karaoke, camping, Navidad, recital, carnaval, despedida de soltero, picnic, egreso, previa, Halloween',
  ),
  lista(
    'Tecnología',
    'contraseña, wifi, robot, dron, videollamada, cargador, virus, satélite, auriculares, buscador, captcha, nube',
  ),
  lista(
    'Cosas que dan miedo',
    'araña, fantasma, payaso, oscuridad, altura, zombi, tormenta, dentista, cementerio, víbora, examen, vampiro',
  ),
];
