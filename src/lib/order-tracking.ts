import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function key() {
  const secret = process.env.ORDER_TRACKING_SECRET || process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("Tracking encryption is not configured.");
  return createHash("sha256").update(secret).digest();
}
export function issueTrackingToken() {
  const token = randomBytes(32).toString("base64url");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return {
    token,
    hash: createHash("sha256").update(token).digest("hex"),
    encrypted: Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url")
  };
}
export function hashTrackingToken(token:string) {
  return createHash("sha256").update(token).digest("hex");
}
export function decryptTrackingToken(payload:string) {
  const data = Buffer.from(payload, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0,12));
  decipher.setAuthTag(data.subarray(12,28));
  return Buffer.concat([decipher.update(data.subarray(28)),decipher.final()]).toString("utf8");
}
export function trackingUrl(request:Request,token:string) {
  const configured=process.env.NEXT_PUBLIC_APP_URL?.trim();
  const production=process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const origin=configured?configured.replace(/\/+$/,""):production?"https://"+production.replace(/^https?:\/\//,"").replace(/\/+$/,""):new URL(request.url).origin;
  return origin+"/track/"+encodeURIComponent(token);
}
