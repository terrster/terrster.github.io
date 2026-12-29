import { useCallback, useEffect, useRef, useState } from 'react';
import { PAUSA_MS } from '@tamal/motor';
import api from './api.js';
import { ApartadoVencido, PagoDoble } from './componentes/Fallas.jsx';
import Persona from './componentes/Persona.jsx';
import Puesto from './componentes/Puesto.jsx';

const hora = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit', second: '2-digit' });

const DONDE = {
  mongo: 'Corre en MongoDB de verdad.',
  memoria: 'Este servidor corre sin MongoDB: las operaciones pasan en su memoria.',
  navegador: 'Esta versión corre en tu navegador. La de MongoDB está en el código.',
};

export default function App() {
  const [puesto, setPuesto] = useState(null);
  const [vaporera, setVaporera] = useState(null);
  const [vuelta, setVuelta] = useState(0); // 0 = sin repetición
  const [pausa, setPausa] = useState(true);
  const [corriendo, setCorriendo] = useState(false);
  const [aviso, setAviso] = useState('');
  const [viendo, setViendo] = useState(null);
  const puestos = useRef(null);

  const cargar = useCallback(() => api.puesto().then(setPuesto).catch((e) => setAviso(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);

  async function soltar() {
    setCorriendo(true); setAviso('');
    if (puestos.current.getBoundingClientRect().top > window.innerHeight * 0.6) puestos.current.scrollIntoView({ block: 'start' });
    try {
      setVaporera(await api.rafaga(pausa));
      setVuelta((v) => v + 1);
      cargar();
    } catch (e) { setAviso(e.message); } finally { setCorriendo(false); }
  }

  async function abrir(id) {
    setAviso('');
    try {
      setVaporera(await api.vaporera(id));
      setVuelta(0);
      puestos.current.scrollIntoView({ block: 'start' });
    } catch (e) { setAviso(e.message); }
  }

  const anteriores = puesto?.vaporeras ?? [];

  return (
    <>
      <header className="ancho arriba-sitio">
        <p className="marca"><img src="./tamal.svg" alt="" width="40" height="40" />El último tamal</p>
        <p className="donde">{puesto ? DONDE[puesto.base] : ''}</p>
      </header>

      <main className="ancho">
        <div className="entrada">
          <div>
            <h1>Queda un tamal. Lo quieren 500.</h1>
            <p>Llegan todos en menos de medio segundo a dos puestos iguales. Uno pregunta y luego cobra. El otro primero lo aparta.</p>
          </div>
          <div className="mandos">
            <button className="boton grande" disabled={corriendo} onClick={soltar}>{corriendo ? 'Ahí van' : vaporera ? 'Soltarlos otra vez' : 'Soltar a los 500'}</button>
            <label className="pausa"><input type="checkbox" role="switch" checked={pausa} disabled={corriendo} onChange={(e) => setPausa(e.target.checked)} /><span><b>El cajero tarda {PAUSA_MS} ms</b> en cobrar, en los dos puestos.</span></label>
          </div>
        </div>
        <div role="alert">{aviso && <p className="aviso">{aviso}</p>}</div>

        <div className="puestos" ref={puestos}>
          {['sin', 'con'].map((tipo) => <Puesto key={tipo} tipo={tipo} datos={vaporera?.[tipo]} vuelta={vuelta} corriendo={corriendo} ver={(t, n) => setViendo({ tipo: t, n })} />)}
        </div>
        {vaporera && !corriendo && <p className="medidas">Cada puesto atendió a sus 500 en {vaporera.sin.ms} y {vaporera.con.ms} ms. 500 personas no son 500 conexiones: se usaron máximo {Math.max(vaporera.sin.conexiones, vaporera.con.conexiones)} a la vez.</p>}

        <h2 className="titulo">Ahora rómpelo</h2>
        <div className="fallas"><PagoDoble avisar={setAviso} /><ApartadoVencido avisar={setAviso} /></div>

        <section className="promesa">
          <h2 className="titulo">Lo que sí promete y lo que no</h2>
          <ul>
            <li><b>Sí:</b> vende máximo un tamal, y a quien no se lo lleva no se le cobra o se le devuelve.</li>
            <li><b>No:</b> que siempre se venda. Si quien lo apartó desaparece, el tamal vuelve a la vaporera.</li>
            <li><b>No:</b> que una devolución salga si la base deja de contestar. Ese pago queda marcado para revisarse.</li>
          </ul>
        </section>

        {anteriores.length > 0 && (
          <section className="anteriores">
            <h2 className="titulo">Tus últimas vaporeras</h2>
            <div className="tabla">
              <table>
                <thead><tr><th scope="col">Hora</th><th scope="col">Pausa</th><th scope="col">Sin control</th><th scope="col">Con control</th><th scope="col"><span className="oculto">Abrir</span></th></tr></thead>
                <tbody>{anteriores.map((v) => (
                  <tr key={v._id} aria-current={v._id === vaporera?._id || undefined}><td>{hora.format(new Date(v.creada))}</td><td>{v.pausaMs} ms</td><td>{v.sin.ventas}</td><td>{v.con.ventas}</td><td><button className="liga" onClick={() => abrir(v._id)} aria-label={`Ver la vaporera de las ${hora.format(new Date(v.creada))}`}>Ver</button></td></tr>
                ))}</tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      <footer className="ancho">
        <p className="firma">Hecho por <img src="./jhon.svg" alt="JHON." height="34" /></p>
        <p>Las personas, los tamales y los pagos son inventados. Los choques no: cada petición corre de verdad y el resultado sale como salga.</p>
      </footer>

      {viendo && vaporera && <Persona tipo={viendo.tipo} persona={vaporera[viendo.tipo].personas[viendo.n - 1]} ventas={vaporera[viendo.tipo].ventas} ir={(n) => setViendo({ ...viendo, n })} cerrar={() => setViendo(null)} />}
    </>
  );
}
