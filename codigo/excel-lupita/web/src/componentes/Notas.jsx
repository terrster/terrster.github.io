import { CAMPOS } from '@lupita/motor';
import { diaLargo, mostrar, plural } from '../formato.js';

const lista = new Intl.ListFormat('es-MX');
const dos = (n) => String(n).padStart(2, '0');

// Cada pregunta se hace una sola vez y con evidencia, no fila por fila.
function redactar(d) {
  const n = d.filas.length;
  if (d.tipo === 'desde') {
    const [x, y] = d.ejemplo.split(/[/-]/).map(Number);
    return {
      titulo: '¿Va primero el día o el mes?',
      texto: `${plural(n, 'fecha se lee', 'fechas se leen')} de dos formas, como ${d.ejemplo}. En las que sí se sabe, ${d.dia} traen primero el día y ${d.mes} el mes.`,
      opciones: [['dia', `El día: ${diaLargo(`2021-${dos(y)}-${dos(x)}`)}`], ['mes', `El mes: ${diaLargo(`2021-${dos(x)}-${dos(y)}`)}`]],
    };
  }
  if (d.tipo === 'estado') return { titulo: '¿Cuál México?', texto: `${plural(n, 'fila solo dice', 'filas solo dicen')} “México”. Puede ser la ciudad o el estado.`, opciones: [['Ciudad de México', 'Ciudad de México'], ['Estado de México', 'Estado de México']] };
  if (d.tipo === 'correo') return { titulo: `¿${d.id.slice(7)} es dedazo?`, texto: `${plural(n, 'correo termina', 'correos terminan')} así y se parece mucho a ${d.parecido}.`, opciones: [['corregir', 'Sí, corrígelos'], ['dejar', 'No, así van']] };
  if (d.tipo === 'base') return { titulo: `${plural(d.cuantos, 'ya estaba', 'ya estaban')} en la base`, texto: 'Pero con otros datos. ¿A quién le hago caso?', opciones: [['excel', 'Al Excel'], ['base', 'A la base, y solo lleno lo que le falte']] };
  return {
    titulo: `${d.nombre} está ${d.opciones.length === 2 ? 'dos' : d.opciones.length} veces`,
    texto: `Es la misma persona, pero no coincide: ${lista.format(d.enQue.map((k) => CAMPOS[k].toLowerCase()))}. ¿Cuál vale?`,
    opciones: d.opciones.map((o) => [String(o.fila), `Fila ${o.fila}: ${d.enQue.map((k) => mostrar(k, o.datos[k]) || 'vacío').join(', ')}`]),
  };
}

export function Notas({ dudas, decisiones, contestar }) {
  const faltan = dudas.filter((d) => !decisiones[d.id]).length;
  return (
    <section className="notas" aria-labelledby="titulo-notas">
      <h2 id="titulo-notas">{faltan ? plural(faltan, 'pregunta para ti', 'preguntas para ti') : 'Ya contestaste todo'}</h2>
      <p className="ayuda">{faltan ? 'Lo que no contestes se queda fuera. No se adivina.' : 'Puedes cambiar de opinión antes de guardar.'}</p>
      {dudas.map((d) => {
        const { titulo, texto, opciones } = redactar(d);
        const elegida = opciones.find(([v]) => v === decisiones[d.id]);
        if (elegida) {
          return <div key={d.id} className="nota lista"><p><strong>{titulo}</strong> {elegida[1]}</p><button className="liga" onClick={() => contestar(d.id, null)} aria-label={`Cambiar respuesta: ${titulo}`}>Cambiar</button></div>;
        }
        return (
          <div key={d.id} className="nota" role="group" aria-label={titulo}>
            <h3>{titulo}</h3>
            <p>{texto}</p>
            <div className="opciones">{opciones.map(([v, t]) => <button key={v} className="boton" onClick={() => contestar(d.id, v)}>{t}</button>)}</div>
          </div>
        );
      })}
    </section>
  );
}

const hora = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit' });

export function Guardados({ lotes, deshacer, continuar, ocupado }) {
  return (
    <section className="notas" aria-labelledby="titulo-guardados">
      <h2 id="titulo-guardados">Tus guardados</h2>
      <p className="ayuda">{lotes.length ? 'Cada uno se deshace completo. Si alguien ya pagó, ese cambio se respeta.' : 'Aquí aparece cada vez que pases datos a la base.'}</p>
      {lotes.map((l) => (
        <div key={l._id} className={`guardado ${l.estado}`}>
          <h3>Guardado {l.numero}, {hora.format(new Date(l.creado))}</h3>
          <p>{plural(l.resumen.nuevos, 'nuevo', 'nuevos')} y {plural(l.resumen.cambios, 'cambio', 'cambios')}.{l.saltadas > 0 && ` ${plural(l.saltadas, 'no se tocó porque ya había cambiado', 'no se tocaron porque ya habían cambiado')}.`}</p>
          {l.estado === 'aplicado' && <button className="boton" disabled={ocupado} onClick={() => deshacer(l._id)}>Deshacer</button>}
          {(l.estado === 'aplicando' || l.estado === 'deshaciendo') && <><p><strong>Se quedó a la mitad.</strong> No se duplica nada si lo continúas.</p><button className="boton" disabled={ocupado} onClick={() => continuar(l._id)}>Continuar</button></>}
          {l.estado === 'deshecho' && <p><strong>Deshecho.</strong> {l.conservados.length ? `Se ${l.conservados.length === 1 ? 'quedó' : 'quedaron'} ${lista.format(l.conservados.slice(0, 3))}${l.conservados.length > 3 ? ` y ${l.conservados.length - 3} más` : ''}, porque ${l.conservados.length === 1 ? 'cambió' : 'cambiaron'} después.` : 'La base quedó como estaba.'}</p>}
        </div>
      ))}
    </section>
  );
}
