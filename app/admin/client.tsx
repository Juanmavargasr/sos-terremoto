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
