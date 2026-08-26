import { useCallback, useEffect, useState } from "react";
import { api, fmtDate } from "../api";
import type { AdminUser } from "../types";

// Panel administrators. The audit trail records who made each change, which
// only means anything once there is more than one login — so this page exists
// to replace the single shared account. Admins are disabled, never deleted:
// the trail references their rows.
export default function Admins() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api<{ admins: AdminUser[] }>("/api/admin/admins")
      .then((r) => setAdmins(r.admins))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  async function toggleActive(admin: AdminUser) {
    setError("");
    try {
      await api(`/api/admin/admins/${admin.id}`, {
        method: "PATCH",
        body: { isActive: !admin.isActive },
      });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  async function resetPassword(admin: AdminUser) {
    const password = prompt(`New password for ${admin.email} (at least 8 characters):`);
    if (password === null) return;
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setError("");
    try {
      await api(`/api/admin/admins/${admin.id}`, { method: "PATCH", body: { password } });
      alert("Password updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  return (
    <>
      <div className="toolbar">
        <div>
          <h1 className="page-title">Administrators</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Who can sign in to this panel. Every action is recorded against the admin who took it.
          </p>
        </div>
        <button className="btn-gold" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Close" : "+ New admin"}
        </button>
      </div>
      {error && <div className="error-box">{error}</div>}
      {showForm && (
        <AdminForm
          onSaved={() => {
            setShowForm(false);
            load();
          }}
        />
      )}
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Added</th>
            <th>Active</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr>
              <td colSpan={5} className="muted">Loading…</td>
            </tr>
          )}
          {!loading && admins.map((a) => (
            <tr key={a.id}>
              <td><strong>{a.name}</strong></td>
              <td className="mono">{a.email}</td>
              <td className="mono">{fmtDate(a.createdAt)}</td>
              <td>
                <label className="switch" aria-label={`Toggle ${a.email} active`}>
                  <input type="checkbox" checked={a.isActive} onChange={() => toggleActive(a)} />
                  <span className="track" />
                </label>
              </td>
              <td>
                <button className="btn-ghost btn-sm" onClick={() => resetPassword(a)}>
                  Reset password
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function AdminForm({ onSaved }: { onSaved: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/admins", {
        method: "POST",
        body: { name: name.trim(), email: email.trim(), password },
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      setBusy(false);
    }
  }

  return (
    <form className="card" style={{ marginBottom: 20, maxWidth: 560 }} onSubmit={submit}>
      {error && <div className="error-box">{error}</div>}
      <div className="row">
        <div className="field">
          <label className="label">Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
        </div>
        <div className="field">
          <label className="label">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="off"
          />
        </div>
      </div>
      <div className="field">
        <label className="label">Temporary password (min 8 characters)</label>
        <input
          type="text"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="They can change it later"
        />
      </div>
      <button className="btn-primary" disabled={busy || password.length < 8}>
        {busy ? "Creating…" : "Create admin"}
      </button>
    </form>
  );
}
