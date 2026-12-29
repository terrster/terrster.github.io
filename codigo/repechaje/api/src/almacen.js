import { MongoClient } from 'mongodb';

// Los dos almacenes cumplen el mismo contrato. Cada visita es un solo documento con sus leads
// y sus reglas: así el índice TTL borra todo junto y no quedan leads huérfanos.
//   leer(id)                          -> sesión o null
//   guardar(sesion)                   -> crea o reemplaza (reiniciar)
//   cambiarLead(id, i, lead, version) -> false si alguien lo cambió antes. La posición no cambia: solo se agregan al final
//   agregarLead(id, lead, cuantos)    -> false si la lista ya no mide "cuantos"
//   leerPokedex() / guardarPokedex()  -> caché compartida

export function almacenEnMemoria() {
  const sesiones = new Map();
  let pokedex = null;
  const viva = (id) => {
    const s = sesiones.get(id);
    if (s && s.expira <= new Date()) { sesiones.delete(id); return null; }
    return s ?? null;
  };
  return {
    async leer(id) { return structuredClone(viva(id)); },
    async guardar(sesion) {
      for (const id of sesiones.keys()) viva(id);
      sesiones.set(sesion._id, structuredClone(sesion));
    },
    async cambiarLead(id, i, lead, version) {
      const leads = viva(id)?.leads;
      if (leads?.[i]?.id !== lead.id || leads[i].version !== version) return false;
      leads[i] = structuredClone(lead);
      return true;
    },
    async agregarLead(id, lead, cuantos) {
      const leads = viva(id)?.leads;
      if (leads?.length !== cuantos) return false;
      leads.push(structuredClone(lead));
      return true;
    },
    async leerPokedex() { return pokedex; },
    async guardarPokedex(p) { pokedex = p; },
  };
}

export async function almacenEnMongo(url) {
  const cliente = await new MongoClient(url).connect();
  const db = cliente.db();
  const sesiones = db.collection('sesiones');
  const cache = db.collection('cache');
  await sesiones.createIndex({ expira: 1 }, { expireAfterSeconds: 0 });
  return {
    // Mongo borra los vencidos cada minuto más o menos; el filtro cubre ese rato.
    async leer(id) { return sesiones.findOne({ _id: id, expira: { $gt: new Date() } }); },
    async guardar(sesion) { await sesiones.replaceOne({ _id: sesion._id }, sesion, { upsert: true }); },
    async cambiarLead(id, i, lead, version) {
      const r = await sesiones.updateOne(
        { _id: id, [`leads.${i}.id`]: lead.id, [`leads.${i}.version`]: version },
        { $set: { [`leads.${i}`]: lead } },
      );
      return r.matchedCount === 1;
    },
    async agregarLead(id, lead, cuantos) {
      const r = await sesiones.updateOne({ _id: id, leads: { $size: cuantos } }, { $push: { leads: lead } });
      return r.matchedCount === 1;
    },
    async leerPokedex() { return cache.findOne({ _id: 'pokedex' }); },
    async guardarPokedex(p) { await cache.replaceOne({ _id: 'pokedex' }, p, { upsert: true }); },
    async cerrar() { await cliente.close(); },
  };
}
