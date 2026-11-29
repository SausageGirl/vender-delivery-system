import { NextResponse } from "next/server";

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
} as const;

export function verifySameOriginMutation(request: Request): NextResponse | null {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return NextResponse.json(
      { error: "ไม่อนุญาตให้ส่งคำขอข้ามโดเมน" },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost.toLowerCase() !== host.toLowerCase()) {
        return NextResponse.json(
          { error: "ต้นทางคำขอไม่ตรงกับเซิร์ฟเวอร์" },
          { status: 403, headers: NO_STORE_HEADERS },
        );
      }
    } catch {
      return NextResponse.json(
        { error: "ส่วนหัว Origin ไม่ถูกต้อง" },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }
  }

  const method = request.method.toUpperCase();
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return NextResponse.json(
        { error: "Content-Type ต้องเป็น application/json" },
        { status: 415, headers: NO_STORE_HEADERS },
      );
    }
  }

  return null;
}

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: NO_STORE_HEADERS });
}

export function jsonError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE_HEADERS });
}
