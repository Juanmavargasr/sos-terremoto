# SOS Terremoto — Tablero de solicitudes de ayuda

App web mínima para coordinar ayuda tras un terremoto. La gente **publica**
solicitudes (transporte, voluntarios, rescatistas o insumos), quienes pueden
ayudar las **toman**, se **contactan por WhatsApp** con quien la hizo, y luego
las **marcan como resueltas** para que desaparezcan del tablero. El tablero se
actualiza solo cada 5 segundos, así que todos ven lo mismo en vivo.

Stack: **Next.js 14** + **Postgres**. Un solo repo, deploy en Railway o Vercel.

---

## Tipos de solicitud
- **Transporte** — mover algo de un lado a otro
- **Voluntarios** — se necesita gente en un lugar
- **Rescatistas** — se necesitan rescatistas en un lugar
- **Insumo** — se necesita un recurso (agua, comida, frazadas…) en un lugar

## Flujo
1. Cualquiera toca **+ Publicar una solicitud** y completa qué, dónde y su WhatsApp.
2. Aparece en el tablero para todos.
3. Quien ayuda toca **Contactar por WhatsApp** (abre el chat directo) y/o
   **Tomar esta solicitud** (queda "En proceso" para no duplicar esfuerzos).
4. Cuando se resolvió, cualquiera toca **Marcar como resuelta** y sale del tablero.

---

## Desplegar en Railway (lo más rápido)
1. Subí este repo a GitHub.
2. En [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo**.
3. Dentro del proyecto → **New** → **Database** → **PostgreSQL**.
   Railway inyecta `DATABASE_URL` automáticamente en el servicio.
4. Railway detecta Next.js y hace build/deploy solo. Listo, tenés URL pública.

> La tabla `requests` se crea sola en el primer request. No hay migraciones.

## Desplegar en Vercel
1. Necesitás un Postgres. Gratis: creá uno en [neon.tech](https://neon.tech) y copiá el connection string.
2. Importá el repo en [vercel.com](https://vercel.com).
3. En **Settings → Environment Variables** agregá `DATABASE_URL` con la URL de Neon.
4. Deploy.

---

## Correr local
```bash
# 1. Postgres local (o usá una URL de Neon)
docker run -e POSTGRES_PASSWORD=pass -e POSTGRES_DB=sos -p 5432:5432 -d postgres

# 2. Variable de entorno
echo 'DATABASE_URL=postgresql://postgres:pass@localhost:5432/sos' > .env.local

# 3. Instalar y arrancar
npm install
npm run dev
```
Abrí http://localhost:3000

---

## Variables de entorno
| Variable       | Descripción                                   |
| -------------- | --------------------------------------------- |
| `DATABASE_URL` | Connection string de Postgres. **Obligatoria.** |

## Notas
- Sin login: cualquiera con el link publica, toma o resuelve. Es lo correcto
  para una emergencia — máxima velocidad, cero fricción. Compartí el link por
  el mismo WhatsApp donde hoy coordinan.
- Los teléfonos se muestran para poder contactarse; el botón de WhatsApp arma
  `wa.me/<numero>` quitando todo lo que no sea dígito.
