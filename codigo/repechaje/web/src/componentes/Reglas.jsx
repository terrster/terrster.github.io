import { STATS, pesos } from '@repechaje/compartido';

export default function Reglas({ reglas }) {
  const { minimos, ajustes, topes } = reglas;
  return (
    <main className="ancho">
      <div className="encabezado"><div><h1 tabIndex={-1}>Reglas</h1><p>El rating es el promedio de las 6 estadísticas, más estos ajustes. Todos los números son inventados.</p></div></div>
      <div className="reglas">
        <section className="panel"><h2>Quedas fuera si</h2>
          <ul><li>Velocidad menor que <b>{minimos.velocidad}</b></li><li>HP menor que <b>{minimos.hp}</b></li><li>Rating menor que <b>{minimos.rating}</b></li><li>Pides más que tu tope</li></ul>
          <p>Se revisan todas y se guardan todos los motivos.</p></section>
        <section className="panel"><h2>Ajustes al rating</h2>
          <ul>{ajustes.map((a) => <li key={a.stat + a.es}>{STATS[a.stat]} {a.es} que <b>{a.valor}</b>: {a.puntos > 0 ? 'suma' : 'resta'} <b>{Math.abs(a.puntos)}</b></li>)}</ul></section>
        <section className="panel"><h2>Tope por rating</h2>
          <table><thead><tr><th scope="col">Rating</th><th scope="col">Tope</th></tr></thead>
            <tbody>{topes.map((t, i) => <tr key={t.desde}><td>{topes[i + 1] ? `${t.desde} a ${topes[i + 1].desde - 1}` : `${t.desde} o más`}</td><td>{pesos(t.monto)}</td></tr>)}</tbody></table></section>
      </div>
    </main>
  );
}
