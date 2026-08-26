import { useEffect, useState } from "react";
import { api, fmtDateTime } from "../api";
import type { AuditEntry } from "../types";

const PAGE_SIZE = 50;

// Actions worth filtering to directly. Anything not listed still shows under
// "All actions" — this is a shortcut list, not an allowlist.
const ACTIONS = [
  { value: "", label: "All actions" },
  { value: "subscription.assign", label: "Subscription assigned" },
  { value: "subscription.cancel", label: "Subscription cancelled" },
  { value: "shop.visibility", label: "Shop visibility" },
  { value: "shop.create", label: "Shop created" },
  { value: "shop.update", label: "Shop updated" },
  { value: "plan.create", label: "Plan created" },
  { value: "plan.update", label: "Plan updated" },
  { value: "plan.delete", label: "Plan deleted" },
  { value: "barberOfWeek.set", label: "Barber of the Week" },
  { value: "city.create", label: "City created" },
];

export default function AuditLog() {
  const [rows, setRows] = useState<AuditEntry[]>([]);
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (action) params.set("action", action);
    api<{ entries: AuditEntry[]; total: number }>(`/api/admin/audit-logs?${params}`)
      .then((r) => {
        setLoading(false);
        setRows(r.entries);
        setTotal(r.total);
        setError("");
      })
      .catch((e) => {
        setLoading(false);
        setError(e.message);
      });
  }, [action, page]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="toolbar">
        <div>
          <h1 className="page-title">Audit Log</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            {total} recorded {total === 1 ? "action" : "actions"} · append-only
          </p>
        </div>
        <div style={{ width: 260 }}>
          <select
            aria-label="Filter by action"
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
          >
            {ACTIONS.map((a) => (
              <option key={a.value} value={a.value}>{a.label}</option>
            ))}
          </select>
        </div>
      </div>
      {error && <div className="error-box">{error}</div>}
      <table>
        <thead>
          <tr>
            <th>When</th>
            <th>Admin</th>
            <th>Action</th>
            <th>Target</th>
            <th>Detail</th>
            <th>IP</th>
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr>
              <td colSpan={6} className="muted">Loading…</td>
            </tr>
          )}
          {!loading && rows.map((e) => (
            <tr key={e.id}>
              <td className="mono">{fmtDateTime(e.createdAt)}</td>
              <td>{e.actorEmail}</td>
              {/* `hidden` is the neutral grey variant in styles.css — bare
                  `.badge` has no background of its own. */}
              <td><span className="badge hidden">{e.action}</span></td>
              <td className="mono">
                {e.targetId ? `${e.targetType}:${e.targetId}` : e.targetType}
              </td>
              <td className="mono" style={{ maxWidth: 320, overflowWrap: "anywhere" }}>
                {e.detail ?? <span className="muted">—</span>}
              </td>
              <td className="mono">{e.ip ?? <span className="muted">—</span>}</td>
            </tr>
          ))}
          {!loading && rows.length === 0 && (
            <tr>
              <td colSpan={6} className="muted">No entries yet.</td>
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
