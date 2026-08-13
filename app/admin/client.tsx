"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// Re-runs the server component periodically so the panel stays live.
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}

// Delete button. Calls the protected DELETE endpoint via fetch — the admin
// session cookie (set by middleware after Basic Auth) rides along automatically.
// Confirms first so an accidental click can't wipe a real request.
export function DeleteButton({
  id,
  resource = "requests",
}: {
  id: number;
  resource?: "requests" | "persons";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (
      typeof window !== "undefined" &&
      !window.confirm("¿Eliminar esto definitivamente? No se puede deshacer.")
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/${resource}/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        alert("No se pudo eliminar (sesión expirada, recargá el panel).");
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button className="btn-del" onClick={onDelete} disabled={busy}>
      {busy ? "Eliminando…" : "🗑 Eliminar"}
    </button>
  );
}

// Renders a timestamp in the viewer's local timezone (server renders in UTC).
export function LocalTime({ iso }: { iso: string | null }) {
  const [txt, setTxt] = useState<string>("");
  useEffect(() => {
    if (iso) setTxt(new Date(iso).toLocaleString());
  }, [iso]);
  if (!iso) return <span>—</span>;
  const fallback = iso.slice(0, 16).replace("T", " ") + " UTC";
  return <span suppressHydrationWarning>{txt || fallback}</span>;
}
