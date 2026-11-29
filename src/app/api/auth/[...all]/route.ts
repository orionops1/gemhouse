import { timingSafeEqual } from "node:crypto";
import { count } from "drizzle-orm";
import { getAuth, isAuthConfigured } from "@/lib/auth";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import { user } from "@/lib/db/schema";

async function handler(request: Request) {
  if (!isDatabaseConfigured() || !isAuthConfigured()) {
    return Response.json(
      { error: "setup_required", message: "Connect the Gemhouse database and configure authentication before signing in." },
      { status: 503 },
    );
  }

  const auth = getAuth();
  const pathname = new URL(request.url).pathname;

  // The first owner registration requires a private setup key. Further registrations are disabled.
  if (request.method === "POST" && pathname.endsWith("/sign-up/email")) {
    const [result] = await getDb().select({ total: count() }).from(user);
    if ((result?.total ?? 0) > 0) {
      return Response.json({ message: "The owner account already exists. Registration is disabled." }, { status: 403 });
    }

    const expected = process.env.GEMHOUSE_SETUP_KEY ?? "";
    let payload: Record<string, unknown>;
    try {
      payload = await request.clone().json() as Record<string, unknown>;
    } catch {
      return Response.json({ message: "Invalid registration request." }, { status: 400 });
    }
    const supplied = typeof payload.setupKey === "string" ? payload.setupKey : "";
    delete payload.setupKey;
    const suppliedBytes = Buffer.from(supplied);
    const expectedBytes = Buffer.from(expected);
    const valid = expectedBytes.length > 0 && suppliedBytes.length === expectedBytes.length &&
      timingSafeEqual(suppliedBytes, expectedBytes);
    if (!valid) {
      return Response.json({ message: "A valid private owner setup key is required." }, { status: 403 });
    }

    const headers = new Headers(request.headers);
    headers.delete("content-length");
    const authRequest = new Request(request.url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    return auth.handler(authRequest);
  }

  return auth.handler(request);
}

export const GET = handler;
export const POST = handler;
