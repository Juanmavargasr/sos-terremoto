import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import {
  REQUEST_TYPES,
  REQUEST_KINDS,
  CITIES,
  rowToRequest,
  RequestType,
  RequestKind,
  City,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const RESOLVED_PAGE = 15;

// GET /api/requests
//   ?kind=need|offer          -> active (open+claimed, all) + newest RESOLVED_PAGE resolved
//   &resolvedBefore=<id>      -> only older resolved (id < cursor), for infinite scroll
// Response shape: { items, hasMore }.
export async function GET(req: NextRequest) {
  const kindParam = req.nextUrl.searchParams.get("kind");
  const kind =
    kindParam && REQUEST_KINDS.includes(kindParam as RequestKind)
      ? (kindParam as RequestKind)
      : null;
  const resolvedBeforeRaw = req.nextUrl.searchParams.get("resolvedBefore");
  const resolvedBefore =
    resolvedBeforeRaw != null ? Number(resolvedBeforeRaw) : NaN;

  const applicants = `COALESCE(
       (SELECT json_agg(json_build_object(
                 'id', a.id, 'name', a.name, 'phone', a.phone, 'createdAt', a.created_at
               ) ORDER BY a.created_at)
        FROM applications a WHERE a.request_id = r.id),
       '[]'::json
     ) AS applicants`;

  const pool = await getPool();
  const kindCond = kind ? `AND r.kind = $1` : "";
  const kindParams = kind ? [kind] : [];

  // Pagination fetch: older resolved only.
  if (Number.isInteger(resolvedBefore)) {
    const { rows } = await pool.query(
      `SELECT r.*, ${applicants} FROM requests r
       WHERE r.status = 'resolved' ${kindCond} AND r.id < $${kindParams.length + 1}
       ORDER BY r.id DESC LIMIT $${kindParams.length + 2}`,
      [...kindParams, resolvedBefore, RESOLVED_PAGE]
    );
    return NextResponse.json({
      items: rows.map(rowToRequest),
      hasMore: rows.length === RESOLVED_PAGE,
    });
  }

  // Initial fetch: all active (open+claimed) + first page of resolved.
  const [active, resolved] = await Promise.all([
    pool.query(
      `SELECT r.*, ${applicants} FROM requests r
       WHERE r.status <> 'resolved' ${kindCond}
       ORDER BY CASE r.status WHEN 'open' THEN 0 ELSE 1 END, r.created_at DESC`,
      kindParams
    ),
    pool.query(
      `SELECT r.*, ${applicants} FROM requests r
       WHERE r.status = 'resolved' ${kindCond}
       ORDER BY r.id DESC LIMIT $${kindParams.length + 1}`,
      [...kindParams, RESOLVED_PAGE]
    ),
  ]);

  return NextResponse.json({
    items: [...active.rows, ...resolved.rows].map(rowToRequest),
    hasMore: resolved.rows.length === RESOLVED_PAGE,
  });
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
  const city = String(body.city ?? "").trim() as City;
  const description = String(body.description ?? "").trim();
  const location = String(body.location ?? "").trim();
  const contactName = String(body.contactName ?? "").trim();
  const contactPhone = String(body.contactPhone ?? "").trim();

  if (!REQUEST_TYPES.includes(type)) {
    return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
  }
  if (!CITIES.includes(city)) {
    return NextResponse.json(
      { error: "Elegí en qué ciudad estás" },
      { status: 400 }
    );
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
    `INSERT INTO requests (kind, type, city, description, location, contact_name, contact_phone, volunteers_needed)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [kind, type, city, description, location, contactName, contactPhone, volunteersNeeded]
  );

  return NextResponse.json(rowToRequest(rows[0]), { status: 201 });
}
