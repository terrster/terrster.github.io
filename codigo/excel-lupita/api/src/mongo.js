import { MongoClient } from 'mongodb';

const DIA = 24 * 3600 * 1000;
const CHOQUE = 11000;

export async function almacenEnMongo(url) {
  const cliente = await new MongoClient(url).connect();
  const db = cliente.db();
  const clientes = db.collection('clientes');
  const lotes = db.collection('lotes');
  const visitas = db.collection('visitas');
  await Promise.all([
    ...[clientes, lotes, visitas].map((c) => c.createIndex({ expira: 1 }, { expireAfterSeconds: 0 })),
    clientes.createIndex({ visita: 1 }),
    lotes.createIndex({ visita: 1, numero: 1 }, { unique: true }), // dos guardados a la vez: solo uno se queda con el número
  ]);
  const expira = () => new Date(Date.now() + DIA);
  const llave = (visita, id) => `${visita}:${id}`;
  const meter = async (coleccion, doc) => {
    try { await coleccion.insertOne(doc); return true; } catch (e) { if (e.code === CHOQUE) return false; throw e; }
  };
  const insertar = (c) => meter(clientes, { ...c, _id: llave(c.visita, c.id), expira: expira() });

  return {
    tipo: 'mongo',
    async existe(v) { return Boolean(await visitas.findOne({ _id: v, expira: { $gt: new Date() } })); },
    // La visita se marca al final: si algo falla antes, abrir otra vez completa lo que faltó.
    async abrir(v, base) {
      await Promise.all(base.map((c) => insertar({ ...c, visita: v, version: 1, aplicados: [], deshechos: [] })));
      await meter(visitas, { _id: v, expira: expira() });
    },
    async clientes(v) { return clientes.find({ visita: v }, { projection: { _id: 0, expira: 0 } }).toArray(); },
    async leer(v, id) { return clientes.findOne({ _id: llave(v, id) }); },
    insertar,
    // Solo cambia si nadie lo tocó antes: la versión va adentro de la condición.
    async cambiar(v, id, version, { datos, aplicado, deshecho }) {
      const r = await clientes.updateOne({ _id: llave(v, id), version }, {
        $set: Object.fromEntries(Object.entries(datos).map(([k, x]) => [`datos.${k}`, x])),
        $inc: { version: 1 },
        ...((aplicado || deshecho) && { $addToSet: { ...(aplicado && { aplicados: aplicado }), ...(deshecho && { deshechos: deshecho }) } }),
      });
      return r.matchedCount === 1;
    },
    async borrar(v, id, version) { return (await clientes.deleteOne({ _id: llave(v, id), version })).deletedCount === 1; },
    async guardarLote(l) { return meter(lotes, { ...l, expira: expira() }); },
    async lote(v, id) { return lotes.findOne({ _id: id, visita: v }); },
    async lotes(v) { return lotes.find({ visita: v }, { projection: { operaciones: 0, visita: 0, expira: 0 } }).sort({ numero: -1 }).toArray(); },
    async moverLote(v, id, desde, estado, extra = {}) {
      return (await lotes.updateOne({ _id: id, visita: v, estado: { $in: desde } }, { $set: { ...extra, estado } })).matchedCount === 1;
    },
    async cerrar() { await cliente.close(); },
  };
}
