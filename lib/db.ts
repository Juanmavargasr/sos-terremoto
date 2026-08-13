import { Pool } from "pg";

// Reuse a single pool across hot reloads / serverless invocations.
declare global {
  // eslint-disable-next-line no-var
  var _pgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var _pgInit: Promise<void> | undefined;
}

const connectionString = process.env.DATABASE_URL;

const pool =
  global._pgPool ??
  new Pool({
    connectionString,
    // Managed Postgres (Railway/Neon/Supabase) requires SSL; local does not.
    ssl:
      connectionString && !/localhost|127\.0\.0\.1/.test(connectionString)
        ? { rejectUnauthorized: false }
        : false,
  });

if (process.env.NODE_ENV !== "production") global._pgPool = pool;

// Create the table on first use so there are no separate migration steps.
async function ensureSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS requests (
      id           SERIAL PRIMARY KEY,
      type         TEXT NOT NULL,
      description  TEXT NOT NULL,
      location     TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      status       TEXT NOT NULL DEFAULT 'open',
      helper_name  TEXT,
      helper_phone TEXT,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS requests_status_idx ON requests (status);

    -- 'need' = alguien necesita ayuda · 'offer' = alguien ofrece recursos.
    ALTER TABLE requests ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'need';
    CREATE INDEX IF NOT EXISTS requests_kind_idx ON requests (kind);

    -- Tracking columns (added idempotently so existing databases upgrade in place).
    ALTER TABLE requests ADD COLUMN IF NOT EXISTS claimed_at     TIMESTAMPTZ;
    ALTER TABLE requests ADD COLUMN IF NOT EXISTS resolved_by    TEXT;
    ALTER TABLE requests ADD COLUMN IF NOT EXISTS resolved_phone TEXT;
    ALTER TABLE requests ADD COLUMN IF NOT EXISTS resolved_at    TIMESTAMPTZ;

    -- Target headcount for 'voluntarios' requests (how many are needed).
    ALTER TABLE requests ADD COLUMN IF NOT EXISTS volunteers_needed INTEGER;

    -- City classification; existing rows predate it and default to Pereira.
    ALTER TABLE requests ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT 'pereira';

    -- People who applied as volunteers to a request. Cascade so deleting a
    -- request also removes its applicants.
    CREATE TABLE IF NOT EXISTS applications (
      id         SERIAL PRIMARY KEY,
      request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
      name       TEXT NOT NULL,
      phone      TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS applications_request_idx ON applications (request_id);

    -- Missing persons module. Photo is a downscaled JPEG stored as a base64
    -- data URL (client reduces it to ~700px before upload).
    CREATE TABLE IF NOT EXISTS missing_persons (
      id                 SERIAL PRIMARY KEY,
      name               TEXT NOT NULL,
      age                INTEGER,
      description        TEXT NOT NULL,
      last_seen_location TEXT NOT NULL,
      last_seen_at       TEXT,
      reporter_name      TEXT NOT NULL,
      reporter_phone     TEXT NOT NULL,
      photo              TEXT,
      status             TEXT NOT NULL DEFAULT 'missing',
      found_note         TEXT,
      found_at           TIMESTAMPTZ,
      created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS missing_persons_status_idx ON missing_persons (status);

    -- Tips / sightings reported for a missing person. Cascade on delete.
    CREATE TABLE IF NOT EXISTS person_tips (
      id         SERIAL PRIMARY KEY,
      person_id  INTEGER NOT NULL REFERENCES missing_persons(id) ON DELETE CASCADE,
      name       TEXT NOT NULL,
      phone      TEXT NOT NULL,
      info       TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS person_tips_person_idx ON person_tips (person_id);
  `);
}

export async function getPool(): Promise<Pool> {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Add a Postgres database and set DATABASE_URL."
    );
  }
  if (!global._pgInit) global._pgInit = ensureSchema();
  await global._pgInit;
  return pool;
}
