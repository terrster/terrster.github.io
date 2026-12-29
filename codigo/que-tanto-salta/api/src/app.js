import { randomUUID } from 'node:crypto';
import express from 'express';
import { calcularAlcance, validar, PREGUNTAS } from '@salta/compartido';

export function crearApp(almacen) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.post('/api/peticiones', async (req, res) => {
    const error = validar(req.body);
    if (error) return res.status(400).json({ error });

    // Solo se guardan campos conocidos, y el alcance lo calcula el servidor.
    const peticion = req.body.peticion.trim();
    const respuestas = Object.fromEntries(PREGUNTAS.map((p) => [p.id, req.body.respuestas[p.id]]));
    const doc = { _id: randomUUID(), peticion, respuestas, alcance: calcularAlcance({ peticion, respuestas }), creada: new Date() };
    await almacen.guardar(doc);
    res.status(201).json({ id: doc._id, peticion, alcance: doc.alcance });
  });

  app.get('/api/peticiones/:id', async (req, res) => {
    const doc = await almacen.buscar(req.params.id);
    if (!doc) return res.status(404).json({ error: 'No encontramos esa petición.' });
    res.json({ id: doc._id, peticion: doc.peticion, alcance: doc.alcance });
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Esa ruta no existe.' }));

  return app;
}

export function manejarErrores(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'El JSON no se puede leer.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'La petición es demasiado grande.' });
  console.error(err);
  res.status(500).json({ error: 'Algo tronó de nuestro lado.' });
}
