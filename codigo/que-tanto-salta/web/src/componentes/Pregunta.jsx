export default function Pregunta({ titulo, pregunta, numero, total, elegida, responder, atras }) {
  return (
    <main className="pregunta">
      <header>
        <button className="atras" type="button" onClick={atras}>Atrás</button>
        <span className="mono">{numero} de {total}</span>
      </header>
      <div className="avance" aria-hidden="true"><span style={{ width: `${(numero / total) * 100}%` }} /></div>
      <h1 ref={titulo} tabIndex={-1}>{pregunta.texto}</h1>
      <div className="opciones">
        {pregunta.opciones.map((o) => (
          <button key={o.id} type="button" aria-pressed={elegida === o.id} onClick={() => responder(pregunta.id, o.id)}>{o.texto}</button>
        ))}
      </div>
    </main>
  );
}
