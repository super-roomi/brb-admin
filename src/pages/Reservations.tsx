import { useCallback, useEffect, useState } from "react";
import { api, fetchAllShops, fmtDateTime, iqd } from "../api";
import type { ReservationRow, ShopRow } from "../types";

// Every status the backend can return (PENDING | CONFIRMED | DECLINED |
// CANCELLED, plus COMPLETED which it derives for a past confirmed booking).
// PENDING is the only one that may need someone to act — a booking waiting on a
// barber who has autoApprove off — so it gets the loudest chip rather than
// falling through to the same grey as a cancellation.
const STATUS_BADGE: Record<string, string> = {
  PENDING: "pending",
  CONFIRMED: "live",
  COMPLETED: "gold",
  DECLINED: "expired",
  CANCELLED: "hidden",
};

// Statuses the admin can filter by. COMPLETED is derived server-side (a
// CONFIRMED booking whose end has passed), so it is a filter option even though
// it is never a stored value.
const STATUS_OPTIONS = ["PENDING", "CONFIRMED", "COMPLETED", "DECLINED", "CANCELLED"];

// A booking can only be cancelled while it still holds a slot.
const isCancellable = (status: string) => status === "PENDING" || status === "CONFIRMED";

// Local midnight today / tomorrow as ISO instants, for the Today quick filter.
function todayRange(): { from: string; to: string } {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

export default function Reservations() {
  const [rows, setRows] = useState<ReservationRow[]>([]);
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [shopId, setShopId] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [today, setToday] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cancelling, setCancelling] = useState<string | null>(null);

  useEffect(() => {
    fetchAllShops()
      .then(setShops)
      .catch((e) => setError(e.message));
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page) });
    if (shopId) params.set("shopId", shopId);
    if (status) params.set("status", status);
    // A date input gives a yyyy-mm-dd value; the Today button gives full ISO
    // instants. Both are accepted by the endpoint's `z.coerce.date()`.
    const range = today ? todayRange() : { from, to };
    if (range.from) params.set("from", range.from);
    if (range.to) params.set("to", range.to);
    api<{ reservations: ReservationRow[]; total: number }>(`/api/admin/reservations?${params}`)
      .then((r) => {
        setRows(r.reservations);
        setTotal(r.total);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [shopId, status, from, to, today, page]);

  useEffect(load, [load]);

  async function cancel(r: ReservationRow) {
    if (
      !confirm(
        `Cancel ${r.customer}'s ${r.serviceName} at ${r.shopName} on ${fmtDateTime(r.startsAt)}?\n\nThe customer is notified. This bypasses the usual 2-hour cutoff.`,
      )
    ) {
      return;
    }
    setCancelling(r.id);
    setError("");
    setNotice("");
    try {
      await api(`/api/admin/reservations/${r.id}/cancel`, { method: "POST" });
      setNotice(`Cancelled ${r.customer}'s booking — the customer has been notified.`);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to cancel");
    } finally {
      setCancelling(null);
    }
  }

  function reset(next: () => void) {
    setPage(1);
    setNotice("");
    next();
  }

  const filtered = Boolean(shopId || status || from || to || today);
  const pages = Math.max(1, Math.ceil(total / 30));

  return (
    <>
      <div className="toolbar">
        <div>
          <h1 className="page-title">Reservations</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            {total} {filtered ? "matching" : "total"}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button
            className={today ? "btn-gold btn-sm" : "btn-ghost btn-sm"}
            onClick={() =>
              reset(() => {
                setToday((v) => !v);
                setFrom("");
                setTo("");
              })
            }
          >
            Today
          </button>
          <select
            aria-label="Filter by status"
            style={{ width: 150 }}
            value={status}
            onChange={(e) => reset(() => setStatus(e.target.value))}
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>
            ))}
          </select>
          <select
            aria-label="Filter by shop"
            style={{ width: 200 }}
            value={shopId}
            onChange={(e) => reset(() => setShopId(e.target.value))}
          >
            <option value="">All barbershops</option>
            {shops.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="toolbar" style={{ marginTop: -8 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div>
            <span className="label">From</span>
            <input
              type="date"
              value={from}
              disabled={today}
              onChange={(e) => reset(() => setFrom(e.target.value))}
            />
          </div>
          <div>
            <span className="label">To</span>
            <input
              type="date"
              value={to}
              disabled={today}
              onChange={(e) => reset(() => setTo(e.target.value))}
            />
          </div>
          {filtered && (
            <button
              className="btn-ghost btn-sm"
              onClick={() =>
                reset(() => {
                  setShopId("");
                  setStatus("");
                  setFrom("");
                  setTo("");
                  setToday(false);
                })
              }
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}
      {notice && (
        <div className="error-box" style={{ background: "var(--ok-bg)", color: "var(--ok)" }}>
          {notice}
        </div>
      )}
      <table>
        <thead>
          <tr>
            <th>When</th>
            <th>Customer</th>
            <th>Barbershop</th>
            <th>Barber</th>
            <th>Service</th>
            <th>Price</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr>
              <td colSpan={8} className="muted">Loading…</td>
            </tr>
          )}
          {!loading && rows.map((r) => (
            <tr key={r.id}>
              <td className="mono">{fmtDateTime(r.startsAt)}</td>
              <td>{r.customer}</td>
              <td>{r.shopName}</td>
              <td>{r.barberName ?? <span className="muted">—</span>}</td>
              <td>{r.serviceName}</td>
              <td className="mono">{iqd(r.price)}</td>
              <td>
                <span className={`badge ${STATUS_BADGE[r.status] ?? "hidden"}`}>{r.status}</span>
              </td>
              <td style={{ whiteSpace: "nowrap" }}>
                {isCancellable(r.status) ? (
                  <button
                    className="btn-danger btn-sm"
                    onClick={() => cancel(r)}
                    disabled={cancelling === r.id}
                  >
                    {cancelling === r.id ? "Cancelling…" : "Cancel"}
                  </button>
                ) : (
                  <span className="muted">—</span>
                )}
              </td>
            </tr>
          ))}
          {!loading && rows.length === 0 && (
            <tr>
              <td colSpan={8} className="muted">No reservations found.</td>
            </tr>
          )}
        </tbody>
      </table>
      <div style={{ display: "flex", gap: 8, marginTop: 16, alignItems: "center" }}>
        <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          ← Prev
        </button>
        <span className="muted">Page {page} of {pages}</span>
        <button
          className="btn-ghost btn-sm"
          disabled={page >= pages}
          onClick={() => setPage((p) => p + 1)}
        >
          Next →
        </button>
      </div>
    </>
  );
}
