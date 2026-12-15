/** Reads the user id (`sub`) out of the login token CryoHealth-api issues.
 *
 *  Only the payload is read, to tell accounts apart on this phone; the signature is not
 *  checked (the server does that on every request) and nothing here is a security decision.
 *  Returns null for anything that is not a three-part token with a string `sub`, so a caller
 *  can fall back to the old behaviour instead of failing. */
export function userIdFromToken(token: string | null | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload: unknown = JSON.parse(atob(padded));
    if (typeof payload !== 'object' || payload === null) return null;
    const sub = (payload as Record<string, unknown>).sub;
    return typeof sub === 'string' && sub.length > 0 ? sub : null;
  } catch {
    return null;
  }
}
