# El Excel de Lupita

200 clientes anotados como se pudo durante ocho años. La app arregla lo seguro, pregunta lo dudoso, aparta lo imposible y deja deshacer todo.

Hecho por JHON. Lupita, sus clientes y sus deudas son inventados, y los teléfonos no existen.

## Correrlo

Necesitas Node 22.9 o más.

```bash
npm install
npm run dev      # web en http://localhost:5173
npm test
```

Como en producción: `npm run build` y luego `npm start`, en http://localhost:3004.

Sin `MONGO_URL` guarda en memoria. Para usar Mongo, copia `.env.example` a `.env`. En producción pon `NODE_ENV=production`.

## Pruebas contra Mongo real

Usa una base vacía. **Córrelas siempre antes de subir cambios**: una de ellas atrapó dos guardados simultáneos que en memoria no fallaban.

```bash
MONGO_PRUEBAS=mongodb://localhost:27017/lupita_pruebas npm test -w api
```

## Decisiones

- **Solo se corrige lo que tiene una sola lectura.** `25/03/2021` se arregla; `03/04/2021` se pregunta; `31/02/2022` se aparta.
- **Un hueco no es un cero.** Si no dice cuánto debe, se queda vacío.
- **Se pregunta por problema, no por fila.** Una respuesta sirve para las 21 fechas, y viene con evidencia del mismo archivo.
- **Mismo teléfono no es misma persona.** También se tienen que parecer los nombres.
- **El simulacro y el guardado usan el mismo motor.** El servidor calcula todo otra vez y, si ya no coincide con lo que viste, no guarda.
- **Primero se escribe el lote con el antes y el después**, y luego se aplica. Si se cae a la mitad, se continúa sin duplicar.
- **Cada guardado lleva número con índice único**, para que dos clics no metan dos veces a todos.
- **Deshacer respeta el trabajo posterior.** Si alguien ya pagó, ese cliente no se toca.
- **Subir el mismo Excel otra vez no hace nada.**

## Cómo se sabe que no inventa

El archivo se crea bueno y luego se ensucia (`motor/archivo.js`). La primera prueba compara cada corrección automática con el dato original.

## API

| Ruta | Qué hace |
| --- | --- |
| `GET /api/libreta` | Abre tu libreta: clientes y guardados |
| `POST /api/libreta/nueva` | Empieza de nuevo |
| `POST /api/lotes` | Guarda, si coincide con el simulacro |
| `POST /api/lotes/:id/continuar` | Termina algo que quedó a medias |
| `POST /api/lotes/:id/deshacer` | Deshace un guardado completo |
| `POST /api/clientes/:id/pagado` | Deja su deuda en cero |

## Segunda entrega

Subir tu propio archivo y decir qué columna es cuál.
