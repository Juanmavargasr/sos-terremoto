import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export const dynamic = "force-dynamic";

// POST /api/requests/:id/apply — register as a volunteer for a request.
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const id = Number(params.id);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  if (!name || !phone) {
    return NextResponse.json(
      { error: "Falta nombre o teléfono" },
      { status: 400 }
    );
  }

  const pool = await getPool();

  // Only volunteer requests accept applications.
  const { rows: reqRows } = await pool.query(
    `SELECT type FROM requests WHERE id = $1`,
    [id]
  );
  if (reqRows.length === 0) {
    return NextResponse.json({ error: "No existe" }, { status: 404 });
  }
  if (reqRows[0].type !== "voluntarios") {
    return NextResponse.json(
      { error: "Esta solicitud no acepta voluntarios" },
      { status: 400 }
    );
  }

  const { rows } = await pool.query(
    `INSERT INTO applications (request_id, name, phone)
     VALUES ($1, $2, $3) RETURNING id, name, phone, created_at`,
    [id, name, phone]
  );

  return NextResponse.json(
    {
      id: rows[0].id,
      name: rows[0].name,
      phone: rows[0].phone,
      createdAt: rows[0].created_at,
    },
    { status: 201 }
  );
}
