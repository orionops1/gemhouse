import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { getDb } from "@/lib/db";
import { account, session, user, verification } from "@/lib/db/schema";

let instance: ReturnType<typeof betterAuth> | null = null;
export function isAuthConfigured() { return Boolean(process.env.BETTER_AUTH_SECRET); }
export function getAuth() {
  if (!process.env.BETTER_AUTH_SECRET) throw new Error("BETTER_AUTH_SECRET is not configured.");
  if (!instance) instance=betterAuth({
    database:drizzleAdapter(getDb(),{provider:"pg",schema:{user,session,account,verification}}),
    secret:process.env.BETTER_AUTH_SECRET,
    baseURL:process.env.BETTER_AUTH_URL,
    emailAndPassword:{enabled:true,minPasswordLength:10,maxPasswordLength:128},
    session:{expiresIn:60*60*24*7,updateAge:60*60*24},
    advanced:{useSecureCookies:process.env.NODE_ENV==="production"}
  });
  return instance;
}
