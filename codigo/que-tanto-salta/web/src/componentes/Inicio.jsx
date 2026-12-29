import Logo from './Logo.jsx';

const EJEMPLOS = [
  'Necesito algo rápido para que el equipo suba documentos',
  'Quiero un reporte de todo, pero bonito',
  'Una app como la del banco, pero sencilla',
];

export default function Inicio({ titulo, aviso, peticion, setPeticion, seguir }) {
  const lista = peticion.trim().length >= 8;
  return (
    <main className="inicio">
      <Logo />
      <div className="inicio-cuerpo">
        <h1 ref={titulo} tabIndex={-1}>¿Qué tanto salta?</h1>
        <p className="entrada">Pega lo que te pidió negocio. En seis preguntas sabes qué hacer primero, qué va después y qué queda fuera.</p>
        {aviso && <p className="aviso" role="alert">{aviso}</p>}
        <form onSubmit={(e) => { e.preventDefault(); if (lista) seguir(); }}>
          <label htmlFor="peticion">Lo que te pidieron</label>
          <textarea id="peticion" rows={4} maxLength={600} value={peticion} onChange={(e) => setPeticion(e.target.value)} placeholder="Quiero un canguro que salte en un pie" />
          <button className="boton" type="submit" disabled={!lista}>Medir el salto</button>
        </form>
        <div className="ejemplos">
          <span>O prueba con una de estas:</span>
          {EJEMPLOS.map((e) => <button key={e} type="button" onClick={() => setPeticion(e)}>{e}</button>)}
        </div>
      </div>
    </main>
  );
}
