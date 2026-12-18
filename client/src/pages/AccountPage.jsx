import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { api } from "../lib/api";
import { toast } from "../lib/toast";
import { PrimaryButton } from "../components/ui";

export default function AccountPage() {
  const { user, refresh, logout } = useAuth();
  const navigate = useNavigate();
  const [sandiLama, setSandiLama] = useState("");
  const [sandiBaru, setSandiBaru] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/auth/change-password", { method: "POST", body: { sandi_lama: sandiLama, sandi_baru: sandiBaru } });
      toast("ok", "Kata sandi berhasil diganti.");
      await refresh();
      navigate(user.peran === "KASIR" ? "/pos" : "/dashboard");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-[#fff4f0] px-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-[32px] bg-white p-6 shadow-xl">
        <p className="text-sm font-bold text-[#b23a1e]">{user?.nama_lengkap}</p>
        <h1 className="mt-1 text-2xl font-extrabold">Ganti kata sandi</h1>
        {user?.wajib_ganti_sandi ? <p className="mt-2 text-sm text-stone-600">Akun ini wajib mengganti kata sandi sebelum masuk ke kasir.</p> : null}
        <label className="mt-5 block text-sm font-bold">Kata sandi lama<input value={sandiLama} onChange={(event) => setSandiLama(event.target.value)} type="password" className="mt-1 h-12 w-full rounded-2xl border border-orange-100 px-3" /></label>
        <label className="mt-3 block text-sm font-bold">Kata sandi baru<input value={sandiBaru} onChange={(event) => setSandiBaru(event.target.value)} type="password" className="mt-1 h-12 w-full rounded-2xl border border-orange-100 px-3" /></label>
        <p className="mt-2 text-xs text-stone-500">Minimal 12 karakter. Tidak harus campuran simbol.</p>
        {error ? <p className="mt-3 text-sm font-semibold text-red-700">{error}</p> : null}
        <PrimaryButton type="submit" className="mt-4 w-full">Simpan kata sandi</PrimaryButton>
        <button type="button" className="mt-3 h-12 w-full font-bold text-stone-500" onClick={async () => { await logout(); navigate("/login"); }}>Logout</button>
      </form>
    </div>
  );
}
