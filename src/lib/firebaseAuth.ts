import type { RequestHandler } from "express";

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

/** Only an explicit boolean flag may select a public, static demo response. */
export function isExplicitDemoRequest(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const request = body as Record<string, unknown>;
  return request.isDemo === true || request.isDemoMode === true;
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
