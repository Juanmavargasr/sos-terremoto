"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import type {
  CollectionCenter,
  CollectionCenterNeedStatus,
  CollectionCenterStatus,
} from "@/lib/collectionCenters";

type StatusFilter = "all" | CollectionCenterStatus;

const CENTER_STATUS_LABELS: Record<CollectionCenterStatus, string> = {
  open: "Abierto",
  closed: "Cerrado",
  unconfirmed: "Sin confirmar",
};

const NEED_STATUS_LABELS: Record<CollectionCenterNeedStatus, string> = {
  urgent: "Urgente",
  low: "Bajo stock",
  enough: "Suficiente",
  not_needed: "No se necesita",
};

function getCenterStatusClass(status: CollectionCenterStatus) {
  switch (status) {
    case "open":
      return "status status-open";

    case "closed":
      return "status status-closed";

    default:
      return "status status-unconfirmed";
  }
}

function getNeedStatusClass(status: CollectionCenterNeedStatus) {
  switch (status) {
    case "urgent":
      return "need-status need-urgent";

    case "low":
      return "need-status need-low";

    case "enough":
      return "need-status need-enough";

    default:
      return "need-status need-not-needed";
  }
}

function getCategoryIcon(category: string) {
  const value = category.toLowerCase();

  if (value.includes("agua")) return "💧";

  if (
    value.includes("alimento") ||
    value.includes("comida")
  ) {
    return "🥫";
  }

  if (
    value.includes("medicamento") ||
    value.includes("salud")
  ) {
    return "💊";
  }

  if (
    value.includes("higiene") ||
    value.includes("aseo")
  ) {
    return "🧼";
  }

  if (value.includes("ropa")) return "👕";

  if (
    value.includes("bebé") ||
    value.includes("bebe")
  ) {
    return "👶";
  }

  return "📦";
}

function relativeTime(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Actualización sin confirmar";
  }

  const seconds = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 1000)
  );

  if (seconds < 60) {
    return "Actualizado hace menos de un minuto";
  }

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) {
    return `Actualizado hace ${minutes} ${
      minutes === 1 ? "minuto" : "minutos"
    }`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `Actualizado hace ${hours} ${
      hours === 1 ? "hora" : "horas"
    }`;
  }

  const days = Math.floor(hours / 24);

  return `Actualizado hace ${days} ${
    days === 1 ? "día" : "días"
  }`;
}

function normalizeWhatsappPhone(phone: string) {
  let cleaned = phone.replace(/\D/g, "");

  // Si es un número colombiano de 10 dígitos,
  // agregamos el indicativo internacional +57.
  if (cleaned.length === 10) {
    cleaned = `57${cleaned}`;
  }

  return cleaned;
}

export default function AcopiosPage() {
  const [centers, setCenters] = useState<CollectionCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("all");

  const [onlyVerified, setOnlyVerified] = useState(false);

  // =====================================================
  // CARGAR CENTROS DE ACOPIO
  // =====================================================

  const loadCenters = useCallback(async () => {
    try {
      const response = await fetch("/api/collection-centers", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(
          "No fue posible consultar los centros de acopio."
        );
      }

      const data = (await response.json()) as {
        items?: CollectionCenter[];
      };

      setCenters(
        Array.isArray(data.items)
          ? data.items
          : []
      );

      setError("");
    } catch (error) {
      console.error(error);

      setError(
        "No pudimos cargar los centros de acopio. Intenta nuevamente."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // =====================================================
  // CARGA INICIAL + ACTUALIZACIÓN AUTOMÁTICA
  // =====================================================

  useEffect(() => {
    loadCenters();

    const interval = window.setInterval(() => {
      loadCenters();
    }, 30000);

    return () => {
      window.clearInterval(interval);
    };
  }, [loadCenters]);

  // =====================================================
  // FILTRADO
  // =====================================================

  const filteredCenters = useMemo(() => {
    const term = search.trim().toLowerCase();

    return centers.filter((center) => {
      if (
        statusFilter !== "all" &&
        center.status !== statusFilter
      ) {
        return false;
      }

      if (
        onlyVerified &&
        !center.verified
      ) {
        return false;
      }

      if (!term) {
        return true;
      }

      const text = [
        center.name,
        center.department,
        center.municipality,
        center.address,
      ]
        .join(" ")
        .toLowerCase();

      return text.includes(term);
    });
  }, [
    centers,
    search,
    statusFilter,
    onlyVerified,
  ]);

  // =====================================================
  // ESTADÍSTICAS
  // =====================================================

  const openCenters = centers.filter(
    (center) => center.status === "open"
  ).length;

  const urgentNeeds = centers.reduce(
    (total, center) => {
      return (
        total +
        center.needs.filter(
          (need) => need.status === "urgent"
        ).length
      );
    },
    0
  );

  return (
    <main className="acopios-page">
      <div className="acopios-container">

        {/* ============================================= */}
        {/* NAVEGACIÓN                                    */}
        {/* ============================================= */}

        <div className="top-nav">
          <Link
            href="/"
            className="back-link"
          >
            ← Volver a SOS Terremoto
          </Link>
        </div>

        {/* ============================================= */}
        {/* ENCABEZADO                                    */}
        {/* ============================================= */}

        <section className="hero">
          <div className="hero-icon">
            📦
          </div>

          <div>
            <h1>
              Centros de acopio
            </h1>

            <p>
              Consulta dónde llevar tus donaciones y qué necesita
              actualmente cada centro.
            </p>
          </div>
        </section>

        {/* ============================================= */}
        {/* REGISTRAR NUEVO CENTRO                        */}
        {/* ============================================= */}

        <section className="create-section">
          <div className="create-info">
            <div className="create-icon">
              ➕
            </div>

            <div>
              <strong>
                ¿Conoces un nuevo centro de acopio?
              </strong>

              <p>
                Ayuda a mantener actualizada la información
                registrando nuevos puntos de recepción de donaciones.
              </p>
            </div>
          </div>

          <Link
            href="/acopios/nuevo"
            className="create-center-button"
          >
            + Registrar centro de acopio
          </Link>
        </section>

        {/* ============================================= */}
        {/* AVISO                                         */}
        {/* ============================================= */}

        <section className="notice">
          <div className="notice-icon">
            ⚠️
          </div>

          <div>
            <strong>
              Verifica la información antes de desplazarte
            </strong>

            <p>
              Las necesidades pueden cambiar rápidamente. Revisa
              la última actualización y confirma con el centro
              cuando sea posible.
            </p>
          </div>
        </section>

        {/* ============================================= */}
        {/* ESTADÍSTICAS                                  */}
        {/* ============================================= */}

        <section className="stats">
          <div className="stat-card">
            <span className="stat-number">
              {centers.length}
            </span>

            <span className="stat-label">
              Centros registrados
            </span>
          </div>

          <div className="stat-card">
            <span className="stat-number">
              {openCenters}
            </span>

            <span className="stat-label">
              Centros abiertos
            </span>
          </div>

          <div className="stat-card">
            <span className="stat-number">
              {urgentNeeds}
            </span>

            <span className="stat-label">
              Necesidades urgentes
            </span>
          </div>
        </section>

        {/* ============================================= */}
        {/* BUSCADOR                                      */}
        {/* ============================================= */}

        <section className="search-section">
          <label htmlFor="acopio-search">
            Buscar centro de acopio
          </label>

          <input
            id="acopio-search"
            type="search"
            placeholder="Busca por nombre, municipio, departamento o dirección"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
        </section>

        {/* ============================================= */}
        {/* FILTROS                                       */}
        {/* ============================================= */}

        <section className="filters">

          <button
            type="button"
            className={
              statusFilter === "all"
                ? "filter active"
                : "filter"
            }
            onClick={() =>
              setStatusFilter("all")
            }
          >
            Todos
          </button>

          <button
            type="button"
            className={
              statusFilter === "open"
                ? "filter active"
                : "filter"
            }
            onClick={() =>
              setStatusFilter("open")
            }
          >
            Abiertos
          </button>

          <button
            type="button"
            className={
              statusFilter === "unconfirmed"
                ? "filter active"
                : "filter"
            }
            onClick={() =>
              setStatusFilter("unconfirmed")
            }
          >
            Sin confirmar
          </button>

          <button
            type="button"
            className={
              statusFilter === "closed"
                ? "filter active"
                : "filter"
            }
            onClick={() =>
              setStatusFilter("closed")
            }
          >
            Cerrados
          </button>

          <button
            type="button"
            className={
              onlyVerified
                ? "filter active"
                : "filter"
            }
            onClick={() => {
              setOnlyVerified(
                (value) => !value
              );
            }}
          >
            ✓ Verificados
          </button>

        </section>

        {/* ============================================= */}
        {/* ACTUALIZACIÓN                                 */}
        {/* ============================================= */}

        <div className="refresh-row">

          <span className="live-dot" />

          <span>
            Información actualizada automáticamente cada 30 segundos
          </span>

          <button
            type="button"
            className="refresh-button"
            onClick={() => {
              setLoading(true);
              loadCenters();
            }}
          >
            Actualizar ahora
          </button>

        </div>

        {/* ============================================= */}
        {/* ERROR                                         */}
        {/* ============================================= */}

        {error && (
          <section className="error-box">

            <strong>
              Ocurrió un problema
            </strong>

            <p>
              {error}
            </p>

            <button
              type="button"
              onClick={() => {
                setLoading(true);
                loadCenters();
              }}
            >
              Intentar nuevamente
            </button>

          </section>
        )}

        {/* ============================================= */}
        {/* CARGANDO                                      */}
        {/* ============================================= */}

        {loading && (
          <section className="empty-state">

            <div className="loading-spinner" />

            <p>
              Consultando centros de acopio...
            </p>

          </section>
        )}

        {/* ============================================= */}
        {/* SIN RESULTADOS                                */}
        {/* ============================================= */}

        {!loading &&
          !error &&
          filteredCenters.length === 0 && (

            <section className="empty-state">

              <div className="empty-icon">
                📦
              </div>

              <h2>
                No encontramos centros de acopio
              </h2>

              <p>
                Intenta cambiar los filtros o realizar otra búsqueda.
              </p>

              <Link
                href="/acopios/nuevo"
                className="empty-create-button"
              >
                + Registrar un centro de acopio
              </Link>

            </section>
          )}

        {/* ============================================= */}
        {/* LISTADO                                       */}
        {/* ============================================= */}

        {!loading && (
          <section className="centers-list">

            {filteredCenters.map((center) => {

              const sortedNeeds = [
                ...center.needs,
              ].sort((a, b) => {

                const order: Record<
                  CollectionCenterNeedStatus,
                  number
                > = {
                  urgent: 1,
                  low: 2,
                  enough: 3,
                  not_needed: 4,
                };

                return (
                  order[a.status] -
                  order[b.status]
                );
              });

              return (
                <article
                  key={center.id}
                  className="center-card"
                >

                  {/* CABECERA DEL CENTRO */}

                  <div className="center-header">

                    <div>
                      <h2>
                        📦 {center.name}
                      </h2>

                      <p className="location">
                        📍 {center.municipality},{" "}
                        {center.department}
                      </p>
                    </div>

                    <span
                      className={getCenterStatusClass(
                        center.status
                      )}
                    >
                      {
                        CENTER_STATUS_LABELS[
                          center.status
                        ]
                      }
                    </span>

                  </div>

                  {/* VERIFICACIÓN */}

                  <div className="verification">

                    {center.verified ? (

                      <span className="verified">
                        ✓ Centro verificado
                      </span>

                    ) : (

                      <span className="unverified">
                        ⚠ Información pendiente de verificación
                      </span>

                    )}

                  </div>

                  {/* INFORMACIÓN */}

                  <div className="center-info">

                    <p>
                      <strong>
                        Dirección:
                      </strong>{" "}
                      {center.address}
                    </p>

                    {center.schedule && (
                      <p>
                        <strong>
                          Horario:
                        </strong>{" "}
                        {center.schedule}
                      </p>
                    )}

                    {center.contactPhone && (
                      <p>
                        <strong>
                          Contacto:
                        </strong>{" "}

                        {center.contactName
                          ? `${center.contactName} · `
                          : ""}

                        {center.contactPhone}
                      </p>
                    )}

                  </div>

                  {/* NECESIDADES */}

                  <div className="needs-section">

                    <h3>
                      ¿Qué necesita este centro?
                    </h3>

                    {sortedNeeds.length === 0 ? (

                      <p className="no-needs">
                        Todavía no hay necesidades reportadas.
                      </p>

                    ) : (

                      <div className="needs-list">

                        {sortedNeeds.map((need) => (

                          <div
                            key={need.id}
                            className="need-row"
                          >

                            <div className="need-name">

                              <span className="need-icon">
                                {getCategoryIcon(
                                  need.category
                                )}
                              </span>

                              <div>

                                <strong>
                                  {need.item}
                                </strong>

                                {need.notes && (
                                  <small>
                                    {need.notes}
                                  </small>
                                )}

                              </div>

                            </div>

                            <span
                              className={getNeedStatusClass(
                                need.status
                              )}
                            >
                              {
                                NEED_STATUS_LABELS[
                                  need.status
                                ]
                              }
                            </span>

                          </div>

                        ))}

                      </div>

                    )}

                  </div>

                  {/* NOTAS */}

                  {center.notes && (

                    <div className="center-notes">

                      <strong>
                        Información adicional
                      </strong>

                      <p>
                        {center.notes}
                      </p>

                    </div>

                  )}

                  {/* ÚLTIMA ACTUALIZACIÓN */}

                  <div className="updated">
                    🕐 {relativeTime(center.updatedAt)}
                  </div>

                  {/* ACCIONES */}

                  <div className="actions">

                    <Link
                      href={`/acopios/${center.id}`}
                      className="detail-button"
                    >
                      Ver información
                    </Link>

                    {center.contactPhone && (
                      <>

                        <a
                          href={`tel:${center.contactPhone}`}
                          className="secondary-button"
                        >
                          📞 Llamar
                        </a>

                        <a
                          href={`https://wa.me/${normalizeWhatsappPhone(
                            center.contactPhone
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="whatsapp-button"
                        >
                          WhatsApp
                        </a>

                      </>
                    )}

                    {center.latitude !== null &&
                      center.longitude !== null && (

                        <a
                          href={`https://www.google.com/maps?q=${center.latitude},${center.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="secondary-button"
                        >
                          📍 Cómo llegar
                        </a>

                      )}

                  </div>

                </article>
              );
            })}

          </section>
        )}

      </div>

      <style jsx>{`

        .acopios-page {
          min-height: 100vh;
          padding: 24px 16px 60px;
          background: #080d18;
          color: #f8fafc;
        }

        .acopios-container {
          width: 100%;
          max-width: 900px;
          margin: 0 auto;
        }

        /* NAVEGACIÓN */

        .top-nav {
          margin-bottom: 22px;
        }

        .back-link {
          color: #94a3b8;
          text-decoration: none;
          font-size: 14px;
        }

        .back-link:hover {
          color: white;
        }

        /* HERO */

        .hero {
          display: flex;
          gap: 16px;
          align-items: center;
          margin-bottom: 18px;
        }

        .hero-icon {
          display: flex;
          width: 55px;
          height: 55px;
          flex-shrink: 0;
          align-items: center;
          justify-content: center;
          border-radius: 16px;
          background: #172033;
          font-size: 28px;
        }

        .hero h1 {
          margin: 0 0 4px;
          font-size: 30px;
        }

        .hero p {
          margin: 0;
          color: #94a3b8;
          line-height: 1.5;
        }

        /* CREAR CENTRO */

        .create-section {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          padding: 16px;
          margin-bottom: 18px;
          border: 1px solid #1d4ed8;
          border-radius: 14px;
          background: rgba(37, 99, 235, 0.08);
        }

        .create-info {
          display: flex;
          gap: 12px;
          align-items: flex-start;
        }

        .create-icon {
          font-size: 22px;
        }

        .create-info strong {
          display: block;
          margin-bottom: 4px;
        }

        .create-info p {
          margin: 0;
          color: #94a3b8;
          font-size: 13px;
          line-height: 1.45;
        }

        .create-center-button {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 11px 15px;
          border-radius: 10px;
          background: #2563eb;
          color: white;
          text-decoration: none;
          font-size: 14px;
          font-weight: 800;
        }

        .create-center-button:hover {
          background: #1d4ed8;
        }

        /* AVISO */

        .notice {
          display: flex;
          gap: 12px;
          padding: 16px;
          margin-bottom: 18px;
          border: 1px solid #854d0e;
          border-radius: 14px;
          background: rgba(133, 77, 14, 0.14);
        }

        .notice-icon {
          font-size: 22px;
        }

        .notice p {
          margin: 5px 0 0;
          color: #cbd5e1;
          font-size: 14px;
          line-height: 1.5;
        }

        /* ESTADÍSTICAS */

        .stats {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          margin-bottom: 22px;
        }

        .stat-card {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 16px;
          border: 1px solid #263244;
          border-radius: 14px;
          background: #101827;
        }

        .stat-number {
          font-size: 28px;
          font-weight: 800;
        }

        .stat-label {
          color: #94a3b8;
          font-size: 13px;
        }

        /* BUSCADOR */

        .search-section {
          margin-bottom: 12px;
        }

        .search-section label {
          display: block;
          margin-bottom: 7px;
          font-size: 14px;
          font-weight: 600;
        }

        .search-section input {
          width: 100%;
          box-sizing: border-box;
          padding: 13px 14px;
          border: 1px solid #334155;
          border-radius: 12px;
          outline: none;
          background: #111827;
          color: white;
          font-size: 15px;
        }

        .search-section input:focus {
          border-color: #64748b;
        }

        /* FILTROS */

        .filters {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 12px;
        }

        .filter {
          padding: 8px 12px;
          border: 1px solid #334155;
          border-radius: 999px;
          background: #111827;
          color: #cbd5e1;
          cursor: pointer;
          font-size: 13px;
        }

        .filter.active {
          border-color: #2563eb;
          background: #1d4ed8;
          color: white;
        }

        /* ACTUALIZACIÓN */

        .refresh-row {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
          align-items: center;
          margin-bottom: 18px;
          color: #64748b;
          font-size: 12px;
        }

        .live-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #22c55e;
        }

        .refresh-button {
          margin-left: auto;
          border: 0;
          background: transparent;
          color: #93c5fd;
          cursor: pointer;
          font-size: 12px;
        }

        /* LISTADO */

        .centers-list {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .center-card {
          padding: 20px;
          border: 1px solid #263244;
          border-radius: 16px;
          background: #101827;
        }

        .center-header {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          align-items: flex-start;
        }

        .center-header h2 {
          margin: 0;
          font-size: 20px;
        }

        .location {
          margin: 5px 0 0;
          color: #94a3b8;
          font-size: 14px;
        }

        /* ESTADO CENTRO */

        .status {
          flex-shrink: 0;
          padding: 5px 10px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 700;
        }

        .status-open {
          border: 1px solid #166534;
          background: rgba(34, 197, 94, 0.12);
          color: #86efac;
        }

        .status-closed {
          border: 1px solid #991b1b;
          background: rgba(239, 68, 68, 0.12);
          color: #fca5a5;
        }

        .status-unconfirmed {
          border: 1px solid #854d0e;
          background: rgba(245, 158, 11, 0.12);
          color: #fde68a;
        }

        /* VERIFICACIÓN */

        .verification {
          margin-top: 12px;
          font-size: 13px;
        }

        .verified {
          color: #86efac;
        }

        .unverified {
          color: #fde68a;
        }

        /* INFORMACIÓN */

        .center-info {
          margin-top: 14px;
          color: #cbd5e1;
          font-size: 14px;
        }

        .center-info p {
          margin: 6px 0;
        }

        /* NECESIDADES */

        .needs-section {
          margin-top: 18px;
        }

        .needs-section h3 {
          margin: 0 0 10px;
          font-size: 15px;
        }

        .needs-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .need-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          align-items: center;
          padding: 11px 12px;
          border: 1px solid #263244;
          border-radius: 11px;
          background: #0c1422;
        }

        .need-name {
          display: flex;
          gap: 10px;
          align-items: flex-start;
        }

        .need-icon {
          font-size: 19px;
        }

        .need-name strong {
          display: block;
          font-size: 14px;
        }

        .need-name small {
          display: block;
          margin-top: 3px;
          color: #64748b;
          font-size: 12px;
        }

        .need-status {
          flex-shrink: 0;
          padding: 5px 8px;
          border-radius: 8px;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
        }

        .need-urgent {
          background: rgba(239, 68, 68, 0.16);
          color: #fca5a5;
        }

        .need-low {
          background: rgba(245, 158, 11, 0.16);
          color: #fcd34d;
        }

        .need-enough {
          background: rgba(34, 197, 94, 0.16);
          color: #86efac;
        }

        .need-not-needed {
          background: rgba(148, 163, 184, 0.14);
          color: #cbd5e1;
        }

        .no-needs {
          color: #64748b;
          font-size: 14px;
        }

        /* NOTAS */

        .center-notes {
          padding: 12px;
          margin-top: 14px;
          border-radius: 10px;
          background: #0c1422;
          color: #cbd5e1;
          font-size: 13px;
        }

        .center-notes p {
          margin: 4px 0 0;
        }

        /* ACTUALIZACIÓN */

        .updated {
          margin-top: 14px;
          color: #64748b;
          font-size: 12px;
        }

        /* ACCIONES */

        .actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 15px;
        }

        .actions a {
          padding: 9px 13px;
          border-radius: 9px;
          text-decoration: none;
          font-size: 13px;
          font-weight: 700;
        }

        .detail-button {
          background: #2563eb;
          color: white;
        }

        .secondary-button {
          border: 1px solid #334155;
          background: #172033;
          color: #e2e8f0;
        }

        .whatsapp-button {
          background: #15803d;
          color: white;
        }

        /* VACÍO */

        .empty-state {
          padding: 50px 20px;
          text-align: center;
          color: #94a3b8;
        }

        .empty-state h2 {
          margin-bottom: 5px;
          color: white;
        }

        .empty-icon {
          font-size: 42px;
        }

        .empty-create-button {
          display: inline-flex;
          margin-top: 15px;
          padding: 10px 14px;
          border-radius: 9px;
          background: #2563eb;
          color: white;
          text-decoration: none;
          font-size: 13px;
          font-weight: 700;
        }

        /* CARGA */

        .loading-spinner {
          width: 28px;
          height: 28px;
          margin: 0 auto 12px;
          border: 3px solid #334155;
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }

        /* ERROR */

        .error-box {
          padding: 16px;
          border: 1px solid #991b1b;
          border-radius: 12px;
          background: rgba(127, 29, 29, 0.14);
          color: #fecaca;
        }

        .error-box p {
          margin: 6px 0 10px;
        }

        .error-box button {
          padding: 8px 11px;
          border: 0;
          border-radius: 8px;
          cursor: pointer;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        /* RESPONSIVE */

        @media (max-width: 650px) {

          .acopios-page {
            padding: 18px 12px 50px;
          }

          .hero h1 {
            font-size: 24px;
          }

          .create-section {
            flex-direction: column;
            align-items: stretch;
          }

          .create-center-button {
            width: 100%;
            box-sizing: border-box;
          }

          .stats {
            grid-template-columns: 1fr;
          }

          .center-header {
            flex-direction: column;
          }

          .need-row {
            align-items: flex-start;
            flex-direction: column;
          }

          .need-status {
            margin-left: 29px;
          }

          .refresh-button {
            width: 100%;
            margin-left: 0;
            padding: 5px 0;
            text-align: left;
          }

        }

      `}</style>

    </main>
  );
}