// El Excel de Lupita: 200 filas inventadas y ensuciadas a propósito, siempre igual.
// Como primero se crea el dato bueno, las pruebas pueden revisar que cada arreglo sea correcto.

function dado(semilla) { // números al azar que se repiten igual
  let s = semilla;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const NOMBRES = ['Rosa', 'Ramón', 'Lucía', 'Ernesto', 'Martha', 'Joaquín', 'Silvia', 'Óscar', 'Yolanda', 'Raúl', 'Teresa', 'Hugo', 'Beatriz', 'Iván', 'Carmen', 'Saúl', 'Norma', 'Félix', 'Leticia', 'Gerardo', 'Alma', 'Nicolás', 'Irene', 'Darío', 'Paola'];
const APELLIDOS = ['Méndez', 'Rivas', 'Ochoa', 'Lozano', 'Zepeda', 'Cárdenas', 'Bautista', 'Núñez', 'de la Cruz', 'Arriaga', 'Solís', 'Peralta', 'Quintero', 'Barrera', 'Del Río', 'Montes', 'Galindo', 'Tovar', 'Ibarra', 'Salgado', 'Cisneros', 'Villa', 'Ayala'];
const LUGARES = [['Ciudad de México', '55'], ['Ciudad de México', '55'], ['Ciudad de México', '55'], ['Estado de México', '55'], ['Jalisco', '33'], ['Nuevo León', '81'], ['Puebla', '22'], ['Querétaro', '44'], ['Veracruz', '22'], ['Michoacán', '44'], ['Oaxaca', '95'], ['Yucatán', '99']];
const VARIANTES = {
  'Ciudad de México': ['CDMX', 'D.F.', 'Distrito Federal', 'Cd. de México', 'cdmx ', 'Ciudad de Mexico', 'México', 'Ciudad de México'],
  'Estado de México': ['Edo. Mex.', 'EDOMEX', 'Edo. de México', 'Estado de México'],
  Jalisco: ['Jalisco', 'JALISCO', 'Jalizco', 'Jal.'], 'Nuevo León': ['Nuevo León', 'Nuevo Leon', 'N.L.', 'Nuebo León'], Puebla: ['Puebla', 'PUEBLA', 'Pue.'],
  Querétaro: ['Querétaro', 'Queretaro', 'Qro.', 'Querétro'], Veracruz: ['Veracruz', 'Ver.', 'Beracruz'], Michoacán: ['Michoacán', 'Michoacan', 'Michuacán'], Oaxaca: ['Oaxaca', 'OAXACA'], Yucatán: ['Yucatán', 'Yucatan'],
};
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const quitar = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const azar = dado(2027);
const uno = (l) => l[Math.floor(azar() * l.length)];
const dos = (n) => String(n).padStart(2, '0');

function bueno(i) {
  const n = uno(NOMBRES), a = uno(APELLIDOS), b = uno(APELLIDOS);
  const [estado, lada] = uno(LUGARES);
  return {
    nombre: `${n} ${a} ${b}`,
    telefono: `${lada}0000${String(1000 + i * 37).slice(-4)}`, // ningún número real empieza con cero después de la lada
    estado,
    desde: `${2017 + Math.floor(azar() * 9)}-${dos(1 + Math.floor(azar() * 12))}-${dos(1 + Math.floor(azar() * 28))}`,
    correo: azar() < 0.28 ? null : `${quitar(n)}.${quitar(a).replaceAll(' ', '')}${i}@example.com`,
    debe: azar() < 0.12 ? null : Math.floor(azar() * 48) * 50,
  };
}

function ensuciar(v, limpio) {
  if (limpio) return { nombre: v.nombre, telefono: v.telefono, estado: v.estado, desde: v.desde, correo: v.correo ?? '', debe: v.debe === null ? '' : String(v.debe) };
  const t = v.telefono;
  const [a, m, d] = v.desde.split('-').map(Number);
  const miles = (v.debe ?? 0).toLocaleString('en-US');
  return {
    nombre: uno([v.nombre, v.nombre, v.nombre.toUpperCase(), v.nombre.toLowerCase(), v.nombre.replace(' ', '  '), `${v.nombre} `]),
    telefono: uno([t, `${t.slice(0, 2)} ${t.slice(2, 6)} ${t.slice(6)}`, `(${t.slice(0, 2)}) ${t.slice(2, 6)}-${t.slice(6)}`, `+52 ${t}`, `044${t}`, `${t}.0`]),
    estado: uno(VARIANTES[v.estado]),
    desde: uno([v.desde, `${dos(d)}/${dos(m)}/${a}`, `${dos(d)}/${dos(m)}/${a}`, `${d}/${m}/${String(a).slice(2)}`, `${d} de ${MES[m - 1]} de ${a}`, String((Date.UTC(a, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000), d > 12 ? `${dos(m)}/${dos(d)}/${a}` : v.desde]),
    correo: v.correo === null ? '' : uno([v.correo, v.correo, v.correo.toUpperCase(), ` ${v.correo}`, azar() < 0.4 ? v.correo.replace('example', 'exmaple') : v.correo]),
    debe: v.debe === null ? '' : uno([String(v.debe), `$${miles}`, `$${miles}.00`, `${v.debe} pesos`, `${v.debe.toLocaleString('de-DE')},00`]),
  };
}

const verdades = [];
const filas = [];
const agregar = (v, crudo) => { verdades.push(v); filas.push({ fila: filas.length + 2, ...crudo }); };
for (let i = 0; i < 187; i++) { const v = bueno(i); agregar(v, ensuciar(v, azar() < 0.22)); }

// Diez personas repetidas: siete idénticas y tres con otra deuda.
for (const [i, n] of [4, 21, 37, 58, 83, 102, 131, 12, 66, 149].entries()) {
  const v = { ...verdades[n], debe: i < 7 ? verdades[n].debe : (verdades[n].debe ?? 0) + 350 };
  const crudo = ensuciar(v, false);
  agregar(v, { ...crudo, desde: v.desde, estado: v.estado, correo: v.correo ?? '' });
}
// Mamá e hijo comparten teléfono: se parecen en el número, no en el nombre.
for (const n of [9, 45, 77]) { const v = { ...bueno(400 + n), telefono: verdades[n].telefono }; agregar(v, ensuciar(v, true)); }

// Lo que ya nadie puede adivinar.
const romper = (n, datos) => { Object.assign(filas[n], datos); verdades[n] = null; };
romper(15, { telefono: '55 0000 15' });
romper(29, { debe: 'lo de siempre' });
romper(49, { estado: 'por la gasolinera' });
romper(71, { desde: '31/02/2022' });
romper(94, { nombre: '???' });
romper(110, { telefono: 'el de su hermana' });
romper(126, { debe: 'ya merito paga' });
romper(160, { correo: 'no usa' });
romper(178, { desde: 'hace un buen' });

export const FILAS = filas;
export const VERDADES = verdades;

// Lo que ya había en la base antes de que llegara el Excel.
export const BASE_INICIAL = [2, 18, 33, 52, 70, 88, 104, 120, 141, 155].map((n, i) => {
  const v = verdades[n];
  const datos = i < 4 ? { ...v } : { ...v, debe: (v.debe ?? 0) + 100, correo: i % 2 ? null : v.correo };
  return { id: `base-${i + 1}`, datos };
});
