import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearApp, manejarErrores } from '../src/app.js';
import { almacenEnMemoria } from '../src/almacen.js';

let servidor, base;
before(async () => {
  const app = crearApp(almacenEnMemoria());
  app.use(manejarErrores);
  servidor = app.listen(0);
  await new Promise((r) => servidor.once('listening', r));
  base = `http://localhost:${servidor.address().port}/api/peticiones`;
});
after(() => servidor.close());

const respuestas = { usuario: 'equipo', impacto: 'dinero', fecha: 'semana', hoy: 'amano', datos: 'no', conexiones: 'uno' };
const enviar = (body) => fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body });

test('guarda una petición y la devuelve por id', async () => {
  const creada = await enviar(JSON.stringify({ peticion: 'Subir documentos del cliente', respuestas, alcance: { nivel: 99 } }));
  assert.equal(creada.status, 201);
  const { id, alcance } = await creada.json();
  assert.equal(alcance.nivel, 2, 'ignora el alcance que mande el navegador');
  const leida = await (await fetch(`${base}/${id}`)).json();
  assert.equal(leida.peticion, 'Subir documentos del cliente');
});

test('contesta errores claros', async () => {
  assert.equal((await enviar(JSON.stringify({ peticion: 'x' }))).status, 400);
  assert.equal((await enviar('{roto')).status, 400);
  assert.equal((await fetch(`${base}/no-existe`)).status, 404);
});
