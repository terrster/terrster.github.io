import { randomBytes, randomUUID } from 'node:crypto';
import express from 'express';
import { MAX_LEADS, NoSePuede, REGLAS_INICIALES, aplicar, crearSemilla, leadAlAzar } from '@repechaje/compartido';
import { crearSprites } from './sprites.js';

const COOKIE = 'repechaje';
const SIETE_DIAS = 7 * 24 * 3600 * 1000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const leerCookie = (req) => {
  const valor = req.headers.cookie?.match(/(?:^|;\s*)repechaje=([^;]+)/)?.[1];
  return UUID.test(valor ?? '') ? valor : null;
};

export function crearApp(almacen, { pokedex, seguro = false, sprites = crearSprites() }) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '2kb' }));

  async function estrenar(id, res) {
    const reglas = structuredClone(REGLAS_INICIALES);
    const sesion = { _id: id, expira: new Date(Date.now() + SIETE_DIAS), reglas, leads: crearSemilla({ pokedex, reglas }) };
    await almacen.guardar(sesion);
    res.cookie(COOKIE, id, { httpOnly: true, sameSite: 'lax', secure: seguro, maxAge: SIETE_DIAS, path: '/' });
    return sesion;
  }

  const publica = ({ leads, reglas }) => ({ leads, reglas });

  app.get('/api/demo', async (req, res) => {
    const id = leerCookie(req);
    const sesion = (id && await almacen.leer(id)) || await estrenar(id ?? randomUUID(), res);
    res.set('cache-control', 'no-store').json(publica(sesion));
  });

  app.post('/api/demo/reset', async (req, res) => {
    res.json(publica(await estrenar(leerCookie(req) ?? randomUUID(), res)));
  });

  // De aquí en adelante la visita ya debe existir.
  app.use('/api/leads', async (req, res, next) => {
    const id = leerCookie(req);
    req.sesion = id && await almacen.leer(id);
    if (!req.sesion) return res.status(401).json({ error: 'Tu demo expiró. Recarga la página para empezar otra.' });
    next();
  });

  app.post('/api/leads', async (req, res) => {
    const { _id, leads } = req.sesion;
    if (leads.length >= MAX_LEADS) throw new NoSePuede(`El álbum llega a ${MAX_LEADS} leads. Reinicia la demo para empezar de nuevo.`);
    const lead = leadAlAzar({ id: randomUUID(), folio: leads.length + 1, pokedex, ahora: new Date().toISOString() });
    if (!await almacen.agregarLead(_id, lead, leads.length)) throw new NoSePuede('El álbum cambió. Intenta otra vez.');
    res.status(201).json(lead);
  });

  app.post('/api/leads/:id/acciones', async (req, res) => {
    const { _id, leads, reglas } = req.sesion;
    const { accion, datos, version } = req.body ?? {};
    const i = leads.findIndex((l) => l.id === req.params.id);
    const lead = leads[i];
    if (!lead) throw new NoSePuede('No encontramos ese lead.', 404);

    // La versión evita que un doble clic, o dos pestañas, cobren dos intentos.
    const cambio = () => new NoSePuede('Este lead cambió en otra pestaña. Recarga para verlo al día.');
    if (version !== lead.version) throw cambio();
    const ahora = new Date().toISOString();
    const folioContrato = `RP-${ahora.slice(0, 4)}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const nuevo = aplicar(lead, accion, datos, { reglas, pokedex, ahora, folioContrato });
    if (!await almacen.cambiarLead(_id, i, nuevo, version)) throw cambio();
    res.json(nuevo);
  });

  const conocidos = new Set(pokedex.map((p) => String(p.dexId)));
  app.get('/api/sprites/:dexId', async (req, res) => {
    if (!conocidos.has(req.params.dexId)) throw new NoSePuede('No conocemos a ese Pokémon.', 404);
    const png = await sprites(Number(req.params.dexId)).catch(() => null);
    if (!png) return res.status(502).set('cache-control', 'no-store').end();
    res.type('png').set('cache-control', 'public, max-age=2592000').send(png);
  });

  app.get('/api/salud', (req, res) => res.json({ ok: true }));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Esa ruta no existe.' }));
  return app;
}

export function manejarErrores(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof NoSePuede) return res.status(err.estado).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'El JSON no se puede leer.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'La petición es demasiado grande.' });
  console.error(err);
  res.status(500).json({ error: 'Algo tronó de nuestro lado.' });
}
