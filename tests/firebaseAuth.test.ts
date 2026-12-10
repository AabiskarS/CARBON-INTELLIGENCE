import { describe, expect, it, vi } from "vitest";
import {
  createFirebaseAuthMiddleware,
  FirebaseAuthConfigurationError,
  isExplicitDemoRequest,
} from "../src/lib/firebaseAuth";

function createResponse() {
  const response: any = {
    locals: {},
    statusCode: 200,
    body: undefined,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
  };
  return response;
}

describe("Firebase API authentication middleware", () => {
  it("rejects requests without a bearer token", async () => {
    const verify = vi.fn();
    const middleware = createFirebaseAuthMiddleware(verify);
    const req: any = { body: {}, get: () => undefined };
    const res = createResponse();
    const next = vi.fn();

    await middleware(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
    expect(verify).not.toHaveBeenCalled();
  });

  it("verifies the bearer token and stores the trusted uid", async () => {
    const verify = vi.fn().mockResolvedValue({ uid: "verified-user" });
    const middleware = createFirebaseAuthMiddleware(verify);
    const req: any = { body: {}, get: () => "Bearer signed-token" };
    const res = createResponse();
    const next = vi.fn();

    await middleware(req, res, next);

    expect(verify).toHaveBeenCalledWith("signed-token");
    expect(res.locals.firebaseUid).toBe("verified-user");
    expect(next).toHaveBeenCalledOnce();
  });

  it("rejects invalid tokens", async () => {
    const verify = vi.fn().mockRejectedValue(new Error("invalid signature"));
    const middleware = createFirebaseAuthMiddleware(verify);
    const req: any = { body: {}, get: () => "Bearer invalid-token" };
    const res = createResponse();
    const next = vi.fn();

    await middleware(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 503 when server credentials are missing or invalid", async () => {
    const verify = vi.fn().mockRejectedValue(new FirebaseAuthConfigurationError());
    const middleware = createFirebaseAuthMiddleware(verify);
    const req: any = { body: {}, get: () => "Bearer signed-token" };
    const res = createResponse();
    const next = vi.fn();

    await middleware(req, res, next);

    expect(res.statusCode).toBe(503);
    expect(next).not.toHaveBeenCalled();
  });

  it("allows only explicit boolean demo flags to bypass authentication", async () => {
    const verify = vi.fn();
    const middleware = createFirebaseAuthMiddleware(verify);
    const req: any = { body: { isDemo: true }, get: () => undefined };
    const res = createResponse();
    const next = vi.fn();

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(verify).not.toHaveBeenCalled();
  });

  it("does not infer demo mode from filenames or company names", () => {
    expect(isExplicitDemoRequest({ fileName: "demo-invoice.pdf" })).toBe(false);
    expect(isExplicitDemoRequest({ company: { name: "Demo Enterprises, Lda." } })).toBe(false);
    expect(isExplicitDemoRequest({ isDemo: "true" })).toBe(false);
  });
});
