import { Navigate, Route, Routes } from "react-router-dom";
import { getToken } from "./api";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Shops from "./pages/Shops";
import ShopForm from "./pages/ShopForm";
import Plans from "./pages/Plans";
import Reservations from "./pages/Reservations";

function RequireAuth({ children }: { children: React.ReactNode }) {
  if (!getToken()) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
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
        <Route path="/plans" element={<Plans />} />
        <Route path="/reservations" element={<Reservations />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
