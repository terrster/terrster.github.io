import { PRECIO, dormir } from './rafaga.js';

// Cada clic paga de las dos formas: con la misma llave siempre, y con una llave nueva cada vez.
export async function pagar(almacen, cuenta) {
  const conLlave = await almacen.cobrar({ tamal: `${cuenta}:con`, llave: 'esta-cuenta', monto: PRECIO });
  await almacen.cobrar({ tamal: `${cuenta}:sin`, llave: crypto.randomUUID(), monto: PRECIO });
  const [sin, con] = await Promise.all([almacen.cuenta(`${cuenta}:sin`), almacen.cuenta(`${cuenta}:con`)]);
  return { repetido: conLlave.repetido, recibo: conLlave.recibo, sin: sin.cobrado, con: con.cobrado };
}

// Don Beto aparta por 1 segundo y tarda 2 en encontrar cambio. Lucha no lo espera.
export async function apartadoVencido(almacen, tamal, { apartadoMs = 1000, tardaMs = 2000 } = {}) {
  await almacen.crearTamal(tamal);
  const arranque = performance.now();
  const pasos = [];
  const anotar = (quien, texto, tono = '') => pasos.push({ t: Math.round(performance.now() - arranque), quien, texto, tono });
  const beto = crypto.randomUUID();
  const lucha = crypto.randomUUID();

  if (!await almacen.apartar(tamal, beto, apartadoMs)) throw new Error('El tamal nuevo ya estaba apartado');
  anotar('Don Beto', `Aparta el tamal por ${apartadoMs / 1000} s y se pone a buscar cambio.`);

  const lento = (async () => {
    await dormir(tardaMs);
    await almacen.cobrar({ tamal, llave: 'beto', monto: PRECIO });
    anotar('Don Beto', `Encontró cambio y cobra $${PRECIO}.`);
    if (await almacen.vender(tamal, beto)) return anotar('Don Beto', 'Vende el tamal.', 'bien');
    anotar('Don Beto', 'Intenta venderlo, pero su apartado ya venció. La base le dice que no.', 'mal');
    await almacen.soltar(tamal, beto);
    await almacen.devolver({ tamal, llave: 'beto' });
    return anotar('Don Beto', `Devuelve los $${PRECIO}.`, 'bien');
  })();

  const rapida = (async () => {
    await dormir(apartadoMs * 0.4);
    let suyo = await almacen.apartar(tamal, lucha, apartadoMs);
    if (!suyo) anotar('Lucha', 'Lo quiere, pero está apartado. Espera.');
    for (let i = 0; !suyo && i < 40; i++) {
      await dormir(apartadoMs / 10);
      suyo = await almacen.apartar(tamal, lucha, apartadoMs);
    }
    if (!suyo) return anotar('Lucha', 'Se cansó de esperar.');
    anotar('Lucha', 'Venció el apartado de Don Beto. Ahora es de ella.');
    await almacen.cobrar({ tamal, llave: 'lucha', monto: PRECIO });
    if (await almacen.vender(tamal, lucha)) return anotar('Lucha', `Cobra $${PRECIO} y lo vende.`, 'bien');
    await almacen.devolver({ tamal, llave: 'lucha' });
    return anotar('Lucha', `No alcanzó a venderlo y devuelve los $${PRECIO}.`);
  })();

  await Promise.all([lento, rapida]);
  return { pasos: pasos.sort((a, b) => a.t - b.t), ...await almacen.cuenta(tamal) };
}
