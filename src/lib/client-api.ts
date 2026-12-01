"use client";

export async function apiRequest<T = unknown>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store", ...options });
  const data = await response.json().catch(() => null);
  if (response.status === 401) {
    window.dispatchEvent(new Event("lockedin-session-expired"));
    throw new Error("Please log in to continue.");
  }
  if (!response.ok) throw new Error(typeof data?.error === "string" ? data.error : "Something went wrong. Please try again.");
  return data as T;
}

export function jsonBody(body: unknown, method = "POST"): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}
