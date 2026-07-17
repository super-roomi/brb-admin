import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtDate } from "../api";
import type { Plan, ShopRow } from "../types";

export default function Shops() {
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    Promise.all([
      api<{ shops: ShopRow[] }>("/api/admin/shops"),
      api<{ plans: Plan[] }>("/api/admin/plans"),
    ])
      .then(([s, p]) => {
        setShops(s.shops);
        setPlans(p.plans.filter((x) => x.isActive));
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  async function toggleVisibility(shop: ShopRow) {
    // Optimistic flip; reload settles isLive which also depends on subscription.
    setShops((prev) =>
      prev.map((s) => (s.id === shop.id ? { ...s, isVisible: !s.isVisible } : s)),
    );
    try {
      await api(`/api/admin/shops/${shop.id}/visibility`, {
        method: "PATCH",
        body: { isVisible: !shop.isVisible },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      load();
    }
  }

  return (
    <>
      <div className="toolbar">
        <div>
          <h1 className="page-title">Barbershops</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            {shops.length} registered · {shops.filter((s) => s.isLive).length} live in app
          </p>
        </div>
        <Link to="/shops/new">
          <button className="btn-gold">+ Add barbershop</button>
        </Link>
      </div>
      {error && <div className="error-box">{error}</div>}
      <table>
        <thead>
          <tr>
            <th>Shop</th>
            <th>City</th>
            <th>Rating</th>
            <th>Subscription</th>
            <th>Status</th>
            <th>Visible</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {shops.map((shop) => (
            <ShopRows
              key={shop.id}
              shop={shop}
              plans={plans}
              expanded={expanded === shop.id}
              onToggleExpand={() => setExpanded(expanded === shop.id ? null : shop.id)}
              onToggleVisibility={() => toggleVisibility(shop)}
              onChanged={load}
            />
          ))}
          {shops.length === 0 && (
            <tr>
              <td colSpan={7} className="muted">
                No barbershops yet. Add the first one.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </>
  );
}

function ShopRows({
  shop,
  plans,
  expanded,
  onToggleExpand,
  onToggleVisibility,
  onChanged,
}: {
  shop: ShopRow;
  plans: Plan[];
  expanded: boolean;
  onToggleExpand: () => void;
  onToggleVisibility: () => void;
  onChanged: () => void;
}) {
  const sub = shop.subscription;
  return (
    <>
      <tr>
        <td>
          <strong>{shop.name}</strong>
          <div className="muted">{shop.address}</div>
        </td>
        <td>{shop.city.name}</td>
        <td className="mono">
          {shop.ratingCount > 0 ? `★ ${shop.ratingAvg.toFixed(1)} (${shop.ratingCount})` : "—"}
        </td>
        <td>
          {sub ? (
            <>
              {sub.plan.name}
              {sub.plan.isFeaturedTier && <span className="badge gold" style={{ marginLeft: 6 }}>Featured</span>}
              <div className="muted">
                {sub.status === "CANCELLED"
                  ? "Cancelled"
                  : `${sub.expired ? "Expired" : "Until"} ${fmtDate(sub.currentPeriodEnd)}`}
              </div>
            </>
          ) : (
            <span className="muted">None</span>
          )}
        </td>
        <td>
          {shop.isLive ? (
            <span className="badge live">Live</span>
          ) : (
            <span className="badge hidden">Not in app</span>
          )}
        </td>
        <td>
          <label className="switch" aria-label={`Toggle visibility for ${shop.name}`}>
            <input type="checkbox" checked={shop.isVisible} onChange={onToggleVisibility} />
            <span className="track" />
          </label>
        </td>
        <td style={{ whiteSpace: "nowrap" }}>
          <button className="btn-ghost btn-sm" onClick={onToggleExpand}>
            {expanded ? "Close" : "Subscription"}
          </button>{" "}
          <Link to={`/shops/${shop.id}/edit`}>
            <button className="btn-ghost btn-sm">Edit</button>
          </Link>
        </td>
      </tr>
      {expanded && (
        <tr className="expand">
          <td colSpan={7}>
            <SubscriptionEditor shopId={shop.id} plans={plans} onChanged={onChanged} current={sub} />
          </td>
        </tr>
      )}
    </>
  );
}

function SubscriptionEditor({
  shopId,
  plans,
  current,
  onChanged,
}: {
  shopId: string;
  plans: Plan[];
  current: ShopRow["subscription"];
  onChanged: () => void;
}) {
  const [planId, setPlanId] = useState(current?.plan.id ?? plans[0]?.id ?? "");
  const [months, setMonths] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function assign() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/admin/shops/${shopId}/subscription`, {
        method: "PUT",
        body: { planId, months },
      });
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!confirm("Cancel this shop's subscription? It will disappear from the app.")) return;
    setBusy(true);
    try {
      await api(`/api/admin/shops/${shopId}/subscription`, { method: "DELETE" });
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {error && <div className="error-box">{error}</div>}
      <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
        <div style={{ minWidth: 220 }}>
          <span className="label">Plan</span>
          <select value={planId} onChange={(e) => setPlanId(e.target.value)}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.monthlyPrice.toLocaleString()} IQD/mo{p.isFeaturedTier ? " (featured)" : ""}
              </option>
            ))}
          </select>
        </div>
        <div style={{ width: 120 }}>
          <span className="label">Months</span>
          <input
            type="number"
            min={1}
            max={24}
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
          />
        </div>
        <button className="btn-primary" onClick={assign} disabled={busy || !planId}>
          {current ? "Renew / change plan" : "Assign subscription"}
        </button>
        {current && current.status === "ACTIVE" && (
          <button className="btn-danger" onClick={cancel} disabled={busy}>
            Cancel subscription
          </button>
        )}
      </div>
      <p className="muted" style={{ marginTop: 10 }}>
        Renewing the same plan extends the current period; switching plans restarts the period
        from today.
      </p>
    </div>
  );
}
