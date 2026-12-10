import type { RequestHandler } from "express";
import { isExplicitDemoRequest } from "./demoMode";

export interface VerifiedFirebaseUser {
  uid: string;
}

export type FirebaseIdTokenVerifier = (token: string) => Promise<VerifiedFirebaseUser>;

export class FirebaseAuthConfigurationError extends Error {
  constructor() {
    super("Firebase Admin authentication is not configured.");
    this.name = "FirebaseAuthConfigurationError";
  }
}

/**
 * Require a Firebase ID token for all non-demo API requests.
 * Demo requests bypass auth only to receive static canned responses; they
 * must never invoke Gemini or access user data.
 */
export function createFirebaseAuthMiddleware(verifyToken: FirebaseIdTokenVerifier): RequestHandler {
  return async (req, res, next) => {
    if (isExplicitDemoRequest(req.body)) {
      return next();
    }

    const authorization = req.get("authorization") || "";
    const match = authorization.match(/^Bearer\s+([^\s]+)$/i);
    if (!match) {
      return res.status(401).json({ error: "Authentication required. Sign in and retry." });
    }

    try {
      const decoded = await verifyToken(match[1]);
      res.locals.firebaseUid = decoded.uid;
      return next();
    } catch (error) {
      if (error instanceof FirebaseAuthConfigurationError) {
        return res.status(503).json({ error: "Authentication service is not configured. Please contact the service owner." });
      }
      return res.status(401).json({ error: "Invalid or expired authentication token." });
    }
  };
}

/**
 * Lightweight per-process per-user limit for AI endpoints. This protects a
 * single service instance; use a shared store if the deployment scales out.
 */
export function createUserRateLimitMiddleware(
  maxRequests = 30,
  windowMs = 60_000,
  now: () => number = Date.now,
): RequestHandler {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req, res, next) => {
    const uid = res.locals.firebaseUid;
    // Explicit public demo requests have no user identity and only return static data.
    if (typeof uid !== "string" || !uid) return next();

    const currentTime = now();
    let bucket = buckets.get(uid);
    if (!bucket || bucket.resetAt <= currentTime) {
      bucket = { count: 0, resetAt: currentTime + windowMs };
    }

    if (bucket.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - currentTime) / 1000));
      res.set("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({ error: "Too many AI requests. Please wait before trying again." });
    }

    bucket.count += 1;
    buckets.set(uid, bucket);

    if (buckets.size > 5000) {
      for (const [key, value] of buckets) {
        if (value.resetAt <= currentTime) buckets.delete(key);
      }
    }

    return next();
  };
}
