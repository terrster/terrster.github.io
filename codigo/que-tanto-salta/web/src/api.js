async function pedir(ruta, opciones) {
  const res = await fetch(`/api/peticiones${ruta}`, opciones);
  const cuerpo = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(cuerpo.error ?? 'No pudimos conectar con el servidor.');
  return cuerpo;
}

export const guardar = (datos) =>
  pedir('', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos) });

export const leer = (id) => pedir(`/${encodeURIComponent(id)}`);
