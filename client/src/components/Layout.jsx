import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { BarChart3, Boxes, LayoutDashboard, LogOut, Menu, Package, ShoppingCart, Users, X } from "lucide-react";
import { useAuth } from "../AuthContext";
import { Modal, PrimaryButton } from "./ui";

const LINKS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["PEMILIK"] },
  { to: "/pos", label: "POS", icon: ShoppingCart, roles: ["PEMILIK", "KASIR"] },
  { to: "/inventory", label: "Inventory", icon: Boxes, roles: ["PEMILIK"] },
  { to: "/products", label: "Products", icon: Package, roles: ["PEMILIK"] },
  { to: "/reports", label: "Reports", icon: BarChart3, roles: ["PEMILIK"] },
  { to: "/pengguna", label: "Pengguna", icon: Users, roles: ["PEMILIK"] },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const navigate = useNavigate();
  const links = LINKS.filter((link) => link.roles.includes(user.peran));

  async function confirmLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className={`fixed inset-y-0 left-0 z-40 w-[260px] bg-[#3f1d16] text-white transition lg:static ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="flex items-center justify-between px-5 py-5">
          <div>
            <img src="/logo-niki-eco.jpg" alt="Niki Eco" className="h-14 w-auto rounded-lg bg-white object-contain px-1" />
            <p className="mt-2 text-xs font-medium text-orange-100">Culinary POS</p>
          </div>
          <button type="button" className="grid h-11 w-11 place-items-center rounded-xl lg:hidden" onClick={() => setOpen(false)} aria-label="Tutup menu">
            <X />
          </button>
        </div>
        <nav className="space-y-1 px-3">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={() => setOpen(false)}
              className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-bold ${isActive ? "bg-[#d94f1a]" : "hover:bg-white/10"}`}
            >
              <link.icon size={18} />
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="absolute bottom-0 w-full p-3">
          <button type="button" className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-bold hover:bg-white/10" onClick={() => setConfirm(true)}>
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>
      {open ? <button type="button" className="fixed inset-0 z-30 bg-black/40 lg:hidden" aria-label="Tutup menu" onClick={() => setOpen(false)} /> : null}
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-orange-100 bg-[#fff4f0]/95 px-4 py-3 backdrop-blur">
          <button type="button" className="grid h-11 w-11 place-items-center rounded-2xl bg-white lg:hidden" onClick={() => setOpen(true)} aria-label="Buka menu">
            <Menu />
          </button>
          <button type="button" className="ml-auto text-right" onClick={() => navigate("/akun")}>
            <p className="font-extrabold leading-tight">{user.nama_lengkap}</p>
            <p className="text-xs font-semibold text-[#b23a1e]">{user.peran === "PEMILIK" ? "Pemilik" : "Kasir"} · ganti sandi</p>
          </button>
        </header>
        <main className="px-4 py-5 sm:px-6">{children}</main>
      </div>
      {confirm ? (
        <Modal title="Keluar dari sistem" onClose={() => setConfirm(false)}>
          <p className="text-stone-600">Apakah Anda yakin ingin keluar?</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="h-12 rounded-2xl px-4 font-bold" onClick={() => setConfirm(false)}>Batal</button>
            <PrimaryButton onClick={confirmLogout}>Ya, keluar</PrimaryButton>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
