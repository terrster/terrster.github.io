import { useState } from 'react';
import pokedex from '@repechaje/compartido/pokedex.json';
import { MAX_INTENTOS, evaluar, nombreBonito, opcionesDeRepechaje, pesos } from '@repechaje/compartido';
import { Barras, Estampa, Icono, Intentos, Motivos, Sprite, Tipo } from './Piezas.jsx';

// Enseña el resultado antes de gastar el intento. El oficial lo vuelve a calcular la API.
export default function Repechaje({ lead, reglas, accion, ocupado }) {
  const { evoluciones, bajarMonto, quedan, sinSalida } = opcionesDeRepechaje(lead);
  const [modo, setModo] = useState(evoluciones.length ? 'evolucionar' : 'monto');
  const [dexId, setDexId] = useState(evoluciones.length === 1 ? evoluciones[0] : null);
  const [texto, setTexto] = useState(String(Math.min(lead.evaluacion.tope, lead.monto - 1000)));
  const regreso = `#/lead/${lead.id}`;

  if (sinSalida) {
    return <main className="ancho"><div className="encabezado"><div><h1 tabIndex={-1}>Aquí se acabó el repechaje</h1><p>{sinSalida} <a href={regreso}>Volver a su ficha</a>.</p></div></div></main>;
  }

  const candidatos = evoluciones.map((id) => pokedex.find((p) => p.dexId === id));
  const evoluciona = modo === 'evolucionar';
  const pokemon = evoluciona ? candidatos.find((p) => p.dexId === dexId) : lead.pokemon;
  const monto = Number(texto);
  const montoValido = /^\d+$/.test(texto) && monto >= 1000 && monto < lead.monto;
  const listo = evoluciona ? Boolean(pokemon) : montoValido;
  const despues = listo ? { ...lead, pokemon, monto: evoluciona ? lead.monto : monto } : null;
  if (despues) {
    despues.evaluacion = evaluar(despues, reglas);
    despues.etapa = despues.evaluacion.aprobado ? 'aprobado' : 'repetida';
  }
  const cambio = despues ? despues.evaluacion.rating - lead.evaluacion.rating : 0;

  function confirmar(e) {
    e.preventDefault();
    if (listo) accion(modo, evoluciona ? { dexId } : { monto });
  }

  return (
    <main className="ancho">
      <a className="volver" href={regreso}><Icono nombre="atras" />{lead.persona}</a>
      <form className="apuesta" onSubmit={confirmar}>
        <div className="mano">
          <h1 tabIndex={-1}>Otra oportunidad para {lead.persona.split(' ')[0]}</h1>
          <p><Intentos quedan={quedan} total={MAX_INTENTOS} />{quedan === 1 ? 'Es su último intento.' : `Te cuesta 1 de los ${quedan} intentos que quedan.`}</p>
        </div>

        {evoluciones.length > 0 && bajarMonto && (
          <div className="modos" role="group" aria-label="Qué va a cambiar">
            <button type="button" aria-pressed={evoluciona} onClick={() => setModo('evolucionar')}>Evolucionar</button>
            <button type="button" aria-pressed={!evoluciona} onClick={() => setModo('monto')}>Bajar el monto</button>
          </div>
        )}

        {evoluciona && candidatos.length > 1 && (
          <fieldset className="ramas"><legend>¿A cuál le apuestas?</legend>
            {candidatos.map((p) => (
              <label key={p.dexId}><input type="radio" name="rama" checked={p.dexId === dexId} onChange={() => setDexId(p.dexId)} /><Sprite pokemon={p} /><span>{nombreBonito(p.nombre)}</span><Tipo tipo={p.tipos[0]} /></label>
            ))}
          </fieldset>
        )}

        {!evoluciona && (
          <div className="campo">
            <label htmlFor="monto">Monto nuevo</label>
            <div className="moneda"><span aria-hidden="true">$</span><input id="monto" inputMode="numeric" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value.replace(/[,\s$]/g, ''))} aria-invalid={!montoValido} aria-describedby="ayuda-monto" /></div>
            <p id="ayuda-monto" className={montoValido ? '' : 'error'}>{montoValido ? `Hoy pide ${pesos(lead.monto)}. Con rating ${lead.evaluacion.rating}, su tope es ${pesos(lead.evaluacion.tope)}.` : `Escribe un monto de ${pesos(1000)} a menos de ${pesos(lead.monto)}.`}</p>
          </div>
        )}

        <div className="duelo">
          <div><h2>Hoy</h2><Estampa lead={lead} /></div>
          <div className="salto">
            {despues && evoluciona && <b className={cambio < 0 ? 'baja' : ''}>{cambio > 0 ? `+${cambio}` : cambio}</b>}
            <Icono nombre="adelante" />
          </div>
          <div><h2>Después</h2>{despues ? <Estampa key={`${modo}${dexId}`} lead={despues} /> : <p className="hueco">{evoluciona ? 'Elige una y mira cómo queda.' : 'Falta un monto válido.'}</p>}</div>

          <div className={`veredicto ${despues ? (despues.evaluacion.aprobado ? 'dentro' : 'fuera') : ''}`}>
            <div aria-live="polite">
              {despues ? <><h2>{despues.evaluacion.aprobado ? 'Así sí pasa' : 'Así todavía no pasa'}</h2>
                {despues.evaluacion.aprobado ? <p>Pide {pesos(despues.monto)} y su tope sería {pesos(despues.evaluacion.tope)}.</p> : <Motivos evaluacion={despues.evaluacion} />}</>
                : <><h2>Todavía no gastas nada</h2><p>Aquí ves el resultado antes de decidir.</p></>}
            </div>
            {despues && evoluciona && <Barras stats={pokemon.stats} antes={lead.pokemon.stats} minimos={reglas.minimos} />}
            <div className="acciones">
              <button className="boton primario" disabled={!listo || ocupado}>{evoluciona ? (pokemon ? `Evolucionar a ${nombreBonito(pokemon.nombre)}` : 'Evolucionar') : 'Bajar el monto'}</button>
              <a className="boton" href={regreso}>Mejor no</a>
            </div>
          </div>
        </div>
      </form>
    </main>
  );
}
