import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_INICIAL, CAMPOS, FILAS, VERDADES, almacenEnMemoria, aplicarLote, armarLote, deshacerLote, leerCelda, planear, sinAcentos } from './index.js';

const hoy = '2026-12-29';
const base = BASE_INICIAL.map((c) => ({ ...c, version: 1 }));
const plan = (extra = {}) => planear({ filas: FILAS, base, hoy, ...extra });
const todo = (p) => Object.fromEntries(p.dudas.map((d) => [d.id, { desde: 'dia', estado: 'Ciudad de México', correo: 'corregir', base: 'excel' }[d.tipo] ?? String(d.filas[0])]));
const contestado = () => { let r = todo(plan()); r = { ...r, ...todo(plan({ decisiones: r })) }; return r; };
const lee = (campo, crudo, d = {}) => { const { tipo, valor } = leerCelda(campo, crudo, d, hoy); return [tipo, valor]; };

test('lo que arregla solo siempre coincide con el dato verdadero', () => {
  let revisadas = 0;
  plan().filas.forEach((r, i) => {
    if (!VERDADES[i]) return;
    for (const k of Object.keys(CAMPOS)) {
      const c = r.celdas[k];
      if (c.tipo !== 'arreglo' && c.tipo !== 'igual') continue;
      revisadas += 1;
      assert.equal(typeof c.valor === 'string' ? sinAcentos(c.valor) : c.valor, typeof VERDADES[i][k] === 'string' ? sinAcentos(VERDADES[i][k]) : VERDADES[i][k], `fila ${r.fila}, ${k}: ${c.crudo}`);
    }
  });
  assert.ok(revisadas > 1000);
});

test('las nueve imposibles se apartan con su motivo', () => {
  const apartadas = plan().filas.filter((r) => r.situacion === 'apartada');
  assert.equal(apartadas.length, 9);
  for (const r of apartadas) assert.ok(Object.values(r.celdas).some((c) => c.tipo === 'mal' && c.motivo));
});

test('fechas: arregla las claras, pregunta las ambiguas y aparta las imposibles', () => {
  assert.deepEqual(lee('desde', '25/03/2021'), ['arreglo', '2021-03-25']);
  assert.deepEqual(lee('desde', '03/25/2021'), ['arreglo', '2021-03-25']);
  assert.deepEqual(lee('desde', '05/05/21'), ['arreglo', '2021-05-05']);
  assert.deepEqual(lee('desde', '44280'), ['arreglo', '2021-03-25']);
  assert.deepEqual(lee('desde', '25 de marzo de 2021'), ['arreglo', '2021-03-25']);
  assert.deepEqual(lee('desde', '03/04/2021'), ['duda', null]);
  assert.deepEqual(lee('desde', '03/04/2021', { fechas: 'dia' }), ['arreglo', '2021-04-03']);
  assert.deepEqual(lee('desde', '03/04/2021', { fechas: 'mes' }), ['arreglo', '2021-03-04']);
  for (const x of ['31/02/2022', '30/12/2026', 'ayer', '2021-13-01']) assert.equal(lee('desde', x)[0], 'mal', x);
});

test('los demás campos', () => {
  assert.deepEqual(lee('telefono', '5500001234.0'), ['arreglo', '5500001234']);
  assert.equal(lee('telefono', '550000123')[0], 'mal');
  assert.deepEqual(lee('estado', 'd.f.'), ['arreglo', 'Ciudad de México']);
  assert.deepEqual(lee('estado', 'Jalizco'), ['arreglo', 'Jalisco']);
  assert.equal(lee('estado', 'México')[0], 'duda');
  assert.deepEqual(lee('estado', 'Sonola'), ['arreglo', 'Sonora']);
  assert.deepEqual(lee('debe', '400,00'), ['arreglo', 400]);
  assert.equal(lee('estado', 'Colombia')[0], 'mal');
  assert.deepEqual(lee('debe', '1.250,00'), ['arreglo', 1250]);
  assert.deepEqual(lee('debe', '$1,250.50'), ['arreglo', 1250.5]);
  assert.equal(lee('debe', '1.250')[0], 'mal', 'puede ser mil o uno: no se adivina');
  assert.deepEqual(lee('debe', ''), ['igual', null], 'un hueco no es cero');
  assert.deepEqual(lee('nombre', 'ROSA DE LA CRUZ'), ['arreglo', 'Rosa de la Cruz']);
});

test('una respuesta resuelve todas las filas con el mismo problema', () => {
  const p = plan();
  const fechas = p.dudas.find((d) => d.id === 'fechas');
  assert.ok(fechas.filas.length > 10);
  const q = plan({ decisiones: { fechas: 'dia' } });
  assert.ok(q.filas.every((r) => r.celdas.desde.tipo !== 'duda'));
  assert.ok(q.dudas.some((d) => d.id === 'fechas'), 'la pregunta sigue visible para poder cambiar de opinión');
});

test('contestando todo ya no quedan dudas y las cuentas cuadran', () => {
  const { resumen: r, filas } = plan({ decisiones: contestado() });
  assert.equal(r.dudas, 0);
  assert.equal(r.limpias + r.arregladas + r.unidas + r.apartadas, filas.length);
  assert.equal(r.nuevos + r.cambios + r.yaEstaban, r.limpias + r.arregladas);
  assert.equal(r.unidas, 10);
});

test('quien comparte teléfono pero no nombre sigue siendo otra persona', () => {
  const { filas } = plan({ decisiones: contestado() });
  assert.ok(filas.slice(-3).every((r) => r.situacion !== 'unida'));
});

test('una corrección a mano saca la fila de las apartadas', () => {
  const f = plan().filas.find((r) => r.celdas.debe.tipo === 'mal').fila;
  const r = plan({ correcciones: { [f]: { debe: '$300' } } }).filas.find((x) => x.fila === f);
  assert.notEqual(r.situacion, 'apartada');
  assert.equal(r.datos.debe, 300);
});

const foto = async (a) => (await a.clientes('v')).map((c) => [c.id, c.datos]).sort((x, y) => (x[0] < y[0] ? -1 : 1));
async function guardado(almacen, id = 'lote', numero = 1) {
  const p = planear({ filas: FILAS, base: await almacen.clientes('v'), decisiones: contestado(), hoy });
  const lote = armarLote({ id, visita: 'v', numero, ...p, creado: '' });
  await almacen.guardarLote(lote);
  return lote;
}

test('guardar y deshacer regresa la base exactamente a como estaba', async () => {
  const a = almacenEnMemoria(); await a.abrir('v', BASE_INICIAL);
  const antes = await foto(a);
  const lote = await guardado(a);
  await aplicarLote(a, lote);
  assert.equal((await a.clientes('v')).length, 10 + lote.resumen.nuevos);
  const otra = await guardado(a, 'lote2', 2);
  assert.equal(otra.operaciones.length, 0, 'subir el mismo Excel otra vez no hace nada');
  assert.deepEqual(await deshacerLote(a, lote), { conservados: [] });
  assert.deepEqual(await foto(a), antes);
  assert.equal(await deshacerLote(a, lote), null, 'no se deshace dos veces');
});

test('deshacer respeta lo que cambió después', async () => {
  const a = almacenEnMemoria(); await a.abrir('v', BASE_INICIAL);
  const lote = await guardado(a);
  await aplicarLote(a, lote);
  const nuevo = lote.operaciones.find((o) => o.tipo === 'nuevo'), cambio = lote.operaciones.find((o) => o.tipo === 'cambio');
  await a.cambiar('v', nuevo.id, 1, { datos: { debe: 0 } });
  await a.cambiar('v', cambio.id, 2, { datos: { debe: 0 } });
  const { conservados } = await deshacerLote(a, lote);
  assert.equal(conservados.length, 2);
  assert.equal((await a.leer('v', nuevo.id)).datos.debe, 0);
  assert.equal((await a.clientes('v')).length, 11);
});

test('si se cae a la mitad, repetir termina bien, de ida y de vuelta', async () => {
  for (let vuelta = 0; vuelta < 60; vuelta++) {
    const a = almacenEnMemoria(); await a.abrir('v', BASE_INICIAL);
    const antes = await foto(a);
    const lote = await guardado(a);
    const roto = { ...a };
    for (const op of ['insertar', 'cambiar', 'borrar', 'leer', 'moverLote']) {
      roto[op] = async (...x) => { if (Math.random() < 0.01) throw new Error('red'); const r = await a[op](...x); if (Math.random() < 0.01) throw new Error('red'); return r; };
    }
    const terco = async (tarea, estado) => { for (let i = 0; i < 400; i++) { try { await tarea(); } catch { continue; } if ((await a.lote('v', 'lote')).estado === estado) return; } throw new Error('nunca terminó'); };
    await terco(() => aplicarLote(roto, lote), 'aplicado');
    assert.equal((await a.clientes('v')).length, 10 + lote.resumen.nuevos);
    assert.equal((await a.lote('v', 'lote')).saltadas, 0);
    await terco(() => deshacerLote(roto, lote), 'deshecho');
    assert.deepEqual(await foto(a), antes);
  }
});
