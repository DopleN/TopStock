// Thin client for the FastAPI backend. Every request carries the Clerk session
// JWT so the backend can verify identity (see backend/app/auth/clerk.py).
//
// NOTE: on a physical device, "localhost" points at the phone, not your machine.
// Set EXPO_PUBLIC_API_URL to your computer's LAN IP (e.g. http://192.168.1.5:8000).
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000";

export async function apiGet<T>(
  path: string,
  getToken: () => Promise<string | null>,
): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`${path} → ${res.status}`);
  }
  return (await res.json()) as T;
}
