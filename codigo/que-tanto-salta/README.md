# ¿Qué tanto salta?

Si negocio pide un canguro saltando en un pie, esta herramienta pregunta qué tanto quiere que salte.

Pegas una petición vaga, contestas seis preguntas y te regresa la primera entrega, lo que va después, lo que queda fuera y lo que falta preguntar.

## Correrlo

Necesitas Node 22.9 o más nuevo.

```bash
npm install
cp .env.example .env   # opcional: sin MONGO_URL guarda en memoria
npm run dev
```

Abre http://localhost:5173.

```bash
npm test               # reglas y API
npm run build && npm start   # versión de producción en el puerto 3001
```

## Cómo está armado

| Carpeta | Qué hace |
|---|---|
| `compartido/` | Las reglas, en funciones puras y sin dependencias |
| `api/` | Express y MongoDB: guarda peticiones y las lee por enlace |
| `web/` | React con Vite |

## Decisiones

- **Reglas fijas, no IA.** El mismo caso da siempre el mismo resultado, y se puede explicar.
- **Un solo archivo de reglas.** La web lo usa para responder al instante; la API vuelve a calcular y nunca confía en lo que mande el navegador.
- **Mongo es opcional.** La API recibe un almacén, así que las pruebas corren sin base de datos.
- **No da días ni horas.** Mide complejidad. Una fecha inventada es peor que ninguna.

## Falta

- Límite de peticiones por usuario antes de publicarlo.
- Borrado automático de peticiones viejas.
- Editar las reglas sin tocar código.

Hecho por Jhon, [@terrster](https://github.com/terrster).
