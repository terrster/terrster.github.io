async function pedir(ruta, cuerpo) {
  let res;
  try {
    res = await fetch(`/api${ruta}`, cuerpo && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  } catch {
    throw new Error('No pudimos conectar con el servidor. Revisa tu internet e intenta otra vez.');
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(datos.error ?? 'El servidor no contestó bien. Intenta otra vez.');
  return datos;
}
const id = encodeURIComponent;

const deServidor = {
  abrir: () => pedir('/libreta'),
  nueva: () => pedir('/libreta/nueva', {}),
  guardar: (entrada) => pedir('/lotes', entrada),
  continuar: (lote) => pedir(`/lotes/${id(lote)}/continuar`, {}),
  deshacer: (lote) => pedir(`/lotes/${id(lote)}/deshacer`, {}),
  pagado: (cliente) => pedir(`/clientes/${id(cliente)}/pagado`, {}),
};

// La vista previa sin servidor corre el mismo motor en el navegador.
export default ['demo', 'pages'].includes(import.meta.env.MODE) ? (await import('./api-demo.js')).default : deServidor;
