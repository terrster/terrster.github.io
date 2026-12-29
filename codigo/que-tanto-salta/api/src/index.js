import path from 'node:path';
import express from 'express';
import { crearApp, manejarErrores } from './app.js';
import { almacenEnMemoria, almacenEnMongo } from './almacen.js';

const { MONGO_URL, PORT = 3001 } = process.env;
const almacen = MONGO_URL ? await almacenEnMongo(MONGO_URL) : almacenEnMemoria();
if (!MONGO_URL) console.warn('Sin MONGO_URL: guardando en memoria.');

const app = crearApp(almacen);

// En producción la misma API sirve la web compilada.
const dist = path.resolve(import.meta.dirname, '../../web/dist');
app.use(express.static(dist));
app.get('/p/:id', (req, res) => res.sendFile(path.join(dist, 'index.html')));
app.use(manejarErrores);

app.listen(PORT, () => console.log(`API en http://localhost:${PORT}`));
