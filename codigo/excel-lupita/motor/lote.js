// Guardar y deshacer. Primero se escribe el lote completo con el antes y el después, y luego se aplica.
// Cada paso se puede repetir sin daño: si algo truena a la mitad, se corre otra vez.

const JUNTAS = 25;
async function porTandas(lista, tarea) {
  const salida = [];
  for (let i = 0; i < lista.length; i += JUNTAS) salida.push(...await Promise.all(lista.slice(i, i + JUNTAS).map(tarea)));
  return salida;
}

export const armarLote = ({ id, visita, numero, operaciones, resumen, creado }) => ({
  _id: id, visita, numero, creado, estado: 'aplicando', resumen,
  operaciones: operaciones.map((o) => (o.tipo === 'nuevo' ? { ...o, id: `${id}:${o.filas[0]}` } : o)),
});

async function aplicarUna(almacen, lote, o) {
  if (o.tipo === 'nuevo') {
    await almacen.insertar({ visita: lote.visita, id: o.id, datos: o.despues, version: 1, aplicados: [lote._id], deshechos: [] }); // si ya estaba, no pasa nada
    return 'bien';
  }
  if (await almacen.cambiar(lote.visita, o.id, o.version, { datos: o.despues, aplicado: lote._id })) return 'bien';
  const c = await almacen.leer(lote.visita, o.id);
  return c?.aplicados.includes(lote._id) ? 'bien' : 'saltada'; // alguien lo cambió antes: no se pisa
}

export async function aplicarLote(almacen, lote) {
  const r = await porTandas(lote.operaciones, (o) => aplicarUna(almacen, lote, o));
  const saltadas = r.filter((x) => x === 'saltada').length;
  await almacen.moverLote(lote.visita, lote._id, ['aplicando'], 'aplicado', { saltadas });
  return { saltadas };
}

async function deshacerUna(almacen, lote, o) {
  const c = await almacen.leer(lote.visita, o.id);
  if (!c || !c.aplicados.includes(lote._id) || c.deshechos.includes(lote._id)) return null; // nunca se aplicó o ya se deshizo
  const suya = o.tipo === 'nuevo' ? 1 : o.version + 1;
  const listo = o.tipo === 'nuevo'
    ? await almacen.borrar(lote.visita, o.id, suya)
    : await almacen.cambiar(lote.visita, o.id, suya, { datos: o.antes, deshecho: lote._id });
  return listo ? null : c.datos.nombre; // cambió después del lote: ese trabajo se respeta
}

export async function deshacerLote(almacen, lote) {
  if (!await almacen.moverLote(lote.visita, lote._id, ['aplicado', 'deshaciendo'], 'deshaciendo')) return null;
  const conservados = (await porTandas(lote.operaciones, (o) => deshacerUna(almacen, lote, o))).filter(Boolean);
  await almacen.moverLote(lote.visita, lote._id, ['deshaciendo'], 'deshecho', { conservados });
  return { conservados };
}
