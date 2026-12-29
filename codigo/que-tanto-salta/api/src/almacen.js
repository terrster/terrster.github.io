import { MongoClient } from 'mongodb';

// Los dos almacenes cumplen el mismo contrato: guardar(doc) y buscar(id).
export function almacenEnMemoria() {
  const docs = new Map();
  return {
    async guardar(doc) { docs.set(doc._id, doc); },
    async buscar(id) { return docs.get(id) ?? null; },
  };
}

export async function almacenEnMongo(url) {
  const cliente = await new MongoClient(url).connect();
  const coleccion = cliente.db().collection('peticiones');
  return {
    async guardar(doc) { await coleccion.insertOne(doc); },
    async buscar(id) { return coleccion.findOne({ _id: id }); },
  };
}
