import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, adminToken, timingSafeEqual } from "@/lib/adminToken";

// Gate the /admin tracking view behind a single password (HTTP Basic Auth).
// The password lives in the ADMIN_PASSWORD env var — never in the code.
export const config = {
  matcher: ["/admin", "/admin/:path*"],
};

// Header values must be ASCII (ByteString) — no em-dashes or other non-Latin-1 chars.
const REALM = 'Basic realm="SOS Terremoto Panel", charset="UTF-8"';

export async function middleware(req: NextRequest) {
  const expected = process.env.ADMIN_PASSWORD;

  // Fail closed: if no password is configured, do not expose the panel.
  if (!expected) {
    return new NextResponse("Panel no configurado: falta ADMIN_PASSWORD.", {
      status: 503,
    });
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
      // Drop a session cookie so same-origin fetch() calls (e.g. delete) can be
      // authorized without relying on Basic Auth being resent to XHR/fetch.
      const res = NextResponse.next();
      res.cookies.set(ADMIN_COOKIE, await adminToken(expected), {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 8,
      });
      return res;
    }
  }

  return new NextResponse("Autenticación requerida", {
    status: 401,
    headers: { "WWW-Authenticate": REALM },
  });
}
