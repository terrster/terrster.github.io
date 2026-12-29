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

const deServidor = {
  demo: () => pedir('/demo'),
  reiniciar: () => pedir('/demo/reset', {}),
  nuevo: () => pedir('/leads', {}),
  accion: (lead, accion, datos = {}) => pedir(`/leads/${encodeURIComponent(lead.id)}/acciones`, { accion, datos, version: lead.version }),
};

// La vista previa sin servidor corre el mismo motor en el navegador.
export default ['demo', 'pages'].includes(import.meta.env.MODE) ? (await import('./api-demo.js')).default : deServidor;
