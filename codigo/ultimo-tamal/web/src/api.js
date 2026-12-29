async function pedir(ruta, cuerpo) {
  let res;
  try {
    res = await fetch(`/api${ruta}`, cuerpo && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  } catch {
    throw new Error('No pudimos conectar con el puesto. Revisa tu internet e intenta otra vez.');
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(datos.error ?? 'El puesto no contestó bien. Intenta otra vez.');
  return datos;
}

const deServidor = {
  puesto: () => pedir('/puesto'),
  rafaga: (pausa) => pedir('/rafagas', { pausa }),
  vaporera: (id) => pedir(`/vaporeras/${encodeURIComponent(id)}`),
  pagar: (cuenta) => pedir('/pagos', { cuenta }),
  apartadoVencido: () => pedir('/fallas/apartado-vencido', {}),
};

// La vista previa sin servidor corre el mismo motor en el navegador.
export default ['demo', 'pages'].includes(import.meta.env.MODE) ? (await import('./api-demo.js')).default : deServidor;
