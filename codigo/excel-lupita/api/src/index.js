import path from 'node:path';
import express from 'express';
import { almacenEnMemoria } from '@lupita/motor';
import { crearApp, manejarErrores } from './app.js';
import { almacenEnMongo } from './mongo.js';

const { MONGO_URL, PORT = 3004, NODE_ENV } = process.env;
const almacen = MONGO_URL ? await almacenEnMongo(MONGO_URL) : almacenEnMemoria();
if (!MONGO_URL) console.warn('Sin MONGO_URL: guardando en memoria.');

const app = crearApp(almacen, { seguro: NODE_ENV === 'production' });
app.use(express.static(path.resolve(import.meta.dirname, '../../web/dist')));
app.use(manejarErrores);
app.listen(PORT, () => console.log(`El Excel de Lupita en http://localhost:${PORT} (${almacen.tipo})`));
