// Shared secret for the admin session cookie. Derived from ADMIN_PASSWORD via
// SHA-256 so the cookie never contains the password itself. Uses Web Crypto,
// which exists in both the Edge (middleware) and Node (route handler) runtimes.
export const ADMIN_COOKIE = "sos_admin";

export async function adminToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`sos-admin:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}
