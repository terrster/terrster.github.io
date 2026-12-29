import test from 'node:test';
import assert from 'node:assert/strict';
import pokedex from './pokedex.json' with { type: 'json' };
import { MAX_INTENTOS, REGLAS_INICIALES as reglas, NoSePuede, aplicar, crearLead, crearSemilla, evaluar, leadAlAzar, opcionesDeRepechaje, topePara } from './index.js';

const ahora = '2026-12-29T21:00:00.000Z';
const ctx = { reglas, pokedex, ahora, folioContrato: 'RP-TEST' };
const poke = (dexId) => pokedex.find((p) => p.dexId === dexId);
const seguir = (lead, ...pasos) => pasos.reduce((l, [a, d]) => aplicar(l, a, d, ctx), lead);
const nuevo = (dexId, monto, extra = {}) => crearLead({ id: 'x', folio: 1, persona: 'A', negocio: 'B', monto, pokemon: poke(dexId), ahora, ...extra });
const E = ['enviar'], V = ['evaluar'];

test('los topes cambian justo en 50, 65 y 80', () => {
  assert.deepEqual([49, 50, 64, 65, 79, 80, 100].map((r) => topePara(r, reglas)), [50000, 50000, 50000, 80000, 80000, 120000, 120000]);
});

test('guarda todos los motivos, no solo el primero', () => {
  const pokemon = { stats: { hp: 34, ataque: 30, defensa: 30, ataqueEsp: 30, defensaEsp: 30, velocidad: 39 } };
  assert.deepEqual(evaluar({ pokemon, monto: 90000 }, reglas).motivos.map((m) => m.regla), ['velocidad', 'hp', 'rating', 'monto']);
  const justo = { stats: { hp: 35, ataque: 80, defensa: 60, ataqueEsp: 60, defensaEsp: 60, velocidad: 40 } };
  assert.equal(evaluar({ pokemon: justo, monto: 50000 }, reglas).aprobado, true, 'los mínimos exactos sí pasan');
});

test('la semilla trae 17 leads, todas las etapas y todos los motivos', () => {
  const leads = crearSemilla({ pokedex, reglas });
  const cuenta = Object.groupBy(leads, (l) => l.etapa);
  assert.deepEqual(Object.fromEntries(Object.entries(cuenta).map(([k, v]) => [k, v.length])), { nuevo: 4, evaluacion: 3, aprobado: 2, contrato: 1, cierre: 2, repetida: 5 });
  assert.equal(cuenta.repetida.filter((l) => !opcionesDeRepechaje(l).sinSalida).length, 3);
  assert.equal(cuenta.repetida.filter((l) => l.intentos === MAX_INTENTOS).length, 2);
  assert.deepEqual(new Set(cuenta.repetida.flatMap((l) => l.evaluacion.motivos.map((m) => m.regla))), new Set(['velocidad', 'hp', 'rating', 'monto']));
  for (const l of leads) assert.deepEqual(l.historial.map((h) => h.fecha), l.historial.map((h) => h.fecha).toSorted());
});

test('cada repechaje cobra un solo intento y el cuarto no existe', () => {
  let l = seguir(nuevo(129, 90000), E, V);
  assert.equal(l.intentos, 0, 'la primera evaluación no cobra');
  for (const [i, monto] of [80000, 70000, 60000].entries()) {
    l = seguir(l, ['monto', { monto }]);
    assert.equal(l.intentos, i + 1);
  }
  assert.throws(() => seguir(l, ['evolucionar', { dexId: 130 }]), /3 intentos/);
});

test('evolucionar vuelve a correr todas las reglas y puede salir mal', () => {
  const onix = seguir(nuevo(95, 90000), E, V);
  const steelix = seguir(onix, ['evolucionar', { dexId: 208 }]);
  assert.equal(steelix.etapa, 'repetida');
  assert.deepEqual(steelix.evaluacion.motivos.map((m) => m.regla), ['velocidad']);
  assert.equal(seguir(onix, ['monto', { monto: 50000 }]).etapa, 'aprobado', 'aunque evolucione, también puede bajar el monto');
  assert.throws(() => seguir(onix, ['evolucionar', { dexId: 6 }]), /válida/);
});

test('avisa cuando ya no hay salida, sin gastar intentos', () => {
  const snorlax = seguir(nuevo(143, 50000), E, V);
  assert.match(opcionesDeRepechaje(snorlax).sinSalida, /no evoluciona/);
  assert.throws(() => seguir(snorlax, ['monto', { monto: 10000 }]), NoSePuede);
});

test('un documento faltante no es rechazo', () => {
  const l = nuevo(58, 40000, { sinDocumentos: ['domicilio'] });
  assert.throws(() => seguir(l, E), /documentos/);
  const listo = seguir(l, ['documento', { documento: 'domicilio' }], E, V);
  assert.equal(listo.etapa, 'aprobado');
  assert.equal(listo.intentos, 0);
});

test('el contrato queda congelado aunque cambien lead y reglas', () => {
  const misReglas = structuredClone(reglas);
  const l = aplicar(seguir(nuevo(6, 60000), E, V), 'contrato', {}, { ...ctx, reglas: misReglas });
  misReglas.minimos.velocidad = 999;
  l.pokemon.stats.hp = 1;
  assert.equal(l.contrato.reglas.minimos.velocidad, 40);
  assert.equal(l.contrato.lead.pokemon.stats.hp, 78);
  assert.throws(() => seguir(l, ['contrato']), /aprobado/);
});

test('un error no deja el lead a medias y no acepta acciones inventadas', () => {
  const l = nuevo(6, 60000);
  const antes = structuredClone(l);
  for (const a of ['cerrar', 'contrato', 'toString', undefined]) assert.throws(() => aplicar(l, a, {}, ctx), NoSePuede);
  assert.throws(() => aplicar(l, 'documento', { documento: 'constructor' }, ctx), NoSePuede);
  assert.deepEqual(l, antes);
});

test('mil leads al azar siempre se pueden evaluar', () => {
  for (let i = 0; i < 1000; i++) {
    let l = leadAlAzar({ id: `a${i}`, folio: i, pokedex, ahora });
    for (const d of Object.keys(l.documentos)) if (!l.documentos[d]) l = seguir(l, ['documento', { documento: d }]);
    l = seguir(l, E, V);
    assert.ok(['aprobado', 'repetida'].includes(l.etapa));
    assert.ok(l.evaluacion.rating >= 0 && l.evaluacion.rating <= 100);
  }
});

test('todas las evoluciones de la pokédex existen', () => {
  const ids = new Set(pokedex.map((p) => p.dexId));
  for (const p of pokedex) { assert.equal(Object.keys(p.stats).length, 6); for (const e of p.evoluciones) assert.ok(ids.has(e)); }
});
