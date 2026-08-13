"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  HelpRequest,
  RequestType,
  RequestKind,
  City,
  REQUEST_TYPES,
  TYPE_LABELS,
  CITIES,
  CITY_LABELS,
  whatsappNumber,
} from "@/lib/types";
import { CategoryBadge, CATEGORY_META } from "@/lib/categories";
import { AccessibilityToolbar } from "@/app/components/AccessibilityToolbar";
import {
  MessageCircle,
  CheckCircle2,
  HandHeart,
  MapPin,
  User,
  Plus,
  Search,
  Users,
  Clock,
  Sparkles,
  Layers,
} from "lucide-react";

type Filter = "all" | RequestType;

// Per-kind wording so the same mechanics read correctly for needs vs offers.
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
    subtitle: "Solicitudes de ayuda abiertas · tomá una y ayudá",
    publishBtn: "Publicar una solicitud",
    sectionTitle: "Solicitudes activas",
    formQuestion: "¿Qué se necesita?",
    descPlaceholder: "Ej: Se necesitan 20 botellas de agua y frazadas",
    submit: "Publicar solicitud",
    takeBtn: "Tomar esta solicitud",
    emptyTitle: "No hay solicitudes activas",
    emptyDone: "Todo atendido por ahora. 🙌",
    claimedPrefix: "Siendo atendida por",
  },
  offer: {
    subtitle: "Recursos disponibles · tomá lo que necesites",
    publishBtn: "Publicar algo que tengo",
    sectionTitle: "Disponibilidades activas",
    formQuestion: "¿Qué ofrecés?",
    descPlaceholder: "Ej: Tengo 200 botellas de agua para entregar",
    submit: "Publicar disponibilidad",
    takeBtn: "Lo necesito · Tomar",
    emptyTitle: "No hay disponibilidades activas",
    emptyDone: "Por ahora nadie publicó recursos.",
    claimedPrefix: "Reservado por",
  },
};

export default function Home() {
  const [kind, setKind] = useState<RequestKind>("need");
  // `head` = live poll (active + newest resolved). `more` = older resolved
  // loaded via infinite scroll, kept across polls.
  const [head, setHead] = useState<HelpRequest[]>([]);
  const [more, setMore] = useState<HelpRequest[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [reachedEnd, setReachedEnd] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [cityFilter, setCityFilter] = useState<"all" | City>("all");
  const [showForm, setShowForm] = useState(false);
  const [showIntro, setShowIntro] = useState(false);

  const copy = KIND_COPY[kind];

  // First-visit intro: show once per device, reopenable from the header.
  useEffect(() => {
    try {
      if (!localStorage.getItem("sos_intro_seen")) setShowIntro(true);
    } catch {
      // localStorage unavailable (e.g. private mode); skip the intro
    }
  }, []);

  const dismissIntro = useCallback(() => {
    setShowIntro(false);
    try {
      localStorage.setItem("sos_intro_seen", "1");
    } catch {
      // ignore; the intro will just show again next visit
    }
  }, []);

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
      // ignore transient network errors; next poll retries
    } finally {
      setLoaded(true);
    }
  }, [kind]);

  // Poll so everyone shares the same live board.
  useEffect(() => {
    setLoaded(false);
    setMore([]);
    setReachedEnd(false);
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  // The head fetch always reports "more" when page 1 of resolved is full, so
  // gate the load-more control on whether we've already paged to the end.
  const canLoadMore = hasMore && !reachedEnd;

  // Merge head + older pages, de-duplicated by id (head wins).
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

  // Infinite scroll: load older resolved when the sentinel scrolls into view.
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
      requests.filter(
        (r) =>
          (filter === "all" || r.type === filter) &&
          (cityFilter === "all" || r.city === cityFilter)
      ),
    [requests, filter, cityFilter]
  );

  return (
    <div className="container">
      <header className="top">
        <div className="logo">🆘</div>
        <div>
          <h1>SOS Terremoto</h1>
          <p>{copy.subtitle}</p>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
          <AccessibilityToolbar />
          <button className="how-btn" onClick={() => setShowIntro(true)}>
            ¿Cómo funciona?
          </button>
        </div>
      </header>

      {showIntro && <IntroModal onClose={dismissIntro} />}

      <a href="/personas" className="person-link">
        🔍 Personas desaparecidas — reportar o ayudar a buscar
      </a>

      <div className="kind-switch">
        <button
          className={`kind-btn ${kind === "need" ? "active" : ""}`}
          onClick={() => {
            setKind("need");
            setShowForm(false);
            setFilter("all");
            setCityFilter("all");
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
            setCityFilter("all");
          }}
        >
          🤝 Ofrezco ayuda
        </button>
      </div>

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

      <div className="filters">
        <span
          className={`chip ${cityFilter === "all" ? "active" : ""}`}
          onClick={() => setCityFilter("all")}
        >
          Todas
        </span>
        {CITIES.map((c) => (
          <span
            key={c}
            className={`chip ${cityFilter === c ? "active" : ""}`}
            onClick={() => setCityFilter(c)}
          >
            📍 {CITY_LABELS[c]}
          </span>
        ))}
      </div>

      <div className="filters">
        <span
          className={`chip ${filter === "all" ? "active" : ""}`}
          onClick={() => setFilter("all")}
        >
          <Layers className="chip-icon" size={14} />
          Todas las categorías
        </span>
        {REQUEST_TYPES.map((t) => {
          const meta = CATEGORY_META[t];
          const Icon = meta.icon;
          return (
            <span
              key={t}
              className={`chip ${filter === t ? `active chip-group-${meta.group}` : ""}`}
              onClick={() => setFilter(t)}
            >
              <Icon className="chip-icon" size={14} />
              {meta.label}
            </span>
          );
        })}
        <span className="live">
          <span className="dot" /> En vivo
        </span>
      </div>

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
            <strong>¿Necesitás algo?</strong> Mirá primero en{" "}
            <strong>🤝 Ofrezco ayuda</strong> por si alguien ya lo está
            ofreciendo. Si no está, publicá tu solicitud en{" "}
            <strong>🆘 Necesito ayuda</strong>.
          </p>
        </div>
        <div className="intro-item">
          <span className="intro-emoji">🤝</span>
          <p>
            <strong>¿Tenés algo para ofrecer?</strong> Buscá en{" "}
            <strong>🆘 Necesito ayuda</strong> si alguien lo está pidiendo. Si
            no encontrás a nadie, ¡publicá tu ofrecimiento!
          </p>
        </div>
        <div className="intro-item">
          <span className="intro-emoji">🏷️</span>
          <p>Podés filtrar por categoría con los chips arriba de la lista.</p>
        </div>
        <button className="btn-primary" onClick={onClose}>
          Entendido
        </button>
      </div>
    </div>
  );
}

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
  // No default city: the publisher has to pick one consciously.
  const [city, setCity] = useState<City | null>(null);
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [volunteersNeeded, setVolunteersNeeded] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // The volunteer headcount field only shows for a "voluntarios" need.
  const showVolunteersField = kind === "need" && type === "voluntarios";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!city) {
      setError("Elegí en qué ciudad estás");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          type,
          city,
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
          {REQUEST_TYPES.map((t) => {
            const meta = CATEGORY_META[t];
            const Icon = meta.icon;
            return (
              <div
                key={t}
                className={`type-option ${type === t ? "active" : ""}`}
                onClick={() => setType(t)}
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}
              >
                <Icon size={16} />
                <span>{meta.label}</span>
              </div>
            );
          })}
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
        <label>¿En qué ciudad?</label>
        <div className="type-picker">
          {CITIES.map((c) => (
            <div
              key={c}
              className={`type-option ${city === c ? "active" : ""}`}
              onClick={() => setCity(c)}
            >
              📍 {CITY_LABELS[c]}
            </div>
          ))}
        </div>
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
          <label>¿Cuántos voluntarios necesitás?</label>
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
            placeholder="Ej: +54 9 11 1234 5678"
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
        body: JSON.stringify({ name: applicantName, phone: applicantPhone }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "No se pudo aplicar");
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

  const meta = CATEGORY_META[r.type] || CATEGORY_META.otro;
  const waLink = `https://wa.me/${whatsappNumber(r.contactPhone)}`;

  return (
    <div className={`request ${r.status} request-group-${meta.group}`}>
      <div className="request-head">
        <CategoryBadge type={r.type} />
        {r.status === "claimed" && <span className="badge claimed">En proceso</span>}
        {r.status === "resolved" && (
          <span className="badge resolved">✓ Completada</span>
        )}
        <span className="time">{timeAgo(r.createdAt)}</span>
      </div>

      <p className="desc">{r.description}</p>
      <p className="meta">
        📍 {CITY_LABELS[r.city]} · <strong>{r.location}</strong>
      </p>
      <p className="meta">
        👤 {r.contactName} · {r.contactPhone}
      </p>

      {isVolunteer && (
        <div className="vol">
          <div className="vol-head">
            <span>
              👥 Voluntarios: <strong>{got}</strong> / {need} conseguidos
            </span>
            {got >= need && <span className="vol-full">✓ Cupo completo</span>}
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
                  href={`https://wa.me/${whatsappNumber(a.phone)}`}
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
              placeholder="Ej: +54 9 11 1234 5678"
              inputMode="tel"
            />
          </div>
          <div className="actions">
            <button
              className="btn-primary"
              style={{ width: "auto" }}
              onClick={() => patch({ action: "claim", helperName, helperPhone })}
              disabled={busy || !helperName || !helperPhone}
            >
              Confirmar
            </button>
            <button className="btn-secondary" onClick={() => setClaiming(false)} disabled={busy}>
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
              placeholder="Ej: +54 9 11 1234 5678"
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
            <button className="btn-secondary" onClick={() => setApplying(false)} disabled={busy}>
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
              placeholder="Ej: +54 9 11 1234 5678"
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
            <button className="btn-secondary" onClick={() => setResolving(false)} disabled={busy}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="actions">
          <a className="btn-wa" href={waLink} target="_blank" rel="noreferrer">
            <MessageCircle size={16} />
            Contactar por WhatsApp
          </a>
          {r.status === "open" &&
            (isVolunteer ? (
              <button
                className="btn-take"
                onClick={() => setApplying(true)}
                disabled={busy}
              >
                <Users size={16} />
                Aplicar como voluntario
              </button>
            ) : (
              <button
                className="btn-take"
                onClick={() => setClaiming(true)}
                disabled={busy}
              >
                <HandHeart size={16} />
                {copy.takeBtn}
              </button>
            ))}
          <button
            className="btn-resolve"
            onClick={() => {
              setResolvedByName(r.helperName ?? "");
              setResolvedByPhone(r.helperPhone ?? "");
              setResolving(true);
            }}
            disabled={busy}
          >
            <CheckCircle2 size={16} />
            Marcar como resuelta
          </button>
        </div>
      )}
    </div>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} d`;
}
