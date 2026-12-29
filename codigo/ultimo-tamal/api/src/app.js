import { randomUUID } from 'node:crypto';
import express from 'express';
import { PAUSA_MS, PERSONAS, apartadoVencido, correrRafaga, pagar } from '@tamal/motor';

const DIA = 24 * 3600 * 1000;
const PERMISO_MS = 30000;
const RAFAGAS_A_LA_VEZ = 2;
const VAPORERAS_POR_DIA = 40;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function crearApp(almacen, { seguro = false, personas = PERSONAS } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '1kb' }));

  // La visita es solo una cookie: separa los datos de cada quien.
  app.use('/api', (req, res, next) => {
    const suya = req.headers.cookie?.match(/(?:^|;\s*)visita=([^;]+)/)?.[1];
    req.visita = UUID.test(suya ?? '') ? suya : randomUUID();
    if (req.visita !== suya) res.cookie('visita', req.visita, { httpOnly: true, sameSite: 'lax', secure: seguro, maxAge: DIA, path: '/' });
    res.set('cache-control', 'no-store');
    next();
  });

  // Una corrida por visita y dos en todo el servidor. Si no hay lugar, se dice; no se hace cola.
  const conPermiso = (tarea) => async (req, res) => {
    const tomados = [];
    const tomar = async (clave) => {
      const ficha = await almacen.tomarPermiso(clave, PERMISO_MS);
      if (ficha) tomados.push([clave, ficha]);
      return Boolean(ficha);
    };
    const ocupado = (segundos, error) => res.status(429).set('retry-after', String(segundos)).json({ error });
    try {
      if (!await tomar(`visita:${req.visita}`)) return ocupado(2, 'Ya tienes una corrida en marcha. Espera a que termine.');
      let lugar = false;
      for (let i = 1; i <= RAFAGAS_A_LA_VEZ && !lugar; i++) lugar = await tomar(`lugar:${i}`);
      if (!lugar) return ocupado(5, 'Hay fila en el servidor. Intenta en unos segundos.');
      return await tarea(req, res);
    } finally {
      await Promise.allSettled(tomados.map(([clave, ficha]) => almacen.soltarPermiso(clave, ficha)));
    }
  };

  app.get('/api/puesto', async (req, res) => {
    res.json({ base: almacen.tipo, limite: almacen.limite, vaporeras: await almacen.ultimas(req.visita, 5) });
  });

  app.post('/api/rafagas', conPermiso(async (req, res) => {
    if (await almacen.cuantas(req.visita) >= VAPORERAS_POR_DIA) return res.status(429).set('retry-after', '3600').json({ error: 'Ya soltaste muchas corridas hoy. Vuelve mañana por más tamales.' });
    const pausaMs = req.body?.pausa === false ? 0 : PAUSA_MS;
    const _id = randomUUID();
    const vaporera = { _id, creada: new Date().toISOString(), pausaMs, ...await correrRafaga(almacen, { vaporera: _id, pausaMs, personas }) };
    await almacen.guardarVaporera({ ...vaporera, visita: req.visita });
    return res.status(201).json(vaporera);
  }));

  app.get('/api/vaporeras/:id', async (req, res) => {
    const v = await almacen.leerVaporera(req.visita, req.params.id);
    if (!v) return res.status(404).json({ error: 'Esa vaporera ya no está.' });
    return res.json(v);
  });

  app.post('/api/fallas/apartado-vencido', conPermiso(async (req, res) => {
    res.json(await apartadoVencido(almacen, `falla:${randomUUID()}`));
  }));

  // Aquí no hay permiso a propósito: los clics encimados son el chiste.
  app.post('/api/pagos', async (req, res) => {
    const { cuenta } = req.body ?? {};
    if (!UUID.test(cuenta ?? '')) return res.status(400).json({ error: 'Falta la cuenta.' });
    const id = `cuenta:${req.visita}:${cuenta}`;
    if ((await almacen.cuenta(`${id}:sin`)).cobros >= 30) return res.status(429).set('retry-after', '1').json({ error: 'Ya entendimos, traes prisa. Abre otra cuenta.' });
    return res.json(await pagar(almacen, id));
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Esa ruta no existe.' }));
  return app;
}

export function manejarErrores(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'El JSON no se puede leer.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'La petición es demasiado grande.' });
  console.error(err);
  return res.status(500).json({ error: 'Se nos volteó la vaporera. Intenta otra vez.' });
}
