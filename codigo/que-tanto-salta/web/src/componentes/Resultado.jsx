import { useState } from 'react';
import { comoTexto } from '@salta/compartido';
import Logo from './Logo.jsx';
import Medidor from './Medidor.jsx';

const Lista = ({ titulo, items, clase }) => items.length > 0 && (
  <section className={clase}>
    <h2>{titulo}</h2>
    <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>
  </section>
);

export default function Resultado({ titulo, resultado, compartir, reiniciar }) {
  const [mensaje, setMensaje] = useState('');
  const { peticion, alcance: a } = resultado;

  async function copiar(obtener, listo) {
    let texto;
    try { texto = await obtener(); } catch (e) { return setMensaje(e.message); }
    try { await navigator.clipboard.writeText(texto); setMensaje(listo); } catch { setMensaje(`Tu navegador no dejó copiar. Aquí está: ${texto}`); }
  }

  return (
    <main className="resultado">
      <div className="portada">
        <Logo />
        <div className="portada-cuerpo">
          <div>
            <p className="cita">“{peticion}”</p>
            <h1 ref={titulo} tabIndex={-1}>{a.salto}.</h1>
            <p className="entrada">{a.urgencia}</p>
          </div>
          <Medidor nivel={a.nivel} />
        </div>
      </div>
      <div className="listas">
        <Lista titulo="Primera entrega" items={a.primero} clase="primero" />
        <Lista titulo="Después" items={a.despues} />
        <Lista titulo="Queda fuera" items={a.fuera} />
        <Lista titulo="Cuidado con" items={a.cuidado} clase="cuidado" />
        {a.trampas.length > 0 && (
          <section className="trampas">
            <h2>Falta preguntar</h2>
            <dl>{a.trampas.map((t) => <div key={t.palabra}><dt>{t.palabra}</dt><dd>{t.pregunta}</dd></div>)}</dl>
          </section>
        )}
      </div>
      <div className="acciones">
        <button className="boton" type="button" onClick={() => copiar(() => comoTexto(peticion, a), 'Copiado. Pégalo en el chat o en el ticket.')}>Copiar alcance</button>
        {compartir && !resultado.id && <button className="boton claro" type="button" onClick={() => copiar(compartir, 'Guardado. Ya copiamos el enlace.')}>Guardar y copiar enlace</button>}
        <button className="boton claro" type="button" onClick={reiniciar}>Medir otra</button>
        <p role="status">{mensaje}</p>
      </div>
    </main>
  );
}
