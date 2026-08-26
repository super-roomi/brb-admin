import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { getToken, setSessionExpiredHandler } from "./api";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Shops from "./pages/Shops";
import ShopForm from "./pages/ShopForm";
import Plans from "./pages/Plans";
import Reservations from "./pages/Reservations";
import Customers from "./pages/Customers";
import Announcements from "./pages/Announcements";
import ShopReviews from "./pages/ShopReviews";
import Admins from "./pages/Admins";
import Cities from "./pages/Cities";
import AuditLog from "./pages/AuditLog";

function RequireAuth({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  // Carry where they were headed, so signing in returns them there instead of
  // dropping them on the dashboard.
  if (!getToken()) return <Navigate to="/login" replace state={{ from: pathOf(location) }} />;
  return <>{children}</>;
}

const pathOf = (l: { pathname: string; search: string }) => `${l.pathname}${l.search}`;

// Route an expired session through the router rather than through the address
// bar. A location assignment reloads the document and takes every unsaved form
// with it; this keeps the app mounted and remembers the page to come back to.
function useSessionExpiredRedirect() {
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    setSessionExpiredHandler(() =>
      navigate("/login", { replace: true, state: { from: pathOf(location), expired: true } }),
    );
    return () => setSessionExpiredHandler(null);
  }, [navigate, location]);
}

export default function App() {
  useSessionExpiredRedirect();
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route path="/shops" element={<Shops />} />
        <Route path="/shops/new" element={<ShopForm />} />
        <Route path="/shops/:id/edit" element={<ShopForm />} />
        <Route path="/shops/:id/reviews" element={<ShopReviews />} />
        <Route path="/plans" element={<Plans />} />
        <Route path="/reservations" element={<Reservations />} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/cities" element={<Cities />} />
        <Route path="/admins" element={<Admins />} />
        <Route path="/audit" element={<AuditLog />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
