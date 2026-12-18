import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../AuthContext";
import { Modal, PrimaryButton } from "../components/ui";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (!username.trim() || !password) {
      setError("Username dan kata sandi wajib diisi.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const user = await login(username.trim(), password);
      navigate(user.wajib_ganti_sandi ? "/akun" : user.peran === "KASIR" ? "/pos" : "/dashboard");
    } catch (err) {
      setError(err.message || "Username atau password salah.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top,_#ffd7c2,_#fff4f0_55%)] px-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-[32px] bg-white p-6 shadow-xl shadow-orange-100 sm:p-8">
        <img src="/logo-niki-eco.jpg" alt="Niki Eco" className="mx-auto h-24 w-auto object-contain" />
        <p className="mt-1 text-center text-sm font-semibold text-stone-500">Culinary POS · Warung Mie Ayam</p>
        <h1 className="mt-6 text-center text-2xl font-extrabold">Selamat Datang di NIKIECO</h1>
        <label className="mt-6 block text-sm font-bold">
          Username atau email
          <input value={username} onChange={(event) => setUsername(event.target.value)} className="mt-1 h-12 w-full rounded-2xl border border-orange-100 bg-orange-50/50 px-3" autoComplete="username" />
        </label>
        <label className="mt-4 block text-sm font-bold">
          Kata sandi
          <span className="relative mt-1 block">
            <input value={password} onChange={(event) => setPassword(event.target.value)} type={show ? "text" : "password"} className="h-12 w-full rounded-2xl border border-orange-100 bg-orange-50/50 px-3 pr-12" autoComplete="current-password" />
            <button type="button" className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-xl text-stone-600" onClick={() => setShow((value) => !value)} aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>
        <button type="button" className="mt-3 text-sm font-bold text-[#b23a1e]" onClick={() => setDialog("lupa")}>Lupa Password?</button>
        {error ? <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p> : null}
        <PrimaryButton type="submit" className="mt-4 w-full" disabled={busy}>{busy ? "Memeriksa..." : "Masuk Sekarang"}</PrimaryButton>
        <button type="button" className="mt-3 h-12 w-full rounded-2xl border border-orange-200 font-bold text-[#b23a1e]" onClick={() => setDialog("admin")}>Hubungi Admin</button>
      </form>
      {dialog ? (
        <Modal title={dialog === "lupa" ? "Lupa Password?" : "Hubungi Admin"} onClose={() => setDialog("")}>
          <p>Hubungi Pemilik untuk mereset kata sandi.</p>
          <PrimaryButton className="mt-5 w-full" onClick={() => setDialog("")}>Mengerti</PrimaryButton>
        </Modal>
      ) : null}
    </div>
  );
}
