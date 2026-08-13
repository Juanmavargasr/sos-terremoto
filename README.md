# SOS Terremoto — Tablero de ayuda en emergencias

App web mínima para coordinar ayuda tras un terremoto. Sin login, sin fricción:
la gente publica lo que **necesita** o lo que **ofrece**, se contacta por
**WhatsApp**, y marca lo resuelto para que todos vean el estado real. Los
tableros se actualizan solos cada pocos segundos, así que todos ven lo mismo en
vivo.

Stack: **Next.js 14** + **Postgres**. Un solo repo, deploy en Railway o Vercel.

---

## Módulos

### 🆘 Necesito ayuda / 🤝 Ofrezco ayuda
Dos tableros con la misma mecánica:

- **Necesito ayuda**: publicás qué necesitás (agua, comida, medicamentos,
  transporte, maquinaria, rescatistas, voluntarios…), dónde y tu WhatsApp.
  Quien puede ayudar la **toma** (queda "En proceso" para no duplicar
  esfuerzos) y se contacta directo.
- **Ofrezco ayuda**: publicás recursos disponibles; quien los necesita los toma.

Las solicitudes resueltas no desaparecen: quedan al final del tablero marcadas
como **✓ Completada**, con quién las resolvió. Podés filtrar por categoría con
los chips.

Al abrir la app por primera vez aparece un popup que explica este flujo
(reabrible desde **¿Cómo funciona?** en el header).

### 🙋 Voluntarios
Las solicitudes de tipo **voluntarios** llevan un contador de cupo: cuántas
personas se necesitan vs. cuántas ya aplicaron. Cada voluntario aplica con su
nombre y WhatsApp, y queda visible para coordinar.

### 🔍 Personas desaparecidas (`/personas`)
Reportes con foto (se comprime en el navegador antes de subir), descripción y
último lugar/momento donde se la vio. Cualquiera puede aportar un
**avistamiento** ("Tengo información") o marcarla como **encontrada**.

### 🛠 Panel de administración (`/admin`)
Vista de auditoría protegida con contraseña (HTTP Basic): totales, quién tomó y
resolvió cada solicitud, lista de voluntarios aplicados, y borrado de
publicaciones. Requiere la variable `ADMIN_PASSWORD` — sin ella el panel
responde 503.

---

## Desplegar en Railway (lo más rápido)
1. Subí este repo a GitHub.
2. En [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo**.
3. Dentro del proyecto → **New** → **Database** → **PostgreSQL**.
   Railway inyecta `DATABASE_URL` automáticamente en el servicio.
4. En **Variables** del servicio agregá `ADMIN_PASSWORD` (para `/admin`).
5. Railway detecta Next.js y hace build/deploy solo. Listo, tenés URL pública.

> El schema se crea solo en el primer request. No hay migraciones.

## Desplegar en Vercel
1. Necesitás un Postgres. Gratis: creá uno en [neon.tech](https://neon.tech) y copiá el connection string.
2. Importá el repo en [vercel.com](https://vercel.com).
3. En **Settings → Environment Variables** agregá `DATABASE_URL` (URL de Neon) y `ADMIN_PASSWORD`.
4. Deploy.

---

## Correr local
```bash
# 1. Postgres local (o usá una URL de Neon)
docker run -e POSTGRES_PASSWORD=pass -e POSTGRES_DB=sos -p 5432:5432 -d postgres

# 2. Variables de entorno
echo 'DATABASE_URL=postgresql://postgres:pass@localhost:5432/sos' > .env.local
echo 'ADMIN_PASSWORD=elegí-una' >> .env.local

# 3. Instalar y arrancar
npm install
npm run dev
```
Abrí la URL que imprime `next dev` (por defecto http://localhost:3000).

---

## Variables de entorno
| Variable         | Descripción                                                        |
| ---------------- | ------------------------------------------------------------------ |
| `DATABASE_URL`   | Connection string de Postgres. **Obligatoria.**                     |
| `ADMIN_PASSWORD` | Contraseña del panel `/admin`. Sin ella el panel devuelve 503.      |

## Contribuir
El repo es abierto: fork + PR contra `main`, con al menos una aprobación de un
maintainer para mergear. Leé [CONTRIBUTING.md](CONTRIBUTING.md) para el flujo
completo y las pautas.

## Notas
- Sin login: cualquiera con el link publica, toma o resuelve. Es lo correcto
  para una emergencia — máxima velocidad, cero fricción. Compartí el link por
  el mismo WhatsApp donde hoy coordinan.
- Los teléfonos se muestran para poder contactarse; el botón de WhatsApp arma
  `wa.me/<numero>` quitando todo lo que no sea dígito.
- Las fotos de personas se guardan en Postgres (base64) y se sirven por
  endpoint con caché; no hace falta object storage.
