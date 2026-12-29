import { BASE_INICIAL, FILAS } from './archivo.js';
import { CAMPOS } from './campos.js';
import { aplicarLote, armarLote, deshacerLote } from './lote.js';
import { planear } from './plan.js';

const MAX_LOTES = 30;

export class NoSePuede extends Error {
  constructor(mensaje, estado = 409) { super(mensaje); this.estado = estado; }
}
const pedir = (condicion, mensaje, estado) => { if (!condicion) throw new NoSePuede(mensaje, estado); };

// Solo pasan textos cortos y campos conocidos.
function limpiarEntrada({ decisiones = {}, correcciones = {} } = {}) {
  const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  pedir(esObjeto(decisiones) && esObjeto(correcciones), 'No entendimos tus respuestas.', 400);
  const d = Object.entries(decisiones);
  pedir(d.length <= 50 && d.every(([k, v]) => k.length <= 80 && typeof v === 'string' && v.length <= 40), 'No entendimos tus respuestas.', 400);
  const filas = new Set(FILAS.map((f) => String(f.fila)));
  const c = {};
  for (const [fila, campos] of Object.entries(correcciones)) {
    pedir(filas.has(fila) && esObjeto(campos), 'Esa fila no existe.', 400);
    c[fila] = {};
    for (const [k, v] of Object.entries(campos)) {
      pedir(Object.hasOwn(CAMPOS, k) && typeof v === 'string' && v.length <= 120, 'Esa corrección no se puede usar.', 400);
      c[fila][k] = v;
    }
  }
  return { decisiones: Object.fromEntries(d), correcciones: c };
}

// Lo que la app sabe hacer. Lo usan la API con Mongo y la vista previa en el navegador.
export function crearServicio(almacen) {
  const estado = async (v) => ({ clientes: await almacen.clientes(v), lotes: await almacen.lotes(v) });
  const suLote = async (v, id) => {
    const l = await almacen.lote(v, id);
    pedir(l, 'Ese guardado ya no está.', 404);
    return l;
  };
  return {
    async abrir(v) {
      if (!await almacen.existe(v)) await almacen.abrir(v, BASE_INICIAL);
      return { base: almacen.tipo, ...await estado(v) };
    },

    async guardar(v, entrada) {
      const respuestas = limpiarEntrada(entrada);
      // Primero los lotes y luego la base: si alguien guarda en medio, el número ya no estará libre.
      const lotes = await almacen.lotes(v);
      pedir(!lotes.some((l) => ['aplicando', 'deshaciendo'].includes(l.estado)), 'Hay un guardado a medias. Termínalo antes de hacer otro.');
      pedir(lotes.length < MAX_LOTES, 'Ya guardaste muchas veces. Empieza de nuevo para seguir jugando.', 429);
      // El plan se calcula aquí, con la base de este momento. Lo que manda el navegador es solo lo que esperaba ver.
      const plan = planear({ filas: FILAS, base: await almacen.clientes(v), ...respuestas });
      const { nuevos, cambios } = plan.resumen;
      const visto = entrada?.esperado;
      pedir(visto?.nuevos === nuevos && visto?.cambios === cambios, 'La base cambió desde tu simulacro. Revísalo otra vez antes de guardar.');
      pedir(plan.operaciones.length, 'No hay nada nuevo que guardar.');
      const lote = armarLote({ id: crypto.randomUUID(), visita: v, numero: lotes.length + 1, creado: new Date().toISOString(), ...plan });
      pedir(await almacen.guardarLote(lote), 'Ya había otro guardado en marcha. Revisa la base antes de repetir.');
      await aplicarLote(almacen, lote);
      return estado(v);
    },

    async continuar(v, id) {
      const lote = await suLote(v, id);
      if (lote.estado === 'aplicando') await aplicarLote(almacen, lote);
      else if (lote.estado === 'deshaciendo') await deshacerLote(almacen, lote);
      return estado(v);
    },

    async deshacer(v, id) {
      pedir(await deshacerLote(almacen, await suLote(v, id)), 'Ese guardado ya se deshizo o todavía no termina.');
      return estado(v);
    },

    async pagado(v, id) {
      const c = await almacen.leer(v, id);
      pedir(c, 'Ese cliente ya no está.', 404);
      pedir(c.datos.debe, `${c.datos.nombre} no debe nada.`);
      pedir(await almacen.cambiar(v, id, c.version, { datos: { debe: 0 } }), 'Ese cliente cambió. Intenta otra vez.');
      return estado(v);
    },
  };
}
