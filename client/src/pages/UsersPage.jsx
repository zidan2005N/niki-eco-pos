import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { toast } from "../lib/toast";
import { waktu } from "../lib/format";
import { Field, Modal, PrimaryButton, Skeleton, TextInput } from "../components/ui";
import { useAuth } from "../AuthContext";

export default function UsersPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(false);
  const [temp, setTemp] = useState("");

  async function load() {
    const result = await api("/users");
    setRows(result.data);
  }
  useEffect(() => { load(); }, []);

  async function toggle(row) {
    await api(`/users/${row.id_pengguna}`, { method: "PATCH", body: { aktif: !row.aktif } });
    toast("ok", row.aktif ? "Akun dinonaktifkan dan sesinya dicabut." : "Akun diaktifkan.");
    load();
  }

  async function reset(row) {
    const result = await api(`/users/${row.id_pengguna}/reset-password`, { method: "POST", body: {} });
    setTemp(`${row.nama_pengguna}: ${result.data.kata_sandi_sementara}`);
    load();
  }

  if (!rows) return <Skeleton className="h-64" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black">Pengguna</h1>
        <PrimaryButton onClick={() => setOpen(true)}>Tambah Kasir</PrimaryButton>
      </div>
      {temp ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold">Sandi sementara (ditampilkan sekali): {temp}</p> : null}
      <div className="overflow-x-auto rounded-3xl bg-white">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="text-stone-500"><tr><th className="px-4 py-3">Nama</th><th>Peran</th><th>Status</th><th>Login terakhir</th><th></th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id_pengguna} className="border-t border-orange-50">
                <td className="px-4 py-3"><p className="font-extrabold">{row.nama_lengkap}</p><p className="text-xs text-stone-500">{row.nama_pengguna}</p></td>
                <td>{row.peran === "PEMILIK" ? "Pemilik" : "Kasir"}</td>
                <td>{row.aktif ? "Aktif" : "Nonaktif"}</td>
                <td>{waktu(row.terakhir_login)}</td>
                <td className="space-x-2 pr-4 text-right">
                  {row.id_pengguna !== user.id_pengguna ? <button type="button" className="h-11 font-bold" onClick={() => toggle(row)}>{row.aktif ? "Nonaktifkan" : "Aktifkan"}</button> : null}
                  <button type="button" className="h-11 font-bold text-[#b23a1e]" onClick={() => reset(row)}>Reset sandi</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open ? <CreateUser onClose={() => setOpen(false)} onSaved={load} /> : null}
    </div>
  );
}

function CreateUser({ onClose, onSaved }) {
  const [form, setForm] = useState({ nama_pengguna: "", nama_lengkap: "", kata_sandi: "" });
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    try {
      await api("/users", { method: "POST", body: form });
      toast("ok", "Akun kasir dibuat. Pengguna wajib ganti sandi saat masuk.");
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <Modal title="Tambah Kasir" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <Field label="Username"><TextInput value={form.nama_pengguna} onChange={(event) => setForm({ ...form, nama_pengguna: event.target.value })} /></Field>
        <Field label="Nama lengkap"><TextInput value={form.nama_lengkap} onChange={(event) => setForm({ ...form, nama_lengkap: event.target.value })} /></Field>
        <Field label="Kata sandi awal"><TextInput type="password" value={form.kata_sandi} onChange={(event) => setForm({ ...form, kata_sandi: event.target.value })} /></Field>
        {error ? <p className="text-sm font-semibold text-red-700">{error}</p> : null}
        <PrimaryButton type="submit" className="w-full">Simpan</PrimaryButton>
      </form>
    </Modal>
  );
}
