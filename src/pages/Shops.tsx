import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, fetchAllShops, fmtDate } from "../api";
import { EXPIRING_WITHIN_DAYS, daysUntilExpiry, subscriptionState } from "../subscription";
import type { Plan, ShopRow } from "../types";

// "live" is not a subscription state — it is visibility AND a paid-up
// subscription together (the backend's isShopLive). It earns a filter of its
// own because it answers the question the panel is most often opened to ask:
// what is actually in the app right now?
type Filter = "all" | "live" | "expiring" | "lapsed" | "none";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "live", label: "Live" },
  { key: "expiring", label: `Expiring ≤${EXPIRING_WITHIN_DAYS}d` },
  { key: "lapsed", label: "Lapsed" },
  { key: "none", label: "No plan" },
];

const matches = (shop: ShopRow, filter: Filter): boolean => {
  if (filter === "all") return true;
  if (filter === "live") return shop.isLive;
  return subscriptionState(shop) === filter;
};

export default function Shops() {
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    Promise.all([fetchAllShops(), api<{ plans: Plan[] }>("/api/admin/plans")])
      .then(([s, p]) => {
        setShops(s);
        setPlans(p.plans.filter((x) => x.isActive));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  // Search first, then the filter — so the chip counts describe what is
  // findable under the current search rather than the whole platform.
  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return shops;
    return shops.filter((s) =>
      `${s.name} ${s.address} ${s.city.name}`.toLowerCase().includes(q),
    );
  }, [shops, query]);

  const counts = useMemo(
    () =>
      FILTERS.reduce<Record<Filter, number>>(
        (acc, f) => {
          acc[f.key] = found.filter((s) => matches(s, f.key)).length;
          return acc;
        },
        { all: 0, live: 0, expiring: 0, lapsed: 0, none: 0 },
      ),
    [found],
  );

  const visible = useMemo(() => found.filter((s) => matches(s, filter)), [found, filter]);

  async function toggleVisibility(shop: ShopRow) {
    // Confirm only the direction that costs something, and only when it bites
    // right now: hiding a LIVE shop pulls a paying business out of the customer
    // app immediately. Turning visibility on is harmless, and hiding a shop
    // that is already dark changes nothing a customer can see.
    if (
      shop.isVisible &&
      shop.isLive &&
      !confirm(
        `Hide ${shop.name} from the customer app?\n\nIts subscription is active, so it is live right now and will stop appearing immediately.`,
      )
    ) {
      return;
    }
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

  const filtered = query.trim() !== "" || filter !== "all";

  return (
    <>
      <div className="toolbar">
        <div>
          <h1 className="page-title">Barbershops</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            {filtered
              ? `Showing ${visible.length} of ${shops.length}`
              : `${shops.length} registered · ${counts.live} live in app`}
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <input
            aria-label="Search barbershops"
            placeholder="Search name, address or city…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ width: 260 }}
          />
          <Link to="/shops/new">
            <button className="btn-gold" style={{ whiteSpace: "nowrap" }}>+ Add barbershop</button>
          </Link>
        </div>
      </div>

      <div className="chips">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`chip${filter === f.key ? " on" : ""}`}
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
          >
            {f.label} <span className="k mono">{counts[f.key]}</span>
          </button>
        ))}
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
            <th>Referral</th>
            <th>Visible</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr>
              <td colSpan={8} className="muted">Loading…</td>
            </tr>
          )}
          {!loading && visible.map((shop) => (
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
          {!loading && visible.length === 0 && (
            <tr>
              <td colSpan={8} className="muted">
                {shops.length === 0
                  ? "No barbershops yet. Add the first one."
                  : "No barbershops match this search."}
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
  const state = subscriptionState(shop);
  const days = daysUntilExpiry(shop);
  return (
    <>
      <tr>
        <td>
          <strong>{shop.name}</strong>
          <div className="muted">{shop.address}</div>
          <div className="muted mono">{shop.phone}</div>
          <div className="muted" style={{ fontSize: 12 }}>
            {shop.recentReservationCount} booking{shop.recentReservationCount === 1 ? "" : "s"} in 30d
            {" · "}
            {shop.reservationCount} all-time
          </div>
        </td>
        <td>{shop.city.name}</td>
        <td className="mono">
          {shop.ratingCount > 0 ? (
            <Link to={`/shops/${shop.id}/reviews`} title="Moderate reviews">
              ★ {shop.ratingAvg.toFixed(1)} ({shop.ratingCount})
            </Link>
          ) : (
            "—"
          )}
        </td>
        <td>
          {sub ? (
            <>
              {sub.plan.name}
              {sub.plan.isFeaturedTier && <span className="badge gold" style={{ marginLeft: 6 }}>Featured</span>}
              <div className="muted">
                {sub.status === "CANCELLED" ? (
                  <span className="due over">Cancelled</span>
                ) : state === "lapsed" ? (
                  <span className="due over">Expired {fmtDate(sub.currentPeriodEnd)}</span>
                ) : state === "expiring" ? (
                  <span className="due soon">
                    {days === 1 ? "1 day left" : `${days} days left`} · {fmtDate(sub.currentPeriodEnd)}
                  </span>
                ) : (
                  `Until ${fmtDate(sub.currentPeriodEnd)}`
                )}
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
        <td style={{ whiteSpace: "nowrap" }}>
          {shop.referralDiscount > 0 ? (
            <span className="badge gold">
              {shop.referralDiscount.toLocaleString("en-US")} IQD
            </span>
          ) : (
            <span className="muted">Off</span>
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
          <td colSpan={8}>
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
