import { CAMPOS, distancia, leerCelda, pistaDeFecha, sinAcentos } from './campos.js';

const LLAVES = Object.keys(CAMPOS);

function seParecen(a, b) {
  const [x, y] = [a, b].map((n) => sinAcentos(n).split(' '));
  const [corto, largo] = x.length <= y.length ? [x, y] : [y, x];
  return corto.length > 1 && corto.every((p) => largo.some((q) => p === q || (p.length > 4 && distancia(p, q) <= 1)));
}
export const mismaPersona = (a, b) => a.telefono === b.telefono && seParecen(a.nombre, b.nombre);

const iguales = (a, b) => LLAVES.every((k) => a[k] === b[k]);
// Se contradicen si los dos traen dato y es distinto. Un hueco no contradice a nadie.
const chocan = (a, b) => LLAVES.filter((k) => k !== 'nombre' && a[k] !== null && b[k] !== null && a[k] !== b[k]);
const rellenar = (a, b) => Object.fromEntries(LLAVES.map((k) => [k, a[k] ?? b[k]]));

// El simulacro. No guarda nada: con las mismas entradas siempre contesta lo mismo.
export function planear({ filas, base, decisiones = {}, correcciones = {}, hoy = new Date().toISOString().slice(0, 10) }) {
  const dudas = new Map();
  const preguntar = (id, datos, fila) => {
    if (!dudas.has(id)) dudas.set(id, { id, ...datos, filas: [] });
    dudas.get(id).filas.push(fila);
  };

  const leidas = filas.map((original) => {
    const cruda = { ...original, ...correcciones[original.fila] };
    const celdas = Object.fromEntries(LLAVES.map((k) => [k, leerCelda(k, cruda[k], decisiones, hoy)]));
    for (const k of LLAVES) if (correcciones[original.fila]?.[k] !== undefined) Object.assign(celdas[k], { crudo: original[k], aMano: true });
    const tipos = LLAVES.map((k) => celdas[k].tipo);
    const situacion = tipos.includes('mal') ? 'apartada' : tipos.includes('duda') ? 'duda' : tipos.includes('arreglo') || LLAVES.some((k) => celdas[k].aMano) ? 'arreglada' : 'limpia';
    return { fila: original.fila, celdas, situacion, datos: Object.fromEntries(LLAVES.map((k) => [k, celdas[k].valor])) };
  });

  // Las preguntas se juntan: una respuesta sirve para todas las filas con el mismo problema.
  const claras = filas.map((f) => pistaDeFecha(f.desde)).filter(Boolean);
  for (const f of filas) {
    const cruda = { ...f, ...correcciones[f.fila] };
    for (const k of LLAVES) {
      const c = leerCelda(k, cruda[k], {}, hoy);
      if (c.tipo === 'duda') preguntar(c.duda, { tipo: k, ejemplo: c.crudo.trim(), parecido: c.parecido, ...(k === 'desde' && { dia: claras.filter((x) => x === 'dia').length, mes: claras.filter((x) => x === 'mes').length }) }, f.fila);
    }
  }

  // Repetidas dentro del archivo.
  const personas = [];
  for (const r of leidas.filter((x) => x.situacion === 'limpia' || x.situacion === 'arreglada')) {
    const grupo = personas.find((g) => mismaPersona(g[0].datos, r.datos));
    if (grupo) grupo.push(r); else personas.push([r]);
  }
  const finales = [];
  for (const grupo of personas) {
    const [primera, ...otras] = grupo;
    const enQue = [...new Set(grupo.flatMap((a, i) => grupo.slice(i + 1).flatMap((b) => chocan(a.datos, b.datos))))];
    const id = `repetida:${grupo.map((r) => r.fila).join('-')}`;
    if (enQue.length) {
      for (const r of grupo) preguntar(id, { tipo: 'repetida', nombre: primera.datos.nombre, enQue, opciones: grupo.map((x) => ({ fila: x.fila, datos: x.datos })) }, r.fila);
      const elegida = grupo.find((r) => String(r.fila) === decisiones[id]);
      if (!elegida) { for (const r of grupo) r.situacion = 'duda'; continue; }
      for (const r of grupo) if (r !== elegida) Object.assign(r, { situacion: 'unida', con: elegida.fila });
      finales.push({ filas: grupo.map((r) => r.fila), datos: grupo.reduce((d, r) => rellenar(d, r.datos), elegida.datos) });
    } else {
      for (const r of otras) Object.assign(r, { situacion: 'unida', con: primera.fila });
      finales.push({ filas: grupo.map((r) => r.fila), datos: grupo.reduce((d, r) => rellenar(d, r.datos), primera.datos) });
    }
  }

  // Contra lo que ya hay en la base.
  const porFila = new Map(leidas.map((r) => [r.fila, r]));
  const operaciones = [];
  let yaEstaban = 0;
  for (const p of finales) {
    const actual = base.find((c) => mismaPersona(c.datos, p.datos));
    if (!actual) { operaciones.push({ tipo: 'nuevo', filas: p.filas, despues: p.datos }); continue; }
    const conHuecos = rellenar(actual.datos, p.datos);
    let despues = conHuecos;
    if (chocan(actual.datos, p.datos).length) {
      for (const f of p.filas) preguntar('base', { tipo: 'base', cuantos: 0 }, f);
      dudas.get('base').cuantos += 1;
      if (decisiones.base === 'excel') despues = { ...rellenar(p.datos, actual.datos), nombre: actual.datos.nombre };
      else if (decisiones.base !== 'base') { for (const f of p.filas) porFila.get(f).situacion = 'duda'; continue; }
    }
    if (iguales(actual.datos, despues)) { yaEstaban += 1; continue; }
    operaciones.push({ tipo: 'cambio', id: actual.id, version: actual.version, filas: p.filas, antes: actual.datos, despues });
  }

  const contar = (s) => leidas.filter((r) => r.situacion === s).length;
  return {
    filas: leidas,
    dudas: [...dudas.values()],
    operaciones,
    resumen: {
      nuevos: operaciones.filter((o) => o.tipo === 'nuevo').length,
      cambios: operaciones.filter((o) => o.tipo === 'cambio').length,
      yaEstaban, unidas: contar('unida'), dudas: contar('duda'), apartadas: contar('apartada'), arregladas: contar('arreglada'), limpias: contar('limpia'),
    },
  };
}
