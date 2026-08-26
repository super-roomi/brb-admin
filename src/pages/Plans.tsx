import { useCallback, useEffect, useState } from "react";
import { api, iqd } from "../api";
import type { Plan } from "../types";

export default function Plans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api<{ plans: Plan[] }>("/api/admin/plans")
      .then((r) => setPlans(r.plans))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  async function toggleActive(plan: Plan) {
    try {
      await api(`/api/admin/plans/${plan.id}`, {
        method: "PATCH",
        body: { isActive: !plan.isActive },
      });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  async function deletePlan(plan: Plan) {
    if (!confirm(`Delete the "${plan.name}" plan? This can't be undone.`)) return;
    setError("");
    try {
      await api(`/api/admin/plans/${plan.id}`, { method: "DELETE" });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete plan");
    }
  }

  return (
    <>
      <div className="toolbar">
        <div>
          <h1 className="page-title">Subscription plans</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Plans barbershops subscribe to for placement in the app.
          </p>
        </div>
        <button className="btn-gold" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Close" : "+ New plan"}
        </button>
      </div>
      {error && <div className="error-box">{error}</div>}
      {showForm && (
        <PlanForm
          onSaved={() => {
            setShowForm(false);
            load();
          }}
        />
      )}
      <table>
        <thead>
          <tr>
            <th>Plan</th>
            <th>Monthly price</th>
            <th>Features</th>
            <th>Active subscribers</th>
            <th>Featured</th>
            <th>Active</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr>
              <td colSpan={7} className="muted">Loading…</td>
            </tr>
          )}
          {!loading && plans.length === 0 && (
            <tr>
              <td colSpan={7} className="muted">No plans yet. Create the first one.</td>
            </tr>
          )}
          {!loading && plans.map((p) => (
            <tr key={p.id}>
              <td><strong>{p.name}</strong></td>
              <td className="mono">{iqd(p.monthlyPrice)}</td>
              <td style={{ whiteSpace: "pre-line", fontSize: 13 }}>{p.features}</td>
              <td className="mono">{p.activeSubscriberCount ?? 0}</td>
              <td>{p.isFeaturedTier ? <span className="badge gold">Featured</span> : "—"}</td>
              <td>
                <label className="switch" aria-label={`Toggle ${p.name} active`}>
                  <input type="checkbox" checked={p.isActive} onChange={() => toggleActive(p)} />
                  <span className="track" />
                </label>
              </td>
              <td>
                <button
                  type="button"
                  className="btn-danger btn-sm"
                  onClick={() => deletePlan(p)}
                  disabled={(p.subscriberCount ?? 0) > 0}
                  title={deleteHint(p, p.activeSubscriberCount ?? 0)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

// Deleting is blocked by the database whenever ANY subscription still points
// at the plan, so a plan every shop has left still cannot be removed. Say which
// of the two situations the admin is looking at rather than showing the same
// "in use" text for both.
function deleteHint(plan: Plan, active: number): string {
  const total = plan.subscriberCount ?? 0;
  if (total === 0) return "Delete plan";
  if (active === 0) {
    return "Still referenced by past subscriptions — deactivate it instead of deleting";
  }
  return `${active} shop${active === 1 ? "" : "s"} currently subscribed — deactivate instead of deleting`;
}

function PlanForm({ onSaved }: { onSaved: () => void }) {
  const [name, setName] = useState("");
  const [monthlyPrice, setMonthlyPrice] = useState(25000);
  const [features, setFeatures] = useState("");
  const [isFeaturedTier, setIsFeaturedTier] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/plans", {
        method: "POST",
        body: { name: name.trim(), monthlyPrice, features, isFeaturedTier },
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      setBusy(false);
    }
  }

  return (
    <form className="card" style={{ marginBottom: 20 }} onSubmit={submit}>
      {error && <div className="error-box">{error}</div>}
      <div className="row">
        <div className="field">
          <label className="label">Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
        </div>
        <div className="field">
          <label className="label">Monthly price (IQD)</label>
          <input
            type="number"
            min={0}
            step={1000}
            value={monthlyPrice}
            onChange={(e) => setMonthlyPrice(Number(e.target.value))}
          />
        </div>
      </div>
      <div className="field">
        <label className="label">Features (one per line)</label>
        <textarea value={features} onChange={(e) => setFeatures(e.target.value)} />
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, fontSize: 14 }}>
        <input
          type="checkbox"
          checked={isFeaturedTier}
          onChange={(e) => setIsFeaturedTier(e.target.checked)}
          style={{ width: 16, height: 16 }}
        />
        Featured tier — subscribed shops sort first in the app
      </label>
      <button className="btn-primary" disabled={busy}>
        {busy ? "Saving…" : "Create plan"}
      </button>
    </form>
  );
}
