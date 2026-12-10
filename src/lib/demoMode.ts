/**
 * Only an explicit boolean demo flag may select public canned demo responses.
 * User-controlled names and uploaded filenames must never activate demo mode.
 */
export function isExplicitDemoRequest(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const request = body as Record<string, unknown>;
  return request.isDemo === true || request.isDemoMode === true;
}
