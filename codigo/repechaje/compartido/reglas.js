// Motor de reglas. Funciones puras: las usan la API (resultado oficial) y la web (vista previa del repechaje).
// Todos los números son inventados para la demo.

export const STATS = {
  hp: 'HP',
  ataque: 'Ataque',
  defensa: 'Defensa',
  ataqueEsp: 'Ataque especial',
  defensaEsp: 'Defensa especial',
  velocidad: 'Velocidad',
};

export const REGLAS_INICIALES = {
  version: 1,
  ajustes: [
    { stat: 'defensa', es: 'mayor', valor: 70, puntos: 5 },
    { stat: 'velocidad', es: 'mayor', valor: 90, puntos: 5 },
    { stat: 'hp', es: 'menor', valor: 45, puntos: -5 },
  ],
  minimos: { velocidad: 40, hp: 35, rating: 50 },
  // De menor a mayor. Abajo del primer tramo se usa el tope del primero.
  topes: [
    { desde: 50, monto: 50000 },
    { desde: 65, monto: 80000 },
    { desde: 80, monto: 120000 },
  ],
};

export const pesos = (n) => `$${Math.round(n).toLocaleString('en-US')}`;

export function topePara(rating, reglas) {
  return (reglas.topes.findLast((t) => rating >= t.desde) ?? reglas.topes[0]).monto;
}

const cumple = (a, valor) => (a.es === 'mayor' ? valor > a.valor : valor < a.valor);

// Evalúa todo y junta todos los motivos. Nunca se detiene en el primero.
export function evaluar({ pokemon, monto }, reglas) {
  const valores = Object.keys(STATS).map((s) => pokemon.stats[s]);
  const base = Math.round(valores.reduce((a, b) => a + b, 0) / valores.length);
  const ajustes = reglas.ajustes.filter((a) => cumple(a, pokemon.stats[a.stat]));
  const rating = Math.min(100, Math.max(0, base + ajustes.reduce((s, a) => s + a.puntos, 0)));
  const tope = topePara(rating, reglas);
  const { velocidad, hp, rating: minimo } = reglas.minimos;

  const motivos = [];
  if (pokemon.stats.velocidad < velocidad) motivos.push({ regla: 'velocidad', valor: pokemon.stats.velocidad, limite: velocidad, texto: `Velocidad ${pokemon.stats.velocidad}. La regla pide mínimo ${velocidad}.` });
  if (pokemon.stats.hp < hp) motivos.push({ regla: 'hp', valor: pokemon.stats.hp, limite: hp, texto: `HP ${pokemon.stats.hp}. La regla pide mínimo ${hp}.` });
  if (rating < minimo) motivos.push({ regla: 'rating', valor: rating, limite: minimo, texto: `Rating ${rating}. La regla pide mínimo ${minimo}.` });
  if (monto > tope) motivos.push({ regla: 'monto', valor: monto, limite: tope, texto: `Pide ${pesos(monto)}. Con rating ${rating} el tope es ${pesos(tope)}.` });

  return { base, ajustes, rating, tope, motivos, aprobado: motivos.length === 0 };
}
