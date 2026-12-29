import respaldo from '@repechaje/compartido/pokedex.json' with { type: 'json' };

const URL_GRAPHQL = 'https://graphql.pokeapi.co/v1beta2';
const SEMANA = 7 * 24 * 3600 * 1000;
const STATS = { hp: 'hp', attack: 'ataque', defense: 'defensa', 'special-attack': 'ataqueEsp', 'special-defense': 'defensaEsp', speed: 'velocidad' };

// Una sola consulta trae todo. La API gratuita permite 100 llamadas por hora y pide guardar en caché.
const CONSULTA = `query Pokedex($ids: [Int!]!) {
  pokemon(where: { id: { _in: $ids } }, order_by: { id: asc }) {
    id
    pokemonstats { base_stat stat { name } }
    pokemontypes(order_by: { slot: asc }) { type { name } }
    pokemonspecy { name pokemonspecies(order_by: { id: asc }) { id } }
  }
}`;

export function convertir(filas) {
  const lista = filas.map((f) => ({
    dexId: f.id,
    nombre: f.pokemonspecy.name,
    tipos: f.pokemontypes.map((t) => t.type.name),
    stats: Object.fromEntries(f.pokemonstats.filter((s) => STATS[s.stat.name]).map((s) => [STATS[s.stat.name], s.base_stat])),
    evoluciones: f.pokemonspecy.pokemonspecies.map((e) => e.id),
  }));
  const ids = new Set(lista.map((p) => p.dexId));
  // Es una API beta: si algo viene incompleto, mejor seguir con lo que ya teníamos.
  const completa = respaldo.every((p) => ids.has(p.dexId))
    && lista.every((p) => p.nombre && p.tipos.length && Object.keys(p.stats).length === 6);
  if (!completa) throw new Error('la respuesta llegó incompleta');
  return lista.map((p) => ({ ...p, evoluciones: p.evoluciones.filter((e) => ids.has(e)) }));
}

export async function pedirPokedex(pedir = fetch) {
  const res = await pedir(URL_GRAPHQL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: CONSULTA, variables: { ids: respaldo.map((p) => p.dexId) } }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`contestó ${res.status}`);
  const { data, errors } = await res.json();
  if (errors?.length) throw new Error(errors[0].message);
  return convertir(data.pokemon);
}

// Caché de una semana -> PokéAPI -> caché vieja -> archivo local. La demo arranca siempre.
export async function cargarPokedex(almacen, pedir = fetch) {
  const guardada = await almacen.leerPokedex();
  if (guardada && Date.now() - guardada.fecha < SEMANA) return { lista: guardada.lista, origen: 'caché' };
  try {
    const lista = await pedirPokedex(pedir);
    await almacen.guardarPokedex({ _id: 'pokedex', fecha: new Date(), lista });
    return { lista, origen: 'PokéAPI' };
  } catch (error) {
    console.warn(`PokéAPI no respondió bien (${error.message}).`);
    return guardada ? { lista: guardada.lista, origen: 'caché anterior' } : { lista: respaldo, origen: 'archivo local' };
  }
}
