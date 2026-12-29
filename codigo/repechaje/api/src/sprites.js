const ORIGEN = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Baja cada sprite una sola vez y lo sirve desde aquí. GitHub limita las descargas directas.
export function crearSprites({ pedir = fetch, pausa = 1500 } = {}) {
  const guardados = new Map(); // dexId -> promesa, así dos visitas juntas hacen una sola descarga

  async function bajar(dexId) {
    for (let intento = 0; ; intento++) {
      const res = await pedir(`${ORIGEN}/${dexId}.png`, { signal: AbortSignal.timeout(8000) });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
      if (intento === 2 || (res.status !== 429 && res.status < 500)) throw new Error(`sprite ${dexId}: ${res.status}`);
      await esperar(pausa * (intento + 1));
    }
  }

  return (dexId) => {
    if (!guardados.has(dexId)) {
      const descarga = bajar(dexId);
      guardados.set(dexId, descarga);
      descarga.catch(() => guardados.delete(dexId)); // si falló, la próxima visita lo intenta otra vez
    }
    return guardados.get(dexId);
  };
}
