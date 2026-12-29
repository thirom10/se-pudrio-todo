import { X509Certificate, createPrivateKey } from 'node:crypto';
import { createServer, get } from 'node:https';
import type { AddressInfo } from 'node:net';
import { expect, it } from 'vitest';
import { inventarCertificado } from './certificado.ts';

it('el certificado de casa vale para esa dirección, y se puede servir con él', async () => {
  const { key, cert } = inventarCertificado('127.0.0.1');
  const leido = new X509Certificate(cert);
  expect(leido.checkIP('127.0.0.1')).toBe('127.0.0.1');
  expect(leido.checkIP('192.168.0.9')).toBeUndefined();
  expect(leido.checkPrivateKey(createPrivateKey(key))).toBe(true);
  expect(leido.verify(leido.publicKey)).toBe(true);
  expect(+new Date(leido.validTo)).toBeGreaterThan(Date.now());

  const servidor = createServer({ key, cert }, (_, res) => res.end('anda'));
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  const { port } = servidor.address() as AddressInfo;
  // Confiando solo en ese certificado, la conexión se acepta: está bien escrito y bien firmado.
  const dicho = await new Promise<string>((listo, falla) =>
    get({ host: '127.0.0.1', port, ca: cert }, (r) => r.on('data', (d) => listo(String(d)))).on(
      'error',
      falla,
    ),
  );
  expect(dicho).toBe('anda');
  servidor.close();
});
