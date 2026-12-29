// Cada campo recibe el texto tal como viene y contesta una de cuatro cosas:
//   igual    ya estaba bien
//   arreglo  solo hay una lectura posible
//   duda     hay más de una: se pregunta
//   mal      no se puede saber: se aparta
// Nunca se inventa un dato.

export const CAMPOS = { nombre: 'Nombre', telefono: 'Teléfono', estado: 'Estado', desde: 'Cliente desde', correo: 'Correo', debe: 'Debe' };

export const ESTADOS = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango',
  'Estado de México', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla',
  'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas',
];
const APODOS = {
  'Ciudad de México': ['cdmx', 'df', 'distrito federal', 'cd de mexico', 'cd mexico', 'mexico df', 'mexico city'],
  'Estado de México': ['edomex', 'edo mex', 'edo de mexico', 'edo mexico'],
  'Nuevo León': ['nl'], 'San Luis Potosí': ['slp'], 'Quintana Roo': ['q roo', 'qroo'], Jalisco: ['jal'], Puebla: ['pue'], Querétaro: ['qro'], Veracruz: ['ver'],
};
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DOMINIOS = ['example.com', 'example.org'];

const igual = (valor) => ({ tipo: 'igual', valor });
const mal = (motivo) => ({ tipo: 'mal', valor: null, motivo });
const cambio = (crudo, valor, motivo) => (String(crudo) === String(valor) ? igual(valor) : { tipo: 'arreglo', valor, motivo });

export const sinAcentos = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const plano = (t) => sinAcentos(t).replace(/[^a-z0-9]+/g, ' ').trim();

export function distancia(a, b) {
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    fila = nueva;
  }
  return fila[b.length];
}

const MENORES = new Set(['de', 'del', 'la', 'las', 'los', 'y']);
function nombre(crudo) {
  const t = crudo.trim().replace(/\s+/g, ' ');
  if (!/\p{L}{2}/u.test(t)) return mal('No trae nombre.');
  const parejo = t === t.toUpperCase() || t === t.toLowerCase();
  const listo = parejo ? t.toLowerCase().split(' ').map((p, i) => (i && MENORES.has(p) ? p : p[0].toUpperCase() + p.slice(1))).join(' ') : t;
  return cambio(crudo, listo, parejo ? 'Mayúsculas parejas.' : 'Espacios de más.');
}

function telefono(crudo) {
  let n = crudo.replace(/\.0$/, '').replace(/\D/g, ''); // Excel a veces guarda 5512345678.0
  if (n.length === 13 && /^(044|045|521)/.test(n)) n = n.slice(3);
  else if (n.length === 12 && n.startsWith('52')) n = n.slice(2);
  if (n.length !== 10) return mal(n ? `Trae ${n.length} dígitos y deben ser 10.` : 'No trae teléfono.');
  return cambio(crudo, n, 'Solo los 10 dígitos.');
}

function estado(crudo) {
  const t = plano(crudo);
  if (!t) return mal('No trae estado.');
  if (t === 'mexico') return { tipo: 'duda', valor: null, duda: 'estado:mexico' };
  const junto = t.replaceAll(' ', ''); // D.F. y DF son lo mismo
  const exacto = ESTADOS.find((e) => plano(e) === t) ?? Object.keys(APODOS).find((e) => APODOS[e].some((x) => x.replaceAll(' ', '') === junto));
  if (exacto) return cambio(crudo, exacto, 'Mismo estado, un solo nombre.');
  const cerca = ESTADOS.map((e) => [distancia(plano(e), t), e]).sort((a, b) => a[0] - b[0]);
  // Un dedazo solo se corrige si el nombre es largo y ningún otro estado queda igual de cerca.
  if (t.length >= 6 && cerca[0][0] <= 2 && cerca[1][0] - cerca[0][0] >= 2) return cambio(crudo, cerca[0][1], 'Dedazo.');
  return mal(`“${crudo.trim()}” no es un estado.`);
}

const iso = (a, m, d) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
function fechaReal(a, m, d, hoy) {
  const f = new Date(Date.UTC(a, m - 1, d));
  if (f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return mal('Ese día no existe.');
  if (iso(a, m, d) > hoy) return mal('Esa fecha todavía no llega.');
  return { valor: iso(a, m, d) };
}

function desde(crudo, decisiones, hoy) {
  const t = crudo.trim();
  if (!t) return { tipo: 'igual', valor: null };
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let r;
  let motivo = 'Un solo formato de fecha.';
  if (m) r = fechaReal(+m[1], +m[2], +m[3], hoy);
  else if (/^[34]\d{4}$/.test(t)) {
    r = { valor: new Date(Date.UTC(1899, 11, 30) + Number(t) * 86400000).toISOString().slice(0, 10) };
    motivo = 'Excel la guardó como número de días.';
  } else if ((m = plano(t).match(/^(\d{1,2}) (?:de )?([a-z]+) (?:de |del )?(\d{4})$/)) && MESES.some((x) => x.startsWith(m[2]) && m[2].length >= 3)) {
    r = fechaReal(+m[3], MESES.findIndex((x) => x.startsWith(m[2])) + 1, +m[1], hoy);
  } else if ((m = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/))) {
    const [x, y] = [+m[1], +m[2]];
    const a = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    if (x <= 12 && y <= 12 && x !== y) {
      const orden = decisiones.fechas;
      if (orden !== 'dia' && orden !== 'mes') return { tipo: 'duda', valor: null, duda: 'fechas' };
      r = orden === 'dia' ? fechaReal(a, y, x, hoy) : fechaReal(a, x, y, hoy);
      motivo = orden === 'dia' ? 'Leída con el día primero.' : 'Leída con el mes primero.';
    } else {
      r = y > 12 ? fechaReal(a, x, y, hoy) : fechaReal(a, y, x, hoy);
      if (y > 12) motivo = 'Traía el mes primero.';
    }
  } else return mal('No parece una fecha.');
  return r.tipo === 'mal' ? r : cambio(crudo, r.valor, motivo);
}

// Dice si una fecha con diagonales trae claro qué va primero. Sirve para mostrar evidencia al preguntar.
export function pistaDeFecha(crudo) {
  const m = crudo.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-]\d{2,4}$/);
  if (!m) return null;
  if (+m[1] > 12 && +m[2] <= 12) return 'dia';
  if (+m[2] > 12 && +m[1] <= 12) return 'mes';
  return null;
}

function correo(crudo, decisiones) {
  const t = crudo.replace(/\s+/g, '').toLowerCase();
  if (!t) return igual(null);
  const m = t.match(/^[a-z0-9._+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)+)$/);
  if (!m) return mal('No parece un correo.');
  const parecido = !DOMINIOS.includes(m[1]) && DOMINIOS.find((d) => distancia(d, m[1]) <= 2);
  if (parecido) {
    const que = decisiones[`correo:${m[1]}`];
    if (que === 'corregir') return cambio(crudo, t.replace(m[1], parecido), `Era ${parecido}.`);
    if (que !== 'dejar') return { tipo: 'duda', valor: null, duda: `correo:${m[1]}`, parecido };
  }
  return cambio(crudo, t, 'Sin espacios y en minúsculas.');
}

function debe(crudo) {
  const t = crudo.replace(/mxn|pesos|\$|\s/gi, '');
  if (!t) return crudo.trim() ? mal('No trae cantidad.') : igual(null);
  let n;
  if (/^\d+(\.\d{1,2})?$/.test(t)) n = Number(t);
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) n = Number(t.replaceAll(',', ''));
  else if (/^\d{1,3}(\.?\d{3})*,\d{2}$/.test(t)) n = Number(t.replaceAll('.', '').replace(',', '.'));
  else return mal(`“${crudo.trim()}” no es una cantidad.`);
  return cambio(crudo, n, 'Solo el número.');
}

const LECTORES = { nombre, telefono, estado, desde, correo, debe };

export function leerCelda(campo, crudo, decisiones, hoy) {
  const r = LECTORES[campo](crudo, decisiones, hoy);
  if (r.duda === 'estado:mexico' && ['Ciudad de México', 'Estado de México'].includes(decisiones[r.duda])) {
    return { crudo, tipo: 'arreglo', valor: decisiones[r.duda], motivo: 'Lo que contestaste.' };
  }
  return { crudo, ...r };
}
