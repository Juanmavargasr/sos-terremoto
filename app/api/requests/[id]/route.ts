import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { rowToRequest } from "@/lib/types";

export const dynamic = "force-dynamic";

// PATCH /api/requests/:id
// Actions:
//   { action: "claim", helperName, helperPhone } -> someone takes the request
//   { action: "resolve" }                        -> mark as resolved (leaves the board)
//   { action: "reopen" }                         -> put it back to open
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

  if (action === "claim") {
    const helperName = String(body.helperName ?? "").trim();
    const helperPhone = String(body.helperPhone ?? "").trim();
    if (!helperName || !helperPhone) {
      return NextResponse.json(
        { error: "Falta nombre o teléfono de quien ayuda" },
        { status: 400 }
      );
    }
    const { rows } = await pool.query(
      `UPDATE requests
         SET status = 'claimed', helper_name = $2, helper_phone = $3,
             claimed_at = now(), updated_at = now()
       WHERE id = $1 AND status = 'open'
       RETURNING *`,
      [id, helperName, helperPhone]
    );
    if (rows.length === 0) {
      return NextResponse.json(
        { error: "La solicitud ya fue tomada o no existe" },
        { status: 409 }
      );
    }
    return NextResponse.json(rowToRequest(rows[0]));
  }

  if (action === "resolve") {
    // Optional: who marked it resolved (for the tracking view). Falls back to
    // the helper who claimed it, or "Anónimo" if nobody identified themselves.
    const resolvedBy =
      String(body.resolvedBy ?? "").trim() || null;
    const { rows } = await pool.query(
      `UPDATE requests
         SET status = 'resolved',
             resolved_by = COALESCE($2, helper_name, 'Anónimo'),
             resolved_at = now(),
             updated_at = now()
       WHERE id = $1 RETURNING *`,
      [id, resolvedBy]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: "No existe" }, { status: 404 });
    }
    return NextResponse.json(rowToRequest(rows[0]));
  }

  if (action === "reopen") {
    const { rows } = await pool.query(
      `UPDATE requests
         SET status = 'open', helper_name = NULL, helper_phone = NULL,
             claimed_at = NULL, resolved_by = NULL, resolved_at = NULL, updated_at = now()
       WHERE id = $1 RETURNING *`,
      [id]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: "No existe" }, { status: 404 });
    }
    return NextResponse.json(rowToRequest(rows[0]));
  }

  return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
}
