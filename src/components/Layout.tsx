import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { setToken } from "../api";

const links = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/shops", label: "Barbershops" },
  { to: "/plans", label: "Subscription Plans" },
  { to: "/reservations", label: "Reservations" },
];

export default function Layout() {
  const navigate = useNavigate();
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
        <Outlet />
      </main>
    </div>
  );
}
