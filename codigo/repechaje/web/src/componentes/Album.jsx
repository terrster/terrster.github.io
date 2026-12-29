import { useState } from 'react';
import { ETAPAS, faltantes, opcionesDeRepechaje } from '@repechaje/compartido';
import { Estampa, Fila, Icono, Sprite } from './Piezas.jsx';

const FILTROS = ['nuevo', 'evaluacion', 'aprobado', 'contrato', 'cierre'];
const falta = (l) => l.etapa === 'nuevo' && faltantes(l).length > 0;

// Cada carril dice qué hacer. Adentro, el orden también es prioridad: primero el paso, luego el monto.
const CARRILES = [
  { titulo: 'Resolver hoy', vacio: 'Nada pendiente. Qué bonito.', pasos: [falta, (l) => l.etapa === 'evaluacion'] },
  { titulo: 'Listos para avanzar', vacio: 'Nadie en la fila.', pasos: [(l) => l.etapa === 'contrato', (l) => l.etapa === 'aprobado', (l) => l.etapa === 'nuevo' && !falta(l)] },
];
const ordenar = (leads, pasos) => pasos.flatMap((paso) => leads.filter(paso).toSorted((a, b) => b.monto - a.monto));

function Lista({ titulo, leads, vacio, ancha }) {
  return (
    <section className={`carril ${ancha ? 'ancha' : ''}`}>
      <h2>{titulo} <span className="cifra">{leads.length}</span></h2>
      {leads.length ? <ul>{leads.map((l) => <li key={l.id}><Fila lead={l} /></li>)}</ul> : <p className="hueco">{vacio}</p>}
    </section>
  );
}

// Una casilla por folio, como en un álbum de verdad: se llena cuando el lead cierra.
export function Pagina({ leads, nueva }) {
  const pegadas = leads.filter((l) => l.etapa === 'cierre').length;
  return (
    <section className="pagina">
      <h2>Pegadas en el álbum</h2>
      <p><b>{pegadas}</b> de <b>{leads.length}</b>. Cada cierre llena su casilla.</p>
      <ul>
        {leads.map((l) => {
          const folio = String(l.folio).padStart(3, '0');
          const pegada = l.etapa === 'cierre';
          return (
            <li key={l.id} className={l.id === nueva ? 'nueva' : ''}>
              <a className={pegada ? 'casilla pegada' : 'casilla'} href={`#/lead/${l.id}`} aria-label={`${folio}, ${l.persona}, ${pegada ? 'pegada' : 'sin pegar'}`} title={l.persona}>
                {pegada && <Sprite pokemon={l.pokemon} />}<span>{folio}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Album({ leads, nuevo, ocupado }) {
  const [filtro, setFiltro] = useState(null);
  const de = (e) => leads.filter((l) => l.etapa === e);
  const repetidas = de('repetida');
  const recuperables = repetidas.filter((l) => !opcionesDeRepechaje(l).sinSalida).length;

  return (
    <main className="ancho">
      <div className="encabezado">
        <div><h1 tabIndex={-1}>Álbum de leads</h1><p>Cada estampa es alguien que pide un crédito. Ábrela y decide.</p></div>
        <button className="boton primario" onClick={nuevo} disabled={ocupado}><Icono nombre="mas" />Nuevo lead</button>
      </div>

      <a className="tira-repetidas" href="#/repetidas">
        <Icono nombre="vuelta" />
        <span><strong>Repetidas: {repetidas.length}.</strong> {recuperables === 1 ? '1 se puede recuperar.' : `${recuperables} se pueden recuperar.`}</span>
        <span className="ir">Darles otra oportunidad</span>
      </a>

      <div className="filtros" role="group" aria-label="Filtrar por etapa">
        <button aria-pressed={!filtro} onClick={() => setFiltro(null)}>Por prioridad</button>
        {FILTROS.map((e) => <button key={e} aria-pressed={e === filtro} onClick={() => setFiltro(e === filtro ? null : e)}>{ETAPAS[e]} <span className="cifra">{de(e).length}</span></button>)}
      </div>

      <div className="mesa">
        {filtro
          ? <Lista ancha titulo={ETAPAS[filtro]} leads={de(filtro)} vacio="No hay nadie en esta etapa." />
          : CARRILES.map((c) => <Lista key={c.titulo} titulo={c.titulo} vacio={c.vacio} leads={ordenar(leads, c.pasos)} />)}
        <Pagina leads={leads} />
      </div>
    </main>
  );
}

function Tarjeta({ lead }) {
  return <li><a className="abrir" href={`#/lead/${lead.id}`}><Estampa lead={lead} /></a></li>;
}

export function Repetidas({ leads }) {
  const repetidas = leads.filter((l) => l.etapa === 'repetida');
  const con = repetidas.filter((l) => !opcionesDeRepechaje(l).sinSalida);
  const sin = repetidas.filter((l) => opcionesDeRepechaje(l).sinSalida);
  return (
    <main className="ancho">
      <div className="encabezado"><div><h1 tabIndex={-1}>Repetidas</h1><p>Quedaron fuera, pero no es el final. Cada una tiene 3 intentos.</p></div></div>
      <section className="grupo">
        <h2>Se pueden recuperar <span className="cifra">{con.length}</span></h2>
        {con.length ? <ul className="rejilla">{con.map((l) => <Tarjeta key={l.id} lead={l} />)}</ul> : <p className="hueco">Ya no queda ninguna. Buen trabajo.</p>}
      </section>
      <section className="grupo">
        <h2>Hasta aquí llegaron <span className="cifra">{sin.length}</span></h2>
        {sin.length ? <ul className="rejilla">{sin.map((l) => <Tarjeta key={l.id} lead={l} />)}</ul> : <p className="hueco">Nadie. Todavía.</p>}
      </section>
    </main>
  );
}
