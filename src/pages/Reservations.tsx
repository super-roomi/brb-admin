import { useEffect, useState } from "react";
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

export default function Reservations() {
  const [rows, setRows] = useState<ReservationRow[]>([]);
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [shopId, setShopId] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAllShops()
      .then(setShops)
      .catch((e) => {
        setLoading(false);
        setError(e.message);
      });
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page) });
    if (shopId) params.set("shopId", shopId);
    api<{ reservations: ReservationRow[]; total: number }>(`/api/admin/reservations?${params}`)
      .then((r) => {
        setLoading(false);
        setRows(r.reservations);
        setTotal(r.total);
      })
      .catch((e) => {
        setLoading(false);
        setError(e.message);
      });
  }, [shopId, page]);

  return (
    <>
      <div className="toolbar">
        <div>
          <h1 className="page-title">Reservations</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>{total} total</p>
        </div>
        <div style={{ width: 260 }}>
          <select
            aria-label="Filter by shop"
            value={shopId}
            onChange={(e) => {
              setShopId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All barbershops</option>
            {shops.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>
      {error && <div className="error-box">{error}</div>}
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
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr>
              <td colSpan={7} className="muted">Loading…</td>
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
            </tr>
          ))}
          {!loading && rows.length === 0 && (
            <tr>
              <td colSpan={7} className="muted">No reservations found.</td>
            </tr>
          )}
        </tbody>
      </table>
      <div style={{ display: "flex", gap: 8, marginTop: 16, alignItems: "center" }}>
        <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          ← Prev
        </button>
        <span className="muted">Page {page} of {Math.max(1, Math.ceil(total / 30))}</span>
        <button
          className="btn-ghost btn-sm"
          disabled={page >= Math.ceil(total / 30)}
          onClick={() => setPage((p) => p + 1)}
        >
          Next →
        </button>
      </div>
    </>
  );
}
