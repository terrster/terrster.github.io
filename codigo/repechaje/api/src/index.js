import path from 'node:path';
import express from 'express';
import { crearApp, manejarErrores } from './app.js';
import { almacenEnMemoria, almacenEnMongo } from './almacen.js';
import { cargarPokedex } from './pokedex.js';

const { MONGO_URL, PORT = 3002, NODE_ENV } = process.env;
const almacen = MONGO_URL ? await almacenEnMongo(MONGO_URL) : almacenEnMemoria();
if (!MONGO_URL) console.warn('Sin MONGO_URL: guardando en memoria.');

const { lista: pokedex, origen } = await cargarPokedex(almacen);
console.log(`${pokedex.length} Pokémon desde ${origen}.`);

const app = crearApp(almacen, { pokedex, seguro: NODE_ENV === 'production' });
// La misma API sirve la web compilada: mismo dominio, cookies sin sorpresas.
app.use(express.static(path.resolve(import.meta.dirname, '../../web/dist')));
app.use(manejarErrores);
app.listen(PORT, () => console.log(`Repechaje en http://localhost:${PORT}`));
