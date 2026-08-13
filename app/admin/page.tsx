import { getPool } from "@/lib/db";
import { rowToRequest, TYPE_LABELS, CITY_LABELS, HelpRequest } from "@/lib/types";
import { rowToPerson } from "@/lib/persons";
import { AutoRefresh, LocalTime, DeleteButton } from "./client";
import MapLink from "./components/MapLink";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<HelpRequest["status"], string> = {
  open: "Abierta",
  claimed: "En proceso",
  resolved: "Resuelta",
};

export default async function AdminPage() {
  const pool = await getPool();
  const { rows } = await pool.query(
    `SELECT r.*,
       COALESCE(
         (SELECT json_agg(json_build_object(
                   'id', a.id, 'name', a.name, 'phone', a.phone, 'createdAt', a.created_at
                 ) ORDER BY a.created_at)
          FROM applications a WHERE a.request_id = r.id),
         '[]'::json
       ) AS applicants
     FROM requests r ORDER BY r.created_at DESC`
  );
  const requests = rows.map(rowToRequest);

  const { rows: personRows } = await pool.query(
    `SELECT p.id, p.name, p.age, p.description, p.last_seen_location,
       p.last_seen_at, p.reporter_name, p.reporter_phone, p.status,
       p.found_note, p.found_at, p.created_at, p.updated_at,
       (p.photo IS NOT NULL) AS has_photo,
       COALESCE(
         (SELECT json_agg(json_build_object(
                   'id', t.id, 'name', t.name, 'phone', t.phone,
                   'info', t.info, 'createdAt', t.created_at
                 ) ORDER BY t.created_at DESC)
          FROM person_tips t WHERE t.person_id = p.id),
         '[]'::json
       ) AS tips
     FROM missing_persons p
     ORDER BY CASE p.status WHEN 'missing' THEN 0 ELSE 1 END, p.created_at DESC`
  );
  const persons = personRows.map(rowToPerson);

  const total = requests.length;
  const open = requests.filter((r) => r.status === "open").length;
  const claimed = requests.filter((r) => r.status === "claimed").length;
  const resolved = requests.filter((r) => r.status === "resolved").length;

  return (
    <div className="container">
      <AutoRefresh seconds={15} />

      <header className="top">
        <div className="logo">📋</div>
        <div>
          <h1>Panel de gestión</h1>
          <p>Tracking de todas las solicitudes · se actualiza solo</p>
        </div>
      </header>

      <div className="admin-summary">
        <div className="stat">
          <span className="stat-num">{total}</span>
          <span className="stat-label">Total</span>
        </div>
        <div className="stat">
          <span className="stat-num" style={{ color: "var(--red)" }}>
            {open}
          </span>
          <span className="stat-label">Abiertas</span>
        </div>
        <div className="stat">
          <span className="stat-num" style={{ color: "var(--amber)" }}>
            {claimed}
          </span>
          <span className="stat-label">En proceso</span>
        </div>
        <div className="stat">
          <span className="stat-num" style={{ color: "var(--green)" }}>
            {resolved}
          </span>
          <span className="stat-label">Resueltas</span>
        </div>
      </div>

      <p style={{ margin: "4px", fontSize: 13 }}>
        <a href="/" style={{ color: "var(--blue)" }}>
          ← Volver al tablero público
        </a>
      </p>

      {total === 0 ? (
        <div className="empty">Todavía no hay solicitudes.</div>
      ) : (
        <div className="list">
          {requests.map((r) => (
            <div key={r.id} className={`request ${r.status}`}>
              <div className="request-head">
                <span className={`badge ${r.status}`}>{STATUS_LABEL[r.status]}</span>
                <span className={`badge kind-${r.kind}`}>
                  {r.kind === "offer" ? "Oferta" : "Necesidad"}
                </span>
                <span className="badge">{TYPE_LABELS[r.type]}</span>
                <span className="time">#{r.id}</span>
              </div>

              <p className="desc">{r.description}</p>
              <p className="meta">
                📍 {CITY_LABELS[r.city]} · <strong>{r.location}</strong>
              </p>
              <div style={{ marginTop: 8 }}>
                <MapLink value={r.location} size={140} />
              </div>
              <p className="meta">
                👤 Pidió: <strong>{r.contactName}</strong> · {r.contactPhone}
              </p>

              <div className="track">
                <div className="track-row">
                  <span className="track-label">Publicada</span>
                  <span className="track-val">
                    <LocalTime iso={r.createdAt} />
                  </span>
                </div>
                <div className="track-row">
                  <span className="track-label">Tomada por</span>
                  <span className="track-val">
                    {r.helperName ? (
                      <>
                        <strong>{r.helperName}</strong>
                        {r.helperPhone ? ` · ${r.helperPhone}` : ""} —{" "}
                        <LocalTime iso={r.claimedAt} />
                      </>
                    ) : (
                      "— (nadie la tomó)"
                    )}
                  </span>
                </div>
                <div className="track-row">
                  <span className="track-label">Resuelta por</span>
                  <span className="track-val">
                    {r.resolvedBy ? (
                      <>
                        <strong style={{ color: "var(--green)" }}>
                          {r.resolvedBy}
                        </strong>
                        {r.resolvedPhone ? ` · ${r.resolvedPhone}` : ""} —{" "}
                        <LocalTime iso={r.resolvedAt} />
                      </>
                    ) : (
                      "— (sin resolver)"
                    )}
                  </span>
                </div>
                {r.type === "voluntarios" && r.volunteersNeeded != null && (
                  <div className="track-row">
                    <span className="track-label">Voluntarios</span>
                    <span className="track-val">
                      <strong>{r.applicants.length}</strong> / {r.volunteersNeeded} conseguidos
                      {r.applicants.length > 0 && (
                        <>
                          {" — "}
                          {r.applicants
                            .map((a) => `${a.name} (${a.phone})`)
                            .join(", ")}
                        </>
                      )}
                    </span>
                  </div>
                )}
              </div>

              <div className="admin-actions">
                <DeleteButton id={r.id} />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="section-title" style={{ marginTop: 32 }}>
        Personas desaparecidas ({persons.length})
      </div>

      {persons.length === 0 ? (
        <div className="empty">Sin reportes.</div>
      ) : (
        <div className="list">
          {persons.map((p) => (
            <div key={p.id} className="request">
              <div className="request-head">
                <span className={`badge ${p.status === "found" ? "resolved" : ""}`}>
                  {p.status === "found" ? "✓ Encontrada" : "Buscando"}
                </span>
                <span className="time">#{p.id}</span>
              </div>
              <p className="desc">
                {p.name}
                {p.age != null ? `, ${p.age} años` : ""}
              </p>
              <p className="meta">{p.description}</p>
              <p className="meta">
                📍 <strong>{p.lastSeenLocation}</strong>
                {p.lastSeenAt ? ` · ${p.lastSeenAt}` : ""}
              </p>
              <div style={{ marginTop: 8 }}>
                <MapLink value={p.lastSeenLocation} size={140} />
              </div>
              <p className="meta">
                👤 Reporta: {p.reporterName} · {p.reporterPhone}
              </p>
              {p.tips.length > 0 && (
                <p className="meta">
                  💡 {p.tips.length} dato(s):{" "}
                  {p.tips.map((t) => `${t.name} (${t.phone}): ${t.info}`).join(" | ")}
                </p>
              )}
              <div className="admin-actions">
                <DeleteButton id={p.id} resource="persons" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
