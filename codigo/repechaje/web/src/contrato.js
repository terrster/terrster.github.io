import { jsPDF } from 'jspdf';
import { STATS, nombreBonito, pesos } from '@repechaje/compartido';

const TINTA = '#1B2036', SUAVE = '#565D78', LINEA = '#D3D9E6', AZUL = '#1F43C8', ROJO = '#B3261E';
const X = 56, ANCHO = 500, AVISO = 'Documento de demostración, sin validez';

// Sale solo de la copia congelada, nunca del lead vivo.
export function crearPdf({ folio, fecha, lead, reglas }) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  let y = 0;
  const letra = (tam, peso = 'normal', color = TINTA) => { doc.setFont('helvetica', peso); doc.setFontSize(tam); doc.setTextColor(color); };
  const parrafo = (t, tam = 11, peso, color) => {
    letra(tam, peso, color);
    const lineas = doc.splitTextToSize(t, ANCHO);
    doc.text(lineas, X, y);
    y += lineas.length * tam * 1.45;
  };
  const fila = (nombre, valor) => {
    letra(11, 'normal', SUAVE); doc.text(nombre, X, y);
    letra(11, 'bold'); doc.text(String(valor), X + ANCHO, y, { align: 'right' });
    doc.setDrawColor(LINEA).line(X, y + 8, X + ANCHO, y + 8);
    y += 25;
  };
  const cabeza = (titulo) => {
    doc.setFillColor(AZUL).roundedRect(X, 44, 26, 26, 5, 5, 'F');
    doc.setFillColor('#33B33A').ellipse(X + 11, 55, 4.500, 4, 'F');
    letra(15, 'bold'); doc.text('Repechaje', X + 36, 62);
    letra(10, 'normal', SUAVE); doc.text(`Folio ${folio}`, X + ANCHO, 62, { align: 'right' });
    y = 116; parrafo(titulo, 21, 'bold'); y += 8;
  };

  const { evaluacion: ev, pokemon } = lead;
  const dia = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeZone: 'America/Mexico_City' }).format(new Date(fecha));

  cabeza('Contrato de crédito de mentiritas');
  parrafo(`El ${dia}, Repechaje (que no presta dinero) y ${lead.persona} (que no existe) acuerdan lo siguiente.`);
  y += 12;
  fila('Quién lo pide', lead.persona);
  fila('Negocio', lead.negocio);
  fila('Monto', pesos(lead.monto));
  fila('Pokémon que lo respalda', nombreBonito(pokemon.nombre));
  fila('Rating', `${ev.rating} de 100`);
  y += 14;
  for (const [t, c] of [
    ['Primera. El dinero', `Se aprueban ${pesos(lead.monto)} imaginarios. No se deposita nada, por más que insistas.`],
    ['Segunda. La garantía', `${nombreBonito(pokemon.nombre)} no queda en garantía. Solo vino a prestar sus estadísticas.`],
    ['Tercera. Las reglas', `Se usó la versión ${reglas.version} de las reglas. Si mañana cambian, este contrato se queda igual.`],
    ['Cuarta. La letra chiquita', 'No hay. Esta es del mismo tamaño que las demás.'],
  ]) { parrafo(t, 12, 'bold'); parrafo(c); y += 10; }

  doc.addPage();
  cabeza('Anexo: cómo se decidió');
  for (const [k, n] of Object.entries(STATS)) fila(n, pokemon.stats[k]);
  fila('Promedio', ev.base);
  for (const a of ev.ajustes) fila(`Ajuste: ${STATS[a.stat]} ${a.es} que ${a.valor}`, a.puntos > 0 ? `+${a.puntos}` : a.puntos);
  fila('Rating final', ev.rating);
  fila('Tope que le toca', pesos(ev.tope));
  fila('Intentos de repechaje', lead.intentos);
  y += 10;
  const m = reglas.minimos;
  parrafo(`Mínimos de ese día: velocidad ${m.velocidad}, HP ${m.hp} y rating ${m.rating}.`, 11, 'normal', SUAVE);

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setDrawColor(LINEA).line(X, 712, X + ANCHO, 712);
    letra(11, 'bold', ROJO); doc.text(AVISO, X, 732);
    letra(9, 'normal', SUAVE);
    doc.text('Proyecto de fans, sin relación con Nintendo ni The Pokémon Company. Hecho por JHON.', X, 748);
    doc.text(`${i} de ${paginas}`, X + ANCHO, 732, { align: 'right' });
  }
  doc.setProperties({ title: `${AVISO}: ${folio}` });
  return doc;
}

export async function descargarContrato(contrato) {
  const doc = crearPdf(contrato);
  const nombre = `Contrato_demo_${contrato.folio}.pdf`;
  if (window.claude?.use) { // vista previa dentro de Claude
    const descargas = await window.claude.use('downloads');
    if (!descargas) throw new Error('sin descargas');
    try { await descargas.save({ filename: nombre, data: doc.output('blob') }); } catch { throw new Error('cancelado'); }
    return;
  }
  doc.save(nombre);
}
