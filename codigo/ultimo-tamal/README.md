# El último tamal

Queda un tamal y 500 personas lo piden casi al mismo tiempo, en dos puestos iguales. Uno pregunta y luego cobra. El otro primero lo aparta.

Hecho por JHON. Personas, tamales y pagos son inventados; los choques no: cada petición corre de verdad.

## Correrlo

Necesitas Node 22.9 o más y MongoDB 5 o más.

```bash
npm install
cp .env.example .env   # y pon tu MONGO_URL
npm run dev            # web en http://localhost:5173
npm test
```

Como en producción: `npm run build` y luego `npm start`, en http://localhost:3003. En producción pon `NODE_ENV=production`.

Sin `MONGO_URL` corre en memoria, y la página lo dice.

## Pruebas contra Mongo real

Usa una base vacía. Son diez ráfagas de 500 peticiones, más las fallas y los límites:

```bash
MONGO_PRUEBAS=mongodb://localhost:27017/tamal_pruebas npm test -w api
```

## Decisiones

- **Vender no usa lock.** Es una sola actualización con la condición adentro. Si ya no se cumple, no toca nada.
- **El apartado sí vence**, porque entre apartar y vender se cobra. Lleva una ficha: si ya no es tuya, no vendes.
- **La hora la pone Mongo** (`$$NOW`), no cada servidor. Dos relojes distintos no se pelean por un apartado.
- **TTL es la escoba, no el reloj.** Borra lo viejo cuando puede; las reglas siempre comparan fechas.
- **La llave de idempotencia es el `_id` del pago.** Mongo no deja que existan dos.
- **Si se cobró y no se vendió, se devuelve.** Antes se confirma que de verdad no se vendió, por si solo se perdió la respuesta.
- **El apartado vive solo en el tamal.** Una segunda colección de apartados serían dos verdades que se pueden contradecir.
- **Los reintentos tienen límite, espera creciente y variación al azar.** Si ya se vendió, no se reintenta.
- **Los resultados se cuentan en la base**, no con lo que cada petición cree que pasó.
- **Los puestos corren uno después del otro**, con la misma llegada y la misma pausa, para que no se estorben.

## Qué garantiza

- Máximo una venta en el puesto con control. No promete que siempre haya una.
- Una misma llave cobra una sola vez.
- Si la base deja de contestar a media devolución, el pago queda como `por_revisar`. Nadie lo reintenta solo: eso va en la segunda entrega.

## Límites

Una corrida por visita y dos en todo el servidor, con permisos que vencen a los 30 segundos. 40 corridas por visita al día. Todo se borra a las 24 horas.

## API

| Ruta | Qué hace |
| --- | --- |
| `GET /api/puesto` | Dónde corre y tus últimas 5 vaporeras |
| `POST /api/rafagas` | Suelta a los 500. `{ "pausa": false }` quita la pausa |
| `GET /api/vaporeras/:id` | Una corrida completa, con cada persona |
| `POST /api/pagos` | Un pago con llave y otro sin llave |
| `POST /api/fallas/apartado-vencido` | El cajero lento |
