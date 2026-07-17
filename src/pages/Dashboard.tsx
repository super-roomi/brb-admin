import { useEffect, useState } from "react";
import { api, iqd } from "../api";
import type { Summary, BotwData } from "../types";

export default function Dashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Summary>("/api/admin/summary")
      .then(setSummary)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <>
      <h1 className="page-title">Dashboard</h1>
      <p className="page-sub">Platform overview at a glance.</p>
      {error && <div className="error-box">{error}</div>}
      {summary && (
        <div className="stat-grid">
          <Stat n={summary.shops} l="Registered shops" />
          <Stat n={summary.liveShops} l="Live in app" />
          <Stat n={summary.users} l="Customers" />
          <Stat n={summary.upcomingReservations} l="Upcoming bookings" />
          <Stat n={summary.plans} l="Active plans" />
        </div>
      )}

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
    <div className="card" style={{ borderColor: "var(--gold, #C5A059)" }}>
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

function Stat({ n, l }: { n: number; l: string }) {
  return (
    <div className="stat">
      <div className="n mono">{n.toLocaleString()}</div>
      <div className="l">{l}</div>
    </div>
  );
}
