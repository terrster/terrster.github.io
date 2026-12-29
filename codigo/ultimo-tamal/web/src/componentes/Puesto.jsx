import { useEffect, useState } from 'react';
import { PERSONAS, PRECIO } from '@tamal/motor';

const REPETICION_MS = 2400;
const calmado = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const veces = (n) => (n === 1 ? '1 vez' : `${n} veces`);

const NOMBRE = { sin: 'Sin control', con: 'Con control' };
const LEMA = { sin: 'Ve el tamal, cobra y lo entrega.', con: 'Lo aparta, cobra y lo entrega.' };

function resumen(tipo, r) {
  if (tipo === 'sin') {
    if (r.ventas === 1) return 'Esta vez se salvó. Fue pura suerte: vuelve a correrlo.';
    return `Cobró $${r.cobrado.toLocaleString('en-US')} por un tamal de $${PRECIO}. A ${r.ventas - 1} les debe.`;
  }
  if (r.ventas === 1) return `Cobró $${r.cobrado}. ${r.devoluciones ? `Devolvió ${r.devoluciones === 1 ? '1 pago' : `${r.devoluciones} pagos`} y a los demás no les cobró.` : 'A los demás les dijo que ya no hay, sin cobrarles.'}`;
  return 'Nadie se lo llevó y a nadie se le cobró. El tamal sigue ahí.';
}

// Repite la corrida en cámara lenta con los tiempos que midió el servidor.
function useRepeticion(r, vuelta) {
  const [t, setT] = useState(Infinity);
  useEffect(() => {
    if (!r || !vuelta || calmado()) { setT(Infinity); return undefined; }
    let cuadro;
    const arranque = performance.now();
    const avanzar = (ahora) => {
      const parte = (ahora - arranque) / REPETICION_MS;
      if (parte >= 1) return setT(Infinity);
      setT(Math.max(0, parte) * r.ms);
      cuadro = requestAnimationFrame(avanzar);
      return undefined;
    };
    setT(0);
    cuadro = requestAnimationFrame(avanzar);
    return () => cancelAnimationFrame(cuadro);
  }, [r, vuelta]);
  return t;
}

const TODOS = Array.from({ length: PERSONAS }, (_, i) => i);

export default function Puesto({ tipo, datos, vuelta, corriendo, ver }) {
  const t = useRepeticion(datos, vuelta);
  const acabo = t === Infinity;
  const ya = (p) => p && p.fin <= t;
  const vendidos = datos ? datos.personas.filter((p) => p.resultado === 'vendido') : [];
  const numero = datos ? (acabo ? datos.ventas : vendidos.filter(ya).length) : 0;
  const masTerco = tipo === 'con' && datos ? datos.personas.reduce((a, b) => (b.intentos.length > a.intentos.length ? b : a)) : null;

  return (
    <section className={`puesto ${tipo}`} aria-labelledby={`puesto-${tipo}`}>
      <div className="toldo" aria-hidden="true" />
      <div className="cartel">
        <h2 id={`puesto-${tipo}`}>{NOMBRE[tipo]}</h2>
        <p className="lema">{LEMA[tipo]}</p>
        <p className="numero" aria-live={acabo ? 'polite' : 'off'}>
          {datos && !corriendo ? <><span>Vendió el tamal</span> <b>{veces(numero)}</b></> : <><span>{corriendo ? 'Atendiendo a' : 'Queda'}</span> <b>{corriendo ? PERSONAS : '1 tamal'}</b></>}
        </p>
      </div>
      <p className="resumen">{datos && !corriendo && acabo ? resumen(tipo, datos) : corriendo ? 'No empujen, por favor.' : datos ? 'Repetición en cámara lenta.' : `Cuesta $${PRECIO}. Hay ${PERSONAS} personas formadas.`}</p>
      <div className={`gente ${corriendo ? 'esperando' : ''}`} aria-hidden="true" onClick={(e) => { const n = e.target.dataset.n; if (n && datos && !corriendo) ver(tipo, Number(n)); }}>
        {TODOS.map((i) => {
          const p = datos && !corriendo ? datos.personas[i] : null;
          return <i key={i} data-n={i + 1} className={ya(p) ? p.resultado : ''} title={p ? `Persona ${i + 1}` : undefined} />;
        })}
      </div>
      <div className="pie-gente">
        {datos && !corriendo && acabo ? (
          <>
            {vendidos.length > 0 && <button className="liga" onClick={() => ver(tipo, vendidos[vendidos.length === 1 ? 0 : 1].n)}>{vendidos.length === 1 ? 'Ver a quien se lo llevó' : 'Ver a uno que pagó de más'}</button>}
            {masTerco?.intentos.length > 1 && <button className="liga" onClick={() => ver(tipo, masTerco.n)}>Ver al que más insistió</button>}
          </>
        ) : <span>Cada figura es una persona.</span>}
      </div>
    </section>
  );
}
