import { useRef, useState } from 'react';
import { PRECIO } from '@tamal/motor';
import api from '../api.js';

export function PagoDoble({ avisar }) {
  const cuenta = useRef(crypto.randomUUID());
  const [clics, setClics] = useState(0);
  const [cobrado, setCobrado] = useState({ sin: 0, con: 0 });
  const [recibo, setRecibo] = useState('');

  async function pagar() {
    const suya = cuenta.current;
    setClics((n) => n + 1);
    try {
      const r = await api.pagar(suya);
      if (suya !== cuenta.current) return; // llegó tarde, ya abrieron otra cuenta
      setRecibo(r.recibo);
      setCobrado((c) => ({ sin: Math.max(c.sin, r.sin), con: Math.max(c.con, r.con) }));
    } catch (e) {
      if (suya !== cuenta.current) return;
      setClics((n) => n - 1);
      avisar(e.message);
    }
  }
  function otra() {
    cuenta.current = crypto.randomUUID();
    setClics(0); setCobrado({ sin: 0, con: 0 }); setRecibo('');
  }

  return (
    <section className="falla">
      <h3>Paga dos veces</h3>
      <p>La página se trabó y le picas otra vez. Y otra. Pícale rápido, cada clic es un pago de verdad.</p>
      <div className="fila-botones">
        <button className="boton" onClick={pagar}>Pagar ${PRECIO}</button>
        {clics > 0 && <button className="liga" onClick={otra}>Otra cuenta</button>}
      </div>
      <dl className="cuentas" aria-live="polite">
        <div><dt>Tus clics</dt><dd>{clics}</dd></div>
        <div className="mala"><dt>Sin llave te cobró</dt><dd>${cobrado.sin}</dd></div>
        <div className="buena"><dt>Con llave te cobró</dt><dd>${cobrado.con}</dd></div>
      </dl>
      <p className="nota">{clics > 1 && recibo ? `Los ${clics} clics llevaban la misma llave, así que todos recibieron el mismo recibo: ${recibo}.` : 'La llave es un número único por cuenta. Si se repite, contesta el recibo que ya había.'}</p>
    </section>
  );
}

export function ApartadoVencido({ avisar }) {
  const [r, setR] = useState(null);
  const [corriendo, setCorriendo] = useState(false);

  async function correr() {
    setCorriendo(true); setR(null);
    try { setR(await api.apartadoVencido()); } catch (e) { avisar(e.message); } finally { setCorriendo(false); }
  }

  return (
    <section className="falla">
      <h3>Deja que el cajero se tarde</h3>
      <p>Don Beto aparta el tamal por 1 segundo, pero tarda 2 en encontrar cambio. Atrás viene Lucha.</p>
      <div className="fila-botones"><button className="boton" disabled={corriendo} onClick={correr}>{corriendo ? 'Don Beto busca cambio' : r ? 'Repetir' : 'Mandar a Don Beto por cambio'}</button></div>
      <div aria-live="polite">
        {r && (
          <>
            <ol className="historia">
              {r.pasos.map((p, i) => <li key={i} className={p.tono}><time>{(p.t / 1000).toFixed(2)} s</time><span><b>{p.quien}.</b> {p.texto}</span></li>)}
            </ol>
            <p className="nota">{r.ventas === 1 ? 'Una venta' : 'Ninguna venta'}, {r.devoluciones === 1 ? 'una devolución' : `${r.devoluciones} devoluciones`} y nadie pagó un tamal que no se comió.</p>
          </>
        )}
      </div>
    </section>
  );
}
