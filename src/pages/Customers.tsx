import { useEffect, useState } from "react";
import { api, fmtDate, fmtDateTime } from "../api";
import type { CustomerRow } from "../types";

export default function Customers() {
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Debounce the search box so we don't fire a request per keystroke; reset to
  // the first page whenever the term changes.
  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page) });
    if (debounced) params.set("search", debounced);
    api<{ customers: CustomerRow[]; total: number; pageSize: number }>(
      `/api/admin/customers?${params}`,
    )
      .then((r) => {
        setLoading(false);
        setRows(r.customers);
        setTotal(r.total);
        setPageSize(r.pageSize);
        setExpanded(null);
      })
      .catch((e) => {
        setLoading(false);
        setError(e.message);
      });
  }, [debounced, page]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <>
      <div className="toolbar">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>{total} total</p>
        </div>
        <div style={{ width: 260 }}>
          <input
            aria-label="Search customers"
            placeholder="Search name or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      {error && <div className="error-box">{error}</div>}
      <table>
        <thead>
          <tr>
            <th>Customer</th>
            <th>Email</th>
            <th>Joined</th>
            <th>Bookings</th>
            <th>Reviews</th>
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr>
              <td colSpan={5} className="muted">Loading…</td>
            </tr>
          )}
          {!loading && rows.map((c) => (
            <CustomerRows
              key={c.id}
              customer={c}
              expanded={expanded === c.id}
              onToggle={() => setExpanded(expanded === c.id ? null : c.id)}
            />
          ))}
          {!loading && rows.length === 0 && (
            <tr>
              <td colSpan={5} className="muted">No customers found.</td>
            </tr>
          )}
        </tbody>
      </table>
      <div style={{ display: "flex", gap: 8, marginTop: 16, alignItems: "center" }}>
        <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          ← Prev
        </button>
        <span className="muted">Page {page} of {totalPages}</span>
        <button
          className="btn-ghost btn-sm"
          disabled={page >= totalPages}
          onClick={() => setPage((p) => p + 1)}
        >
          Next →
        </button>
      </div>
    </>
  );
}

function CustomerRows({
  customer,
  expanded,
  onToggle,
}: {
  customer: CustomerRow;
  expanded: boolean;
  onToggle: () => void;
}) {
  const hasReviews = customer.reviewCount > 0;
  return (
    <>
      <tr>
        <td>{customer.name ?? <span className="muted">—</span>}</td>
        <td className="mono">{customer.email}</td>
        <td className="mono">{fmtDate(customer.createdAt)}</td>
        <td className="mono">{customer.reservationCount}</td>
        <td>
          {hasReviews ? (
            <button className="btn-ghost btn-sm" onClick={onToggle}>
              {expanded ? "Hide" : `View ${customer.reviewCount}`}
            </button>
          ) : (
            <span className="muted">None</span>
          )}
        </td>
      </tr>
      {expanded && hasReviews && (
        <tr className="expand">
          <td colSpan={5}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {customer.reviews.map((r) => (
                <div key={r.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <strong>{r.shopName}</strong>
                    <Stars n={r.rating} />
                    <span className="muted" style={{ marginLeft: "auto" }}>
                      {fmtDateTime(r.createdAt)}
                    </span>
                  </div>
                  <div>{r.comment}</div>
                </div>
              ))}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function Stars({ n }: { n: number }) {
  const clamped = Math.max(0, Math.min(5, n));
  return (
    <span aria-label={`${clamped} out of 5`} title={`${clamped} / 5`}>
      <span style={{ color: "var(--gold, #c5a059)" }}>{"★".repeat(clamped)}</span>
      <span className="muted">{"★".repeat(5 - clamped)}</span>
    </span>
  );
}
