import { describe, expect, it, vi } from "vitest";
import {
  createFirebaseAuthMiddleware,
  createUserRateLimitMiddleware,
  FirebaseAuthConfigurationError,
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

  it("allows explicit demo requests to bypass authentication", async () => {
    const verify = vi.fn();
    const middleware = createFirebaseAuthMiddleware(verify);
    const req: any = { body: { isDemo: true }, get: () => undefined };
    const res = createResponse();
    const next = vi.fn();

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(verify).not.toHaveBeenCalled();
  });
});

describe("per-user AI rate limiting", () => {
  it("limits each authenticated user independently and resets the window", () => {
    let now = 1_000;
    const middleware = createUserRateLimitMiddleware(2, 1_000, () => now);
    const createRequest = (uid: string) => {
      const res = createResponse();
      res.set = vi.fn();
      return { req: { body: {}, get: () => "Bearer token" } as any, res, next: vi.fn(), uid };
    };

    const first = createRequest("user-a");
    first.res.locals.firebaseUid = first.uid;
    const second = createRequest("user-a");
    second.res.locals.firebaseUid = second.uid;
    const third = createRequest("user-a");
    third.res.locals.firebaseUid = third.uid;
    const otherUser = createRequest("user-b");
    otherUser.res.locals.firebaseUid = otherUser.uid;

    middleware(first.req, first.res, first.next);
    middleware(second.req, second.res, second.next);
    middleware(third.req, third.res, third.next);
    middleware(otherUser.req, otherUser.res, otherUser.next);

    expect(first.next).toHaveBeenCalledOnce();
    expect(second.next).toHaveBeenCalledOnce();
    expect(third.res.statusCode).toBe(429);
    expect(third.res.set).toHaveBeenCalledWith("Retry-After", "1");
    expect(otherUser.next).toHaveBeenCalledOnce();

    now = 2_000;
    const reset = createRequest("user-a");
    reset.res.locals.firebaseUid = reset.uid;
    middleware(reset.req, reset.res, reset.next);
    expect(reset.next).toHaveBeenCalledOnce();
  });

  it("does not rate-limit public static demo responses by a missing uid", () => {
    const middleware = createUserRateLimitMiddleware(1, 60_000, () => 1_000);
    const res = createResponse();
    res.set = vi.fn();
    const next = vi.fn();
    middleware({ body: { isDemo: true }, get: () => undefined } as any, res, next);
    expect(next).toHaveBeenCalledOnce();
    expect(res.statusCode).toBe(200);
  });
});
