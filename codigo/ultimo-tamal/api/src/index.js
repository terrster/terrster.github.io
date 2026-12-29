import path from 'node:path';
import express from 'express';
import { crearApp, manejarErrores } from './app.js';
import { memoriaParaApi } from './memoria.js';
import { almacenEnMongo } from './mongo.js';

const { MONGO_URL, PORT = 3003, NODE_ENV } = process.env;
const almacen = MONGO_URL ? await almacenEnMongo(MONGO_URL) : memoriaParaApi();
if (!MONGO_URL) console.warn('Sin MONGO_URL: corriendo en memoria.');

const app = crearApp(almacen, { seguro: NODE_ENV === 'production' });
app.use(express.static(path.resolve(import.meta.dirname, '../../web/dist')));
app.use(manejarErrores);
app.listen(PORT, () => console.log(`El último tamal en http://localhost:${PORT} (${almacen.tipo})`));
