# Cómo contribuir

¡Gracias por querer ayudar! Este proyecto coordina ayuda en emergencias, así que priorizamos cambios simples, probados y fáciles de revisar.

## Flujo de contribución

1. **Fork** del repositorio (botón "Fork" arriba a la derecha).
2. Cloná tu fork y creá una rama descriptiva:
   ```bash
   git checkout -b feat/mi-cambio
   ```
3. Hacé tus cambios y probalos localmente (ver abajo).
4. Commit con [Conventional Commits](https://www.conventionalcommits.org/es/) (`feat:`, `fix:`, `docs:`, etc.).
5. Push a tu fork y abrí un **Pull Request** contra `main`.
6. Un maintainer lo revisa; con **1 aprobación** se mergea. No hay push directo a `main`.

## Desarrollo local

Requisitos: Node 18+ y Postgres.

```bash
npm install
DATABASE_URL=postgresql://usuario:password@localhost:5432/sos npm run dev
```

- El schema se crea solo en el primer arranque (no hay migraciones).
- Para el panel `/admin`, definí también `ADMIN_PASSWORD`.

## Pautas

- PRs chicos y enfocados: un cambio por PR.
- Español neutro en la UI, siguiendo el tono existente.
- Sin dependencias nuevas salvo que sea imprescindible (justificalo en el PR).
- Describí en el PR cómo lo probaste (capturas bienvenidas).

## Reportar problemas

Abrí un [issue](../../issues) con pasos para reproducir. Si es algo sensible (seguridad o datos personales), contactá primero a los maintainers por privado.
