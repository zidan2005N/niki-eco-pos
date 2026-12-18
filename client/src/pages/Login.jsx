import { useState } from "react";
import { Eye, EyeOff, Soup } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [nama, setNama] = useState("");
  const [sandi, setSandi] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(nama, sandi);
      navigate(user.peran === "Kasir" ? "/pos" : "/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Gagal masuk.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-ink text-white p-12">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-brand flex items-center justify-center">
            <Soup />
          </div>
          <span className="font-extrabold text-xl">Niki Eco POS</span>
        </div>
        <div>
          <h1 className="text-4xl font-extrabold leading-tight">
            Kasir cepat untuk
            <br />
            Warung Mie Ayam Niki Eco
          </h1>
          <p className="mt-4 text-stone-300 max-w-md">
            Transaksi, stok, dan laporan harian dalam satu sistem — tanpa PPN, tanpa antrean panjang.
          </p>
        </div>
        <p className="text-sm text-stone-500">Politeknik Caltex Riau · Project Akhir 2026</p>
      </div>
      <div className="flex items-center justify-center p-8 bg-cream">
        <form onSubmit={onSubmit} className="w-full max-w-md card p-8 space-y-5">
          <div>
            <h2 className="text-2xl font-extrabold">Masuk ke sistem</h2>
            <p className="text-sm text-stone-500 mt-1">Gunakan akun Pemilik atau Kasir.</p>
          </div>
          {error && (
            <div className="rounded-xl bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>
          )}
          <label className="block text-sm font-medium">
            Nama pengguna
            <input
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:ring-2 focus:ring-brand/30"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="pemilik atau kasir"
              autoComplete="username"
            />
          </label>
          <label className="block text-sm font-medium">
            Kata sandi
            <div className="mt-1 relative">
              <input
                type={show ? "text" : "password"}
                className="w-full rounded-xl border border-stone-200 px-3 py-2.5 pr-11 outline-none focus:ring-2 focus:ring-brand/30"
                value={sandi}
                onChange={(e) => setSandi(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500"
                onClick={() => setShow((s) => !s)}
                aria-label="Toggle password"
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
          <button
            disabled={loading}
            className="w-full rounded-xl bg-brand hover:bg-brand-dark text-white font-semibold py-2.5 disabled:opacity-60"
          >
            {loading ? "Memproses..." : "Masuk"}
          </button>
          <p className="text-xs text-stone-400">
            Demo: pemilik / pemilik123 · kasir / kasir123
          </p>
        </form>
      </div>
    </div>
  );
}
