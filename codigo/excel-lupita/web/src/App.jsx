import { useEffect, useMemo, useRef, useState } from 'react';
import { FILAS, planear } from '@lupita/motor';
import api from './api.js';
import { HojaBase, HojaRevisada, HojaSucia } from './componentes/Hoja.jsx';
import { Guardados, Notas } from './componentes/Notas.jsx';
import { plural } from './formato.js';

const DONDE = { mongo: 'Guarda en MongoDB.', memoria: 'Este servidor guarda en memoria.', navegador: 'Todo se queda en tu navegador.' };
const MEMO = 'lupita';
const recordar = () => { try { return JSON.parse(sessionStorage.getItem(MEMO)) ?? {}; } catch { return {}; } };

export default function App() {
  const [libreta, setLibreta] = useState(null);
  const [memo] = useState(recordar);
  const [revisado, setRevisado] = useState(Boolean(memo.revisado));
  const [decisiones, setDecisiones] = useState(memo.decisiones ?? {});
  const [correcciones, setCorrecciones] = useState(memo.correcciones ?? {});
  const [hoja, setHoja] = useState('todo');
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState('');
  const marco = useRef(null);

  useEffect(() => { api.abrir().then(setLibreta).catch((e) => setAviso(e.message)); }, []);
  useEffect(() => { try { sessionStorage.setItem(MEMO, JSON.stringify({ revisado, decisiones, correcciones })); } catch { /* sin memoria no pasa nada */ } }, [revisado, decisiones, correcciones]);
  useEffect(() => { marco.current?.scrollTo(0, 0); }, [hoja, revisado]);

  const plan = useMemo(() => libreta && planear({ filas: FILAS, base: libreta.clientes, decisiones, correcciones }), [libreta, decisiones, correcciones]);

  async function hacer(tarea, alFinal) {
    setOcupado(true); setAviso('');
    try {
      const r = await tarea();
      setLibreta((l) => ({ ...l, ...r }));
      alFinal?.();
    } catch (e) {
      setAviso(e.message);
      api.abrir().then(setLibreta).catch(() => {}); // por si la base cambió o algo quedó a medias
    } finally { setOcupado(false); }
  }

  const contestar = (id, valor) => setDecisiones(({ [id]: _, ...otras }) => (valor === null ? otras : { ...otras, [id]: valor }));
  const corregir = (fila, campo, texto) => setCorrecciones((c) => ({ ...c, [fila]: { ...c[fila], [campo]: texto } }));
  const guardar = () => hacer(() => api.guardar({ decisiones, correcciones, esperado: { nuevos: plan.resumen.nuevos, cambios: plan.resumen.cambios } }), () => setHoja('base'));
  const deNuevo = () => hacer(api.nueva, () => { setDecisiones({}); setCorrecciones({}); setRevisado(false); setHoja('todo'); });

  async function descargar() {
    setAviso('');
    try {
      const { descargarLimpio } = await import('./descargar.js');
      await descargarLimpio(libreta.clientes);
    } catch { setAviso('No se descargó el archivo. Intenta otra vez.'); }
  }

  const r = plan?.resumen;
  const pendientes = plan?.filas.filter((f) => f.situacion === 'duda') ?? [];
  const apartadas = plan?.filas.filter((f) => f.situacion === 'apartada') ?? [];
  const hojas = revisado
    ? [['todo', 'Todo', FILAS.length], ['dudas', 'Esperan respuesta', pendientes.length], ['apartadas', 'Apartadas', apartadas.length], ['base', 'La base', libreta?.clientes.length ?? 0]]
    : [['todo', 'Clientes FINAL (2) bueno', FILAS.length], ['base', 'La base', libreta?.clientes.length ?? 0]];
  const mueve = r ? r.nuevos + r.cambios : 0;
  const quedan = r ? [r.dudas && plural(r.dudas, 'fila espera tu respuesta', 'filas esperan tu respuesta'), r.apartadas && plural(r.apartadas, 'queda apartada', 'quedan apartadas')].filter(Boolean).join(' y ') : '';

  return (
    <>
      <header className="ancho cima">
        <p className="marca"><img src="./hoja.svg" alt="" width="36" height="36" />El Excel de Lupita</p>
        <p className="donde">{libreta ? DONDE[libreta.base] : ''}</p>
        <button className="liga" disabled={!libreta || ocupado} onClick={deNuevo}>Empezar de nuevo</button>
      </header>

      <main className="ancho">
        <div className="entrada">
          <div>
            <h1>{revisado ? 'Arregla lo seguro. Pregunta lo dudoso.' : 'Ocho años de clientes en un Excel.'}</h1>
            <p>{revisado
              ? `De ${FILAS.length} filas, ${r?.limpias ?? 0} ya estaban bien, ${r?.arregladas ?? 0} se arreglaron solas y ${r?.unidas ?? 0} eran repetidas.`
              : 'Hay que pasarlos a la base sin perder a nadie y sin inventar nada. Dale una vista antes de empezar.'}</p>
          </div>
          {!revisado && <button className="boton primario grande" disabled={!plan} onClick={() => { setRevisado(true); setHoja('todo'); }}>Revisar el Excel</button>}
        </div>
        <div role="alert">{aviso && <p className="aviso">{aviso}</p>}</div>

        <div className={`mesa ${!revisado && hoja !== 'base' ? 'sin-abrir' : ''}`}>
          <aside>
            {hoja === 'base' ? (
              <>
                <Guardados lotes={libreta?.lotes ?? []} ocupado={ocupado} deshacer={(id) => hacer(() => api.deshacer(id))} continuar={(id) => hacer(() => api.continuar(id))} />
                {libreta && <button className="boton ancho-total" onClick={descargar}>Descargar la base en Excel</button>}
              </>
            ) : revisado ? (
              plan && <Notas dudas={plan.dudas} decisiones={decisiones} contestar={contestar} />
            ) : (
              <div className="nota recado"><p>Te paso mi Excel. Yo le entiendo perfecto. Hay unos repetidos, creo, y donde no me acordaba le puse lo que sabía. Porfa que no se pierda nadie.</p><p>Lupita</p></div>
            )}
          </aside>

          <div className="libro">
            {revisado && hoja !== 'base' && <p className="claves"><span className="arreglo">Se arregla solo</span><span className="duda">Te lo pregunto</span><span className="mal">No se puede saber</span></p>}
            <div className="marco" ref={marco} tabIndex={0} role="region" aria-label="Hoja de cálculo">
              {!plan ? <p className="nada">{aviso ? '' : 'Abriendo el archivo'}</p>
                : hoja === 'base' ? <HojaBase clientes={libreta.clientes} ocupado={ocupado} pagado={(id) => hacer(() => api.pagado(id))} />
                  : !revisado ? <HojaSucia filas={FILAS} />
                    : hoja === 'dudas' ? <HojaRevisada filas={pendientes} vacio="Ninguna fila espera respuesta." />
                      : hoja === 'apartadas' ? <HojaRevisada filas={apartadas} corregir={corregir} vacio="Ya no hay filas apartadas. Lupita estaría orgullosa." />
                        : <HojaRevisada filas={plan.filas} />}
            </div>
            <div className="pestanas" role="group" aria-label="Hojas">{hojas.map(([id, nombre, n]) => <button key={id} aria-pressed={hoja === id} onClick={() => setHoja(id)}>{nombre} <span>{n}</span></button>)}</div>
          </div>
        </div>
      </main>

      {revisado && plan && hoja !== 'base' && (
        <div className="simulacro">
          <div className="ancho">
            <p aria-live="polite"><strong>Simulacro: {mueve ? `${plural(r.nuevos, 'cliente nuevo', 'clientes nuevos')} y ${plural(r.cambios, 'cambio', 'cambios')}.` : 'nada nuevo que guardar.'}</strong> {quedan && `${quedan[0].toUpperCase()}${quedan.slice(1)}. `}{mueve ? 'Todavía no se guarda nada.' : ''}</p>
            <button className="boton primario" disabled={!mueve || ocupado} onClick={guardar}>{ocupado ? 'Guardando' : 'Guardar en la base'}</button>
          </div>
        </div>
      )}

      <footer className="ancho">
        <p className="firma">Hecho por <img src="./jhon.svg" alt="JHON." height="34" /></p>
        <p>Lupita, sus clientes y sus deudas son inventados. Los números de teléfono no existen.</p>
      </footer>
    </>
  );
}
