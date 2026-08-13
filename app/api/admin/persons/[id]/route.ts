import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { ADMIN_COOKIE, adminToken, timingSafeEqual } from "@/lib/adminToken";

export const dynamic = "force-dynamic";

async function isAuthorized(req: NextRequest): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const cookie = req.cookies.get(ADMIN_COOKIE)?.value;
  if (!cookie) return false;
  return timingSafeEqual(cookie, await adminToken(expected));
}

// DELETE /api/admin/persons/:id — permanently removes a missing-person report.
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!(await isAuthorized(req))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const id = Number(params.id);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  const pool = await getPool();
  const { rowCount } = await pool.query(
    "DELETE FROM missing_persons WHERE id = $1",
    [id]
  );

  return NextResponse.json({ deleted: rowCount });
}
