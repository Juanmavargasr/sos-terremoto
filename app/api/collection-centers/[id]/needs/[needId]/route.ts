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
    needId: string;
  };
};


// ======================================================
// PATCH
// /api/collection-centers/[id]/needs/[needId]
//
// Actualiza parcialmente una necesidad.
// ======================================================

export async function PATCH(
  req: NextRequest,
  { params }: RouteContext
) {
  const centerId = Number(params.id);
  const needId = Number(params.needId);


  // ====================================================
  // VALIDAR IDS
  // ====================================================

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


  if (
    !Number.isInteger(needId) ||
    needId <= 0
  ) {
    return NextResponse.json(
      {
        error: "ID de necesidad inválido",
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
  // VALIDAR QUE LA NECESIDAD EXISTA
  // Y PERTENEZCA AL CENTRO
  // ====================================================

  const existingResult = await pool.query(
    `
      SELECT *
      FROM collection_center_needs

      WHERE id = $1
        AND center_id = $2

      LIMIT 1;
    `,
    [
      needId,
      centerId,
    ]
  );


  if (existingResult.rows.length === 0) {
    return NextResponse.json(
      {
        error:
          "Necesidad no encontrada para este centro de acopio",
      },
      {
        status: 404,
      }
    );
  }


  const current = existingResult.rows[0];


  // ====================================================
  // CATEGORY
  // ====================================================

  const category =
    body.category !== undefined
      ? String(body.category)
          .trim()
          .toLowerCase()
      : current.category;


  if (!category) {
    return NextResponse.json(
      {
        error:
          "La categoría no puede quedar vacía",
      },
      {
        status: 400,
      }
    );
  }


  // ====================================================
  // ITEM
  // ====================================================

  const item =
    body.item !== undefined
      ? String(body.item).trim()
      : current.item;


  if (!item) {
    return NextResponse.json(
      {
        error:
          "El producto o necesidad no puede quedar vacío",
      },
      {
        status: 400,
      }
    );
  }


  // ====================================================
  // STATUS
  // ====================================================

  let status: CollectionCenterNeedStatus =
    current.status;


  if (body.status !== undefined) {
    const requestedStatus =
      String(
        body.status
      ) as CollectionCenterNeedStatus;


    if (
      !COLLECTION_CENTER_NEED_STATUSES.includes(
        requestedStatus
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


    status = requestedStatus;
  }


  // ====================================================
  // NOTES
  // ====================================================

  const notes =
    body.notes !== undefined
      ? String(
          body.notes ?? ""
        ).trim() || null
      : current.notes;


  // ====================================================
  // EVITAR DUPLICADOS
  //
  // No permitir que al editar terminemos con:
  //
  // Agua potable
  // Agua potable
  //
  // dentro del mismo centro.
  // ====================================================

  const duplicateResult = await pool.query(
    `
      SELECT id
      FROM collection_center_needs

      WHERE center_id = $1
        AND id <> $2
        AND LOWER(category) = LOWER($3)
        AND LOWER(item) = LOWER($4)

      LIMIT 1;
    `,
    [
      centerId,
      needId,
      category,
      item,
    ]
  );


  if (duplicateResult.rows.length > 0) {
    return NextResponse.json(
      {
        error:
          "Ya existe una necesidad con esta categoría y producto",
      },
      {
        status: 409,
      }
    );
  }


  // ====================================================
  // UPDATE
  // ====================================================

  const { rows } = await pool.query(
    `
      UPDATE collection_center_needs

      SET
        category = $1,
        item = $2,
        status = $3,
        notes = $4,
        updated_at = now()

      WHERE id = $5
        AND center_id = $6

      RETURNING *;
    `,
    [
      category,
      item,
      status,
      notes,
      needId,
      centerId,
    ]
  );


  // También actualizamos el centro para reflejar:
  //
  // "Actualizado hace X minutos"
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
    )
  );
}


// ======================================================
// DELETE
// /api/collection-centers/[id]/needs/[needId]
//
// Elimina una necesidad del centro.
// ======================================================

export async function DELETE(
  _req: NextRequest,
  { params }: RouteContext
) {
  const centerId = Number(params.id);
  const needId = Number(params.needId);


  // ====================================================
  // VALIDAR IDS
  // ====================================================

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


  if (
    !Number.isInteger(needId) ||
    needId <= 0
  ) {
    return NextResponse.json(
      {
        error: "ID de necesidad inválido",
      },
      {
        status: 400,
      }
    );
  }


  const pool = await getPool();


  // ====================================================
  // DELETE
  // ====================================================

  const result = await pool.query(
    `
      DELETE FROM collection_center_needs

      WHERE id = $1
        AND center_id = $2

      RETURNING id;
    `,
    [
      needId,
      centerId,
    ]
  );


  if (result.rows.length === 0) {
    return NextResponse.json(
      {
        error:
          "Necesidad no encontrada para este centro de acopio",
      },
      {
        status: 404,
      }
    );
  }


  // Actualizar fecha del centro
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


  return NextResponse.json({
    success: true,
    deletedId: needId,
  });
}