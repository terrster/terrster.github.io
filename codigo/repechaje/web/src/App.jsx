import { useCallback, useEffect, useRef, useState } from 'react';
import api from './api.js';
import { Album, Repetidas } from './componentes/Album.jsx';
import Ficha from './componentes/Ficha.jsx';
import Pegada from './componentes/Pegada.jsx';
import Repechaje from './componentes/Repechaje.jsx';
import Reglas from './componentes/Reglas.jsx';

const leerRuta = () => window.location.hash.replace(/^#\/?/, '');

export default function App() {
  const [datos, setDatos] = useState(null);
  const [ruta, setRuta] = useState(leerRuta);
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [recien, setRecien] = useState(null); // el último cierre, para animarlo una sola vez
  const primera = useRef(true);

  const cargar = useCallback(() => {
    setAviso('');
    api.demo().then(setDatos).catch((e) => setAviso(e.message));
  }, []);
  useEffect(cargar, [cargar]);

  useEffect(() => {
    const cambio = () => setRuta(leerRuta());
    window.addEventListener('hashchange', cambio);
    return () => window.removeEventListener('hashchange', cambio);
  }, []);

  // Al cambiar de pantalla, el lector empieza por el título nuevo.
  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    window.scrollTo(0, 0);
    setAviso(''); setConfirmar(false);
    document.querySelector('h1')?.focus({ preventScroll: true });
  }, [ruta]);

  async function hacer(tarea) {
    setOcupado(true); setAviso('');
    try { await tarea(); return true; } catch (e) { setAviso(e.message); return false; } finally { setOcupado(false); }
  }

  const nuevo = () => hacer(async () => {
    const lead = await api.nuevo();
    setDatos((d) => ({ ...d, leads: [...d.leads, lead] }));
    window.location.hash = `/lead/${lead.id}`;
  });
  const reiniciar = () => hacer(async () => {
    setDatos(await api.reiniciar());
    setConfirmar(false);
    window.location.hash = '/';
  });

  const [, idLead, vista] = ruta.match(/^lead\/([^/]+)(?:\/(repechaje|pegada))?$/) ?? [];
  const lead = idLead && datos?.leads.find((l) => l.id === idLead);
  const accion = (nombre, extra) => hacer(async () => {
    const cambiado = await api.accion(lead, nombre, extra);
    setDatos((d) => ({ ...d, leads: d.leads.map((l) => (l.id === cambiado.id ? cambiado : l)) }));
    if (nombre === 'cerrar') { setRecien(lead.id); window.location.hash = `/lead/${lead.id}/pegada`; }
    if (vista === 'repechaje') window.location.hash = `/lead/${lead.id}`;
  });
  const visto = useCallback(() => setRecien(null), []);

  const enlace = (a, texto) => <a href={`#/${a}`} aria-current={ruta === a ? 'page' : undefined}>{texto}</a>;

  return (
    <>
      <header className="barra-sitio">
        <div className="ancho">
          <a className="marca" href="#/"><img src="./simbolo.svg" alt="" width="34" height="34" />Repechaje</a>
          <nav aria-label="Secciones">{enlace('', 'Álbum')}{enlace('repetidas', 'Repetidas')}{enlace('reglas', 'Reglas')}</nav>
          <div className="reinicio">
            {confirmar
              ? <><button className="enlace" disabled={ocupado} onClick={reiniciar}>Sí, borrar mis cambios</button><button className="enlace" onClick={() => setConfirmar(false)}>No</button></>
              : <button className="enlace" onClick={() => setConfirmar(true)} disabled={!datos}>Reiniciar demo</button>}
          </div>
        </div>
      </header>

      <div className="mensajes" role="alert">{aviso && <p className="ancho"><span>{aviso}</span>{!datos && <button className="enlace" onClick={cargar}>Intentar otra vez</button>}</p>}</div>

      {!datos ? <main className="ancho"><p className="cargando">{aviso ? '' : 'Abriendo el álbum'}</p></main>
        : vista === 'repechaje' && lead?.etapa === 'repetida' ? <Repechaje key={idLead} lead={lead} reglas={datos.reglas} accion={accion} ocupado={ocupado} />
        : vista === 'pegada' && lead?.etapa === 'cierre' ? <Pegada lead={lead} leads={datos.leads} animar={recien === idLead} visto={visto} avisar={setAviso} />
        : idLead ? <Ficha key={idLead} lead={lead} reglas={datos.reglas} accion={accion} ocupado={ocupado} avisar={setAviso} />
          : ruta === 'repetidas' ? <Repetidas leads={datos.leads} />
            : ruta === 'reglas' ? <Reglas reglas={datos.reglas} />
              : <Album leads={datos.leads} nuevo={nuevo} ocupado={ocupado} />}

      <footer className="ancho">
        <p className="firma">Hecho por <img src="./jhon.svg" alt="JHON." height="34" /></p>
        <p>Personas, negocios, montos y reglas son inventados. Es un proyecto de fans, sin relación con Nintendo ni The Pokémon Company. Datos de <a href="https://pokeapi.co" target="_blank" rel="noreferrer">PokéAPI</a>.</p>
      </footer>
    </>
  );
}
