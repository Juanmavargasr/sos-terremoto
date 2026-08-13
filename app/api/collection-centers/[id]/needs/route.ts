import {
  NextRequest,
  NextResponse,
} from "next/server";

import { getPool } from "@/lib/db";

import {
  COLLECTION_CENTER_NEED_STATUSES,
  CollectionCenterNeedStatus,
  rowToCollectionCenterNeed,
} from "@/lib/collectionCenters";


export const dynamic = "force-dynamic";


type RouteContext = {
  params: {
    id: string;
  };
};


// ======================================================
// GET /api/collection-centers/[id]/needs
//
// Devuelve todas las necesidades de un centro.
// ======================================================

export async function GET(
  _req: NextRequest,
  { params }: RouteContext
) {
  const centerId = Number(params.id);


  if (
    !Number.isInteger(centerId) ||
    centerId <= 0
  ) {
    return NextResponse.json(
      {
        error: "ID de centro inválido",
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

  const centerResult = await pool.query(
    `
      SELECT id
      FROM collection_centers
      WHERE id = $1
      LIMIT 1;
    `,
    [
      centerId,
    ]
  );


  if (centerResult.rows.length === 0) {
    return NextResponse.json(
      {
        error: "Centro de acopio no encontrado",
      },
      {
        status: 404,
      }
    );
  }


  // ====================================================
  // CONSULTAR NECESIDADES
  // ====================================================

  const { rows } = await pool.query(
    `
      SELECT *
      FROM collection_center_needs

      WHERE center_id = $1

      ORDER BY
        CASE status
          WHEN 'urgent' THEN 1
          WHEN 'low' THEN 2
          WHEN 'enough' THEN 3
          WHEN 'not_needed' THEN 4
          ELSE 5
        END,

        updated_at DESC;
    `,
    [
      centerId,
    ]
  );


  return NextResponse.json({
    items: rows.map(
      rowToCollectionCenterNeed
    ),
  });
}


// ======================================================
// POST /api/collection-centers/[id]/needs
//
// Agrega una necesidad a un centro de acopio.
// ======================================================

export async function POST(
  req: NextRequest,
  { params }: RouteContext
) {
  const centerId = Number(params.id);


  if (
    !Number.isInteger(centerId) ||
    centerId <= 0
  ) {
    return NextResponse.json(
      {
        error: "ID de centro inválido",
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


  // ====================================================
  // DATOS
  // ====================================================

  const category = String(
    body.category ?? ""
  )
    .trim()
    .toLowerCase();


  const item = String(
    body.item ?? ""
  ).trim();


  const status = String(
    body.status ?? ""
  ) as CollectionCenterNeedStatus;


  const notes =
    String(
      body.notes ?? ""
    ).trim() || null;


  // ====================================================
  // VALIDACIONES
  // ====================================================

  if (!category) {
    return NextResponse.json(
      {
        error: "La categoría es obligatoria",
      },
      {
        status: 400,
      }
    );
  }


  if (!item) {
    return NextResponse.json(
      {
        error: "El producto o necesidad es obligatorio",
      },
      {
        status: 400,
      }
    );
  }


  if (
    !COLLECTION_CENTER_NEED_STATUSES.includes(
      status
    )
  ) {
    return NextResponse.json(
      {
        error:
          "Estado inválido. Usa: urgent, low, enough o not_needed",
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

  const centerResult = await pool.query(
    `
      SELECT id
      FROM collection_centers
      WHERE id = $1
      LIMIT 1;
    `,
    [
      centerId,
    ]
  );


  if (centerResult.rows.length === 0) {
    return NextResponse.json(
      {
        error: "Centro de acopio no encontrado",
      },
      {
        status: 404,
      }
    );
  }


  // ====================================================
  // EVITAR DUPLICADOS
  //
  // Ejemplo:
  // No queremos tener dos veces:
  // Agua potable / agua
  // ====================================================

  const duplicateResult = await pool.query(
    `
      SELECT id
      FROM collection_center_needs

      WHERE center_id = $1
        AND LOWER(category) = LOWER($2)
        AND LOWER(item) = LOWER($3)

      LIMIT 1;
    `,
    [
      centerId,
      category,
      item,
    ]
  );


  if (duplicateResult.rows.length > 0) {
    return NextResponse.json(
      {
        error:
          "Esta necesidad ya está registrada en el centro de acopio",
      },
      {
        status: 409,
      }
    );
  }


  // ====================================================
  // INSERTAR NECESIDAD
  // ====================================================

  const { rows } = await pool.query(
    `
      INSERT INTO collection_center_needs (
        center_id,
        category,
        item,
        status,
        notes
      )

      VALUES (
        $1,
        $2,
        $3,
        $4,
        $5
      )

      RETURNING *;
    `,
    [
      centerId,
      category,
      item,
      status,
      notes,
    ]
  );


  // Actualizamos también updated_at del centro.
  // Así podremos mostrar correctamente:
  // "Centro actualizado hace X minutos".
  await pool.query(
    `
      UPDATE collection_centers
      SET updated_at = now()
      WHERE id = $1;
    `,
    [
      centerId,
    ]
  );


  return NextResponse.json(
    rowToCollectionCenterNeed(
      rows[0]
    ),
    {
      status: 201,
    }
  );
}