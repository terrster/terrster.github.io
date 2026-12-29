import { useEffect, useRef, useState } from 'react';
import { PREGUNTAS, calcularAlcance } from '@salta/compartido';
import * as api from './api.js';
import Inicio from './componentes/Inicio.jsx';
import Pregunta from './componentes/Pregunta.jsx';
import Resultado from './componentes/Resultado.jsx';

const DEMO = import.meta.env.MODE === 'demo'; // versión estática, sin API
const idEnUrl = () => window.location.pathname.match(/^\/p\/([\w-]+)$/)?.[1];

export default function App() {
  const [peticion, setPeticion] = useState('');
  const [respuestas, setRespuestas] = useState({});
  const [paso, setPaso] = useState(-1); // -1 inicio, 0..n-1 preguntas, n resultado
  const [resultado, setResultado] = useState(null);
  const [aviso, setAviso] = useState('');
  const titulo = useRef(null);
  const primeraVez = useRef(true);

  useEffect(() => {
    const id = idEnUrl();
    if (!id || DEMO) return;
    api.leer(id)
      .then((r) => { setPeticion(r.peticion); setResultado(r); setPaso(PREGUNTAS.length); })
      .catch((e) => setAviso(e.message));
  }, []);

  // Al cambiar de pantalla, el lector de pantalla empieza por el título nuevo.
  useEffect(() => {
    if (primeraVez.current) { primeraVez.current = false; return; }
    window.scrollTo(0, 0);
    titulo.current?.focus({ preventScroll: true });
  }, [paso]);

  function responder(id, valor) {
    const nuevas = { ...respuestas, [id]: valor };
    setRespuestas(nuevas);
    if (paso < PREGUNTAS.length - 1) return setPaso(paso + 1);
    setAviso('');
    setResultado({ peticion, alcance: calcularAlcance({ peticion, respuestas: nuevas }) });
    setPaso(PREGUNTAS.length);
  }

  async function compartir() {
    const r = await api.guardar({ peticion, respuestas });
    setResultado(r);
    window.history.replaceState(null, '', `/p/${r.id}`);
    return window.location.href;
  }

  function reiniciar() {
    setPeticion(''); setRespuestas({}); setResultado(null); setAviso(''); setPaso(-1);
    if (idEnUrl()) window.history.replaceState(null, '', '/');
  }

  if (paso === -1) return <Inicio titulo={titulo} aviso={aviso} peticion={peticion} setPeticion={setPeticion} seguir={() => setPaso(0)} />;
  if (paso < PREGUNTAS.length) {
    const p = PREGUNTAS[paso];
    return <Pregunta key={p.id} titulo={titulo} pregunta={p} numero={paso + 1} total={PREGUNTAS.length} elegida={respuestas[p.id]} responder={responder} atras={() => setPaso(paso - 1)} />;
  }
  return <Resultado titulo={titulo} resultado={resultado} compartir={DEMO ? null : compartir} reiniciar={reiniciar} />;
}
