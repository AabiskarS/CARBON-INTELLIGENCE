import { describe, expect, it } from "vitest";
import { createBearerHeaders } from "../src/lib/api";

describe("createBearerHeaders", () => {
  it("returns JSON and bearer authorization headers", () => {
    expect(createBearerHeaders("valid-id-token")).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer valid-id-token",
    });
  });

  it("rejects an empty token", () => {
    expect(() => createBearerHeaders(" ")).toThrow("Firebase ID token is required");
  });
});
