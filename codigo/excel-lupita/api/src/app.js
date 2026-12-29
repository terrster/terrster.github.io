import { randomUUID } from 'node:crypto';
import express from 'express';
import { NoSePuede, crearServicio } from '@lupita/motor';

const DIA = 24 * 3600 * 1000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function crearApp(almacen, { seguro = false } = {}) {
  const app = express();
  const servicio = crearServicio(almacen);
  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '20kb' }));

  const estrenar = (res) => {
    const visita = randomUUID();
    res.cookie('libreta', visita, { httpOnly: true, sameSite: 'lax', secure: seguro, maxAge: DIA, path: '/' });
    return visita;
  };
  const leerCookie = (req) => {
    const v = req.headers.cookie?.match(/(?:^|;\s*)libreta=([^;]+)/)?.[1];
    return UUID.test(v ?? '') ? v : null;
  };

  app.use('/api', (req, res, next) => { res.set('cache-control', 'no-store'); next(); });
  app.get('/api/libreta', async (req, res) => res.json(await servicio.abrir(leerCookie(req) ?? estrenar(res))));
  // Empezar de nuevo es otra visita: lo anterior se borra solo a las 24 horas.
  app.post('/api/libreta/nueva', async (req, res) => res.json(await servicio.abrir(estrenar(res))));

  app.use('/api', async (req, res, next) => {
    req.visita = leerCookie(req);
    if (!req.visita || !await almacen.existe(req.visita)) return res.status(401).json({ error: 'Tu libreta expiró. Recarga la página para abrir otra.' });
    return next();
  });
  app.post('/api/lotes', async (req, res) => res.status(201).json(await servicio.guardar(req.visita, req.body)));
  app.post('/api/lotes/:id/continuar', async (req, res) => res.json(await servicio.continuar(req.visita, req.params.id)));
  app.post('/api/lotes/:id/deshacer', async (req, res) => res.json(await servicio.deshacer(req.visita, req.params.id)));
  app.post('/api/clientes/:id/pagado', async (req, res) => res.json(await servicio.pagado(req.visita, req.params.id)));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Esa ruta no existe.' }));
  return app;
}

export function manejarErrores(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof NoSePuede) return res.status(err.estado).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'El JSON no se puede leer.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'La petición es demasiado grande.' });
  console.error(err);
  return res.status(500).json({ error: 'Algo falló de nuestro lado. Recarga: si quedó algo a medias, lo puedes continuar.' });
}
