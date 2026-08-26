import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fetchAllShops, iqd } from "../api";
import {
  EXPIRING_WITHIN_DAYS,
  daysUntilExpiry,
  monthlyRecurringRevenue,
  subscriptionState,
} from "../subscription";
import type { Summary, BotwData, Plan, ShopRow } from "../types";

export default function Dashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [shops, setShops] = useState<ShopRow[] | null>(null);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Summary>("/api/admin/summary")
      .then(setSummary)
      .catch((e) => setError(e.message));
  }, []);

  // Shops and plans together: the renewal queue needs the shops, and pricing
  // MRR needs the plans to look prices up by id.
  useEffect(() => {
    Promise.all([fetchAllShops(), api<{ plans: Plan[] }>("/api/admin/plans")])
      .then(([s, p]) => {
        setShops(s);
        setPlans(p.plans);
      })
      .catch((e) => setError(e.message));
  }, []);

  const mrr = shops && plans ? monthlyRecurringRevenue(shops, plans) : null;

  return (
    <>
      <h1 className="page-title">Dashboard</h1>
      <p className="page-sub">Platform overview at a glance.</p>
      {error && <div className="error-box">{error}</div>}
      {summary && (
        <div className="stat-grid">
          <Stat v={mrr === null ? "—" : iqd(mrr)} l="Monthly recurring revenue" />
          <Stat v={summary.shops.toLocaleString()} l="Registered shops" />
          <Stat v={summary.liveShops.toLocaleString()} l="Live in app" />
          <Stat v={summary.users.toLocaleString()} l="Customers" />
          <Stat v={summary.upcomingReservations.toLocaleString()} l="Upcoming bookings" />
          <Stat v={summary.plans.toLocaleString()} l="Active plans" />
        </div>
      )}

      <Renewals shops={shops} />

      <BarberOfWeek />

      <div className="card">
        <h3 style={{ marginBottom: 8 }}>How visibility works</h3>
        <p className="muted">
          A barbershop appears in the customer app only when its visibility switch is on
          <strong> and</strong> it has an active, unexpired subscription. Toggle visibility and
          manage subscriptions from the Barbershops page.
        </p>
      </div>
    </>
  );
}

// The renewal queue: shops whose subscription has lapsed (they are out of the
// app, earning nothing) or is about to. Sorting by days remaining ascending
// puts the already-dark ones first, which is the order they cost money in.
const MAX_ROWS = 10;

function Renewals({ shops }: { shops: ShopRow[] | null }) {
  if (!shops) return null;

  const due = shops
    .filter((s) => {
      const state = subscriptionState(s);
      return state === "lapsed" || state === "expiring";
    })
    .sort((a, b) => (daysUntilExpiry(a) ?? 0) - (daysUntilExpiry(b) ?? 0));

  const dark = due.filter((s) => subscriptionState(s) === "lapsed").length;
  const soon = due.length - dark;

  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <div className="toolbar" style={{ marginBottom: due.length ? 12 : 0 }}>
        <div>
          <h3 style={{ marginBottom: 4 }}>Renewals</h3>
          <p className="muted" style={{ marginBottom: 0 }}>
            {due.length === 0
              ? `Nothing lapsed, and nothing expiring in the next ${EXPIRING_WITHIN_DAYS} days.`
              : `${dark} lapsed · ${soon} expiring within ${EXPIRING_WITHIN_DAYS} days`}
          </p>
        </div>
        <Link to="/shops">
          <button className="btn-ghost btn-sm">Manage in Barbershops</button>
        </Link>
      </div>

      {due.length > 0 && (
        <div className="renewals">
          {due.slice(0, MAX_ROWS).map((shop) => {
            const label = dueLabel(shop);
            return (
              <div className="renewal" key={shop.id}>
                <strong style={{ flex: 1 }}>{shop.name}</strong>
                <span className="muted">{shop.city.name}</span>
                <span className="muted">{shop.subscription!.plan.name}</span>
                {subscriptionState(shop) === "lapsed" && (
                  <span className="badge hidden">Not in app</span>
                )}
                <span className={`due ${label.cls} mono`} style={{ minWidth: 120, textAlign: "right" }}>
                  {label.text}
                </span>
              </div>
            );
          })}
        </div>
      )}
      {due.length > MAX_ROWS && (
        <p className="muted" style={{ marginTop: 12 }}>
          + {due.length - MAX_ROWS} more on the Barbershops page.
        </p>
      )}
    </div>
  );
}

function dueLabel(shop: ShopRow): { text: string; cls: string } {
  const sub = shop.subscription!;
  if (sub.status === "CANCELLED") return { text: "Cancelled", cls: "over" };
  const days = daysUntilExpiry(shop)!;
  if (days > 0) return { text: days === 1 ? "1 day left" : `${days} days left`, cls: "soon" };
  if (days === 0) return { text: "Expires today", cls: "over" };
  return { text: `Expired ${Math.abs(days)}d ago`, cls: "over" };
}

// The "Barber of the Week" curation card only shows on Fridays (admin's local
// day). It suggests 3 featured-tier shops; confirming pushes them to the top of
// the app home and notifies users.
function BarberOfWeek() {
  const isFriday = new Date().getDay() === 5;
  const [data, setData] = useState<BotwData | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  useEffect(() => {
    if (!isFriday) return;
    api<BotwData>("/api/admin/barber-of-week")
      .then((d) => {
        setData(d);
        setSelected(d.current.length ? d.current : d.suggested);
      })
      .catch((e) => setError(e.message));
  }, [isFriday]);

  if (!isFriday) return null;

  function toggle(id: string) {
    setDone("");
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 3 ? prev : [...prev, id],
    );
  }

  async function confirm() {
    setBusy(true);
    setError("");
    setDone("");
    try {
      const r = await api<{ count: number; notified: number }>("/api/admin/barber-of-week", {
        method: "POST",
        body: { shopIds: selected },
      });
      setDone(
        r.count === 0
          ? "Cleared — no shops are featured this week."
          : `Pushed ${r.count} shop${r.count > 1 ? "s" : ""} to the app · ${r.notified} customers notified.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to confirm");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ borderColor: "var(--gold, #C5A059)", marginBottom: 24 }}>
      <div className="toolbar" style={{ marginBottom: 8 }}>
        <div>
          <h3 style={{ marginBottom: 4 }}>⭐ Barber of the Week</h3>
          <p className="muted" style={{ marginBottom: 0 }}>
            It's Friday — pick up to 3 Master (featured-tier) shops to feature at the top of the
            app for the coming week.
          </p>
        </div>
      </div>
      {error && <div className="error-box">{error}</div>}
      {data && data.shops.length === 0 && (
        <p className="muted">No featured-tier shops are live right now. Assign a featured plan first.</p>
      )}
      {data && data.shops.length > 0 && (
        <>
          <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
            {data.shops.map((s) => {
              const idx = selected.indexOf(s.id);
              const checked = idx !== -1;
              return (
                <label
                  key={s.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "10px 12px",
                    border: "1px solid var(--hairline, #E3E1DD)",
                    borderRadius: 6,
                    background: checked ? "rgba(197,160,89,0.08)" : "transparent",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(s.id)}
                    disabled={!checked && selected.length >= 3}
                    style={{ width: 16, height: 16 }}
                  />
                  {checked && <span className="badge gold">#{idx + 1}</span>}
                  <strong style={{ flex: 1 }}>{s.name}</strong>
                  <span className="muted" style={{ fontSize: 13 }}>{s.city}</span>
                  <span className="mono" style={{ fontSize: 13 }}>
                    ★ {s.ratingAvg.toFixed(1)} ({s.ratingCount})
                  </span>
                  <span className="muted" style={{ fontSize: 13 }}>
                    {s.planName}
                    {s.monthlyPrice != null ? ` · ${iqd(s.monthlyPrice)}` : ""}
                  </span>
                </label>
              );
            })}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="btn-gold" onClick={confirm} disabled={busy}>
              {busy ? "Confirming…" : `Confirm & push (${selected.length})`}
            </button>
            {done && <span style={{ color: "var(--gold, #C5A059)", fontSize: 14 }}>{done}</span>}
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ v, l }: { v: string; l: string }) {
  return (
    <div className="stat">
      <div className="n mono">{v}</div>
      <div className="l">{l}</div>
    </div>
  );
}
