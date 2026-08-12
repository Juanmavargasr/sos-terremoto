import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import {
  REQUEST_TYPES,
  REQUEST_KINDS,
  rowToRequest,
  RequestType,
  RequestKind,
} from "@/lib/types";

export const dynamic = "force-dynamic";

// GET /api/requests?kind=need|offer&includeResolved=false
// Returns open + claimed items of the given kind by default (what's still active).
export async function GET(req: NextRequest) {
  const includeResolved =
    req.nextUrl.searchParams.get("includeResolved") === "true";
  const kindParam = req.nextUrl.searchParams.get("kind");
  // No kind param => everything (used by the admin panel). Otherwise filter.
  const kind =
    kindParam && REQUEST_KINDS.includes(kindParam as RequestKind)
      ? (kindParam as RequestKind)
      : null;

  const conditions: string[] = [];
  const params: unknown[] = [];
  if (!includeResolved) conditions.push(`r.status <> 'resolved'`);
  if (kind) {
    params.push(kind);
    conditions.push(`r.kind = $${params.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  // Active first (open, then claimed), resolved always at the bottom.
  // Newest first within each group. Applicants pulled in one query via json_agg.
  const pool = await getPool();
  const { rows } = await pool.query(
    `SELECT r.*,
       COALESCE(
         (SELECT json_agg(json_build_object(
                   'id', a.id, 'name', a.name, 'phone', a.phone, 'createdAt', a.created_at
                 ) ORDER BY a.created_at)
          FROM applications a WHERE a.request_id = r.id),
         '[]'::json
       ) AS applicants
     FROM requests r ${where}
     ORDER BY CASE r.status WHEN 'open' THEN 0 WHEN 'claimed' THEN 1 ELSE 2 END,
              r.created_at DESC`,
    params
  );

  return NextResponse.json(rows.map(rowToRequest));
}

// POST /api/requests  — create a new help request.
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const kindRaw = String(body.kind ?? "need").trim() as RequestKind;
  const kind = REQUEST_KINDS.includes(kindRaw) ? kindRaw : "need";
  const type = String(body.type ?? "").trim() as RequestType;
  const description = String(body.description ?? "").trim();
  const location = String(body.location ?? "").trim();
  const contactName = String(body.contactName ?? "").trim();
  const contactPhone = String(body.contactPhone ?? "").trim();

  if (!REQUEST_TYPES.includes(type)) {
    return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
  }
  if (!description || !location || !contactName || !contactPhone) {
    return NextResponse.json(
      { error: "Faltan campos obligatorios" },
      { status: 400 }
    );
  }

  // Volunteer headcount only applies to 'voluntarios' needs; ignored otherwise.
  let volunteersNeeded: number | null = null;
  if (type === "voluntarios" && kind === "need") {
    const n = Math.floor(Number(body.volunteersNeeded));
    if (Number.isFinite(n) && n > 0) volunteersNeeded = n;
  }

  const pool = await getPool();
  const { rows } = await pool.query(
    `INSERT INTO requests (kind, type, description, location, contact_name, contact_phone, volunteers_needed)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [kind, type, description, location, contactName, contactPhone, volunteersNeeded]
  );

  return NextResponse.json(rowToRequest(rows[0]), { status: 201 });
}
