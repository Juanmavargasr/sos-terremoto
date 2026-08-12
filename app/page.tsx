"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  HelpRequest,
  RequestType,
  REQUEST_TYPES,
  TYPE_LABELS,
  whatsappNumber,
} from "@/lib/types";

type Filter = "all" | RequestType;

export default function Home() {
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/requests", { cache: "no-store" });
      if (res.ok) {
        setRequests(await res.json());
      }
    } catch {
      // ignore transient network errors; next poll retries
    } finally {
      setLoaded(true);
    }
  }, []);

  // Poll so everyone shares the same live board.
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  const filtered = useMemo(
    () => (filter === "all" ? requests : requests.filter((r) => r.type === filter)),
    [requests, filter]
  );

  return (
    <div className="container">
      <header className="top">
        <div className="logo">🆘</div>
        <div>
          <h1>SOS Terremoto</h1>
          <p>Solicitudes de ayuda abiertas · tomá una y ayudá</p>
        </div>
      </header>

      <button
        className="btn-primary toggle-form"
        onClick={() => setShowForm((s) => !s)}
      >
        {showForm ? "Cerrar" : "+ Publicar una solicitud"}
      </button>

      {showForm && (
        <NewRequestForm
          onCreated={() => {
            setShowForm(false);
            load();
          }}
        />
      )}

      <div className="section-title">Solicitudes activas</div>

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

      {!loaded ? (
        <div className="empty">Cargando…</div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          No hay solicitudes activas{filter !== "all" ? " de este tipo" : ""}.
          <br />
          Todo atendido por ahora. 🙌
        </div>
      ) : (
        <div className="list">
          {filtered.map((r) => (
            <RequestCard key={r.id} request={r} onChanged={load} />
          ))}
        </div>
      )}
    </div>
  );
}

function NewRequestForm({ onCreated }: { onCreated: () => void }) {
  const [type, setType] = useState<RequestType>("insumo");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          description,
          location,
          contactName,
          contactPhone,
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
        <label>¿Qué se necesita?</label>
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
          placeholder="Ej: Se necesitan 20 botellas de agua y frazadas"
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
        {saving ? "Publicando…" : "Publicar solicitud"}
      </button>
    </form>
  );
}

function RequestCard({
  request: r,
  onChanged,
}: {
  request: HelpRequest;
  onChanged: () => void;
}) {
  const [claiming, setClaiming] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [helperName, setHelperName] = useState("");
  const [helperPhone, setHelperPhone] = useState("");
  const [resolvedByName, setResolvedByName] = useState("");
  const [resolvedByPhone, setResolvedByPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const waLink = `https://wa.me/${whatsappNumber(r.contactPhone)}`;

  return (
    <div className={`request ${r.status === "claimed" ? "claimed" : ""}`}>
      <div className="request-head">
        <span className={`badge ${r.status === "claimed" ? "claimed" : ""}`}>
          {TYPE_LABELS[r.type]}
        </span>
        {r.status === "claimed" && <span className="badge claimed">En proceso</span>}
        <span className="time">{timeAgo(r.createdAt)}</span>
      </div>

      <p className="desc">{r.description}</p>
      <p className="meta">
        📍 <strong>{r.location}</strong>
      </p>
      <p className="meta">
        👤 {r.contactName} · {r.contactPhone}
      </p>

      {r.status === "claimed" && (
        <div className="claimed-note">
          Siendo atendida por <strong>{r.helperName}</strong> ({r.helperPhone})
        </div>
      )}

      {error && (
        <div className="error" style={{ marginTop: 10 }}>
          {error}
        </div>
      )}

      {claiming ? (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="field">
            <label>Tu nombre (quien ayuda)</label>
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
            💬 Contactar por WhatsApp
          </a>
          {r.status === "open" && (
            <button
              className="btn-secondary"
              onClick={() => setClaiming(true)}
              disabled={busy}
            >
              🙋 Tomar esta solicitud
            </button>
          )}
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
