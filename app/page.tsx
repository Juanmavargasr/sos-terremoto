"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  HelpRequest,
  RequestType,
  RequestKind,
  REQUEST_TYPES,
  TYPE_LABELS,
} from "@/lib/types";

type Filter = "all" | RequestType;

// Convierte números colombianos de 10 dígitos al formato internacional de WhatsApp.
function whatsappNumberColombia(phone: string): string {
  let digits = phone.replace(/\D/g, "");

  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 10) digits = `57${digits}`;

  return digits;
}

// Textos según el tipo de publicación.
const KIND_COPY: Record<
  RequestKind,
  {
    subtitle: string;
    publishBtn: string;
    sectionTitle: string;
    formQuestion: string;
    descPlaceholder: string;
    submit: string;
    takeBtn: string;
    emptyTitle: string;
    emptyDone: string;
    claimedPrefix: string;
  }
> = {
  need: {
    subtitle: "Solicitudes de ayuda abiertas · atiende una y ayuda",
    publishBtn: "+ Publicar una solicitud",
    sectionTitle: "Solicitudes activas",
    formQuestion: "¿Qué se necesita?",
    descPlaceholder: "Ej: Se necesitan 20 botellas de agua y cobijas",
    submit: "Publicar solicitud",
    takeBtn: "🙋 Quiero ayudar",
    emptyTitle: "No hay solicitudes activas",
    emptyDone: "Todo atendido por ahora. 🙌",
    claimedPrefix: "Siendo atendida por",
  },
  offer: {
    subtitle: "Recursos disponibles · toma lo que necesites",
    publishBtn: "+ Publicar algo que tengo",
    sectionTitle: "Disponibilidades activas",
    formQuestion: "¿Qué ofreces?",
    descPlaceholder: "Ej: Tengo 200 botellas de agua para entregar",
    submit: "Publicar disponibilidad",
    takeBtn: "🙌 Lo necesito",
    emptyTitle: "No hay disponibilidades activas",
    emptyDone: "Por ahora nadie ha publicado recursos.",
    claimedPrefix: "Reservado por",
  },
};

export default function Home() {
  const [kind, setKind] = useState<RequestKind>("need");

  // `head` = publicaciones actuales + resueltas recientes.
  // `more` = publicaciones resueltas antiguas cargadas con scroll infinito.
  const [head, setHead] = useState<HelpRequest[]>([]);
  const [more, setMore] = useState<HelpRequest[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [reachedEnd, setReachedEnd] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [showForm, setShowForm] = useState(false);
  const [showIntro, setShowIntro] = useState(false);

  const copy = KIND_COPY[kind];

  // Mostrar la introducción una vez por dispositivo.
  useEffect(() => {
    try {
      if (!localStorage.getItem("sos_intro_seen")) setShowIntro(true);
    } catch {
      // Si localStorage no está disponible, simplemente no se muestra automáticamente.
    }
  }, []);

  const dismissIntro = useCallback(() => {
    setShowIntro(false);

    try {
      localStorage.setItem("sos_intro_seen", "1");
    } catch {
      // Ignorar.
    }
  }, []);

  // Cargar publicaciones.
  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/requests?kind=${kind}`, {
        cache: "no-store",
      });

      if (res.ok) {
        const data = await res.json();
        setHead(data.items);
        setHasMore(data.hasMore);
      }
    } catch {
      // Los errores transitorios se reintentan en la siguiente actualización.
    } finally {
      setLoaded(true);
    }
  }, [kind]);

  // Actualización automática cada 5 segundos.
  useEffect(() => {
    setLoaded(false);
    setMore([]);
    setReachedEnd(false);
    load();

    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  const canLoadMore = hasMore && !reachedEnd;

  // Unir publicaciones sin duplicar IDs.
  const requests = useMemo(() => {
    const seen = new Set<number>();
    const out: HelpRequest[] = [];

    for (const r of [...head, ...more]) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      out.push(r);
    }

    return out;
  }, [head, more]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || reachedEnd) return;

    setLoadingMore(true);

    try {
      const resolvedIds = requests
        .filter((r) => r.status === "resolved")
        .map((r) => r.id);

      if (resolvedIds.length === 0) return;

      const cursor = Math.min(...resolvedIds);

      const res = await fetch(
        `/api/requests?kind=${kind}&resolvedBefore=${cursor}`,
        { cache: "no-store" }
      );

      if (res.ok) {
        const data = await res.json();

        setMore((m) => [...m, ...data.items]);

        if (!data.hasMore) setReachedEnd(true);
      }
    } finally {
      setLoadingMore(false);
    }
  }, [kind, hasMore, reachedEnd, loadingMore, requests]);

  // Scroll infinito.
  const sentinelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = sentinelRef.current;

    if (!el || !canLoadMore) return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { rootMargin: "300px" }
    );

    obs.observe(el);
    return () => obs.disconnect();
  }, [canLoadMore, loadMore]);

  const filtered = useMemo(
    () =>
      filter === "all"
        ? requests
        : requests.filter((r) => r.type === filter),
    [requests, filter]
  );

  return (
    <div className="container">
      {/* ENCABEZADO */}

      <header className="top">
        <div className="logo">🆘</div>

        <div>
          <h1>SOS Terremoto</h1>
          <p>{copy.subtitle}</p>
        </div>

        <button className="how-btn" onClick={() => setShowIntro(true)}>
          ¿Cómo funciona?
        </button>
      </header>

      {showIntro && <IntroModal onClose={dismissIntro} />}

      {/* PERSONAS DESAPARECIDAS */}

      <a href="/personas" className="person-link">
        🔍 Personas desaparecidas — reportar o ayudar a buscar
      </a>

      {/* ACCESOS A CENTROS DE ACOPIO */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 10,
          marginBottom: 18,
        }}
      >
        <a
          href="/acopios"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: 14,
            borderRadius: 12,
            border: "1px solid #334155",
            background: "#101827",
            color: "#f8fafc",
            textDecoration: "none",
          }}
        >
          <span style={{ fontSize: 26 }}>📦</span>

          <div>
            <strong style={{ display: "block", marginBottom: 3 }}>
              Centros de acopio
            </strong>

            <span style={{ color: "#94a3b8", fontSize: 12, lineHeight: 1.4 }}>
              Consulta dónde donar y qué necesita cada centro.
            </span>
          </div>
        </a>

        <a
          href="/acopios/nuevo"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: 14,
            borderRadius: 12,
            border: "1px solid #1d4ed8",
            background: "rgba(37, 99, 235, 0.10)",
            color: "#f8fafc",
            textDecoration: "none",
          }}
        >
          <span style={{ fontSize: 26 }}>➕</span>

          <div>
            <strong style={{ display: "block", marginBottom: 3 }}>
              Registrar centro
            </strong>

            <span style={{ color: "#94a3b8", fontSize: 12, lineHeight: 1.4 }}>
              Informa un nuevo punto de recepción de donaciones.
            </span>
          </div>
        </a>
      </div>

      {/* NECESITO AYUDA / OFREZCO AYUDA */}

      <div className="kind-switch">
        <button
          className={`kind-btn ${kind === "need" ? "active" : ""}`}
          onClick={() => {
            setKind("need");
            setShowForm(false);
            setFilter("all");
          }}
        >
          🆘 Necesito ayuda
        </button>

        <button
          className={`kind-btn ${kind === "offer" ? "active offer" : ""}`}
          onClick={() => {
            setKind("offer");
            setShowForm(false);
            setFilter("all");
          }}
        >
          🤝 Ofrezco ayuda
        </button>
      </div>

      {/* PUBLICAR */}

      <button
        className="btn-primary toggle-form"
        onClick={() => setShowForm((s) => !s)}
      >
        {showForm ? "Cerrar" : copy.publishBtn}
      </button>

      {showForm && (
        <NewRequestForm
          kind={kind}
          copy={copy}
          onCreated={() => {
            setShowForm(false);
            load();
          }}
        />
      )}

      <div className="section-title">{copy.sectionTitle}</div>

      {/* FILTROS */}

      <div className="filters">
        <span
          className={`chip ${filter === "all" ? "active" : ""}`}
          onClick={() => setFilter("all")}
        >
          Todas
        </span>

        {REQUEST_TYPES.map((t) => (
          <span
            key={t}
            className={`chip ${filter === t ? "active" : ""}`}
            onClick={() => setFilter(t)}
          >
            {TYPE_LABELS[t]}
          </span>
        ))}

        <span className="live">
          <span className="dot" /> En vivo
        </span>
      </div>

      {/* LISTADO */}

      {!loaded ? (
        <div className="empty">Cargando…</div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          {copy.emptyTitle}
          {filter !== "all" ? " de este tipo" : ""}.
          <br />
          {copy.emptyDone}
        </div>
      ) : (
        <>
          <div className="list">
            {filtered.map((r) => (
              <RequestCard
                key={r.id}
                request={r}
                copy={copy}
                onChanged={load}
              />
            ))}
          </div>

          {canLoadMore && (
            <button
              ref={sentinelRef}
              className="btn-secondary load-more"
              onClick={loadMore}
              disabled={loadingMore}
            >
              {loadingMore ? "Cargando más…" : "Ver más completadas"}
            </button>
          )}
        </>
      )}
    </div>
  );
}

type Copy = (typeof KIND_COPY)[RequestKind];

// =====================================================
// MODAL ¿CÓMO FUNCIONA?
// =====================================================

function IntroModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal card"
        role="dialog"
        aria-modal="true"
        aria-label="Cómo funciona"
        onClick={(e) => e.stopPropagation()}
      >
        <h2>¿Cómo funciona?</h2>

        <div className="intro-item">
          <span className="intro-emoji">🆘</span>

          <p>
            <strong>¿Necesitas algo?</strong> Revisa primero en{" "}
            <strong>🤝 Ofrezco ayuda</strong> por si alguien ya lo está
            ofreciendo. Si no está disponible, publica tu solicitud en{" "}
            <strong>🆘 Necesito ayuda</strong>.
          </p>
        </div>

        <div className="intro-item">
          <span className="intro-emoji">🤝</span>

          <p>
            <strong>¿Tienes algo para ofrecer?</strong> Busca en{" "}
            <strong>🆘 Necesito ayuda</strong> si alguien lo está solicitando.
            Si no encuentras a nadie, publica tu ofrecimiento.
          </p>
        </div>

        <div className="intro-item">
          <span className="intro-emoji">📦</span>

          <p>
            <strong>¿Quieres hacer una donación?</strong> Consulta los{" "}
            <strong>Centros de acopio</strong> para saber dónde están recibiendo
            ayudas y qué necesita cada punto. Si conoces un centro que todavía
            no aparece, también puedes registrarlo.
          </p>
        </div>

        <div className="intro-item">
          <span className="intro-emoji">🏷️</span>

          <p>
            Puedes filtrar las publicaciones por categoría usando las opciones
            ubicadas encima de la lista.
          </p>
        </div>

        <button className="btn-primary" onClick={onClose}>
          Entendido
        </button>
      </div>
    </div>
  );
}

// =====================================================
// NUEVA SOLICITUD / OFERTA
// =====================================================

function NewRequestForm({
  kind,
  copy,
  onCreated,
}: {
  kind: RequestKind;
  copy: Copy;
  onCreated: () => void;
}) {
  const [type, setType] = useState<RequestType>("insumo");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [volunteersNeeded, setVolunteersNeeded] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const showVolunteersField = kind === "need" && type === "voluntarios";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          type,
          description,
          location,
          contactName,
          contactPhone,
          volunteersNeeded: showVolunteersField
            ? Number(volunteersNeeded)
            : undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo publicar");
      }

      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" onSubmit={submit} style={{ marginBottom: 8 }}>
      {error && <div className="error">{error}</div>}

      <div className="field">
        <label>{copy.formQuestion}</label>

        <div className="type-picker">
          {REQUEST_TYPES.map((t) => (
            <div
              key={t}
              className={`type-option ${type === t ? "active" : ""}`}
              onClick={() => setType(t)}
            >
              {TYPE_LABELS[t]}
            </div>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Descripción</label>

        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={copy.descPlaceholder}
          required
        />
      </div>

      <div className="field">
        <label>Ubicación / lugar</label>

        <input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Ej: Escuela San Martín, Barrio Centro"
          required
        />
      </div>

      {showVolunteersField && (
        <div className="field">
          <label>¿Cuántos voluntarios necesitas?</label>

          <input
            value={volunteersNeeded}
            onChange={(e) => setVolunteersNeeded(e.target.value)}
            placeholder="Ej: 10"
            inputMode="numeric"
            type="number"
            min={1}
          />
        </div>
      )}

      <div className="row">
        <div className="field">
          <label>Tu nombre</label>

          <input
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Nombre de contacto"
            required
          />
        </div>

        <div className="field">
          <label>WhatsApp</label>

          <input
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="Ej: +57 310 123 4567"
            inputMode="tel"
            required
          />
        </div>
      </div>

      <button className="btn-primary" type="submit" disabled={saving}>
        {saving ? "Publicando…" : copy.submit}
      </button>
    </form>
  );
}

// =====================================================
// TARJETA DE SOLICITUD / OFERTA
// =====================================================

function RequestCard({
  request: r,
  copy,
  onChanged,
}: {
  request: HelpRequest;
  copy: Copy;
  onChanged: () => void;
}) {
  const [claiming, setClaiming] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [helperName, setHelperName] = useState("");
  const [helperPhone, setHelperPhone] = useState("");
  const [resolvedByName, setResolvedByName] = useState("");
  const [resolvedByPhone, setResolvedByPhone] = useState("");
  const [applying, setApplying] = useState(false);
  const [applicantName, setApplicantName] = useState("");
  const [applicantPhone, setApplicantPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isVolunteer =
    r.type === "voluntarios" &&
    r.volunteersNeeded != null &&
    r.volunteersNeeded > 0;

  const got = r.applicants.length;
  const need = r.volunteersNeeded ?? 0;
  const pct = need > 0 ? Math.min(100, Math.round((got / need) * 100)) : 0;

  async function apply() {
    setBusy(true);
    setError(null);

    try {
      const res = await fetch(`/api/requests/${r.id}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: applicantName,
          phone: applicantPhone,
        }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "No se pudo registrar tu participación");
      }

      setApplying(false);
      setApplicantName("");
      setApplicantPhone("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);

    try {
      const res = await fetch(`/api/requests/${r.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo actualizar");
      }

      setClaiming(false);
      setResolving(false);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  const waLink = `https://wa.me/${whatsappNumberColombia(r.contactPhone)}`;

  return (
    <div className={`request ${r.status}`}>
      <div className="request-head">
        <span className="badge">{TYPE_LABELS[r.type]}</span>

        {r.status === "claimed" && (
          <span className="badge claimed">En proceso</span>
        )}

        {r.status === "resolved" && (
          <span className="badge resolved">✓ Completada</span>
        )}

        <span className="time">{timeAgo(r.createdAt)}</span>
      </div>

      <p className="desc">{r.description}</p>

      <p className="meta">
        📍 <strong>{r.location}</strong>
      </p>

      <p className="meta">
        👤 {r.contactName} · {r.contactPhone}
      </p>

      {/* VOLUNTARIOS */}

      {isVolunteer && (
        <div className="vol">
          <div className="vol-head">
            <span>
              👥 Voluntarios: <strong>{got}</strong> / {need} registrados
            </span>

            {got >= need && (
              <span className="vol-full">✓ Cupo completo</span>
            )}
          </div>

          <div className="vol-bar">
            <div className="vol-bar-fill" style={{ width: `${pct}%` }} />
          </div>

          {r.applicants.length > 0 && (
            <div className="vol-list">
              {r.applicants.map((a) => (
                <a
                  key={a.id}
                  className="vol-chip"
                  href={`https://wa.me/${whatsappNumberColombia(a.phone)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {a.name} 💬
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {r.status === "claimed" && (
        <div className="claimed-note">
          {copy.claimedPrefix} <strong>{r.helperName}</strong> ({r.helperPhone})
        </div>
      )}

      {error && (
        <div className="error" style={{ marginTop: 10 }}>
          {error}
        </div>
      )}

      {r.status === "resolved" ? (
        <div className="done-note">
          ✓ Completada por <strong>{r.resolvedBy ?? "—"}</strong>
          {r.resolvedPhone ? ` · ${r.resolvedPhone}` : ""}
          {r.resolvedAt ? ` · ${timeAgo(r.resolvedAt)}` : ""}
        </div>
      ) : claiming ? (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="field">
            <label>Tu nombre</label>

            <input
              value={helperName}
              onChange={(e) => setHelperName(e.target.value)}
              placeholder="Nombre"
            />
          </div>

          <div className="field">
            <label>Tu WhatsApp</label>

            <input
              value={helperPhone}
              onChange={(e) => setHelperPhone(e.target.value)}
              placeholder="Ej: +57 310 123 4567"
              inputMode="tel"
            />
          </div>

          <div className="actions">
            <button
              className="btn-primary"
              style={{ width: "auto" }}
              onClick={() =>
                patch({
                  action: "claim",
                  helperName,
                  helperPhone,
                })
              }
              disabled={busy || !helperName || !helperPhone}
            >
              Confirmar
            </button>

            <button
              className="btn-secondary"
              onClick={() => setClaiming(false)}
              disabled={busy}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : applying ? (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="field">
            <label>Tu nombre</label>

            <input
              value={applicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              placeholder="Nombre"
            />
          </div>

          <div className="field">
            <label>Tu WhatsApp</label>

            <input
              value={applicantPhone}
              onChange={(e) => setApplicantPhone(e.target.value)}
              placeholder="Ej: +57 310 123 4567"
              inputMode="tel"
            />
          </div>

          <div className="actions">
            <button
              className="btn-primary"
              style={{ width: "auto" }}
              onClick={apply}
              disabled={busy || !applicantName || !applicantPhone}
            >
              Confirmar
            </button>

            <button
              className="btn-secondary"
              onClick={() => setApplying(false)}
              disabled={busy}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : resolving ? (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="field">
            <label>Nombre de quien resolvió</label>

            <input
              value={resolvedByName}
              onChange={(e) => setResolvedByName(e.target.value)}
              placeholder="Tu nombre"
            />
          </div>

          <div className="field">
            <label>Teléfono de quien resolvió</label>

            <input
              value={resolvedByPhone}
              onChange={(e) => setResolvedByPhone(e.target.value)}
              placeholder="Ej: +57 310 123 4567"
              inputMode="tel"
            />
          </div>

          <div className="actions">
            <button
              className="btn-green"
              style={{ width: "auto" }}
              onClick={() =>
                patch({
                  action: "resolve",
                  resolvedBy: resolvedByName,
                  resolvedPhone: resolvedByPhone,
                })
              }
              disabled={busy || !resolvedByName || !resolvedByPhone}
            >
              ✓ Confirmar resuelta
            </button>

            <button
              className="btn-secondary"
              onClick={() => setResolving(false)}
              disabled={busy}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="actions">
          <a
            className="btn-wa"
            href={waLink}
            target="_blank"
            rel="noreferrer"
          >
            💬 Contactar por WhatsApp
          </a>

          {r.status === "open" &&
            (isVolunteer ? (
              <button
                className="btn-secondary"
                onClick={() => setApplying(true)}
                disabled={busy}
              >
                🙋 Quiero ser voluntario
              </button>
            ) : (
              <button
                className="btn-secondary"
                onClick={() => setClaiming(true)}
                disabled={busy}
              >
                {copy.takeBtn}
              </button>
            ))}

          <button
            className="btn-green"
            onClick={() => {
              setResolvedByName(r.helperName ?? "");
              setResolvedByPhone(r.helperPhone ?? "");
              setResolving(true);
            }}
            disabled={busy}
          >
            ✓ Marcar como resuelta
          </button>
        </div>
      )}
    </div>
  );
}

// =====================================================
// TIEMPO TRANSCURRIDO
// =====================================================

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);

  if (min < 1) return "hace menos de un minuto";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} d`;
}