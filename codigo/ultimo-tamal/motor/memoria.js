import { dormir } from './rafaga.js';

// Mismo contrato que el almacén de Mongo. Imita dos cosas que importan: la red tarda y las conexiones se acaban.
export function almacenEnMemoria({ conexiones = 50, latencia = () => 1 + Math.random() * 5 } = {}) {
  const tamales = new Map();
  const pagos = new Map();
  const permisos = new Map();
  const cola = [];
  let ocupadas = 0;
  let pico = 0;

  async function viaje(operacion) {
    if (ocupadas >= conexiones) await new Promise((r) => cola.push(r));
    else ocupadas += 1;
    pico = Math.max(pico, ocupadas);
    try {
      await dormir(latencia() / 2);
      const respuesta = operacion(); // corre de un jalón, como una operación atómica
      await dormir(latencia() / 2);
      return respuesta;
    } finally {
      const sigue = cola.shift();
      if (sigue) sigue();
      else ocupadas -= 1;
    }
  }

  const esSuyo = (t, ficha) => t.estado === 'apartado' && t.ficha === ficha && t.vence > Date.now();

  return {
    tipo: 'memoria',
    limite: conexiones,
    medir() { const p = pico; pico = ocupadas; return p; },
    crearTamal: (id) => viaje(() => { tamales.set(id, { estado: 'disponible', ficha: null, vence: 0, ventas: 0 }); }),
    leer: (id) => viaje(() => ({ ...tamales.get(id) })),
    venderSinCuidado: (id) => viaje(() => { const t = tamales.get(id); t.estado = 'vendido'; t.ventas += 1; }),
    apartar: (id, ficha, ms) => viaje(() => {
      const t = tamales.get(id);
      const libre = t.estado === 'disponible' || (t.estado === 'apartado' && (t.ficha === ficha || t.vence <= Date.now()));
      if (libre) Object.assign(t, { estado: 'apartado', ficha, vence: Date.now() + ms });
      return libre;
    }),
    vender: (id, ficha) => viaje(() => {
      const t = tamales.get(id);
      if (!esSuyo(t, ficha)) return false;
      t.estado = 'vendido';
      t.ventas += 1;
      return true;
    }),
    soltar: (id, ficha) => viaje(() => {
      const t = tamales.get(id);
      if (t.estado === 'apartado' && t.ficha === ficha) Object.assign(t, { estado: 'disponible', ficha: null });
    }),
    cobrar: ({ tamal, llave, monto }) => viaje(() => {
      const id = `${tamal}:${llave}`;
      const repetido = pagos.has(id);
      if (!repetido) pagos.set(id, { tamal, monto, estado: 'cobrado', recibo: crypto.randomUUID().slice(0, 8).toUpperCase() });
      return { repetido, recibo: pagos.get(id).recibo };
    }),
    devolver: ({ tamal, llave }) => viaje(() => { const p = pagos.get(`${tamal}:${llave}`); if (p) p.estado = 'devuelto'; }),
    cuenta: (id) => viaje(() => {
      const suyos = [...pagos.values()].filter((p) => p.tamal === id);
      const de = (estado) => suyos.filter((p) => p.estado === estado);
      return { ventas: tamales.get(id)?.ventas ?? 0, cobros: de('cobrado').length, cobrado: de('cobrado').reduce((s, p) => s + p.monto, 0), devoluciones: de('devuelto').length };
    }),
    tomarPermiso: (clave, ms) => viaje(() => {
      if ((permisos.get(clave)?.vence ?? 0) > Date.now()) return null;
      const ficha = crypto.randomUUID();
      permisos.set(clave, { ficha, vence: Date.now() + ms });
      return ficha;
    }),
    soltarPermiso: (clave, ficha) => viaje(() => { if (permisos.get(clave)?.ficha === ficha) permisos.delete(clave); }),
    // Lo viejo se tira a mano: aquí no hay índice TTL.
    olvidar(prefijo) {
      for (const m of [tamales, pagos]) for (const id of m.keys()) if (id.startsWith(prefijo)) m.delete(id);
    },
  };
}
