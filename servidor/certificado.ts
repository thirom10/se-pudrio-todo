/**
 * Un certificado para probar en casa con https: el navegador presta el movimiento y la cámara del celular solo así.
 * Se inventa cada vez que se prende y no sirve para nada más, por eso el navegador avisa que no lo conoce. Son los
 * pocos campos que hacen falta, escritos a mano (DER), para no instalar nada.
 */
import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';

const parte = (tipo: number, ...adentro: Uint8Array[]): Buffer => {
  const cuerpo = Buffer.concat(adentro);
  const n = cuerpo.length;
  const largo = n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255];
  return Buffer.concat([Buffer.from([tipo, ...largo]), cuerpo]);
};
const lista = (...x: Uint8Array[]) => parte(0x30, ...x);
const codigo = (hex: string) => parte(0x06, Buffer.from(hex, 'hex'));
const texto = (t: string) => parte(0x0c, Buffer.from(t));
const fecha = (d: Date) =>
  parte(0x17, Buffer.from(`${d.toISOString().replace(/[-:T]/g, '').slice(2, 14)}Z`));

/** ecdsa-with-SHA256. */
const FIRMA = lista(codigo('2a8648ce3d040302'));
const DIA = 86_400_000;

export function inventarCertificado(ip: string, ahora = new Date()): { key: string; cert: string } {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const nombre = lista(parte(0x31, lista(codigo('550403'), texto('Se Pudrió Todo, en casa'))));
  const extension = (id: string, valor: Buffer) => lista(codigo(id), parte(0x04, valor));
  const serie = randomBytes(8);
  // Positivo y sin ceros adelante.
  serie[0] = (serie[0]! & 0x3f) | 0x40;
  const datos = lista(
    parte(0xa0, parte(0x02, Buffer.from([2]))),
    parte(0x02, serie),
    FIRMA,
    nombre,
    lista(fecha(new Date(+ahora - DIA)), fecha(new Date(+ahora + 30 * DIA))),
    nombre,
    publicKey.export({ type: 'spki', format: 'der' }),
    parte(
      0xa3,
      lista(
        // Para qué dirección vale (subjectAltName) y que es de un servidor (extKeyUsage).
        extension('551d11', lista(parte(0x87, Buffer.from(ip.split('.').map(Number))))),
        extension('551d25', lista(codigo('2b06010505070301'))),
      ),
    ),
  );
  const firma = sign('sha256', datos, privateKey);
  const der = lista(datos, FIRMA, parte(0x03, Buffer.from([0]), firma));
  const renglones = der.toString('base64').match(/.{1,64}/g)!;
  return {
    key: privateKey.export({ type: 'pkcs8', format: 'pem' }) as string,
    cert: `-----BEGIN CERTIFICATE-----\n${renglones.join('\n')}\n-----END CERTIFICATE-----\n`,
  };
}
