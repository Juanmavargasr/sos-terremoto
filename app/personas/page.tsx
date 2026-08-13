"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MissingPerson } from "@/lib/persons";
import { MessageCircle, CheckCircle2, Lightbulb } from "lucide-react";
import { AccessibilityToolbar } from "@/app/components/AccessibilityToolbar";

function waNumber(phone: string): string {
  return phone.replace(/\D/g, "");
}

// Downscale an image in the browser to keep the stored base64 small.
async function downscaleImage(
  file: File,
  maxDim = 700,
  quality = 0.7
): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as string);
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = dataUrl;
  });
  let { width, height } = img;
  if (width > height && width > maxDim) {
    height = Math.round((height * maxDim) / width);
    width = maxDim;
  } else if (height > maxDim) {
    width = Math.round((width * maxDim) / height);
    height = maxDim;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
}

export default function PersonasPage() {
  // `head` = live poll (all missing + newest found). `more` = older found via scroll.
  const [head, setHead] = useState<MissingPerson[]>([]);
  const [more, setMore] = useState<MissingPerson[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [reachedEnd, setReachedEnd] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const canLoadMore = hasMore && !reachedEnd;

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/persons", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setHead(data.items);
        setHasMore(data.hasMore);
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]);

  const persons = useMemo(() => {
    const seen = new Set<number>();
    const out: MissingPerson[] = [];
    for (const p of [...head, ...more]) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      out.push(p);
    }
    return out;
  }, [head, more]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || reachedEnd) return;
    setLoadingMore(true);
    try {
      const foundIds = persons
        .filter((p) => p.status === "found")
        .map((p) => p.id);
      if (foundIds.length === 0) return;
      const cursor = Math.min(...foundIds);
      const res = await fetch(`/api/persons?foundBefore=${cursor}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setMore((m) => [...m, ...data.items]);
        if (!data.hasMore) setReachedEnd(true);
      }
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, reachedEnd, loadingMore, persons]);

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

  const missingCount = persons.filter((p) => p.status === "missing").length;
  const foundCount = persons.filter((p) => p.status === "found").length;

  return (
    <div className="container">
      <header className="top">
        <div className="logo">🔍</div>
        <div>
          <h1>Personas desaparecidas</h1>
          <p>Reportá y ayudá a encontrar personas tras el terremoto</p>
        </div>
        <div style={{ marginLeft: "auto" }}>
          <AccessibilityToolbar />
        </div>
      </header>

      <p style={{ margin: "4px 4px 12px", fontSize: 13 }}>
        <a href="/" style={{ color: "var(--blue)" }}>
          ← Volver al tablero de ayuda
        </a>
      </p>

      <button
        className="btn-primary toggle-form"
        onClick={() => setShowForm((s) => !s)}
      >
        {showForm ? "Cerrar" : "+ Reportar persona desaparecida"}
      </button>

      {showForm && (
        <ReportForm
          onCreated={() => {
            setShowForm(false);
            load();
          }}
        />
      )}

      <div className="section-title">
        Buscando: {missingCount} · Encontradas: {foundCount}
      </div>

      {!loaded ? (
        <div className="empty">Cargando…</div>
      ) : persons.length === 0 ? (
        <div className="empty">
          Todavía no hay personas reportadas.
          <br />
          Si buscás a alguien, tocá &quot;Reportar&quot;.
        </div>
      ) : (
        <>
          <div className="list">
            {persons.map((p) => (
              <PersonCard key={p.id} person={p} onChanged={load} />
            ))}
          </div>
          {canLoadMore && (
            <button
              ref={sentinelRef}
              className="btn-secondary load-more"
              onClick={loadMore}
              disabled={loadingMore}
            >
              {loadingMore ? "Cargando más…" : "Ver más encontradas"}
            </button>
          )}
        </>
      )}
    </div>
  );
}

function ReportForm({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [description, setDescription] = useState("");
  const [lastSeenLocation, setLastSeenLocation] = useState("");
  const [lastSeenAt, setLastSeenAt] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterPhone, setReporterPhone] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      setPhoto(await downscaleImage(file));
    } catch {
      setError("No se pudo procesar la foto");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/persons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          age: age ? Number(age) : undefined,
          description,
          lastSeenLocation,
          lastSeenAt,
          reporterName,
          reporterPhone,
          photo,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "No se pudo reportar");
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
        <label>Foto (opcional, ayuda muchísimo)</label>
        <input type="file" accept="image/*" onChange={onPhoto} />
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="Vista previa" className="person-photo-preview" />
        )}
      </div>

      <div className="row">
        <div className="field">
          <label>Nombre y apellido</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre completo"
            required
          />
        </div>
        <div className="field">
          <label>Edad (opcional)</label>
          <input
            value={age}
            onChange={(e) => setAge(e.target.value)}
            placeholder="Ej: 34"
            inputMode="numeric"
            type="number"
            min={1}
          />
        </div>
      </div>

      <div className="field">
        <label>Descripción física / seña particular</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ej: 1,70 m, cabello negro, campera roja, cicatriz en el brazo derecho"
          required
        />
      </div>

      <div className="field">
        <label>¿Dónde se lo/la vio por última vez?</label>
        <input
          value={lastSeenLocation}
          onChange={(e) => setLastSeenLocation(e.target.value)}
          placeholder="Ej: Barrio Centro, cerca de la plaza"
          required
        />
      </div>

      <div className="field">
        <label>¿Cuándo? (opcional)</label>
        <input
          value={lastSeenAt}
          onChange={(e) => setLastSeenAt(e.target.value)}
          placeholder="Ej: ayer a la tarde, ~18 hs"
        />
      </div>

      <div className="row">
        <div className="field">
          <label>Tu nombre (quien reporta)</label>
          <input
            value={reporterName}
            onChange={(e) => setReporterName(e.target.value)}
            placeholder="Nombre de contacto"
            required
          />
        </div>
        <div className="field">
          <label>Tu WhatsApp</label>
          <input
            value={reporterPhone}
            onChange={(e) => setReporterPhone(e.target.value)}
            placeholder="Ej: +54 9 11 1234 5678"
            inputMode="tel"
            required
          />
        </div>
      </div>

      <button className="btn-primary" type="submit" disabled={saving}>
        {saving ? "Reportando…" : "Reportar desaparición"}
      </button>
    </form>
  );
}

function PersonCard({
  person: p,
  onChanged,
}: {
  person: MissingPerson;
  onChanged: () => void;
}) {
  const [tipping, setTipping] = useState(false);
  const [finding, setFinding] = useState(false);
  const [tipName, setTipName] = useState("");
  const [tipPhone, setTipPhone] = useState("");
  const [tipInfo, setTipInfo] = useState("");
  const [foundNote, setFoundNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const found = p.status === "found";
  const waLink = `https://wa.me/${waNumber(p.reporterPhone)}`;

  async function sendTip() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/persons/${p.id}/tips`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: tipName, phone: tipPhone, info: tipInfo }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "No se pudo enviar");
      }
      setTipping(false);
      setTipName("");
      setTipPhone("");
      setTipInfo("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  async function markFound() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/persons/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "found", note: foundNote }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "No se pudo actualizar");
      }
      setFinding(false);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`request person ${found ? "resolved" : "missing"}`}>
      <div className="request-head">
        {found ? (
          <span className="badge resolved">✓ Encontrada</span>
        ) : (
          <span className="badge">Buscando</span>
        )}
        {p.tips.length > 0 && (
          <span className="badge">{p.tips.length} dato(s)</span>
        )}
      </div>

      <div className="person-main">
        {p.photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={p.photo}
            alt={p.name}
            className="person-photo"
            loading="lazy"
          />
        )}
        <div style={{ flex: 1 }}>
          <p className="person-name">
            {p.name}
            {p.age != null ? `, ${p.age} años` : ""}
          </p>
          <p className="meta">{p.description}</p>
          <p className="meta">
            📍 Visto por última vez: <strong>{p.lastSeenLocation}</strong>
            {p.lastSeenAt ? ` · ${p.lastSeenAt}` : ""}
          </p>
          <p className="meta">
            👤 Reporta: {p.reporterName} · {p.reporterPhone}
          </p>
        </div>
      </div>

      {found && (
        <div className="done-note">
          ✓ Encontrada{p.foundNote ? ` — ${p.foundNote}` : ""}
        </div>
      )}

      {p.tips.length > 0 && (
        <div className="tips">
          <div className="tips-title">Información recibida:</div>
          {p.tips.map((t) => (
            <div key={t.id} className="tip">
              <span className="tip-info">{t.info}</span>
              <a
                className="tip-contact"
                href={`https://wa.me/${waNumber(t.phone)}`}
                target="_blank"
                rel="noreferrer"
              >
                {t.name} · {t.phone} 💬
              </a>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="error" style={{ marginTop: 10 }}>
          {error}
        </div>
      )}

      {found ? null : tipping ? (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="field">
            <label>¿Qué información tenés?</label>
            <textarea
              value={tipInfo}
              onChange={(e) => setTipInfo(e.target.value)}
              placeholder="Ej: La vi en el refugio de la escuela ayer a la noche"
            />
          </div>
          <div className="row">
            <div className="field">
              <label>Tu nombre</label>
              <input
                value={tipName}
                onChange={(e) => setTipName(e.target.value)}
                placeholder="Nombre"
              />
            </div>
            <div className="field">
              <label>Tu WhatsApp</label>
              <input
                value={tipPhone}
                onChange={(e) => setTipPhone(e.target.value)}
                placeholder="Ej: +54 9 11 1234 5678"
                inputMode="tel"
              />
            </div>
          </div>
          <div className="actions">
            <button
              className="btn-primary"
              style={{ width: "auto" }}
              onClick={sendTip}
              disabled={busy || !tipName || !tipPhone || !tipInfo}
            >
              Enviar información
            </button>
            <button className="btn-secondary" onClick={() => setTipping(false)} disabled={busy}>
              Cancelar
            </button>
          </div>
        </div>
      ) : finding ? (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="field">
            <label>Nota (opcional): ¿cómo / dónde apareció?</label>
            <input
              value={foundNote}
              onChange={(e) => setFoundNote(e.target.value)}
              placeholder="Ej: Está a salvo en el hospital regional"
            />
          </div>
          <div className="actions">
            <button
              className="btn-green"
              style={{ width: "auto" }}
              onClick={markFound}
              disabled={busy}
            >
              ✓ Confirmar encontrada
            </button>
            <button className="btn-secondary" onClick={() => setFinding(false)} disabled={busy}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="actions">
          <a className="btn-wa" href={waLink} target="_blank" rel="noreferrer">
            <MessageCircle size={16} />
            Contactar a quien reporta
          </a>
          <button
            className="btn-secondary"
            onClick={() => setTipping(true)}
            disabled={busy}
          >
            <Lightbulb size={16} />
            Tengo información
          </button>
          <button className="btn-resolve" onClick={() => setFinding(true)} disabled={busy}>
            <CheckCircle2 size={16} />
            Marcar como encontrada
          </button>
        </div>
      )}
    </div>
  );
}
