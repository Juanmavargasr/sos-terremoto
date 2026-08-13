import {
  NextRequest,
  NextResponse,
} from "next/server";

import { getPool } from "@/lib/db";

import {
  COLLECTION_CENTER_STATUSES,
  CollectionCenterStatus,
  rowToCollectionCenter,
} from "@/lib/collectionCenters";


export const dynamic = "force-dynamic";


type RouteContext = {
  params: {
    id: string;
  };
};


// ======================================================
// GET /api/collection-centers/[id]
//
// Devuelve un centro de acopio específico
// incluyendo todas sus necesidades.
// ======================================================

export async function GET(
  _req: NextRequest,
  { params }: RouteContext
) {
  const id = Number(params.id);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    return NextResponse.json(
      {
        error: "ID inválido",
      },
      {
        status: 400,
      }
    );
  }


  const pool = await getPool();


  const { rows } = await pool.query(
    `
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

      WHERE c.id = $1

      LIMIT 1;
    `,
    [
      id,
    ]
  );


  if (rows.length === 0) {
    return NextResponse.json(
      {
        error: "Centro de acopio no encontrado",
      },
      {
        status: 404,
      }
    );
  }


  return NextResponse.json(
    rowToCollectionCenter(
      rows[0]
    )
  );
}


// ======================================================
// PATCH /api/collection-centers/[id]
//
// Actualiza parcialmente un centro de acopio.
// Solo modifica los campos enviados.
// ======================================================

export async function PATCH(
  req: NextRequest,
  { params }: RouteContext
) {
  const id = Number(params.id);


  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    return NextResponse.json(
      {
        error: "ID inválido",
      },
      {
        status: 400,
      }
    );
  }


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


  const pool = await getPool();


  // ====================================================
  // VALIDAR QUE EL CENTRO EXISTA
  // ====================================================

  const existing = await pool.query(
    `
      SELECT *
      FROM collection_centers
      WHERE id = $1
      LIMIT 1;
    `,
    [
      id,
    ]
  );


  if (existing.rows.length === 0) {
    return NextResponse.json(
      {
        error: "Centro de acopio no encontrado",
      },
      {
        status: 404,
      }
    );
  }


  const current = existing.rows[0];


  // ====================================================
  // CAMPOS DE TEXTO
  // ====================================================

  const name =
    body.name !== undefined
      ? String(body.name).trim()
      : current.name;


  const department =
    body.department !== undefined
      ? String(body.department).trim()
      : current.department;


  const municipality =
    body.municipality !== undefined
      ? String(body.municipality).trim()
      : current.municipality;


  const address =
    body.address !== undefined
      ? String(body.address).trim()
      : current.address;


  if (
    !name ||
    !department ||
    !municipality ||
    !address
  ) {
    return NextResponse.json(
      {
        error:
          "Nombre, departamento, municipio y dirección no pueden quedar vacíos",
      },
      {
        status: 400,
      }
    );
  }


  const contactName =
    body.contactName !== undefined
      ? String(
          body.contactName ?? ""
        ).trim() || null
      : current.contact_name;


  const contactPhone =
    body.contactPhone !== undefined
      ? String(
          body.contactPhone ?? ""
        ).trim() || null
      : current.contact_phone;


  const schedule =
    body.schedule !== undefined
      ? String(
          body.schedule ?? ""
        ).trim() || null
      : current.schedule;


  const notes =
    body.notes !== undefined
      ? String(
          body.notes ?? ""
        ).trim() || null
      : current.notes;


  // ====================================================
  // LATITUD
  // ====================================================

  let latitude =
    current.latitude === null
      ? null
      : Number(current.latitude);


  if (body.latitude !== undefined) {
    if (
      body.latitude === null ||
      String(body.latitude).trim() === ""
    ) {
      latitude = null;
    } else {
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
  }


  // ====================================================
  // LONGITUD
  // ====================================================

  let longitude =
    current.longitude === null
      ? null
      : Number(current.longitude);


  if (body.longitude !== undefined) {
    if (
      body.longitude === null ||
      String(body.longitude).trim() === ""
    ) {
      longitude = null;
    } else {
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
  }


  // ====================================================
  // ESTADO
  // ====================================================

  let status: CollectionCenterStatus =
    current.status;


  if (body.status !== undefined) {
    const requestedStatus =
      String(body.status) as CollectionCenterStatus;


    if (
      !COLLECTION_CENTER_STATUSES.includes(
        requestedStatus
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Estado inválido. Usa: open, closed o unconfirmed",
        },
        {
          status: 400,
        }
      );
    }


    status = requestedStatus;
  }


  // ====================================================
  // UPDATE
  // ====================================================

  const { rows } = await pool.query(
    `
      UPDATE collection_centers

      SET
        name = $1,
        department = $2,
        municipality = $3,
        address = $4,
        latitude = $5,
        longitude = $6,
        contact_name = $7,
        contact_phone = $8,
        schedule = $9,
        status = $10,
        notes = $11,
        updated_at = now()

      WHERE id = $12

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
      status,
      notes,
      id,
    ]
  );


  return NextResponse.json(
    rowToCollectionCenter({
      ...rows[0],
      needs: [],
    })
  );
}