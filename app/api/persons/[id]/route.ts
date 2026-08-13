import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { rowToPerson } from "@/lib/persons";

export const dynamic = "force-dynamic";

// PATCH /api/persons/:id
//   { action: "found", note? } -> mark as found (leaves the active search)
//   { action: "reopen" }       -> back to missing
export async function PATCH(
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

  const action = String(body.action ?? "");
  const pool = await getPool();

  if (action === "found") {
    const note = String(body.note ?? "").trim() || null;
    const { rows } = await pool.query(
      `UPDATE missing_persons
         SET status = 'found', found_note = $2, found_at = now(), updated_at = now()
       WHERE id = $1 RETURNING *`,
      [id, note]
    );
    if (rows.length === 0)
      return NextResponse.json({ error: "No existe" }, { status: 404 });
    return NextResponse.json(rowToPerson({ ...rows[0], tips: [] }));
  }

  if (action === "reopen") {
    const { rows } = await pool.query(
      `UPDATE missing_persons
         SET status = 'missing', found_note = NULL, found_at = NULL, updated_at = now()
       WHERE id = $1 RETURNING *`,
      [id]
    );
    if (rows.length === 0)
      return NextResponse.json({ error: "No existe" }, { status: 404 });
    return NextResponse.json(rowToPerson({ ...rows[0], tips: [] }));
  }

  return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
}
