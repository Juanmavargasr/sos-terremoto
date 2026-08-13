import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export const dynamic = "force-dynamic";

// POST /api/persons/:id/tips — leave information / a sighting about a person.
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
  const info = String(body.info ?? "").trim();
  if (!name || !phone || !info) {
    return NextResponse.json(
      { error: "Faltan nombre, teléfono o información" },
      { status: 400 }
    );
  }

  const pool = await getPool();
  const { rows: personRows } = await pool.query(
    `SELECT id FROM missing_persons WHERE id = $1`,
    [id]
  );
  if (personRows.length === 0) {
    return NextResponse.json({ error: "No existe" }, { status: 404 });
  }

  const { rows } = await pool.query(
    `INSERT INTO person_tips (person_id, name, phone, info)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, phone, info, created_at`,
    [id, name, phone, info]
  );

  return NextResponse.json(
    {
      id: rows[0].id,
      name: rows[0].name,
      phone: rows[0].phone,
      info: rows[0].info,
      createdAt: rows[0].created_at,
    },
    { status: 201 }
  );
}
