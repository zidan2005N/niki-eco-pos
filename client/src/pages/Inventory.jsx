import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api";

function badge(status) {
  if (status === "Kritis") return "bg-red-100 text-red-700";
  if (status === "Menipis") return "bg-amber-100 text-amber-700";
  return "bg-emerald-100 text-emerald-700";
}

export default function Inventory() {
  const [data, setData] = useState(null);
  const [tren, setTren] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ id_bahan: "", jumlah: "", catatan: "" });
  const [msg, setMsg] = useState("");

  async function load() {
    const [inv, t] = await Promise.all([
      api.get("/inventaris"),
      api.get("/inventaris/tren"),
    ]);
    setData(inv.data);
    setTren(t.data);
  }

  useEffect(() => {
    load().catch(() => setMsg("Gagal memuat inventaris"));
  }, []);

  async function submit(e) {
    e.preventDefault();
    await api.post("/inventaris/masuk", {
      id_bahan: Number(form.id_bahan),
      jumlah: Number(form.jumlah),
      catatan: form.catatan,
    });
    setOpen(false);
    setForm({ id_bahan: "", jumlah: "", catatan: "" });
    await load();
  }

  if (!data) return <p>Memuat inventory...</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold">Inventory</h1>
          <p className="text-sm text-stone-500">Pantau bahan baku dan stok menu.</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="rounded-xl bg-brand text-white font-semibold px-4 py-2"
        >
          Input Stok Masuk
        </button>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <div className="card p-5">
          <p className="text-sm text-stone-500">Total Bahan</p>
          <p className="text-2xl font-extrabold">{data.widgets.total_bahan}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-stone-500">Jenis Satuan</p>
          <p className="text-2xl font-extrabold">{data.widgets.total_satuan}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-stone-500">Stok Menipis / Kritis</p>
          <p className="text-2xl font-extrabold text-brand">{data.widgets.stok_menipis}</p>
        </div>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-orange-50 text-left">
            <tr>
              <th className="px-4 py-3">Bahan / Menu</th>
              <th>Stok</th>
              <th>Satuan</th>
              <th>Minimum</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((i) => (
              <tr key={i.id_bahan} className="border-t border-orange-50">
                <td className="px-4 py-3 font-medium">{i.nama_bahan}</td>
                <td>{Number(i.jumlah_stok)}</td>
                <td>{i.satuan}</td>
                <td>{Number(i.stok_minimum)}</td>
                <td>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge(i.status)}`}>
                    {i.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card p-5">
        <h2 className="font-bold mb-4">Tren Pemakaian Bahan</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={tren}>
              <XAxis dataKey="tanggal" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="total" fill="#c2410c" name="Pemakaian" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-20">
          <form onSubmit={submit} className="card p-6 w-full max-w-md space-y-3">
            <h3 className="font-bold text-lg">Stok Masuk</h3>
            <select
              required
              className="w-full rounded-xl border px-3 py-2"
              value={form.id_bahan}
              onChange={(e) => setForm({ ...form, id_bahan: e.target.value })}
            >
              <option value="">Pilih bahan</option>
              {data.items.map((i) => (
                <option key={i.id_bahan} value={i.id_bahan}>
                  {i.nama_bahan}
                </option>
              ))}
            </select>
            <input
              required
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Jumlah"
              className="w-full rounded-xl border px-3 py-2"
              value={form.jumlah}
              onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
            />
            <input
              placeholder="Catatan (opsional)"
              className="w-full rounded-xl border px-3 py-2"
              value={form.catatan}
              onChange={(e) => setForm({ ...form, catatan: e.target.value })}
            />
            {msg && <p className="text-sm text-red-600">{msg}</p>}
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setOpen(false)} className="px-4 py-2">
                Batal
              </button>
              <button className="rounded-xl bg-brand text-white px-4 py-2 font-semibold">Simpan</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
