import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { rowToPerson, MAX_PHOTO_CHARS } from "@/lib/persons";

export const dynamic = "force-dynamic";

const FOUND_PAGE = 20;

// GET /api/persons
//   default            -> all "missing" (bounded) + newest FOUND_PAGE "found"
//   ?foundBefore=<id>  -> only older "found" (id < cursor), for infinite scroll
// Photo base64 is never sent here — only a has_photo flag (see the photo route).
export async function GET(req: NextRequest) {
  const foundBeforeRaw = req.nextUrl.searchParams.get("foundBefore");
  const foundBefore = foundBeforeRaw != null ? Number(foundBeforeRaw) : NaN;
  const pool = await getPool();

  const tips = `COALESCE(
       (SELECT json_agg(json_build_object(
                 'id', t.id, 'name', t.name, 'phone', t.phone,
                 'info', t.info, 'createdAt', t.created_at
               ) ORDER BY t.created_at DESC)
        FROM person_tips t WHERE t.person_id = p.id),
       '[]'::json
     ) AS tips`;
  const cols = `p.id, p.name, p.age, p.description, p.last_seen_location,
     p.last_seen_at, p.reporter_name, p.reporter_phone, p.status,
     p.found_note, p.found_at, p.created_at, p.updated_at,
     (p.photo IS NOT NULL) AS has_photo, ${tips}`;

  // Pagination fetch: older found only.
  if (Number.isInteger(foundBefore)) {
    const { rows } = await pool.query(
      `SELECT ${cols} FROM missing_persons p
       WHERE p.status = 'found' AND p.id < $1
       ORDER BY p.id DESC LIMIT $2`,
      [foundBefore, FOUND_PAGE]
    );
    return NextResponse.json({
      items: rows.map(rowToPerson),
      hasMore: rows.length === FOUND_PAGE,
    });
  }

  // Initial fetch: all missing + first page of found.
  const [missing, found] = await Promise.all([
    pool.query(
      `SELECT ${cols} FROM missing_persons p
       WHERE p.status = 'missing' ORDER BY p.created_at DESC`
    ),
    pool.query(
      `SELECT ${cols} FROM missing_persons p
       WHERE p.status = 'found' ORDER BY p.id DESC LIMIT $1`,
      [FOUND_PAGE]
    ),
  ]);

  return NextResponse.json({
    items: [...missing.rows, ...found.rows].map(rowToPerson),
    hasMore: found.rows.length === FOUND_PAGE,
  });
}

// POST /api/persons — report a missing person.
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const description = String(body.description ?? "").trim();
  const lastSeenLocation = String(body.lastSeenLocation ?? "").trim();
  const lastSeenAt = String(body.lastSeenAt ?? "").trim() || null;
  const reporterName = String(body.reporterName ?? "").trim();
  const reporterPhone = String(body.reporterPhone ?? "").trim();
  const ageRaw = Math.floor(Number(body.age));
  const age = Number.isFinite(ageRaw) && ageRaw > 0 && ageRaw < 130 ? ageRaw : null;

  if (!name || !description || !lastSeenLocation || !reporterName || !reporterPhone) {
    return NextResponse.json(
      { error: "Faltan campos obligatorios" },
      { status: 400 }
    );
  }

  // Photo is an optional downscaled JPEG data URL.
  let photo: string | null = null;
  const photoRaw = typeof body.photo === "string" ? body.photo : "";
  if (photoRaw) {
    if (!photoRaw.startsWith("data:image/")) {
      return NextResponse.json({ error: "Foto inválida" }, { status: 400 });
    }
    if (photoRaw.length > MAX_PHOTO_CHARS) {
      return NextResponse.json(
        { error: "La foto es demasiado grande" },
        { status: 400 }
      );
    }
    photo = photoRaw;
  }

  const pool = await getPool();
  const { rows } = await pool.query(
    `INSERT INTO missing_persons
       (name, age, description, last_seen_location, last_seen_at,
        reporter_name, reporter_phone, photo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [name, age, description, lastSeenLocation, lastSeenAt, reporterName, reporterPhone, photo]
  );

  return NextResponse.json(rowToPerson({ ...rows[0], tips: [] }), {
    status: 201,
  });
}
