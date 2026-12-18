import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./AuthContext";
import Layout from "./components/Layout";
import { ToastHost } from "./components/ui";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import PosPage from "./pages/PosPage";
import InventoryPage from "./pages/InventoryPage";
import ProductsPage from "./pages/ProductsPage";
import ReportsPage from "./pages/ReportsPage";
import UsersPage from "./pages/UsersPage";
import AccountPage from "./pages/AccountPage";
import NotFoundPage from "./pages/NotFoundPage";

function homeOf(user) {
  return user?.peran === "KASIR" ? "/pos" : "/dashboard";
}

function Guard({ roles, children }) {
  const { user, ready } = useAuth();
  if (!ready) return <div className="grid min-h-screen place-items-center text-sm font-semibold text-stone-500">Memuat sesi...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.wajib_ganti_sandi) return <Navigate to="/akun" replace />;
  if (roles && !roles.includes(user.peran)) return <Navigate to={homeOf(user)} replace />;
  return children;
}

export default function App() {
  const { user, ready } = useAuth();
  return (
    <>
      <ToastHost />
      <Routes>
        <Route path="/login" element={ready && user ? <Navigate to={user.wajib_ganti_sandi ? "/akun" : homeOf(user)} replace /> : <LoginPage />} />
        <Route path="/akun" element={!ready ? null : !user ? <Navigate to="/login" replace /> : <AccountPage />} />
        <Route
          path="/"
          element={
            <Guard>
              <Layout>
                <OutletHome />
              </Layout>
            </Guard>
          }
        />
        <Route path="/dashboard" element={<Guard roles={["PEMILIK"]}><Shell><DashboardPage /></Shell></Guard>} />
        <Route path="/pos" element={<Guard roles={["PEMILIK", "KASIR"]}><Shell><PosPage /></Shell></Guard>} />
        <Route path="/inventory" element={<Guard roles={["PEMILIK"]}><Shell><InventoryPage /></Shell></Guard>} />
        <Route path="/products" element={<Guard roles={["PEMILIK"]}><Shell><ProductsPage /></Shell></Guard>} />
        <Route path="/reports" element={<Guard roles={["PEMILIK"]}><Shell><ReportsPage /></Shell></Guard>} />
        <Route path="/pengguna" element={<Guard roles={["PEMILIK"]}><Shell><UsersPage /></Shell></Guard>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}

function Shell({ children }) {
  return <Layout>{children}</Layout>;
}

function OutletHome() {
  const { user } = useAuth();
  return <Navigate to={homeOf(user)} replace />;
}
