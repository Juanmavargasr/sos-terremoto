import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { REQUEST_TYPES, rowToRequest, RequestType } from "@/lib/types";

export const dynamic = "force-dynamic";

// GET /api/requests?includeResolved=false
// Returns open + claimed requests by default (what still needs attention).
export async function GET(req: NextRequest) {
  const includeResolved =
    req.nextUrl.searchParams.get("includeResolved") === "true";

  const pool = await getPool();
  const { rows } = await pool.query(
    includeResolved
      ? `SELECT * FROM requests ORDER BY created_at DESC`
      : `SELECT * FROM requests WHERE status <> 'resolved' ORDER BY created_at DESC`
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

  const pool = await getPool();
  const { rows } = await pool.query(
    `INSERT INTO requests (type, description, location, contact_name, contact_phone)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [type, description, location, contactName, contactPhone]
  );

  return NextResponse.json(rowToRequest(rows[0]), { status: 201 });
}
