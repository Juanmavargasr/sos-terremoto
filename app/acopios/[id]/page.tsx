"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";

import type {
  CollectionCenter,
  CollectionCenterNeed,
  CollectionCenterNeedStatus,
  CollectionCenterStatus,
} from "@/lib/collectionCenters";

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

type NeedForm = {
  category: string;
  item: string;
  status: CollectionCenterNeedStatus;
  notes: string;
};

const EMPTY_NEED: NeedForm = {
  category: "",
  item: "",
  status: "urgent",
  notes: "",
};

function getCenterStatusClass(status: CollectionCenterStatus) {
  if (status === "open") return "status status-open";
  if (status === "closed") return "status status-closed";
  return "status status-unconfirmed";
}

function getNeedStatusClass(status: CollectionCenterNeedStatus) {
  if (status === "urgent") return "need-status need-urgent";
  if (status === "low") return "need-status need-low";
  if (status === "enough") return "need-status need-enough";
  return "need-status need-not-needed";
}

function getCategoryIcon(category: string) {
  const value = category.toLowerCase();

  if (value.includes("agua")) return "💧";
  if (value.includes("alimento") || value.includes("comida")) return "🥫";
  if (value.includes("medicamento") || value.includes("salud")) return "💊";
  if (value.includes("higiene") || value.includes("aseo")) return "🧼";
  if (value.includes("ropa")) return "👕";
  if (value.includes("bebé") || value.includes("bebe")) return "👶";

  return "📦";
}

function normalizeWhatsappPhone(phone: string) {
  let digits = phone.replace(/\D/g, "");

  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 10) digits = `57${digits}`;

  return digits;
}

function relativeTime(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "Actualización sin confirmar";

  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (seconds < 60) return "Actualizado hace menos de un minuto";

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) {
    return `Actualizado hace ${minutes} ${minutes === 1 ? "minuto" : "minutos"}`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `Actualizado hace ${hours} ${hours === 1 ? "hora" : "horas"}`;
  }

  const days = Math.floor(hours / 24);

  return `Actualizado hace ${days} ${days === 1 ? "día" : "días"}`;
}

function formatDate(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "Fecha no disponible";

  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(date);
}

export default function CollectionCenterDetailPage() {
  const params = useParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [center, setCenter] = useState<CollectionCenter | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showEditor, setShowEditor] = useState(false);
  const [showNewNeed, setShowNewNeed] = useState(false);
  const [newNeed, setNewNeed] = useState<NeedForm>(EMPTY_NEED);

  const [editingNeedId, setEditingNeedId] = useState<number | null>(null);
  const [editingNeed, setEditingNeed] = useState<NeedForm>(EMPTY_NEED);

  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");

  const loadCenter = useCallback(async () => {
    if (!id) return;

    try {
      const response = await fetch(`/api/collection-centers/${id}`, {
        cache: "no-store",
      });

      if (response.status === 404) {
        setError("El centro de acopio no existe o ya no está disponible.");
        setCenter(null);
        return;
      }

      if (!response.ok) {
        throw new Error("No fue posible consultar el centro de acopio.");
      }

      const data = (await response.json()) as CollectionCenter;

      setCenter(data);
      setError("");
    } catch (err) {
      console.error(err);
      setError("No pudimos cargar la información del centro de acopio.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCenter();

    const interval = window.setInterval(loadCenter, 30000);
    return () => window.clearInterval(interval);
  }, [loadCenter]);

  function startEdit(need: CollectionCenterNeed) {
    setEditingNeedId(need.id);
    setEditingNeed({
      category: need.category,
      item: need.item,
      status: need.status,
      notes: need.notes ?? "",
    });

    setActionError("");
    setSuccess("");
  }

  function cancelEdit() {
    setEditingNeedId(null);
    setEditingNeed(EMPTY_NEED);
    setActionError("");
  }

  async function addNeed() {
    if (!id) return;

    if (!newNeed.category.trim() || !newNeed.item.trim()) {
      setActionError("Debes indicar una categoría y el elemento requerido.");
      return;
    }

    setSaving(true);
    setActionError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/collection-centers/${id}/needs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: newNeed.category,
          item: newNeed.item,
          status: newNeed.status,
          notes: newNeed.notes || null,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "No fue posible agregar la necesidad.");
      }

      setNewNeed(EMPTY_NEED);
      setShowNewNeed(false);
      setSuccess("Necesidad agregada correctamente.");

      await loadCenter();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "No fue posible agregar la necesidad."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateNeed(needId: number) {
    if (!id) return;

    if (!editingNeed.category.trim() || !editingNeed.item.trim()) {
      setActionError("Categoría y elemento son obligatorios.");
      return;
    }

    setSaving(true);
    setActionError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/collection-centers/${id}/needs/${needId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category: editingNeed.category,
            item: editingNeed.item,
            status: editingNeed.status,
            notes: editingNeed.notes || null,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "No fue posible actualizar la necesidad.");
      }

      setEditingNeedId(null);
      setEditingNeed(EMPTY_NEED);
      setSuccess("Necesidad actualizada correctamente.");

      await loadCenter();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "No fue posible actualizar la necesidad."
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeNeedStatus(
    need: CollectionCenterNeed,
    status: CollectionCenterNeedStatus
  ) {
    if (!id || need.status === status) return;

    setSaving(true);
    setActionError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/collection-centers/${id}/needs/${need.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "No fue posible cambiar el estado.");
      }

      setSuccess(`"${need.item}" fue actualizado a ${NEED_STATUS_LABELS[status]}.`);

      await loadCenter();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "No fue posible cambiar el estado."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteNeed(need: CollectionCenterNeed) {
    if (!id) return;

    const confirmed = window.confirm(
      `¿Seguro que deseas eliminar "${need.item}" de las necesidades del centro?`
    );

    if (!confirmed) return;

    setSaving(true);
    setActionError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/collection-centers/${id}/needs/${need.id}`,
        { method: "DELETE" }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "No fue posible eliminar la necesidad.");
      }

      if (editingNeedId === need.id) cancelEdit();

      setSuccess("Necesidad eliminada correctamente.");

      await loadCenter();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "No fue posible eliminar la necesidad."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="page">
        <div className="container">
          <Link href="/acopios" className="back-link">
            ← Volver a centros de acopio
          </Link>

          <div className="empty">
            <div className="spinner" />
            Consultando centro de acopio...
          </div>
        </div>

        <Styles />
      </main>
    );
  }

  if (error || !center) {
    return (
      <main className="page">
        <div className="container">
          <Link href="/acopios" className="back-link">
            ← Volver a centros de acopio
          </Link>

          <div className="error-box">
            <h1>Centro de acopio no disponible</h1>
            <p>{error}</p>

            <button
              type="button"
              onClick={() => {
                setLoading(true);
                loadCenter();
              }}
            >
              Intentar nuevamente
            </button>
          </div>
        </div>

        <Styles />
      </main>
    );
  }

  const sortedNeeds = [...center.needs].sort((a, b) => {
    const order: Record<CollectionCenterNeedStatus, number> = {
      urgent: 1,
      low: 2,
      enough: 3,
      not_needed: 4,
    };

    return order[a.status] - order[b.status];
  });

  const urgentNeeds = sortedNeeds.filter((need) => need.status === "urgent");

  const whatsappPhone = center.contactPhone
    ? normalizeWhatsappPhone(center.contactPhone)
    : "";

  return (
    <main className="page">
      <div className="container">
        <div className="top-nav">
          <Link href="/acopios" className="back-link">
            ← Volver a centros de acopio
          </Link>

          <Link href="/" className="home-link">
            🆘 Inicio
          </Link>
        </div>

        {/* ENCABEZADO */}

        <section className="header-card">
          <div className="header-main">
            <div className="icon">📦</div>

            <div>
              <div className="title-row">
                <h1>{center.name}</h1>

                <span className={getCenterStatusClass(center.status)}>
                  {CENTER_STATUS_LABELS[center.status]}
                </span>
              </div>

              <p className="location">
                📍 {center.municipality}, {center.department}
              </p>

              {center.verified ? (
                <p className="verified">✓ Centro verificado</p>
              ) : (
                <p className="unverified">
                  ⚠ Información pendiente de verificación
                </p>
              )}
            </div>
          </div>
        </section>

        {!center.verified && (
          <section className="warning">
            <span>⚠️</span>

            <div>
              <strong>Este centro todavía no ha sido verificado</strong>
              <p>
                Confirma la información con el contacto registrado antes de
                desplazarte o realizar una donación.
              </p>
            </div>
          </section>
        )}

        {urgentNeeds.length > 0 && (
          <section className="urgent-box">
            <div className="urgent-title">
              🔴 Este centro tiene {urgentNeeds.length}{" "}
              {urgentNeeds.length === 1
                ? "necesidad urgente"
                : "necesidades urgentes"}
            </div>

            <div className="urgent-items">
              {urgentNeeds.map((need) => (
                <span key={need.id}>{need.item}</span>
              ))}
            </div>
          </section>
        )}

        {/* INFORMACIÓN DEL CENTRO */}

        <section className="card">
          <h2>Información del centro</h2>

          <div className="info-grid">
            <div className="info-item">
              <span className="info-label">📍 Dirección</span>
              <strong>{center.address}</strong>
            </div>

            <div className="info-item">
              <span className="info-label">🏙️ Municipio</span>
              <strong>{center.municipality}</strong>
            </div>

            <div className="info-item">
              <span className="info-label">🗺️ Departamento</span>
              <strong>{center.department}</strong>
            </div>

            {center.schedule && (
              <div className="info-item">
                <span className="info-label">🕐 Horario</span>
                <strong>{center.schedule}</strong>
              </div>
            )}

            {center.contactName && (
              <div className="info-item">
                <span className="info-label">👤 Contacto</span>
                <strong>{center.contactName}</strong>
              </div>
            )}

            {center.contactPhone && (
              <div className="info-item">
                <span className="info-label">📱 Teléfono / WhatsApp</span>
                <strong>{center.contactPhone}</strong>
              </div>
            )}
          </div>

          {center.notes && (
            <div className="notes">
              <strong>Información adicional</strong>
              <p>{center.notes}</p>
            </div>
          )}
        </section>

        {/* CONTACTO */}

        <section className="actions-card">
          <h2>Contactar o llegar al centro</h2>

          <div className="actions">
            {center.contactPhone && (
              <>
                <a href={`tel:${center.contactPhone}`} className="button secondary">
                  📞 Llamar
                </a>

                <a
                  href={`https://wa.me/${whatsappPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button whatsapp"
                >
                  💬 WhatsApp
                </a>
              </>
            )}

            {center.latitude !== null && center.longitude !== null && (
              <a
                href={`https://www.google.com/maps?q=${center.latitude},${center.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="button map"
              >
                📍 Cómo llegar
              </a>
            )}
          </div>

          {center.latitude === null && center.longitude === null && (
            <p className="map-note">
              📍 Este centro todavía no tiene coordenadas registradas.
            </p>
          )}
        </section>

        {/* NECESIDADES */}

        <section className="card">
          <div className="section-heading">
            <div>
              <h2>¿Qué necesita este centro?</h2>
              <p>La información puede actualizarse a medida que llegan donaciones.</p>
            </div>

            <div className="editor-buttons">
              <span className="total-needs">
                {sortedNeeds.length}{" "}
                {sortedNeeds.length === 1 ? "elemento" : "elementos"}
              </span>

              <button
                type="button"
                className={showEditor ? "edit-main active" : "edit-main"}
                onClick={() => {
                  setShowEditor((current) => !current);
                  setEditingNeedId(null);
                  setShowNewNeed(false);
                  setActionError("");
                  setSuccess("");
                }}
              >
                {showEditor ? "Cerrar edición" : "✏️ Actualizar necesidades"}
              </button>
            </div>
          </div>

          {showEditor && (
            <div className="community-warning">
              <strong>✏️ Actualización de necesidades</strong>
              <p>
                Modifica esta información únicamente si conoces el estado actual
                del centro de acopio.
              </p>
            </div>
          )}

          {actionError && <div className="action-error">⚠️ {actionError}</div>}
          {success && <div className="action-success">✅ {success}</div>}

          {sortedNeeds.length === 0 ? (
            <div className="no-needs">
              <span>📦</span>

              <div>
                <strong>No hay necesidades reportadas</strong>
                <p>Agrega los elementos que este centro está necesitando.</p>
              </div>
            </div>
          ) : (
            <div className="needs-list">
              {sortedNeeds.map((need) =>
                editingNeedId === need.id ? (
                  <div key={need.id} className="need-edit">
                    <div className="form-grid">
                      <label>
                        Categoría
                        <select
                          value={editingNeed.category}
                          onChange={(e) =>
                            setEditingNeed({
                              ...editingNeed,
                              category: e.target.value,
                            })
                          }
                        >
                          <option value="agua">Agua</option>
                          <option value="alimentos">Alimentos</option>
                          <option value="higiene">Higiene y aseo</option>
                          <option value="ropa">Ropa</option>
                          <option value="salud">Salud / medicamentos</option>
                          <option value="bebes">Bebés</option>
                          <option value="otros">Otros</option>
                        </select>
                      </label>

                      <label>
                        Elemento
                        <input
                          value={editingNeed.item}
                          onChange={(e) =>
                            setEditingNeed({
                              ...editingNeed,
                              item: e.target.value,
                            })
                          }
                        />
                      </label>
                    </div>

                    <div className="form-grid">
                      <label>
                        Estado
                        <select
                          value={editingNeed.status}
                          onChange={(e) =>
                            setEditingNeed({
                              ...editingNeed,
                              status: e.target
                                .value as CollectionCenterNeedStatus,
                            })
                          }
                        >
                          <option value="urgent">Urgente</option>
                          <option value="low">Bajo stock</option>
                          <option value="enough">Suficiente</option>
                          <option value="not_needed">No se necesita</option>
                        </select>
                      </label>

                      <label>
                        Observación
                        <input
                          value={editingNeed.notes}
                          onChange={(e) =>
                            setEditingNeed({
                              ...editingNeed,
                              notes: e.target.value,
                            })
                          }
                          placeholder="Ej: Ya llegaron varias cajas"
                        />
                      </label>
                    </div>

                    <div className="edit-actions">
                      <button
                        type="button"
                        className="save-button"
                        onClick={() => updateNeed(need.id)}
                        disabled={saving}
                      >
                        {saving ? "Guardando..." : "Guardar cambios"}
                      </button>

                      <button
                        type="button"
                        className="cancel-button"
                        onClick={cancelEdit}
                        disabled={saving}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div key={need.id} className="need-card">
                    <div className="need-info">
                      <span className="need-icon">
                        {getCategoryIcon(need.category)}
                      </span>

                      <div>
                        <strong>{need.item}</strong>
                        <span className="category">{need.category}</span>

                        {need.notes && <p>{need.notes}</p>}
                      </div>
                    </div>

                    <div className="need-right">
                      {showEditor ? (
                        <select
                          className={`quick-status ${getNeedStatusClass(
                            need.status
                          )}`}
                          value={need.status}
                          disabled={saving}
                          onChange={(e) =>
                            changeNeedStatus(
                              need,
                              e.target.value as CollectionCenterNeedStatus
                            )
                          }
                        >
                          <option value="urgent">Urgente</option>
                          <option value="low">Bajo stock</option>
                          <option value="enough">Suficiente</option>
                          <option value="not_needed">No se necesita</option>
                        </select>
                      ) : (
                        <span className={getNeedStatusClass(need.status)}>
                          {NEED_STATUS_LABELS[need.status]}
                        </span>
                      )}

                      {showEditor && (
                        <div className="need-actions">
                          <button
                            type="button"
                            className="edit-button"
                            onClick={() => startEdit(need)}
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            className="delete-button"
                            onClick={() => deleteNeed(need)}
                            disabled={saving}
                          >
                            Eliminar
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {showEditor && (
            <div className="new-need-section">
              {!showNewNeed ? (
                <button
                  type="button"
                  className="new-need-button"
                  onClick={() => {
                    setShowNewNeed(true);
                    setNewNeed(EMPTY_NEED);
                    setEditingNeedId(null);
                    setActionError("");
                  }}
                >
                  + Agregar nueva necesidad
                </button>
              ) : (
                <div className="need-edit">
                  <h3>Agregar nueva necesidad</h3>

                  <div className="form-grid">
                    <label>
                      Categoría
                      <select
                        value={newNeed.category}
                        onChange={(e) =>
                          setNewNeed({ ...newNeed, category: e.target.value })
                        }
                      >
                        <option value="">Selecciona</option>
                        <option value="agua">Agua</option>
                        <option value="alimentos">Alimentos</option>
                        <option value="higiene">Higiene y aseo</option>
                        <option value="ropa">Ropa</option>
                        <option value="salud">Salud / medicamentos</option>
                        <option value="bebes">Bebés</option>
                        <option value="otros">Otros</option>
                      </select>
                    </label>

                    <label>
                      Elemento
                      <input
                        value={newNeed.item}
                        onChange={(e) =>
                          setNewNeed({ ...newNeed, item: e.target.value })
                        }
                        placeholder="Ej: Agua potable"
                      />
                    </label>
                  </div>

                  <div className="form-grid">
                    <label>
                      Estado
                      <select
                        value={newNeed.status}
                        onChange={(e) =>
                          setNewNeed({
                            ...newNeed,
                            status: e.target.value as CollectionCenterNeedStatus,
                          })
                        }
                      >
                        <option value="urgent">Urgente</option>
                        <option value="low">Bajo stock</option>
                        <option value="enough">Suficiente</option>
                        <option value="not_needed">No se necesita</option>
                      </select>
                    </label>

                    <label>
                      Observación
                      <input
                        value={newNeed.notes}
                        onChange={(e) =>
                          setNewNeed({ ...newNeed, notes: e.target.value })
                        }
                        placeholder="Ej: Se requieren botellas selladas"
                      />
                    </label>
                  </div>

                  <div className="edit-actions">
                    <button
                      type="button"
                      className="save-button"
                      onClick={addNeed}
                      disabled={saving}
                    >
                      {saving ? "Agregando..." : "Agregar necesidad"}
                    </button>

                    <button
                      type="button"
                      className="cancel-button"
                      onClick={() => {
                        setShowNewNeed(false);
                        setNewNeed(EMPTY_NEED);
                      }}
                      disabled={saving}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* ÚLTIMA ACTUALIZACIÓN */}

        <section className="updated-card">
          <div>
            <strong>🕐 {relativeTime(center.updatedAt)}</strong>
            <p>Última actualización: {formatDate(center.updatedAt)}</p>
          </div>

          <button type="button" onClick={loadCenter}>
            Actualizar ahora
          </button>
        </section>

        <section className="bottom-warning">
          <strong>Información importante</strong>
          <p>
            Las necesidades pueden cambiar rápidamente. Antes de desplazarte
            con una donación, verifica el estado actual de los elementos y
            contacta al centro cuando sea posible.
          </p>
        </section>
      </div>

      <Styles />
    </main>
  );
}

function Styles() {
  return (
    <style jsx global>{`
      .page {
        min-height: 100vh;
        padding: 24px 16px 60px;
        background: #080d18;
        color: #f8fafc;
      }

      .page .container {
        width: 100%;
        max-width: 900px;
        margin: 0 auto;
      }

      /* NAVEGACIÓN */

      .top-nav {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 20px;
      }

      .back-link,
      .home-link {
        color: #94a3b8;
        text-decoration: none;
        font-size: 14px;
      }

      .back-link:hover,
      .home-link:hover {
        color: white;
      }

      /* TARJETAS PRINCIPALES */

      .header-card,
      .card,
      .actions-card,
      .updated-card {
        padding: 20px;
        margin-bottom: 14px;
        border: 1px solid #263244;
        border-radius: 16px;
        background: #101827;
      }

      /* ENCABEZADO DEL CENTRO */

      .header-main {
        display: flex;
        gap: 15px;
        align-items: flex-start;
      }

      .icon {
        display: flex;
        width: 54px;
        height: 54px;
        flex-shrink: 0;
        align-items: center;
        justify-content: center;
        border-radius: 15px;
        background: #172033;
        font-size: 27px;
      }

      .title-row {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        align-items: center;
      }

      .title-row h1 {
        margin: 0;
        font-size: 27px;
      }

      .location {
        margin: 7px 0;
        color: #94a3b8;
      }

      /* ESTADO DEL CENTRO */

      .status {
        padding: 5px 10px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 800;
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

      .verified {
        margin: 4px 0 0;
        color: #86efac;
        font-size: 13px;
      }

      .unverified {
        margin: 4px 0 0;
        color: #fde68a;
        font-size: 13px;
      }

      /* AVISOS */

      .warning,
      .bottom-warning {
        padding: 15px;
        margin-bottom: 14px;
        border: 1px solid #854d0e;
        border-radius: 13px;
        background: rgba(133, 77, 14, 0.12);
      }

      .warning {
        display: flex;
        gap: 10px;
      }

      .warning p,
      .bottom-warning p {
        margin: 5px 0 0;
        color: #cbd5e1;
        font-size: 13px;
        line-height: 1.5;
      }

      /* NECESIDADES URGENTES */

      .urgent-box {
        padding: 15px;
        margin-bottom: 14px;
        border: 1px solid #991b1b;
        border-radius: 13px;
        background: rgba(127, 29, 29, 0.14);
      }

      .urgent-title {
        color: #fecaca;
        font-weight: 700;
      }

      .urgent-items {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
        margin-top: 10px;
      }

      .urgent-items span {
        padding: 6px 9px;
        border-radius: 8px;
        background: rgba(239, 68, 68, 0.16);
        color: #fca5a5;
        font-size: 12px;
        font-weight: 700;
      }

      /* INFORMACIÓN DEL CENTRO */

      .card h2,
      .actions-card h2 {
        margin: 0 0 15px;
        font-size: 18px;
      }

      .info-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }

      .info-item {
        display: flex;
        flex-direction: column;
        gap: 5px;
        min-width: 0;
        padding: 12px;
        border-radius: 10px;
        background: #0c1422;
      }

      .info-label {
        color: #64748b;
        font-size: 12px;
      }

      .info-item strong {
        color: #e2e8f0;
        font-size: 14px;
        overflow-wrap: anywhere;
      }

      .notes {
        padding: 12px;
        margin-top: 12px;
        border-radius: 10px;
        background: #0c1422;
        color: #cbd5e1;
        font-size: 13px;
      }

      .notes p {
        margin: 5px 0 0;
        line-height: 1.5;
        overflow-wrap: anywhere;
      }

      /* ACCIONES DE CONTACTO */

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      .button {
        padding: 10px 14px;
        border-radius: 9px;
        color: white;
        text-decoration: none;
        font-size: 13px;
        font-weight: 700;
      }

      .button.secondary {
        border: 1px solid #334155;
        background: #172033;
      }

      .button.whatsapp {
        background: #15803d;
      }

      .button.map {
        background: #2563eb;
      }

      .map-note {
        margin: 12px 0 0;
        color: #64748b;
        font-size: 12px;
      }

      /* ENCABEZADO DE NECESIDADES */

      .section-heading {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 14px;
      }

      .section-heading h2 {
        margin-bottom: 3px;
      }

      .section-heading p {
        margin: 0;
        color: #64748b;
        font-size: 12px;
      }

      .editor-buttons {
        display: flex;
        flex-direction: column;
        gap: 7px;
        align-items: flex-end;
        flex-shrink: 0;
      }

      .total-needs {
        color: #94a3b8;
        font-size: 12px;
      }

      .edit-main,
      .new-need-button {
        padding: 8px 11px;
        border: 1px solid #2563eb;
        border-radius: 8px;
        background: rgba(37, 99, 235, 0.12);
        color: #bfdbfe;
        cursor: pointer;
        font-weight: 700;
      }

      .edit-main.active {
        border-color: #475569;
        background: #172033;
        color: #cbd5e1;
      }

      /* AVISO DE EDICIÓN */

      .community-warning {
        padding: 12px;
        margin-bottom: 12px;
        border: 1px solid #854d0e;
        border-radius: 10px;
        background: rgba(133, 77, 14, 0.1);
      }

      .community-warning p {
        margin: 4px 0 0;
        color: #cbd5e1;
        font-size: 12px;
      }

      /* MENSAJES */

      .action-error,
      .action-success {
        padding: 10px 12px;
        margin-bottom: 12px;
        border-radius: 9px;
        font-size: 13px;
      }

      .action-error {
        border: 1px solid #991b1b;
        background: rgba(127, 29, 29, 0.14);
        color: #fecaca;
      }

      .action-success {
        border: 1px solid #166534;
        background: rgba(22, 101, 52, 0.14);
        color: #bbf7d0;
      }

      /* LISTA DE NECESIDADES */

      .needs-list {
        display: flex;
        flex-direction: column;
        gap: 9px;
      }

      /*
       * Grid evita que el select y los botones
       * se salgan del borde de la tarjeta.
       */
      .need-card {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 16px;
        align-items: center;
        min-width: 0;
        padding: 12px;
        border: 1px solid #263244;
        border-radius: 11px;
        background: #0c1422;
      }

      .need-info {
        display: flex;
        gap: 11px;
        align-items: flex-start;
        min-width: 0;
      }

      .need-info > div {
        min-width: 0;
      }

      .need-icon {
        flex-shrink: 0;
        font-size: 21px;
      }

      .need-info strong {
        display: block;
        font-size: 14px;
        overflow-wrap: anywhere;
      }

      .category {
        display: block;
        margin-top: 3px;
        color: #64748b;
        font-size: 11px;
        text-transform: capitalize;
      }

      .need-info p {
        margin: 5px 0 0;
        color: #94a3b8;
        font-size: 12px;
        overflow-wrap: anywhere;
      }

      /* LADO DERECHO: ESTADO + BOTONES */

      .need-right {
        display: grid;
        grid-template-columns: 180px auto;
        gap: 8px;
        align-items: center;
        justify-content: end;
        min-width: 0;
        max-width: 100%;
      }

      /* ESTADOS */

      .need-status {
        flex-shrink: 0;
        padding: 5px 8px;
        border: 0;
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

      /* SELECT RÁPIDO DE ESTADO */

      .quick-status {
        width: 180px !important;
        max-width: 180px;
        min-width: 0;
        box-sizing: border-box;
        padding: 7px 9px;
        border: 0;
        border-radius: 8px;
        outline: none;
        cursor: pointer;
        font-size: 11px;
        font-weight: 700;
      }

      .quick-status option {
        background: #111827;
        color: white;
      }

      /* EDITAR / ELIMINAR */

      .need-actions {
        display: flex;
        gap: 6px;
        flex-shrink: 0;
      }

      .edit-button,
      .delete-button {
        padding: 7px 9px;
        border: 0;
        border-radius: 7px;
        cursor: pointer;
        font-size: 11px;
        font-weight: 700;
        white-space: nowrap;
      }

      .edit-button {
        background: #1d4ed8;
        color: white;
      }

      .delete-button {
        background: #7f1d1d;
        color: #fecaca;
      }

      .edit-button:disabled,
      .delete-button:disabled,
      .quick-status:disabled {
        cursor: wait;
        opacity: 0.65;
      }

      /* FORMULARIO DE EDICIÓN */

      .need-edit {
        min-width: 0;
        padding: 14px;
        border: 1px solid #334155;
        border-radius: 11px;
        background: #0c1422;
      }

      .need-edit h3 {
        margin: 0 0 13px;
        font-size: 15px;
      }

      .form-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: 10px;
      }

      .need-edit label {
        display: block;
        min-width: 0;
        margin-bottom: 10px;
        color: #cbd5e1;
        font-size: 12px;
        font-weight: 600;
      }

      .need-edit input,
      .need-edit select {
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
        margin-top: 5px;
        padding: 10px 11px;
        border: 1px solid #334155;
        border-radius: 8px;
        outline: none;
        background: #111827;
        color: white;
      }

      .need-edit input:focus,
      .need-edit select:focus {
        border-color: #64748b;
      }

      .edit-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
      }

      .save-button,
      .cancel-button {
        padding: 8px 11px;
        border: 0;
        border-radius: 8px;
        cursor: pointer;
        font-weight: 700;
      }

      .save-button {
        background: #2563eb;
        color: white;
      }

      .cancel-button {
        background: #334155;
        color: #e2e8f0;
      }

      .save-button:disabled,
      .cancel-button:disabled {
        cursor: wait;
        opacity: 0.65;
      }

      /* AGREGAR NECESIDAD */

      .new-need-section {
        margin-top: 13px;
      }

      .new-need-button {
        width: 100%;
      }

      /* SIN NECESIDADES */

      .no-needs {
        display: flex;
        gap: 12px;
        align-items: flex-start;
        padding: 15px;
        border-radius: 10px;
        background: #0c1422;
      }

      .no-needs > span {
        flex-shrink: 0;
        font-size: 24px;
      }

      .no-needs p {
        margin: 4px 0 0;
        color: #64748b;
        font-size: 12px;
      }

      /* ÚLTIMA ACTUALIZACIÓN */

      .updated-card {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        align-items: center;
      }

      .updated-card strong {
        font-size: 13px;
      }

      .updated-card p {
        margin: 4px 0 0;
        color: #64748b;
        font-size: 11px;
      }

      .updated-card button {
        flex-shrink: 0;
        padding: 8px 11px;
        border: 1px solid #334155;
        border-radius: 8px;
        background: #172033;
        color: #e2e8f0;
        cursor: pointer;
      }

      /* CARGA */

      .empty {
        padding: 60px 20px;
        text-align: center;
        color: #94a3b8;
      }

      .spinner {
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
        padding: 25px;
        border: 1px solid #991b1b;
        border-radius: 14px;
        background: rgba(127, 29, 29, 0.14);
      }

      .error-box h1 {
        margin: 0 0 7px;
        font-size: 22px;
      }

      .error-box p {
        color: #fecaca;
      }

      .error-box button {
        padding: 9px 12px;
        border: 0;
        border-radius: 8px;
        cursor: pointer;
      }

      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }

      /* TABLET / MÓVIL */

      @media (max-width: 650px) {
        .page {
          padding: 18px 12px 50px;
        }

        .header-card,
        .card,
        .actions-card,
        .updated-card {
          padding: 16px;
        }

        .title-row,
        .section-heading {
          flex-direction: column;
          align-items: flex-start;
        }

        .title-row h1 {
          font-size: 23px;
        }

        .editor-buttons {
          width: 100%;
          align-items: stretch;
        }

        .edit-main {
          width: 100%;
        }

        .info-grid,
        .form-grid {
          grid-template-columns: 1fr;
        }

        /*
         * Cada necesidad pasa a dos filas:
         * información arriba, controles abajo.
         */
        .need-card {
          grid-template-columns: 1fr;
          gap: 12px;
        }

        .need-right {
          width: 100%;
          grid-template-columns: minmax(0, 1fr) auto;
          justify-content: stretch;
        }

        .quick-status {
          width: 100% !important;
          max-width: none;
          min-width: 0;
        }

        .updated-card {
          flex-direction: column;
          align-items: flex-start;
        }

        .updated-card button {
          width: 100%;
        }
      }

      /* CELULARES PEQUEÑOS */

      @media (max-width: 430px) {
        .page {
          padding-left: 10px;
          padding-right: 10px;
        }

        .header-main {
          gap: 10px;
        }

        .icon {
          width: 46px;
          height: 46px;
          font-size: 23px;
        }

        .title-row h1 {
          font-size: 21px;
        }

        /*
         * En teléfonos pequeños dejamos:
         * select arriba y botones abajo.
         */
        .need-right {
          grid-template-columns: 1fr;
        }

        .need-actions {
          width: 100%;
        }

        .edit-button,
        .delete-button {
          flex: 1;
        }

        .quick-status {
          width: 100% !important;
        }

        .actions {
          flex-direction: column;
        }

        .button {
          text-align: center;
        }

        .edit-actions {
          flex-direction: column;
        }

        .save-button,
        .cancel-button {
          width: 100%;
        }
      }
    `}</style>
  );
}