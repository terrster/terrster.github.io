import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_INTENTOS, PERSONAS, almacenEnMemoria, apartadoVencido, correrRafaga, espera, pagar } from './index.js';

test('la espera crece, tiene tope y varía', () => {
  assert.deepEqual([1, 2, 3, 9].map((i) => espera(i, () => 1)), [50, 100, 200, 800]);
  assert.equal(espera(3, () => 0), 0);
});

test('500 personas: con control se vende una vez y todos reciben respuesta', async () => {
  const { sin, con } = await correrRafaga(almacenEnMemoria(), { vaporera: 'v' });
  assert.equal(con.ventas, 1);
  assert.equal(con.cobros, 1);
  assert.equal(con.personas.filter((p) => p.resultado === 'vendido').length, 1);
  assert.equal(con.personas.length, PERSONAS);
  assert.ok(con.personas.every((p) => p.intentos.length <= MAX_INTENTOS));
  assert.ok(con.conexiones <= 50);
  assert.equal(sin.ventas, sin.cobros, 'sin control se reporta lo que pasó, sin forzarlo');
});

test('si ya se vendió, contesta sin volver a intentar', async () => {
  const { con } = await correrRafaga(almacenEnMemoria(), { vaporera: 'v' });
  for (const p of con.personas.filter((x) => x.resultado === 'agotado')) assert.equal(p.intentos.at(-1).espera, undefined);
});

// La red se cae al azar, a veces antes y a veces después de que la operación sí entró.
test('con la red fallando nunca vende dos ni deja a alguien pagado sin tamal', async () => {
  for (let vuelta = 0; vuelta < 40; vuelta++) {
    const bueno = almacenEnMemoria({ latencia: () => 0 });
    const falla = { ...bueno };
    for (const op of ['leer', 'apartar', 'vender', 'soltar', 'cobrar', 'devolver']) {
      falla[op] = async (...datos) => {
        if (Math.random() < 0.12) throw new Error('red');
        const r = await bueno[op](...datos);
        if (Math.random() < 0.12) throw new Error('red');
        return r;
      };
    }
    const { con } = await correrRafaga(falla, { vaporera: 'v', personas: 40, pausaMs: 0, llegadaMs: 0, apartadoMs: 15 });
    assert.ok(con.ventas <= 1);
    const porRevisar = con.personas.filter((p) => p.resultado === 'por_revisar').length;
    assert.ok(con.cobros - con.ventas <= porRevisar, `cobros ${con.cobros}, ventas ${con.ventas}, por revisar ${porRevisar}`);
    assert.equal(con.personas.filter((p) => p.resultado === 'vendido').length <= con.ventas, true);
  }
});

test('muchos clics con la misma llave cobran una vez', async () => {
  const almacen = almacenEnMemoria();
  const r = await Promise.all([1, 2, 3, 4, 5].map(() => pagar(almacen, 'c')));
  assert.equal(new Set(r.map((x) => x.recibo)).size, 1);
  assert.equal(r.filter((x) => !x.repetido).length, 1);
  const { sin, con } = await pagar(almacen, 'c');
  assert.deepEqual([sin, con], [150, 25]);
});

test('el cajero lento pierde el apartado y devuelve el dinero', async () => {
  const r = await apartadoVencido(almacenEnMemoria(), 't', { apartadoMs: 100, tardaMs: 300 });
  assert.deepEqual([r.ventas, r.cobros, r.cobrado, r.devoluciones], [1, 1, 25, 1]);
});
