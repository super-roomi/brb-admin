import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { setToken, tokenExpiresAt } from "../api";

const links = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/shops", label: "Barbershops" },
  { to: "/plans", label: "Subscription Plans" },
  { to: "/cities", label: "Cities" },
  { to: "/reservations", label: "Reservations" },
  { to: "/customers", label: "Customers" },
  { to: "/announcements", label: "Announcements" },
  { to: "/admins", label: "Administrators" },
  { to: "/audit", label: "Audit Log" },
];

// Start warning once the session has this long left. Admin tokens run 8 hours
// with no refresh path, so without a warning the first sign of expiry is a save
// that fails — on the shop form, that is a lot of typing to redo.
const WARN_WITHIN_MS = 15 * 60_000;
const TICK_MS = 30_000;

function useMinutesLeft(): number | null {
  const read = () => {
    const at = tokenExpiresAt();
    return at === null ? null : at - Date.now();
  };
  const [msLeft, setMsLeft] = useState(read);
  useEffect(() => {
    const t = setInterval(() => setMsLeft(read()), TICK_MS);
    return () => clearInterval(t);
  }, []);
  if (msLeft === null || msLeft > WARN_WITHIN_MS) return null;
  return Math.max(0, Math.round(msLeft / 60_000));
}

export default function Layout() {
  const navigate = useNavigate();
  const minutesLeft = useMinutesLeft();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          BARBER<em> / </em>CONTROL
        </div>
        <nav>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="spacer" />
        <div className="whoami">Signed in as administrator</div>
        <button
          className="btn-ghost"
          style={{ color: "#c9c8c8", borderColor: "#46474a" }}
          onClick={() => {
            setToken(null);
            navigate("/login");
          }}
        >
          Sign out
        </button>
      </aside>
      <main className="content">
        {minutesLeft !== null && (
          <div className="notice-box" role="status">
            {minutesLeft === 0
              ? "Your session is about to end — save any open work now."
              : `Your session ends in ${minutesLeft} minute${minutesLeft === 1 ? "" : "s"}. Save any open work before then.`}
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
