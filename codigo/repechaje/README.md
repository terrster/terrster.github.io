# Repechaje

Un CRM de crédito ficticio como álbum de estampitas. Cada lead trae un Pokémon, se evalúa con reglas y, si queda fuera, tiene hasta 3 intentos para volver.

Hecho por JHON. Proyecto de fans, sin relación con Nintendo ni The Pokémon Company. Personas, negocios, montos y reglas son inventados.

## Correrlo

Necesitas Node 22.9 o más.

```bash
npm install
npm run dev      # web en http://localhost:5173
npm test
```

Como en producción, todo en un solo dominio: `npm run build` y luego `npm start`, en http://localhost:3002.

Sin `MONGO_URL` guarda en memoria. Para usar Mongo, copia `.env.example` a `.env`. En producción pon `NODE_ENV=production` para que la cookie viaje solo por HTTPS.

## Cómo está armado

| Carpeta | Qué hace |
| --- | --- |
| `compartido/` | El motor: reglas, acciones permitidas y los 17 leads iniciales. Funciones puras. |
| `api/` | Express: sesión, caché de PokéAPI y guardado en Mongo o memoria. |
| `web/` | React. Usa el mismo motor para mostrar el "antes y después"; el resultado oficial lo calcula la API. |

## Decisiones

- **Una visita es un documento.** Leads y reglas viven dentro de la sesión, así el TTL de 7 días borra todo junto.
- **El intento se cobra una vez**, al evolucionar o bajar el monto. Volver a quedar fuera no cobra otro.
- **Cada lead tiene versión.** Un doble clic o dos pestañas no gastan dos intentos.
- **El contrato es una copia** de los datos y las reglas de ese día. El PDF sale de esa copia.
- **PokéAPI se consulta una vez por semana** con una sola llamada. Si falla, usa la caché anterior o `compartido/pokedex.json`.
- **Los sprites pasan por la API**, que los baja una vez y los guarda en memoria. GitHub limita las descargas directas.

## Probar con Mongo real

Usa una base vacía, solo para pruebas:

```bash
MONGO_PRUEBAS=mongodb://localhost:27017/repechaje_pruebas npm test -w api
```

## API

| Ruta | Qué hace |
| --- | --- |
| `GET /api/demo` | Abre o crea el álbum de la visita |
| `POST /api/demo/reset` | Vuelve a los 17 leads y conserva la cookie |
| `GET /api/sprites/:dexId` | Sprite de PokéAPI, guardado en memoria |
| `POST /api/leads` | Agrega un lead al azar |
| `POST /api/leads/:id/acciones` | `documento`, `enviar`, `evaluar`, `evolucionar`, `monto`, `contrato` o `cerrar` |

## Segunda entrega

Editor de reglas con vista previa del impacto y tablero.
