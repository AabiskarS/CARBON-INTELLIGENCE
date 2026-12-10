import { auth } from "./firebase";

export function createBearerHeaders(idToken: string): Record<string, string> {
  if (!idToken.trim()) {
    throw new Error("A Firebase ID token is required.");
  }

  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${idToken}`,
  };
}

export async function getAuthenticatedApiHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be signed in to use this AI feature.");
  }

  return createBearerHeaders(await user.getIdToken());
}
