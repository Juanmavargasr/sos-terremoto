import { NextRequest, NextResponse } from "next/server";

// Gate the /admin tracking view behind a single password (HTTP Basic Auth).
// The password lives in the ADMIN_PASSWORD env var — never in the code.
export const config = {
  matcher: ["/admin", "/admin/:path*"],
};

// Header values must be ASCII (ByteString) — no em-dashes or other non-Latin-1 chars.
const REALM = 'Basic realm="SOS Terremoto Panel", charset="UTF-8"';

export function middleware(req: NextRequest) {
  const expected = process.env.ADMIN_PASSWORD;

  // Fail closed: if no password is configured, do not expose the panel.
  if (!expected) {
    return new NextResponse(
      "Panel no configurado: falta ADMIN_PASSWORD.",
      { status: 503 }
    );
  }

  const header = req.headers.get("authorization");
  if (header?.startsWith("Basic ")) {
    let decoded = "";
    try {
      decoded = atob(header.slice(6));
    } catch {
      decoded = "";
    }
    // Format is "user:password" — the username is ignored, only the password matters.
    const password = decoded.slice(decoded.indexOf(":") + 1);
    if (decoded.includes(":") && timingSafeEqual(password, expected)) {
      return NextResponse.next();
    }
  }

  return new NextResponse("Autenticación requerida", {
    status: 401,
    headers: { "WWW-Authenticate": REALM },
  });
}

// Constant-time comparison to avoid leaking the password via response timing.
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}
