import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import pokedex from '@repechaje/compartido/pokedex.json' with { type: 'json' };
import { crearApp, manejarErrores } from '../src/app.js';
import { almacenEnMemoria, almacenEnMongo } from '../src/almacen.js';
import { crearSprites } from '../src/sprites.js';
import { cargarPokedex, convertir } from '../src/pokedex.js';

// Con MONGO_PRUEBAS corre lo mismo contra una base real.
const { MONGO_PRUEBAS } = process.env;
let servidor, base, almacen;
before(async () => {
  almacen = MONGO_PRUEBAS ? await almacenEnMongo(MONGO_PRUEBAS) : almacenEnMemoria();
  const app = crearApp(almacen, { pokedex });
  app.use(manejarErrores);
  servidor = app.listen(0);
  await new Promise((r) => servidor.once('listening', r));
  base = `http://localhost:${servidor.address().port}/api`;
});
after(async () => { servidor.close(); await almacen.cerrar?.(); });

function navegador() {
  let cookie = '';
  const pedir = async (ruta, body, metodo = body === undefined ? 'GET' : 'POST') => {
    const res = await fetch(base + ruta, { method: metodo, headers: { cookie, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    const nueva = res.headers.get('set-cookie');
    if (nueva) cookie = nueva.split(';')[0];
    return { estado: res.status, cuerpo: await res.json(), nueva };
  };
  return { pedir, cookie: () => cookie, accion: (l, accion, datos) => pedir(`/leads/${l.id}/acciones`, { accion, datos, version: l.version }) };
}
const de = (cuerpo, persona) => cuerpo.leads.find((l) => l.persona === persona);

test('cada visita tiene su álbum y reiniciar conserva la cookie', async () => {
  const a = navegador(), b = navegador();
  const inicio = await a.pedir('/demo');
  assert.match(inicio.nueva, /HttpOnly; SameSite=Lax/i);
  assert.equal(inicio.cuerpo.leads.length, 17);
  await b.pedir('/demo');
  assert.notEqual(a.cookie(), b.cookie());

  await a.accion(de(inicio.cuerpo, 'Nadia Cruz'), 'evaluar');
  assert.equal(de((await a.pedir('/demo')).cuerpo, 'Nadia Cruz').etapa, 'aprobado');
  assert.equal(de((await b.pedir('/demo')).cuerpo, 'Nadia Cruz').etapa, 'evaluacion');

  const antes = a.cookie();
  assert.equal((await a.pedir('/leads', {})).estado, 201);
  const otra = await a.pedir('/demo/reset', {});
  assert.equal(a.cookie(), antes);
  assert.equal(otra.cuerpo.leads.length, 17);
  assert.equal(de(otra.cuerpo, 'Nadia Cruz').etapa, 'evaluacion');
});

test('de repetida a cierre exitoso', async () => {
  const a = navegador();
  let l = de((await a.pedir('/demo')).cuerpo, 'Tere Luna');
  assert.equal((await a.accion(l, 'contrato')).estado, 409, 'sin aprobar no hay contrato');
  for (const [accion, datos, etapa] of [['evolucionar', { dexId: 196 }, 'aprobado'], ['contrato', {}, 'contrato'], ['cerrar', {}, 'cierre']]) {
    const r = await a.accion(l, accion, datos);
    assert.equal(r.estado, 200, r.cuerpo.error);
    l = r.cuerpo;
    assert.equal(l.etapa, etapa);
  }
  assert.equal(l.intentos, 1);
  assert.match(l.contrato.folio, /^RP-\d{4}-[0-9A-F]{6}$/);
  assert.equal(l.contrato.reglas.minimos.velocidad, 40);
});

test('un doble clic no cobra dos intentos', async () => {
  const a = navegador();
  const l = de((await a.pedir('/demo')).cuerpo, 'Omar Vega');
  const r = await Promise.all([1, 2, 3].map(() => a.accion(l, 'monto', { monto: 60000 })));
  assert.deepEqual(r.map((x) => x.estado).toSorted(), [200, 409, 409]);
  assert.equal(de((await a.pedir('/demo')).cuerpo, 'Omar Vega').intentos, 1);
});

test('contesta errores claros', async () => {
  const a = navegador();
  assert.equal((await a.pedir('/leads', {})).estado, 401);
  const l = (await a.pedir('/demo')).cuerpo.leads[0];
  assert.equal((await a.accion({ ...l, id: 'nada' }, 'enviar')).estado, 404);
  assert.equal((await a.accion(l, 'inventada')).estado, 422);
  assert.equal((await a.pedir('/leads/lead-1/acciones', null, 'POST')).estado, 409);
  assert.equal((await fetch(`${base}/demo/reset`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{roto' })).status, 400);
});

test('el álbum tiene límite', async () => {
  const a = navegador();
  await a.pedir('/demo');
  let ultimo;
  for (let i = 0; i < 24; i++) ultimo = await a.pedir('/leads', {});
  assert.equal(ultimo.estado, 409);
  assert.equal((await a.pedir('/demo')).cuerpo.leads.length, 40);
});

// Misma forma que devuelve el esquema v1beta2.
const NOMBRES = { hp: 'hp', ataque: 'attack', defensa: 'defense', ataqueEsp: 'special-attack', defensaEsp: 'special-defense', velocidad: 'speed' };
const filas = pokedex.map((p) => ({
  id: p.dexId,
  pokemonstats: Object.entries(p.stats).map(([k, v]) => ({ base_stat: v, stat: { name: NOMBRES[k] } })),
  pokemontypes: p.tipos.map((name) => ({ type: { name } })),
  pokemonspecy: { name: p.nombre, pokemonspecies: p.evoluciones.map((id) => ({ id })) },
}));

test('la pokédex usa caché y aguanta fallas de PokéAPI', async () => {
  assert.deepEqual(convertir(filas), pokedex);
  const mudo = console.warn; console.warn = () => {};
  const falla = async () => new Response('', { status: 429 });
  let llamadas = 0;
  const bien = async () => { llamadas += 1; return Response.json({ data: { pokemon: filas } }); };
  const m = almacenEnMemoria();
  assert.equal((await cargarPokedex(m, falla)).origen, 'archivo local');
  assert.equal((await cargarPokedex(m, async () => Response.json({ data: { pokemon: filas.slice(5) } }))).origen, 'archivo local');
  assert.equal((await cargarPokedex(m, bien)).origen, 'PokéAPI');
  assert.equal((await cargarPokedex(m, bien)).origen, 'caché');
  assert.equal(llamadas, 1);
  await m.guardarPokedex({ fecha: new Date(0), lista: pokedex });
  assert.equal((await cargarPokedex(m, falla)).origen, 'caché anterior');
  console.warn = mudo;
});

test('cada sprite se baja una sola vez y aguanta el límite de GitHub', async () => {
  const estados = [429, 200];
  let llamadas = 0;
  const sprites = crearSprites({ pausa: 1, pedir: async () => new Response('png', { status: estados[llamadas++] ?? 404 }) });
  const [a, b] = await Promise.all([sprites(25), sprites(25)]);
  assert.equal(a.toString(), 'png');
  assert.equal(a, b);
  assert.equal(llamadas, 2);
  await assert.rejects(sprites(26), /404/);
  await assert.rejects(sprites(26), /404/);
  assert.equal(llamadas, 4, 'lo que falla no se queda guardado');
  assert.equal((await fetch(`${base}/sprites/99999`)).status, 404);
});
