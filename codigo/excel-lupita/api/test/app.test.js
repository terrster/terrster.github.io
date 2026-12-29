import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { BASE_INICIAL, FILAS, almacenEnMemoria, armarLote, planear } from '@lupita/motor';
import { crearApp, manejarErrores } from '../src/app.js';
import { almacenEnMongo } from '../src/mongo.js';

// Con MONGO_PRUEBAS corre lo mismo contra una base real. Usa una base vacía.
const { MONGO_PRUEBAS } = process.env;
let servidor, base, almacen;
before(async () => {
  almacen = MONGO_PRUEBAS ? await almacenEnMongo(MONGO_PRUEBAS) : almacenEnMemoria();
  const app = crearApp(almacen);
  app.use(manejarErrores);
  servidor = app.listen(0);
  await new Promise((r) => servidor.once('listening', r));
  base = `http://localhost:${servidor.address().port}/api`;
});
after(async () => { servidor.close(); await almacen.cerrar?.(); });

function navegador() {
  let cookie = '';
  const pedir = async (ruta, body) => {
    const res = await fetch(base + ruta, { method: body ? 'POST' : 'GET', headers: { cookie, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    return { estado: res.status, cuerpo: await res.json() };
  };
  pedir.visita = () => cookie.split('=')[1];
  return pedir;
}
const decisiones = { fechas: 'dia', 'estado:mexico': 'Ciudad de México', 'correo:exmaple.com': 'corregir', base: 'excel' };
const esperado = (clientes, d = decisiones) => { const { nuevos, cambios } = planear({ filas: FILAS, base: clientes, decisiones: d }).resumen; return { nuevos, cambios }; };
const foto = (clientes) => clientes.map((c) => [c.id, c.datos]).sort((a, b) => (a[0] < b[0] ? -1 : 1));

test('guarda lo que prometió el simulacro y deshacer regresa todo', async () => {
  const yo = navegador();
  const inicio = (await yo('/libreta')).cuerpo.clientes;
  assert.equal(inicio.length, 10);
  const promesa = esperado(inicio);
  const r = await yo('/lotes', { decisiones, esperado: promesa });
  assert.equal(r.estado, 201);
  assert.equal(r.cuerpo.clientes.length, 10 + promesa.nuevos);
  assert.equal(r.cuerpo.lotes[0].estado, 'aplicado');
  assert.equal(r.cuerpo.lotes[0].operaciones, undefined);
  const d = await yo(`/lotes/${r.cuerpo.lotes[0]._id}/deshacer`, {});
  assert.deepEqual(foto(d.cuerpo.clientes), foto(inicio));
  assert.equal((await yo(`/lotes/${r.cuerpo.lotes[0]._id}/deshacer`, {})).estado, 409);
});

test('no guarda si la base cambió desde el simulacro', async () => {
  const yo = navegador();
  const { clientes } = (await yo('/libreta')).cuerpo;
  assert.equal((await yo('/lotes', { decisiones, esperado: { nuevos: 1, cambios: 0 } })).estado, 409);
  const guardar = () => yo('/lotes', { decisiones, esperado: esperado(clientes) });
  await guardar();
  assert.equal((await guardar()).estado, 409, 'repetir el clic no duplica a nadie');
});

test('dos clics al mismo tiempo no duplican clientes', async () => {
  const yo = navegador();
  const { clientes } = (await yo('/libreta')).cuerpo;
  const promesa = esperado(clientes);
  const r = await Promise.all([1, 2, 3].map(() => yo('/lotes', { decisiones, esperado: promesa })));
  assert.deepEqual(r.map((x) => x.estado).toSorted(), [201, 409, 409]);
  assert.equal((await yo('/libreta')).cuerpo.clientes.length, 10 + promesa.nuevos);
});

test('deshacer respeta al que ya pagó', async () => {
  const yo = navegador();
  const { clientes } = (await yo('/libreta')).cuerpo;
  const { cuerpo } = await yo('/lotes', { decisiones, esperado: esperado(clientes) });
  const nuevo = cuerpo.clientes.find((c) => c.datos.debe > 0 && !c.id.startsWith('base'));
  assert.equal((await yo(`/clientes/${encodeURIComponent(nuevo.id)}/pagado`, {})).estado, 200);
  const d = (await yo(`/lotes/${cuerpo.lotes[0]._id}/deshacer`, {})).cuerpo;
  assert.deepEqual(d.lotes[0].conservados, [nuevo.datos.nombre]);
  assert.equal(d.clientes.length, 11);
  assert.equal(d.clientes.find((c) => c.id === nuevo.id).datos.debe, 0);
});

test('un guardado que se cayó a la mitad se puede continuar', async () => {
  const yo = navegador();
  await yo('/libreta');
  const visita = yo.visita();
  const plan = planear({ filas: FILAS, base: await almacen.clientes(visita), decisiones });
  const lote = armarLote({ id: randomUUID(), visita, numero: 1, creado: new Date().toISOString(), ...plan });
  await almacen.guardarLote(lote);
  for (const o of lote.operaciones.slice(0, 60)) if (o.tipo === 'nuevo') await almacen.insertar({ visita, id: o.id, datos: o.despues, version: 1, aplicados: [lote._id], deshechos: [] });
  const r = (await yo(`/lotes/${lote._id}/continuar`, {})).cuerpo;
  assert.equal(r.clientes.length, 10 + plan.resumen.nuevos);
  assert.equal(r.lotes[0].estado, 'aplicado');
});

test('las libretas son privadas y las entradas raras no pasan', async () => {
  const yo = navegador(), otro = navegador();
  assert.equal((await yo('/lotes', {})).estado, 401);
  const { clientes } = (await yo('/libreta')).cuerpo;
  const { cuerpo } = await yo('/lotes', { decisiones, esperado: esperado(clientes) });
  assert.equal((await otro('/libreta')).cuerpo.clientes.length, BASE_INICIAL.length);
  assert.equal((await otro(`/lotes/${cuerpo.lotes[0]._id}/deshacer`, {})).estado, 404);
  for (const malo of [{ decisiones: [] }, { decisiones: { fechas: { $ne: 1 } } }, { correcciones: { 9999: {} } }, { correcciones: { 2: { rol: 'admin' } } }, { correcciones: { 2: { debe: 5 } } }]) {
    assert.equal((await yo('/lotes', malo)).estado, 400, JSON.stringify(malo));
  }
  assert.equal((await yo('/libreta/nueva', {})).cuerpo.clientes.length, 10);
});
