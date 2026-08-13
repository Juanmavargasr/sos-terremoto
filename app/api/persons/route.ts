import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { rowToPerson, MAX_PHOTO_CHARS } from "@/lib/persons";

export const dynamic = "force-dynamic";

// GET /api/persons?includeFound=false
// Missing first, found at the bottom. Newest first within each group.
export async function GET(req: NextRequest) {
  const includeFound =
    req.nextUrl.searchParams.get("includeFound") !== "false";

  const where = includeFound ? "" : "WHERE p.status <> 'found'";

  const pool = await getPool();
  const { rows } = await pool.query(
    `SELECT p.*,
       COALESCE(
         (SELECT json_agg(json_build_object(
                   'id', t.id, 'name', t.name, 'phone', t.phone,
                   'info', t.info, 'createdAt', t.created_at
                 ) ORDER BY t.created_at DESC)
          FROM person_tips t WHERE t.person_id = p.id),
         '[]'::json
       ) AS tips
     FROM missing_persons p ${where}
     ORDER BY CASE p.status WHEN 'missing' THEN 0 ELSE 1 END, p.created_at DESC`
  );

  return NextResponse.json(rows.map(rowToPerson));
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
