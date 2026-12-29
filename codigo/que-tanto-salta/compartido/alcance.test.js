import test from 'node:test';
import assert from 'node:assert/strict';
import { PREGUNTAS, buscarTrampas, calcularAlcance, comoTexto, validar } from './alcance.js';

const facil = { usuario: 'uno', impacto: 'nada', fecha: 'sinfecha', hoy: 'amano', datos: 'no', conexiones: 'ninguno' };
const dificil = { usuario: 'clientes', impacto: 'paro', fecha: 'hoy', hoy: 'sistema', datos: 'dinero', conexiones: 'varios' };
const peticion = 'Necesitamos algo rápido para subir documentos';

test('lo chico es un brinquito y lo pesado un mortal', () => {
  assert.equal(calcularAlcance({ peticion, respuestas: facil }).nivel, 1);
  assert.equal(calcularAlcance({ peticion, respuestas: dificil }).nivel, 5);
});

test('ninguna combinación deja una lista principal vacía ni un nivel fuera de rango', () => {
  const combinar = ([p, ...resto]) => (p ? p.opciones.flatMap((o) => combinar(resto).map((r) => ({ [p.id]: o.id, ...r }))) : [{}]);
  for (const respuestas of combinar(PREGUNTAS)) {
    const a = calcularAlcance({ peticion, respuestas });
    assert.ok(a.nivel >= 1 && a.nivel <= 5);
    assert.ok(a.primero.length && a.despues.length && a.fuera.length && a.urgencia);
  }
});

test('encuentra palabras trampa sin confundir palabras parecidas', () => {
  assert.deepEqual(buscarTrampas(peticion).map((t) => t.palabra), ['“Rápido”']);
  assert.deepEqual(buscarTrampas('El método para capturar pagos'), []);
});

test('valida la petición y que no falten respuestas', () => {
  assert.equal(validar({ peticion, respuestas: facil }), null);
  assert.match(validar({ peticion: 'algo', respuestas: facil }), /detalle/);
  assert.match(validar({ peticion, respuestas: { ...facil, datos: 'inventado' } }), /delicado/);
  assert.ok(validar());
});

test('el texto para copiar omite secciones vacías', () => {
  const a = calcularAlcance({ peticion: 'Capturar pagos del día', respuestas: { ...facil, fecha: 'mes' } });
  const t = comoTexto('Capturar pagos del día', a);
  assert.match(t, /Primera entrega/);
  assert.doesNotMatch(t, /Cuidado con|Falta preguntar/);
});
