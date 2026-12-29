import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { apartadoVencido, correrRafaga } from '@tamal/motor';
import { crearApp, manejarErrores } from '../src/app.js';
import { memoriaParaApi } from '../src/memoria.js';
import { almacenEnMongo } from '../src/mongo.js';

// Con MONGO_PRUEBAS todo esto corre contra una base real. Usa una base vacía.
const { MONGO_PRUEBAS } = process.env;
let servidor, base, almacen;
before(async () => {
  almacen = MONGO_PRUEBAS ? await almacenEnMongo(MONGO_PRUEBAS) : memoriaParaApi();
  const app = crearApp(almacen);
  app.use(manejarErrores);
  servidor = app.listen(0);
  await new Promise((r) => servidor.once('listening', r));
  base = `http://localhost:${servidor.address().port}/api`;
});
after(async () => { servidor.close(); await almacen.cerrar?.(); });

function navegador() {
  let cookie = '';
  return async (ruta, body) => {
    const res = await fetch(base + ruta, { method: body ? 'POST' : 'GET', headers: { cookie, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    return { estado: res.status, espera: res.headers.get('retry-after'), cuerpo: await res.json() };
  };
}

test('diez ráfagas de 500: con control nunca vende más de uno', async (t) => {
  for (let i = 0; i < 10; i++) {
    const { sin, con } = await correrRafaga(almacen, { vaporera: randomUUID(), pausaMs: i % 2 ? 0 : 30 });
    t.diagnostic(`pausa ${i % 2 ? 0 : 30} ms: sin control ${sin.ventas}, con control ${con.ventas}, pico de conexiones ${con.conexiones}, ${sin.ms} y ${con.ms} ms`);
    assert.equal(con.ventas, 1);
    assert.equal(con.cobros, 1);
    assert.equal(con.personas.length, 500);
    assert.ok(con.personas.every((p) => p.intentos.length <= 4 && p.resultado !== 'error'));
    assert.equal(sin.ventas, sin.cobros);
  }
});

test('el apartado vencido termina con una venta y una devolución', async () => {
  const r = await apartadoVencido(almacen, `falla:${randomUUID()}`, { apartadoMs: 200, tardaMs: 600 });
  assert.deepEqual([r.ventas, r.cobros, r.devoluciones], [1, 1, 1]);
});

test('una corrida por visita y las vaporeras son privadas', async () => {
  const yo = navegador(), otro = navegador();
  await yo('/puesto');
  const r = await Promise.all([1, 2, 3].map(() => yo('/rafagas', {})));
  assert.deepEqual(r.map((x) => x.estado).toSorted(), [201, 429, 429]);
  assert.ok(Number(r.find((x) => x.estado === 429).espera) > 0);
  const { _id } = r.find((x) => x.estado === 201).cuerpo;
  assert.equal((await yo(`/vaporeras/${_id}`)).cuerpo.con.personas.length, 500);
  assert.equal((await otro(`/vaporeras/${_id}`)).estado, 404);
  const { vaporeras } = (await yo('/puesto')).cuerpo;
  assert.equal(vaporeras.length, 1);
  assert.equal(vaporeras[0].con.personas, undefined);
  assert.equal((await yo('/rafagas', { pausa: false })).cuerpo.pausaMs, 0, 'el permiso se soltó');
});

test('no caben más de dos corridas en todo el servidor', async () => {
  const gente = [navegador(), navegador(), navegador(), navegador()];
  const r = await Promise.all(gente.map((n) => n('/rafagas', {})));
  assert.deepEqual(r.map((x) => x.estado).toSorted(), [201, 201, 429, 429]);
});

test('un permiso abandonado vence solo', async () => {
  const clave = `prueba:${randomUUID()}`;
  const vieja = await almacen.tomarPermiso(clave, 150);
  assert.equal(await almacen.tomarPermiso(clave, 150), null);
  await new Promise((r) => setTimeout(r, 250));
  const nueva = await almacen.tomarPermiso(clave, 5000);
  assert.ok(nueva);
  await almacen.soltarPermiso(clave, vieja);
  assert.equal(await almacen.tomarPermiso(clave, 5000), null, 'la ficha vieja no suelta el permiso nuevo');
});

test('clics encimados cobran una vez con llave', async () => {
  const yo = navegador();
  await yo('/puesto');
  const cuenta = randomUUID();
  const r = await Promise.all(Array.from({ length: 8 }, () => yo('/pagos', { cuenta })));
  assert.equal(new Set(r.map((x) => x.cuerpo.recibo)).size, 1);
  const { sin, con } = (await yo('/pagos', { cuenta })).cuerpo;
  assert.deepEqual([sin, con], [225, 25]);
  assert.equal((await yo('/pagos', { cuenta: 'x' })).estado, 400);
});
