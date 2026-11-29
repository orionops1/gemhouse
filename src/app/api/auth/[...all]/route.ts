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

  // Only the first workspace owner may register through the public setup route.
  if (request.method === "POST" && pathname.endsWith("/sign-up/email")) {
    const [result] = await getDb().select({ total: count() }).from(user);
    if ((result?.total ?? 0) > 0) {
      return Response.json(
        { message: "The owner account already exists. Ask an administrator to invite you." },
        { status: 403 },
      );
    }
  }

  return auth.handler(request);
}

export const GET = handler;
export const POST = handler;
