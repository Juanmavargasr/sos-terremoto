import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export const dynamic = "force-dynamic";

// GET /api/persons/:id/photo — streams the stored photo as an image so the
// list payload doesn't carry heavy base64. Cached so it loads once per viewer.
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const id = Number(params.id);
  if (!Number.isInteger(id)) {
    return new NextResponse("ID inválido", { status: 400 });
  }

  const pool = await getPool();
  const { rows } = await pool.query(
    `SELECT photo FROM missing_persons WHERE id = $1`,
    [id]
  );
  const dataUrl: string | null = rows[0]?.photo ?? null;
  if (!dataUrl || !dataUrl.startsWith("data:")) {
    return new NextResponse("Sin foto", { status: 404 });
  }

  const comma = dataUrl.indexOf(",");
  const mime = dataUrl.slice(5, dataUrl.indexOf(";")) || "image/jpeg";
  const buffer = Buffer.from(dataUrl.slice(comma + 1), "base64");

  return new NextResponse(buffer, {
    headers: {
      "Content-Type": mime,
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}
