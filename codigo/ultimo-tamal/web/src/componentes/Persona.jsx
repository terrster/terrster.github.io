import { useEffect, useRef } from 'react';
import { PERSONAS, PRECIO } from '@tamal/motor';

const DESENLACE = {
  sin: {
    vendido: ['Pagó y le dijeron que sí', `Le cobraron $${PRECIO}. El problema es que no fue la única persona.`],
    agotado: ['Llegó tarde', 'El cajero ya había anotado la venta, así que no le cobró.'],
    error: ['Algo falló', 'La base no contestó.'],
  },
  con: {
    vendido: ['Se llevó el tamal', `Pagó $${PRECIO} y es la única persona que se lo llevó.`],
    agotado: ['Se quedó sin tamal', 'Cuando preguntó, ya se había vendido. No le cobraron.'],
    sin_turno: ['No le tocó', 'Insistió 4 veces y el tamal seguía apartado. No le cobraron.'],
    devuelto: ['Le devolvieron su dinero', 'Pagó, pero su apartado venció antes de entregar.'],
    por_revisar: ['Falta revisar su pago', 'La base dejó de contestar a medio cobro. Esto lo tiene que ver una persona.'],
  },
};

const PASOS = {
  ya_no_hay: 'Pregunta y ya no hay.',
  vio_tamal: 'El cajero ve que queda 1.',
  cobro: `Paga $${PRECIO}.`,
  vendio: 'Se anota la venta.',
  aparto: 'Aparta el tamal.',
  apartado_por_otro: 'Otra persona lo tiene apartado.',
  perdio_apartado: 'Su apartado venció antes de entregar.',
  error: 'La base no contestó.',
};

const OPERACION = {
  sin: `// 1. Lee
const t = await tamales.findOne({ _id });

// 2. Decide con un dato que ya puede ser viejo
if (t.estado === 'disponible') {
  await cobrar();

  // 3. Guarda sin volver a preguntar
  await tamales.updateOne({ _id },
    { $set: { estado: 'vendido' }, $inc: { ventas: 1 } });
}`,
  con: `// Pregunta y guarda en una sola operación.
// Si la condición ya no se cumple, no toca nada.
await tamales.updateOne(
  {
    _id,
    estado: 'apartado',
    ficha,                                  // sigue siendo mío
    $expr: { $gt: ['$vence', '$$NOW'] },    // y no ha vencido
  },
  { $set: { estado: 'vendido' }, $inc: { ventas: 1 } },
);`,
};

const ms = (n) => `${n.toLocaleString('es-MX', { maximumFractionDigits: 1 })} ms`;

export default function Persona({ tipo, persona, ventas, ir, cerrar }) {
  const dialogo = useRef(null);
  useEffect(() => { dialogo.current.showModal(); }, []);
  const [titulo, texto] = tipo === 'sin' && persona.resultado === 'vendido' && ventas === 1
    ? ['Se llevó el tamal', 'Esta vez fue la única persona. Nada lo garantizaba.']
    : DESENLACE[tipo][persona.resultado];

  return (
    <dialog ref={dialogo} className={`detalle ${tipo}`} aria-labelledby="titulo-persona" onClose={cerrar} onClick={(e) => e.target === dialogo.current && dialogo.current.close()}>
      <div className="dentro">
        <div className="arriba">
          <p>Persona {persona.n}, puesto {tipo === 'sin' ? 'sin control' : 'con control'}</p>
          <button className="cerrar" onClick={() => dialogo.current.close()} aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        </div>
        <div aria-live="polite">
          <h2 id="titulo-persona">{titulo}</h2>
          <p className="texto">{texto}</p>
          <ol className="intentos">
            {persona.intentos.map((intento, i) => (
              <li key={i}>
                {persona.intentos.length > 1 && <h3>Intento {i + 1}</h3>}
                <ul>
                  <li><time>{ms(intento.inicio)}</time>Llega a la vaporera.</li>
                  {intento.pasos.map((p, j) => <li key={j}><time>{ms(p.t)}</time>{PASOS[p.que]}</li>)}
                </ul>
                {intento.espera !== undefined && <p className="espera">Espera {intento.espera} ms y vuelve a intentar.</p>}
              </li>
            ))}
          </ol>
        </div>
        <details><summary>Ver la operación en Mongo</summary><pre tabIndex={0}><code>{OPERACION[tipo]}</code></pre></details>
        <details><summary>Ver el registro completo</summary><pre tabIndex={0}><code>{JSON.stringify(persona, null, 2)}</code></pre></details>
        <div className="abajo">
          <button className="boton" disabled={persona.n === 1} onClick={() => ir(persona.n - 1)}>Anterior</button>
          <button className="boton" disabled={persona.n === PERSONAS} onClick={() => ir(persona.n + 1)}>Siguiente</button>
        </div>
      </div>
    </dialog>
  );
}
