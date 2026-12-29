// La lógica de los dos puestos. No sabe si abajo hay Mongo o memoria: recibe un almacén.

export const PERSONAS = 500;
export const PRECIO = 25;
export const LLEGADA_MS = 400; // en cuánto tiempo llegan todos
export const PAUSA_MS = 30;
export const APARTADO_MS = 3000;
export const MAX_INTENTOS = 4;

const BASE_MS = 50;
const TOPE_MS = 800;

export const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// Espera creciente con variación completa: si todos reintentaran al mismo tiempo, volverían a chocar.
export const espera = (reintento, azar = Math.random) => Math.round(azar() * Math.min(TOPE_MS, BASE_MS * 2 ** (reintento - 1)));

// Lee, decide y guarda. Entre leer y guardar cabe todo el mundo.
async function sinControl(almacen, { tamal, n, pausaMs, reloj }) {
  const intento = { inicio: reloj(), pasos: [] };
  const paso = (que) => intento.pasos.push({ t: reloj(), que });
  let resultado;
  try {
    const { estado } = await almacen.leer(tamal);
    if (estado === 'vendido') {
      paso('ya_no_hay');
      resultado = 'agotado';
    } else {
      paso('vio_tamal');
      if (pausaMs) await dormir(pausaMs);
      await almacen.cobrar({ tamal, llave: `p${n}`, monto: PRECIO });
      paso('cobro');
      await almacen.venderSinCuidado(tamal);
      paso('vendio');
      resultado = 'vendido';
    }
  } catch {
    paso('error');
    resultado = 'error';
  }
  intento.fin = reloj();
  return { n, resultado, fin: intento.fin, intentos: [intento] };
}

// Aparta, cobra y vende. Cada paso es una sola operación con su condición adentro.
async function conControl(almacen, { tamal, n, pausaMs, apartadoMs, reloj }) {
  const ficha = crypto.randomUUID();
  const llave = `p${n}`;
  const intentos = [];
  let resultado = null;
  let cobrado = false;

  for (let i = 1; i <= MAX_INTENTOS && !resultado; i++) {
    const intento = { inicio: reloj(), pasos: [] };
    const paso = (que) => intento.pasos.push({ t: reloj(), que });
    intentos.push(intento);
    try {
      if (await almacen.apartar(tamal, ficha, apartadoMs)) {
        paso('aparto');
        if (pausaMs) await dormir(pausaMs);
        cobrado = true; // aunque la respuesta se pierda, pudo cobrarse
        await almacen.cobrar({ tamal, llave, monto: PRECIO });
        paso('cobro');
        if (await almacen.vender(tamal, ficha)) {
          paso('vendio');
          resultado = 'vendido';
        } else {
          paso('perdio_apartado');
        }
      } else {
        const t = await almacen.leer(tamal);
        if (t.estado === 'vendido') {
          // Si la venta anterior sí entró pero se perdió la respuesta, la ficha lo delata.
          resultado = t.ficha === ficha ? 'vendido' : 'agotado';
          paso(resultado === 'vendido' ? 'vendio' : 'ya_no_hay');
        } else {
          paso('apartado_por_otro');
        }
      }
    } catch {
      paso('error');
    }
    intento.fin = reloj();
    if (!resultado && i < MAX_INTENTOS) {
      intento.espera = espera(i);
      await dormir(intento.espera);
    }
  }

  // Nadie se queda pagado y sin tamal. Antes de devolver, se confirma que de verdad no se lo llevó.
  if (cobrado && resultado !== 'vendido') resultado = await aclarar(almacen, { tamal, ficha, llave });
  return { n, resultado: resultado ?? 'sin_turno', fin: reloj(), intentos };
}

async function aclarar(almacen, { tamal, ficha, llave }) {
  for (let i = 1; i <= MAX_INTENTOS; i++) {
    try {
      const t = await almacen.leer(tamal);
      if (t.estado === 'vendido' && t.ficha === ficha) return 'vendido';
      // Soltar o confirmar que ya no es suyo, para que no se venda después de devolver el dinero.
      await almacen.soltar(tamal, ficha);
      await almacen.devolver({ tamal, llave });
      return 'devuelto';
    } catch {
      await dormir(espera(i));
    }
  }
  return 'por_revisar';
}

const revolver = (lista) => {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
};

async function correrPuesto(almacen, atender, opciones) {
  await almacen.crearTamal(opciones.tamal);
  almacen.medir();
  const arranque = performance.now();
  const reloj = () => Math.round((performance.now() - arranque) * 10) / 10;
  const fila = revolver(Array.from({ length: opciones.personas }, (_, i) => i + 1));
  const personas = await Promise.all(fila.map(async (n, i) => {
    await dormir((i / fila.length) * opciones.llegadaMs);
    return atender(almacen, { ...opciones, n, reloj });
  }));
  const ms = Math.round(reloj());
  const conexiones = almacen.medir();
  // Los números salen de la base, no de lo que cada quien dice que le pasó.
  const cuenta = await almacen.cuenta(opciones.tamal);
  return { ...cuenta, ms, conexiones, personas: personas.sort((a, b) => a.n - b.n) };
}

// Un puesto después del otro, con las mismas condiciones, para que no se estorben.
export async function correrRafaga(almacen, { vaporera, pausaMs = PAUSA_MS, apartadoMs = APARTADO_MS, llegadaMs = LLEGADA_MS, personas = PERSONAS }) {
  const opciones = { llegadaMs, pausaMs, apartadoMs, personas };
  const sin = await correrPuesto(almacen, sinControl, { ...opciones, tamal: `${vaporera}:sin` });
  const con = await correrPuesto(almacen, conControl, { ...opciones, tamal: `${vaporera}:con` });
  return { sin, con };
}
