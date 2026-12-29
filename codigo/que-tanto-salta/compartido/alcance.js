// Reglas del proyecto. Funciones puras: las usan la web (vista previa) y la API (resultado oficial).

export const PREGUNTAS = [
  {
    id: 'usuario',
    texto: '¿Quién lo va a usar?',
    opciones: [
      { id: 'uno', texto: 'Una persona', puntos: 0 },
      { id: 'equipo', texto: 'Un equipo interno', puntos: 1 },
      { id: 'clientes', texto: 'Clientes', puntos: 2 },
    ],
  },
  {
    id: 'impacto',
    texto: '¿Qué pasa si no se hace?',
    opciones: [
      { id: 'nada', texto: 'Nada grave', puntos: 0 },
      { id: 'tiempo', texto: 'Se pierde tiempo', puntos: 0 },
      { id: 'dinero', texto: 'Se pierde dinero', puntos: 0 },
      { id: 'paro', texto: 'Se para la operación', puntos: 0 },
    ],
  },
  {
    id: 'fecha',
    texto: '¿Para cuándo lo necesitan?',
    opciones: [
      { id: 'hoy', texto: 'Para hoy', puntos: 0 },
      { id: 'semana', texto: 'Esta semana', puntos: 0 },
      { id: 'mes', texto: 'Este mes', puntos: 0 },
      { id: 'sinfecha', texto: 'No dijeron', puntos: 0 },
    ],
  },
  {
    id: 'hoy',
    texto: '¿Cómo lo resuelven hoy?',
    opciones: [
      { id: 'nohay', texto: 'No lo resuelven', puntos: 1 },
      { id: 'amano', texto: 'A mano o en Excel', puntos: 0 },
      { id: 'sistema', texto: 'Con otro sistema', puntos: 1 },
    ],
  },
  {
    id: 'datos',
    texto: '¿Toca algo delicado?',
    opciones: [
      { id: 'no', texto: 'No', puntos: 0 },
      { id: 'personales', texto: 'Datos personales', puntos: 2 },
      { id: 'dinero', texto: 'Dinero', puntos: 3 },
    ],
  },
  {
    id: 'conexiones',
    texto: '¿Depende de otros sistemas?',
    opciones: [
      { id: 'ninguno', texto: 'De ninguno', puntos: 0 },
      { id: 'uno', texto: 'De uno', puntos: 1 },
      { id: 'varios', texto: 'De varios', puntos: 3 },
    ],
  },
];

export const SALTOS = ['Brinquito', 'Salto normal', 'Salto alto', 'En un pie', 'Mortal en un pie'];

// \b no sirve con acentos: encontraría "todo" dentro de "método". Por eso se revisan letras Unicode.
const palabra = (alternativas) => new RegExp(`(?<!\\p{L})(${alternativas})(?!\\p{L})`, 'iu');

const TRAMPAS = [
  [palabra('r[aá]pid[oa]s?|urgente'), '“Rápido”', '¿Qué fecha exacta, y qué pasa si se recorre un día?'],
  [palabra('f[aá]cil(es)?|sencill[oa]s?|simples?'), '“Fácil”', '¿Fácil de usar o fácil de construir? No son lo mismo.'],
  [palabra('tod[oa]s?|cualquiera?'), '“Todo”', '¿Cuáles son los tres casos que más se repiten?'],
  [palabra('autom[aá]tic[oa]s?|automatizar'), '“Automático”', '¿Quién revisa cuando se equivoque?'],
  [palabra('como (el|la|en|lo de)|igual (que|a)|tipo'), '“Como el de...”', '¿Qué parte exacta quieren copiar?'],
  [palabra('bonit[oa]s?|modern[oa]s?'), '“Bonito”', '¿Quién lo aprueba, y con qué ejemplo?'],
  [palabra('reportes?|dashboards?|tableros?'), '“Reporte”', '¿Qué decisión van a tomar con ese dato?'],
  [palabra('app|aplicaci[oó]n'), '“App”', '¿Tiene que ir en el celular o basta con una página web?'],
];

export function buscarTrampas(peticion) {
  return TRAMPAS.filter(([patron]) => patron.test(peticion)).map(([, texto, pregunta]) => ({ palabra: texto, pregunta }));
}

export function validar({ peticion, respuestas } = {}) {
  if (typeof peticion !== 'string' || peticion.trim().length < 8) return 'Escribe la petición con un poco más de detalle.';
  if (peticion.length > 600) return 'La petición no puede pasar de 600 caracteres.';
  for (const p of PREGUNTAS) {
    if (!p.opciones.some((o) => o.id === respuestas?.[p.id])) return `Falta contestar: ${p.texto}`;
  }
  return null;
}

function nivelDeSalto(r) {
  const puntos = PREGUNTAS.reduce((suma, p) => suma + p.opciones.find((o) => o.id === r[p.id]).puntos, 0);
  if (puntos <= 1) return 1;
  if (puntos <= 3) return 2;
  if (puntos <= 5) return 3;
  if (puntos <= 7) return 4;
  return 5;
}

function urgencia(r, nivel) {
  const pronto = r.fecha === 'hoy' || r.fecha === 'semana';
  const duele = r.impacto === 'dinero' || r.impacto === 'paro';
  if (pronto && duele && nivel >= 4) return 'Urge de verdad y salta alto. Primero un parche seguro, luego la solución completa.';
  if (pronto && duele) return 'Urge de verdad. Va primero.';
  if (pronto) return 'Lo quieren pronto, pero no duele tanto. Negocia la fecha.';
  if (duele) return 'No traen prisa, pero cuesta caro. Ponle fecha tú.';
  return 'Puede esperar. Que compita con lo demás.';
}

export function calcularAlcance({ peticion, respuestas: r }) {
  const nivel = nivelDeSalto(r);
  const primero = [];
  const despues = [];
  const fuera = [];
  const cuidado = [];

  primero.push('Un solo flujo, el que más se repite, de principio a fin.');

  if (r.usuario === 'uno') { primero.push('Probarlo directo con quien lo va a usar.'); fuera.push('Roles y permisos: solo hay un usuario.'); }
  if (r.usuario === 'equipo') { primero.push('Entrada con las cuentas que ya usa el equipo.'); despues.push('Permisos distintos por puesto.'); }
  if (r.usuario === 'clientes') { primero.push('Mensajes de error que entienda un cliente.'); despues.push('Abrirlo a todos, después de probar con un grupo chico.'); }

  if (r.hoy === 'amano') { primero.push('Importar el Excel actual tal como está.'); fuera.push('Rediseñar el proceso completo.'); }
  if (r.hoy === 'sistema') { despues.push('Pasar los datos históricos.'); fuera.push('Apagar el sistema anterior en esta entrega.'); }
  if (r.hoy === 'nohay') { primero.push('Hacerlo a mano una vez, para entender el proceso.'); despues.push('Automatizar lo que se repita.'); }

  if (r.conexiones === 'uno') primero.push('Una prueba de conexión con el otro sistema antes de programar lo demás.');
  if (r.conexiones === 'varios') { primero.push('Conectar un solo sistema, el más importante.'); despues.push('Los demás sistemas, uno por uno.'); cuidado.push('Cada sistema tiene dueño. Consigue accesos y contacto desde hoy.'); }

  if (r.datos === 'personales') cuidado.push('Hay datos personales: define quién los ve, cuánto se guardan y qué se registra.');
  if (r.datos === 'dinero') { primero.push('Registro de quién hizo qué y cuándo.'); cuidado.push('Hay dinero: que otra persona revise antes de salir a producción.'); }
  if (r.fecha === 'sinfecha') cuidado.push('No hay fecha. Propón una, o te la van a poner.');
  if (r.fecha === 'hoy' && nivel >= 3) cuidado.push('Para hoy no sale completo. Ofrece la primera entrega y dilo de frente.');

  fuera.push('Reportes y ajustes de diseño que nadie haya pedido por escrito.');
  if (!despues.length) despues.push('Lo que pidan después de usarlo una semana.');

  return {
    nivel,
    salto: SALTOS[nivel - 1],
    urgencia: urgencia(r, nivel),
    primero, despues, fuera, cuidado,
    trampas: buscarTrampas(peticion),
  };
}

export function comoTexto(peticion, a) {
  const lista = (titulo, items) => (items.length ? `\n${titulo}\n${items.map((i) => `- ${i}`).join('\n')}\n` : '');
  return `Petición: ${peticion.trim()}\nSalto: ${a.salto} (${a.nivel} de 5)\n${a.urgencia}\n`
    + lista('Primera entrega', a.primero)
    + lista('Después', a.despues)
    + lista('Queda fuera', a.fuera)
    + lista('Cuidado con', a.cuidado)
    + lista('Falta preguntar', a.trampas.map((t) => `${t.palabra}: ${t.pregunta}`));
}
