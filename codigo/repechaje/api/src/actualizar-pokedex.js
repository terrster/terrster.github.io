// npm run pokedex: vuelve a bajar los datos y reescribe el respaldo local.
import { writeFile } from 'node:fs/promises';
import { pedirPokedex } from './pokedex.js';

const lista = await pedirPokedex();
const archivo = new URL('../../compartido/pokedex.json', import.meta.url);
await writeFile(archivo, `[\n${lista.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`);
console.log(`Listo: ${lista.length} Pokémon.`);
