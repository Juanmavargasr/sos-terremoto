import {
  NextRequest,
  NextResponse,
} from "next/server";

import { getPool } from "@/lib/db";

import {
  rowToCollectionCenter,
} from "@/lib/collectionCenters";


export const dynamic = "force-dynamic";


// ======================================================
// GET /api/collection-centers
//
// Devuelve todos los centros de acopio
// incluyendo sus necesidades.
// ======================================================

export async function GET() {
  const pool = await getPool();

  const { rows } = await pool.query(`
    SELECT
      c.*,

      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'id', n.id,
              'centerId', n.center_id,
              'category', n.category,
              'item', n.item,
              'status', n.status,
              'notes', n.notes,
              'createdAt', n.created_at,
              'updatedAt', n.updated_at
            )
            ORDER BY
              CASE n.status
                WHEN 'urgent' THEN 1
                WHEN 'low' THEN 2
                WHEN 'enough' THEN 3
                WHEN 'not_needed' THEN 4
                ELSE 5
              END,
              n.updated_at DESC
          )

          FROM collection_center_needs n

          WHERE n.center_id = c.id
        ),

        '[]'::json
      ) AS needs

    FROM collection_centers c

    ORDER BY

      CASE c.status
        WHEN 'open' THEN 1
        WHEN 'unconfirmed' THEN 2
        WHEN 'closed' THEN 3
        ELSE 4
      END,

      c.verified DESC,

      c.updated_at DESC;
  `);

  return NextResponse.json({
    items: rows.map(rowToCollectionCenter),
  });
}


// ======================================================
// POST /api/collection-centers
//
// Crea un nuevo centro de acopio.
// Los centros creados públicamente quedan:
//
// status = unconfirmed
// verified = false
//
// La verificación se hará posteriormente desde
// administración.
// ======================================================

export async function POST(
  req: NextRequest
) {
  let body: Record<string, unknown>;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        error: "JSON inválido",
      },
      {
        status: 400,
      }
    );
  }


  // ====================================================
  // CAMPOS OBLIGATORIOS
  // ====================================================

  const name = String(
    body.name ?? ""
  ).trim();

  const department = String(
    body.department ?? ""
  ).trim();

  const municipality = String(
    body.municipality ?? ""
  ).trim();

  const address = String(
    body.address ?? ""
  ).trim();


  if (
    !name ||
    !department ||
    !municipality ||
    !address
  ) {
    return NextResponse.json(
      {
        error:
          "Nombre, departamento, municipio y dirección son obligatorios",
      },
      {
        status: 400,
      }
    );
  }


  // ====================================================
  // CAMPOS OPCIONALES
  // ====================================================

  const contactName =
    String(
      body.contactName ?? ""
    ).trim() || null;

  const contactPhone =
    String(
      body.contactPhone ?? ""
    ).trim() || null;

  const schedule =
    String(
      body.schedule ?? ""
    ).trim() || null;

  const notes =
    String(
      body.notes ?? ""
    ).trim() || null;


  // ====================================================
  // LATITUD
  // ====================================================

  let latitude: number | null = null;

  if (
    body.latitude !== undefined &&
    body.latitude !== null &&
    String(body.latitude).trim() !== ""
  ) {
    const value = Number(
      body.latitude
    );

    if (
      !Number.isFinite(value) ||
      value < -90 ||
      value > 90
    ) {
      return NextResponse.json(
        {
          error: "Latitud inválida",
        },
        {
          status: 400,
        }
      );
    }

    latitude = value;
  }


  // ====================================================
  // LONGITUD
  // ====================================================

  let longitude: number | null = null;

  if (
    body.longitude !== undefined &&
    body.longitude !== null &&
    String(body.longitude).trim() !== ""
  ) {
    const value = Number(
      body.longitude
    );

    if (
      !Number.isFinite(value) ||
      value < -180 ||
      value > 180
    ) {
      return NextResponse.json(
        {
          error: "Longitud inválida",
        },
        {
          status: 400,
        }
      );
    }

    longitude = value;
  }


  // ====================================================
  // INSERT
  // ====================================================

  const pool = await getPool();

  const { rows } = await pool.query(
    `
      INSERT INTO collection_centers (
        name,
        department,
        municipality,
        address,
        latitude,
        longitude,
        contact_name,
        contact_phone,
        schedule,
        status,
        verified,
        notes
      )

      VALUES (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        $7,
        $8,
        $9,
        'unconfirmed',
        FALSE,
        $10
      )

      RETURNING *;
    `,
    [
      name,
      department,
      municipality,
      address,
      latitude,
      longitude,
      contactName,
      contactPhone,
      schedule,
      notes,
    ]
  );


  const center = rowToCollectionCenter({
    ...rows[0],
    needs: [],
  });


  return NextResponse.json(
    center,
    {
      status: 201,
    }
  );
}