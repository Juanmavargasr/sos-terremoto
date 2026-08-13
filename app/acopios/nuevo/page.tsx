"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import type { CollectionCenterNeedStatus } from "@/lib/collectionCenters";

type NewNeed = {
  category: string;
  item: string;
  status: CollectionCenterNeedStatus;
  notes: string;
};

const NEED_STATUS_LABELS: Record<CollectionCenterNeedStatus, string> = {
  urgent: "Urgente",
  low: "Bajo stock",
  enough: "Suficiente",
  not_needed: "No se necesita",
};

const EMPTY_NEED: NewNeed = {
  category: "",
  item: "",
  status: "urgent",
  notes: "",
};

export default function NuevoCentroAcopioPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [municipality, setMunicipality] = useState("");
  const [address, setAddress] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [schedule, setSchedule] = useState("");
  const [notes, setNotes] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  const [needs, setNeeds] = useState<NewNeed[]>([]);
  const [newNeed, setNewNeed] = useState<NewNeed>(EMPTY_NEED);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  function addNeed() {
    if (!newNeed.category.trim() || !newNeed.item.trim()) {
      setError("Para agregar una necesidad debes indicar categoría y elemento.");
      return;
    }

    const duplicate = needs.some(
      (need) =>
        need.category.trim().toLowerCase() === newNeed.category.trim().toLowerCase() &&
        need.item.trim().toLowerCase() === newNeed.item.trim().toLowerCase()
    );

    if (duplicate) {
      setError("Esta necesidad ya fue agregada.");
      return;
    }

    setNeeds([
      ...needs,
      {
        category: newNeed.category.trim(),
        item: newNeed.item.trim(),
        status: newNeed.status,
        notes: newNeed.notes.trim(),
      },
    ]);

    setNewNeed(EMPTY_NEED);
    setError("");
  }

  function removeNeed(index: number) {
    setNeeds((current) => current.filter((_, i) => i !== index));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess(false);

    if (!name.trim() || !department.trim() || !municipality.trim() || !address.trim()) {
      setError("Nombre, departamento, municipio y dirección son obligatorios.");
      return;
    }

    try {
      setLoading(true);

      // 1. Crear el centro.
      const response = await fetch("/api/collection-centers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          department,
          municipality,
          address,
          contactName: contactName || null,
          contactPhone: contactPhone || null,
          schedule: schedule || null,
          notes: notes || null,
          latitude: latitude || null,
          longitude: longitude || null,
        }),
      });

      const center = await response.json();

      if (!response.ok) {
        throw new Error(center.error || "No fue posible registrar el centro de acopio.");
      }

      // 2. Registrar las necesidades del centro.
      for (const need of needs) {
        const needResponse = await fetch(
          `/api/collection-centers/${center.id}/needs`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(need),
          }
        );

        if (!needResponse.ok) {
          const data = await needResponse.json().catch(() => ({}));

          throw new Error(
            data.error ||
              `El centro fue creado, pero ocurrió un error registrando "${need.item}".`
          );
        }
      }

      setSuccess(true);

      setTimeout(() => {
        router.push(`/acopios/${center.id}`);
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocurrió un error inesperado.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page">
      <div className="container">
        <Link href="/acopios" className="back">
          ← Volver a centros de acopio
        </Link>

        <section className="hero">
          <div className="hero-icon">📦</div>

          <div>
            <h1>Registrar centro de acopio</h1>
            <p>
              Ayuda a mantener actualizada la información de los puntos que
              están recibiendo donaciones.
            </p>
          </div>
        </section>

        <section className="warning">
          <span>⚠️</span>

          <div>
            <strong>La información quedará pendiente de verificación</strong>
            <p>
              Publica únicamente centros de acopio reales. La información podrá
              ser revisada posteriormente.
            </p>
          </div>
        </section>

        <form onSubmit={handleSubmit} className="form">
          {/* DATOS DEL CENTRO */}

          <section className="section">
            <h2>Información del centro</h2>

            <label>
              Nombre del centro *
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Coliseo Municipal"
                required
              />
            </label>

            <div className="grid">
              <label>
                Departamento *
                <input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Ej: Risaralda"
                  required
                />
              </label>

              <label>
                Municipio *
                <input
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                  placeholder="Ej: Pereira"
                  required
                />
              </label>
            </div>

            <label>
              Dirección *
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Dirección o referencia para llegar"
                required
              />
            </label>
          </section>

          {/* CONTACTO */}

          <section className="section">
            <h2>Contacto</h2>

            <div className="grid">
              <label>
                Nombre de contacto
                <input
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Persona encargada"
                />
              </label>

              <label>
                Teléfono / WhatsApp
                <input
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Ej: +57 310 123 4567"
                  inputMode="tel"
                />
              </label>
            </div>

            <label>
              Horario de atención
              <input
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                placeholder="Ej: 6:00 a. m. - 10:00 p. m."
              />
            </label>
          </section>

          {/* NECESIDADES */}

          <section className="section">
            <div className="section-title">
              <div>
                <h2>¿Qué necesita este centro?</h2>
                <p>
                  Agrega los elementos que actualmente se requieren en este
                  punto de acopio.
                </p>
              </div>

              <span>{needs.length} agregados</span>
            </div>

            <div className="need-form">
              <div className="grid">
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

              <div className="grid">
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

              <button type="button" className="add-need" onClick={addNeed}>
                + Agregar necesidad
              </button>
            </div>

            {needs.length === 0 ? (
              <div className="empty-needs">
                Todavía no has agregado necesidades.
              </div>
            ) : (
              <div className="needs-list">
                {needs.map((need, index) => (
                  <div key={`${need.category}-${need.item}`} className="need-row">
                    <div>
                      <strong>{need.item}</strong>
                      <span>{need.category}</span>

                      {need.notes && <p>{need.notes}</p>}
                    </div>

                    <div className="need-actions">
                      <span className={`need-status status-${need.status}`}>
                        {NEED_STATUS_LABELS[need.status]}
                      </span>

                      <button
                        type="button"
                        onClick={() => removeNeed(index)}
                        title="Eliminar necesidad"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* UBICACIÓN */}

          <section className="section">
            <h2>Ubicación para el mapa</h2>

            <p className="help">
              Estos campos son opcionales. Después podremos mejorar la selección
              de ubicación directamente desde el mapa.
            </p>

            <div className="grid">
              <label>
                Latitud
                <input
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="Ej: 4.8133"
                  inputMode="decimal"
                />
              </label>

              <label>
                Longitud
                <input
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="Ej: -75.6961"
                  inputMode="decimal"
                />
              </label>
            </div>
          </section>

          {/* INFORMACIÓN ADICIONAL */}

          <section className="section">
            <h2>Información adicional</h2>

            <label>
              Observaciones
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej: Reciben donaciones por la entrada principal..."
                rows={4}
              />
            </label>
          </section>

          {error && <div className="error">⚠️ {error}</div>}

          {success && (
            <div className="success">
              ✅ Centro de acopio y necesidades registrados correctamente.
            </div>
          )}

          <button type="submit" disabled={loading} className="submit">
            {loading ? "Registrando..." : "📦 Registrar centro de acopio"}
          </button>
        </form>
      </div>

      <style jsx>{`
        .page {
          min-height: 100vh;
          padding: 24px 16px 60px;
          background: #080d18;
          color: #f8fafc;
        }

        .container {
          width: 100%;
          max-width: 760px;
          margin: 0 auto;
        }

        .back {
          display: inline-block;
          margin-bottom: 22px;
          color: #94a3b8;
          text-decoration: none;
          font-size: 14px;
        }

        .hero {
          display: flex;
          gap: 16px;
          align-items: center;
          margin-bottom: 20px;
        }

        .hero-icon {
          display: flex;
          width: 56px;
          height: 56px;
          flex-shrink: 0;
          align-items: center;
          justify-content: center;
          border-radius: 16px;
          background: #172033;
          font-size: 28px;
        }

        .hero h1 {
          margin: 0 0 5px;
          font-size: 28px;
        }

        .hero p {
          margin: 0;
          color: #94a3b8;
          line-height: 1.5;
        }

        .warning {
          display: flex;
          gap: 12px;
          padding: 15px;
          margin-bottom: 18px;
          border: 1px solid #854d0e;
          border-radius: 13px;
          background: rgba(133, 77, 14, 0.14);
        }

        .warning p {
          margin: 5px 0 0;
          color: #cbd5e1;
          font-size: 13px;
          line-height: 1.5;
        }

        .form {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .section {
          padding: 18px;
          border: 1px solid #263244;
          border-radius: 15px;
          background: #101827;
        }

        .section > h2 {
          margin: 0 0 15px;
          font-size: 17px;
        }

        .section-title {
          display: flex;
          justify-content: space-between;
          gap: 15px;
          align-items: flex-start;
          margin-bottom: 15px;
        }

        .section-title h2 {
          margin: 0 0 4px;
          font-size: 17px;
        }

        .section-title p {
          margin: 0;
          color: #64748b;
          font-size: 12px;
        }

        .section-title span {
          flex-shrink: 0;
          color: #94a3b8;
          font-size: 12px;
        }

        label {
          display: block;
          margin-bottom: 13px;
          font-size: 13px;
          font-weight: 600;
        }

        label:last-child {
          margin-bottom: 0;
        }

        input,
        textarea,
        select {
          width: 100%;
          box-sizing: border-box;
          margin-top: 6px;
          padding: 12px 13px;
          border: 1px solid #334155;
          border-radius: 10px;
          outline: none;
          background: #0b1220;
          color: white;
          font: inherit;
        }

        input:focus,
        textarea:focus,
        select:focus {
          border-color: #64748b;
        }

        textarea {
          resize: vertical;
        }

        .grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .help {
          margin: -5px 0 15px;
          color: #64748b;
          font-size: 12px;
        }

        .need-form {
          padding: 14px;
          border-radius: 12px;
          background: #0c1422;
        }

        .add-need {
          width: 100%;
          padding: 10px;
          border: 1px solid #2563eb;
          border-radius: 9px;
          background: rgba(37, 99, 235, 0.12);
          color: #bfdbfe;
          cursor: pointer;
          font-weight: 700;
        }

        .empty-needs {
          padding: 16px;
          margin-top: 12px;
          border-radius: 10px;
          background: #0c1422;
          color: #64748b;
          text-align: center;
          font-size: 13px;
        }

        .needs-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-top: 12px;
        }

        .need-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          align-items: center;
          padding: 11px 12px;
          border: 1px solid #263244;
          border-radius: 10px;
          background: #0c1422;
        }

        .need-row strong {
          display: block;
          font-size: 14px;
        }

        .need-row > div > span {
          display: block;
          margin-top: 3px;
          color: #64748b;
          font-size: 11px;
          text-transform: capitalize;
        }

        .need-row p {
          margin: 4px 0 0;
          color: #94a3b8;
          font-size: 12px;
        }

        .need-actions {
          display: flex;
          gap: 8px;
          align-items: center;
        }

        .need-status {
          padding: 5px 8px;
          border-radius: 7px;
          font-size: 10px;
          font-weight: 800;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .status-urgent {
          background: rgba(239, 68, 68, 0.16);
          color: #fca5a5;
        }

        .status-low {
          background: rgba(245, 158, 11, 0.16);
          color: #fcd34d;
        }

        .status-enough {
          background: rgba(34, 197, 94, 0.16);
          color: #86efac;
        }

        .status-not_needed {
          background: rgba(148, 163, 184, 0.14);
          color: #cbd5e1;
        }

        .need-actions button {
          padding: 5px 8px;
          border: 0;
          border-radius: 6px;
          background: #7f1d1d;
          color: #fecaca;
          cursor: pointer;
        }

        .error {
          padding: 13px;
          border: 1px solid #991b1b;
          border-radius: 10px;
          background: rgba(127, 29, 29, 0.14);
          color: #fecaca;
        }

        .success {
          padding: 13px;
          border: 1px solid #166534;
          border-radius: 10px;
          background: rgba(22, 101, 52, 0.15);
          color: #bbf7d0;
        }

        .submit {
          padding: 14px;
          border: 0;
          border-radius: 12px;
          background: #2563eb;
          color: white;
          cursor: pointer;
          font-size: 15px;
          font-weight: 800;
        }

        .submit:disabled {
          cursor: wait;
          opacity: 0.65;
        }

        @media (max-width: 620px) {
          .grid {
            grid-template-columns: 1fr;
            gap: 0;
          }

          .hero h1 {
            font-size: 23px;
          }

          .need-row {
            flex-direction: column;
            align-items: flex-start;
          }

          .need-actions {
            width: 100%;
            justify-content: space-between;
          }
        }
      `}</style>
    </main>
  );
}