import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';

const DIA = 24 * 3600 * 1000;
const CHOQUE = 11000; // llave duplicada
const dentroDe = (ms) => ({ $add: ['$$NOW', ms] }); // la hora la pone Mongo, no cada servidor

export async function almacenEnMongo(url, { conexiones = 50 } = {}) {
  const cliente = new MongoClient(url, { maxPoolSize: conexiones });
  let ocupadas = 0;
  let pico = 0;
  cliente.on('connectionCheckedOut', () => { ocupadas += 1; pico = Math.max(pico, ocupadas); });
  cliente.on('connectionCheckedIn', () => { ocupadas -= 1; });
  await cliente.connect();

  const db = cliente.db();
  const tamales = db.collection('tamales');
  const pagos = db.collection('pagos');
  const permisos = db.collection('permisos');
  const vaporeras = db.collection('vaporeras');
  await Promise.all([
    // TTL es la escoba, no el reloj: borra cuando puede. Las reglas siempre comparan fechas.
    ...[tamales, pagos, permisos, vaporeras].map((c) => c.createIndex({ expira: 1 }, { expireAfterSeconds: 0 })),
    pagos.createIndex({ tamal: 1 }),
    vaporeras.createIndex({ visita: 1, creada: -1 }),
  ]);
  const expira = () => new Date(Date.now() + DIA);

  return {
    tipo: 'mongo',
    limite: conexiones,
    medir() { const p = pico; pico = ocupadas; return p; },

    async crearTamal(id) { await tamales.insertOne({ _id: id, estado: 'disponible', ficha: null, vence: null, ventas: 0, expira: expira() }); },
    async leer(id) { return tamales.findOne({ _id: id }); },

    // Aquí está el error a propósito: no pregunta en qué estado está.
    async venderSinCuidado(id) { await tamales.updateOne({ _id: id }, { $set: { estado: 'vendido' }, $inc: { ventas: 1 } }); },

    async apartar(id, ficha, ms) {
      const r = await tamales.updateOne(
        { _id: id, $or: [{ estado: 'disponible' }, { estado: 'apartado', ficha }, { estado: 'apartado', $expr: { $lte: ['$vence', '$$NOW'] } }] },
        [{ $set: { estado: 'apartado', ficha, vence: dentroDe(ms) } }],
      );
      return r.matchedCount === 1;
    },
    async vender(id, ficha) {
      const r = await tamales.updateOne(
        { _id: id, estado: 'apartado', ficha, $expr: { $gt: ['$vence', '$$NOW'] } },
        { $set: { estado: 'vendido' }, $inc: { ventas: 1 } },
      );
      return r.matchedCount === 1;
    },
    async soltar(id, ficha) { await tamales.updateOne({ _id: id, estado: 'apartado', ficha }, { $set: { estado: 'disponible', ficha: null } }); },

    // La llave es el _id: Mongo no deja que existan dos.
    async cobrar({ tamal, llave, monto }) {
      const _id = `${tamal}:${llave}`;
      const recibo = randomUUID().slice(0, 8).toUpperCase();
      try {
        await pagos.insertOne({ _id, tamal, monto, recibo, estado: 'cobrado', expira: expira() });
        return { repetido: false, recibo };
      } catch (e) {
        if (e.code !== CHOQUE) throw e;
        return { repetido: true, recibo: (await pagos.findOne({ _id })).recibo };
      }
    },
    async devolver({ tamal, llave }) { await pagos.updateOne({ _id: `${tamal}:${llave}` }, { $set: { estado: 'devuelto' } }); },

    async cuenta(id) {
      const [t, grupos] = await Promise.all([
        tamales.findOne({ _id: id }),
        pagos.aggregate([{ $match: { tamal: id } }, { $group: { _id: '$estado', n: { $sum: 1 }, total: { $sum: '$monto' } } }]).toArray(),
      ]);
      const de = (e) => grupos.find((g) => g._id === e) ?? { n: 0, total: 0 };
      return { ventas: t?.ventas ?? 0, cobros: de('cobrado').n, cobrado: de('cobrado').total, devoluciones: de('devuelto').n };
    },

    // Un permiso también vence, para que una caída no deje a nadie bloqueado.
    async tomarPermiso(clave, ms) {
      const ficha = randomUUID();
      const r = await permisos.updateOne({ _id: clave, $expr: { $lte: ['$expira', '$$NOW'] } }, [{ $set: { ficha, expira: dentroDe(ms) } }]);
      if (r.matchedCount) return ficha;
      try {
        await permisos.insertOne({ _id: clave, ficha, expira: new Date(Date.now() + ms) });
        return ficha;
      } catch (e) {
        if (e.code === CHOQUE) return null;
        throw e;
      }
    },
    async soltarPermiso(clave, ficha) { await permisos.deleteOne({ _id: clave, ficha }); },

    // Una vaporera guarda la bitácora completa en un solo documento, escrito al terminar la ráfaga.
    async guardarVaporera(v) { await vaporeras.insertOne({ ...v, expira: expira() }); },
    async leerVaporera(visita, _id) { return vaporeras.findOne({ _id, visita }, { projection: { visita: 0, expira: 0 } }); },
    async ultimas(visita, cuantas) {
      return vaporeras.find({ visita }, { projection: { visita: 0, expira: 0, 'sin.personas': 0, 'con.personas': 0 } }).sort({ creada: -1 }).limit(cuantas).toArray();
    },
    async cuantas(visita) { return vaporeras.countDocuments({ visita }); },
    async cerrar() { await cliente.close(); },
  };
}
