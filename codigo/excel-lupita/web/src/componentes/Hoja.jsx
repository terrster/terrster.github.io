import { useState } from 'react';
import { CAMPOS } from '@lupita/motor';
import { conEspacios, guardado, mostrar } from '../formato.js';

const LLAVES = Object.keys(CAMPOS);

function Encabezado({ extra }) {
  return <thead><tr><th scope="col" className="num"><span className="oculto">Fila</span></th>{LLAVES.map((k) => <th key={k} scope="col">{CAMPOS[k]}</th>)}{extra && <th scope="col"><span className="oculto">{extra}</span></th>}</tr></thead>;
}

function Correccion({ fila, campo, celda, corregir }) {
  const [texto, setTexto] = useState(celda.crudo.trim());
  return (
    <form className="corregir" onSubmit={(e) => { e.preventDefault(); corregir(fila, campo, texto); }}>
      <label className="oculto" htmlFor={`c-${fila}-${campo}`}>{CAMPOS[campo]} de la fila {fila}</label>
      <input id={`c-${fila}-${campo}`} value={texto} maxLength={120} autoComplete="off" onChange={(e) => setTexto(e.target.value)} />
      <button className="boton chico">Corregir</button>
    </form>
  );
}

function Celda({ campo, celda, fila, corregir }) {
  if (celda.tipo === 'mal') {
    return <td className={`mal ${campo}`}>{corregir ? <Correccion fila={fila} campo={campo} celda={celda} corregir={corregir} /> : <span className="crudo">{celda.crudo.trim()}</span>}<small>{celda.motivo}</small></td>;
  }
  if (celda.tipo === 'duda') return <td className={`duda ${campo}`}><span className="crudo">{celda.crudo.trim()}</span><small>¿Cuál es?</small></td>;
  if (celda.tipo === 'arreglo' || celda.aMano) {
    return <td className={`arreglo ${campo}`} title={celda.aMano ? 'Lo corregiste tú.' : celda.motivo}><del>{conEspacios(celda.crudo) || 'vacío'}</del><span className="oculto"> queda como </span><ins>{guardado(campo, celda.valor)}</ins></td>;
  }
  return <td className={campo}>{guardado(campo, celda.valor)}</td>;
}

// El archivo tal como llegó.
export function HojaSucia({ filas }) {
  return (
    <table>
      <caption className="oculto">El Excel como llegó</caption>
      <Encabezado />
      <tbody>{filas.map((f) => <tr key={f.fila}><th scope="row" className="num">{f.fila}</th>{LLAVES.map((k) => <td key={k} className={k}><span className="crudo">{conEspacios(f[k])}</span></td>)}</tr>)}</tbody>
    </table>
  );
}

export function HojaRevisada({ filas, corregir, vacio }) {
  if (!filas.length) return <p className="nada">{vacio}</p>;
  return (
    <table className="revisada">
      <caption className="oculto">El Excel revisado, con lo que cambia en cada celda</caption>
      <Encabezado />
      <tbody>
        {filas.map((r, i) => (
          <tr key={r.fila} className={r.situacion} style={{ '--i': Math.min(i, 14) }}>
            <th scope="row" className="num">{r.fila}{r.situacion === 'unida' && <small>va con la {r.con}</small>}</th>
            {LLAVES.map((k) => <Celda key={k} campo={k} celda={r.celdas[k]} fila={r.fila} corregir={corregir} />)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function HojaBase({ clientes, pagado, ocupado }) {
  const lista = clientes.toSorted((a, b) => a.datos.nombre.localeCompare(b.datos.nombre, 'es'));
  return (
    <table className="de-base">
      <caption className="oculto">Clientes guardados en la base</caption>
      <Encabezado extra="Acción" />
      <tbody>
        {lista.map((c, i) => (
          <tr key={c.id}>
            <th scope="row" className="num">{i + 1}</th>
            {LLAVES.map((k) => <td key={k} className={k}>{mostrar(k, c.datos[k])}</td>)}
            <td>{c.datos.debe > 0 && <button className="liga" disabled={ocupado} onClick={() => pagado(c.id)} aria-label={`${c.datos.nombre} ya pagó`}>Ya pagó</button>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
