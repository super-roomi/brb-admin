import type { ShopRow } from "./types";

const TOKEN_KEY = "barber_admin_token";

// sessionStorage, not localStorage.
//
// The admin token is an 8-hour, non-revocable credential for the whole
// platform. In localStorage it survives browser restarts indefinitely and is
// readable by any script that ever runs on this origin. sessionStorage scopes
// it to the tab: closing the tab ends the session, and it is never shared with
// other tabs or windows. The cost is having to sign in again per tab, which for
// an internal panel is a fair trade.
//
// This is a mitigation, not a fix — the real fix is server-side revocation
// (a jti + a revocation list), which the token has no support for yet.
const store = (): Storage => window.sessionStorage;

// Where the API lives. Empty in dev → calls are relative ("/api/…") and Vite
// proxies them to the backend (see vite.config.ts). For a deployed admin set
// VITE_API_BASE=https://your-backend-host at build time.
const API_BASE = import.meta.env.VITE_API_BASE ?? "";

export function getToken(): string | null {
  return store().getItem(TOKEN_KEY);
}
export function setToken(token: string | null) {
  if (token) store().setItem(TOKEN_KEY, token);
  else store().removeItem(TOKEN_KEY);
  // Clear any token left behind by the previous localStorage-backed build, so
  // upgrading doesn't leave a long-lived credential sitting in a store nothing
  // reads from any more.
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable (private mode) — nothing to clean up */
  }
}

// When the current token expires, in epoch milliseconds; null if there is no
// token or it carries no readable `exp`.
//
// Admin tokens last 8 hours and have no refresh path, so the failure mode is a
// long edit that dies at save time. Reading the claim lets the panel say so
// while there is still time to save. This is for display only — the signature
// is never checked here, and the server remains the only thing that decides
// whether a token is good.
export function tokenExpiresAt(): number | null {
  const payload = getToken()?.split(".")[1];
  if (!payload) return null;
  try {
    const exp = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))).exp;
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null; // not a JWT we can read — fall back to no warning
  }
}

export class ApiFailure extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

// This layer has no access to the router, so App registers a redirect at mount
// (see useSessionExpiredRedirect). Assigning window.location instead would
// reload the document, which throws away every unsaved form in the panel — and
// the shop form is long enough that losing it costs real work.
let onSessionExpired: (() => void) | null = null;
export function setSessionExpiredHandler(fn: (() => void) | null) {
  onSessionExpired = fn;
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) {
      // Only a request that CARRIED a token can have had a session expire. A
      // 401 on sign-in itself means wrong credentials: redirecting there would
      // reload the login page and wipe the error the form is about to show.
      const hadSession = getToken() !== null;
      setToken(null);
      if (hadSession) {
        if (onSessionExpired) onSessionExpired();
        else window.location.href = "/login"; // 401 before React mounted
      }
    }
    const err = data?.error ?? {};
    throw new ApiFailure(res.status, err.code ?? "UNKNOWN", err.message ?? "Request failed");
  }
  return data as T;
}

// Every barbershop, paged out of an endpoint that caps a page at 200.
//
// Three surfaces need the whole list — the shop table, the reservations shop
// filter, and the renewal queue — and each of them used to make a single
// unpaged call. That silently returned only the 200 newest shops (the endpoint
// orders by createdAt desc), so past 200 the OLDEST and longest-subscribed
// shops fell off every one of those views with no error and no visible gap.
export async function fetchAllShops(): Promise<ShopRow[]> {
  const pageSize = 200; // the endpoint's maximum
  const all: ShopRow[] = [];
  for (let page = 1; ; page++) {
    const r = await api<{ shops: ShopRow[]; total: number }>(
      `/api/admin/shops?page=${page}&pageSize=${pageSize}`,
    );
    all.push(...r.shops);
    // Stop on a short page as well as on the total, so a shop removed midway
    // through the scan can't keep this asking for pages forever.
    if (r.shops.length < pageSize || all.length >= r.total) return all;
  }
}

export const iqd = (n: number) => `${n.toLocaleString("en-US")} IQD`;

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
