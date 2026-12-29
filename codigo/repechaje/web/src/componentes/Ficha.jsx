import pokedex from '@repechaje/compartido/pokedex.json';
import { DOCUMENTOS, MAX_INTENTOS, evaluar, faltantes, nombreBonito, opcionesDeRepechaje, pesos } from '@repechaje/compartido';
import { Barras, Estampa, Icono, Intentos } from './Piezas.jsx';
import BotonPdf from './Pdf.jsx';

const fecha = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const lista = new Intl.ListFormat('es-MX');
const POR = { velocidad: 'velocidad', hp: 'HP', rating: 'rating', monto: 'el monto' };

const QUE_SIGUE = {
  nuevo: ['Tiene todo', 'Mándalo a evaluación.'],
  falta: ['Le falta papeleo', 'Pídelo y seguimos. Esto no gasta intentos.'],
  evaluacion: ['Listo para las reglas', 'Ellas deciden, no tú.'],
  aprobado: ['Pasó todas las reglas', 'Ya se puede generar su contrato.'],
  contrato: ['El contrato está listo', 'Falta cerrar para pegar su estampa.'],
  cierre: ['Estampa pegada', 'Este ya quedó.'],
};

// Qué pasaría con un solo intento. Usa el mismo motor que decide de verdad.
function pista(lead, reglas, { evoluciones, bajarMonto }) {
  const { tope } = lead.evaluacion;
  if (bajarMonto && evaluar({ pokemon: lead.pokemon, monto: tope }, reglas).aprobado) return `Si baja a ${pesos(tope)}, pasa.`;
  const salvan = evoluciones.map((id) => pokedex.find((p) => p.dexId === id)).filter((pokemon) => evaluar({ pokemon, monto: lead.monto }, reglas).aprobado);
  if (salvan.length === 1) return `Si evoluciona a ${nombreBonito(salvan[0].nombre)}, pasa.`;
  if (salvan.length) return `${salvan.length} de sus ${evoluciones.length} evoluciones pasan.`;
  return 'Con un solo intento no alcanza.';
}

function Motivo({ motivo: { regla, valor, limite } }) {
  const dinero = regla === 'monto';
  const como = dinero ? pesos : String;
  const max = Math.max(valor, limite) * 1.12;
  return (
    <li className="motivo">
      <div className="cifras">
        <span><small>{dinero ? 'Pide' : `Su ${regla === 'hp' ? 'HP' : regla}`}</small><b>{como(valor)}</b></span>
        <span><small>{dinero ? 'Su tope' : 'El mínimo'}</small><b>{como(limite)}</b></span>
        <span className="dif"><small>{dinero ? 'Se pasa por' : 'Le faltan'}</small><b>{como(Math.abs(valor - limite))}</b></span>
      </div>
      <div className="medida" aria-hidden="true"><span style={{ width: `${(valor / max) * 100}%` }} /><i style={{ left: `${(limite / max) * 100}%` }} /></div>
    </li>
  );
}

export default function Ficha({ lead, reglas, accion, ocupado, avisar }) {
  if (!lead) {
    return <main className="ancho"><div className="encabezado"><div><h1 tabIndex={-1}>Esa estampa no está</h1><p>Quizá reiniciaste la demo. <a href="#/">Vuelve al álbum</a>.</p></div></div></main>;
  }

  const { evaluacion: ev, etapa } = lead;
  const falta = faltantes(lead);
  const opciones = etapa === 'repetida' ? opcionesDeRepechaje(lead) : null;
  const [titulo, sigue] = QUE_SIGUE[etapa === 'nuevo' && falta.length ? 'falta' : etapa] ?? [];
  const tono = opciones ? 'fuera' : ['aprobado', 'contrato', 'cierre'].includes(etapa) ? 'dentro' : '';
  const boton = (texto, nombre) => <button className="boton primario" disabled={ocupado} onClick={() => accion(nombre)}>{texto}</button>;

  return (
    <main className="ancho">
      <a className="volver" href={opciones ? '#/repetidas' : '#/'}><Icono nombre="atras" />{opciones ? 'Repetidas' : 'Álbum'}</a>
      <div className="ficha">
        <div className="lado"><Estampa lead={lead} grande key={etapa + lead.pokemon.dexId} /></div>

        <section className={`fallo ${tono}`} aria-live="polite">
          <h1 tabIndex={-1}>{opciones ? `Quedó fuera por ${lista.format(ev.motivos.map((m) => POR[m.regla]))}` : titulo}</h1>
          {opciones ? <ul>{ev.motivos.map((m) => <Motivo key={m.regla} motivo={m} />)}</ul> : <p>{sigue}</p>}
          <div className="salida">
            {opciones && <p><Intentos quedan={opciones.quedan} total={MAX_INTENTOS} /><span>{opciones.sinSalida ?? <><strong>{pista(lead, reglas, opciones)}</strong> {opciones.quedan === 1 ? 'Queda 1 intento.' : `Quedan ${opciones.quedan} intentos.`}</>}</span></p>}
            <div className="acciones">
              {opciones && !opciones.sinSalida && <a className="boton primario" href={`#/lead/${lead.id}/repechaje`}>Darle otra oportunidad</a>}
              {etapa === 'nuevo' && !falta.length && boton('Mandar a evaluación', 'enviar')}
              {etapa === 'evaluacion' && boton('Evaluar con las reglas', 'evaluar')}
              {etapa === 'aprobado' && boton('Generar contrato', 'contrato')}
              {etapa === 'contrato' && <>{boton('Marcar como cerrado', 'cerrar')}<BotonPdf contrato={lead.contrato} avisar={avisar} /></>}
              {etapa === 'cierre' && <BotonPdf contrato={lead.contrato} avisar={avisar} primario />}
            </div>
          </div>
        </section>

        <section className="fuerza">
          <h2>Lo que trae {nombreBonito(lead.pokemon.nombre)}</h2>
          <Barras stats={lead.pokemon.stats} minimos={reglas.minimos} />
          <p className="nota"><i aria-hidden="true" /> Mínimo que pide la regla</p>
          {ev && <p className="cuenta">Promedio <b>{ev.base}</b>{ev.ajustes.map((a) => <span key={a.stat}>{a.puntos > 0 ? ' + ' : ' − '}<b>{Math.abs(a.puntos)}</b> por {a.stat === 'hp' ? 'HP' : a.stat} {a.es} que {a.valor}</span>)} = rating <b>{ev.rating}</b></p>}
        </section>

        <div className="papeles">
          <section>
            <h2>Documentos</h2>
            <ul className="documentos">
              {Object.entries(DOCUMENTOS).map(([id, nombre]) => (
                <li key={id}>
                  {lead.documentos[id]
                    ? <span className="tiene"><Icono nombre="ok" />{nombre}</span>
                    : <><span className="no-tiene"><Icono nombre="falta" />{nombre}</span><button className="boton chico" disabled={ocupado} onClick={() => accion('documento', { documento: id })}>Ya llegó</button></>}
                </li>
              ))}
            </ul>
          </section>
          {lead.contrato && (
            <section><h2>Contrato</h2>
              <p>Folio <span className="cifra">{lead.contrato.folio}</span>, por {pesos(lead.contrato.lead.monto)}. Es una copia de ese día: si las reglas cambian, este contrato no.</p></section>
          )}
          <section>
            <h2>Historial</h2>
            <ol className="historial">{lead.historial.toReversed().map((h, i) => <li key={lead.historial.length - i}><time dateTime={h.fecha}>{fecha.format(new Date(h.fecha))}</time>{h.texto}</li>)}</ol>
          </section>
        </div>
      </div>
    </main>
  );
}
