import { useEffect, useState } from "react";
import api, { formatRupiah } from "../api";

const empty = {
  nama_produk: "",
  harga: "",
  kategori: "Mie Ayam",
  foto_url: "",
  tersedia: true,
};

export default function Products() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [open, setOpen] = useState(false);

  async function load() {
    const { data } = await api.get("/produk");
    setItems(data);
  }

  useEffect(() => {
    load();
  }, []);

  async function save(e) {
    e.preventDefault();
    const payload = {
      ...form,
      harga: Number(form.harga),
      tersedia: !!form.tersedia,
    };
    if (editId) await api.put(`/produk/${editId}`, payload);
    else await api.post("/produk", payload);
    setOpen(false);
    setEditId(null);
    setForm(empty);
    await load();
  }

  async function toggle(p) {
    await api.patch(`/produk/${p.id_produk}/tersedia`, { tersedia: !p.tersedia });
    await load();
  }

  async function remove(id) {
    if (!confirm("Hapus menu ini?")) return;
    await api.delete(`/produk/${id}`);
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-extrabold">Products</h1>
          <p className="text-sm text-stone-500">CRUD katalog menu. Toggle ketersediaan langsung ke POS kasir.</p>
        </div>
        <button
          className="rounded-xl bg-brand text-white font-semibold px-4 py-2"
          onClick={() => {
            setEditId(null);
            setForm(empty);
            setOpen(true);
          }}
        >
          Tambah Menu
        </button>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((p) => (
          <article key={p.id_produk} className="card overflow-hidden">
            <div className="h-36 bg-orange-50">
              {p.foto_url ? <img src={p.foto_url} alt="" className="w-full h-full object-cover" /> : null}
            </div>
            <div className="p-4 space-y-3">
              <div className="flex justify-between gap-2">
                <div>
                  <p className="text-xs text-brand font-semibold">{p.kategori}</p>
                  <h3 className="font-bold">{p.nama_produk}</h3>
                  <p className="font-extrabold">{formatRupiah(p.harga)}</p>
                </div>
                <label className="text-xs font-semibold flex flex-col items-end gap-1">
                  {p.tersedia ? "Tersedia" : "Habis"}
                  <input
                    type="checkbox"
                    checked={!!p.tersedia}
                    onChange={() => toggle(p)}
                    className="h-5 w-9 accent-brand"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <button
                  className="flex-1 rounded-xl border py-2 text-sm"
                  onClick={() => {
                    setEditId(p.id_produk);
                    setForm({
                      nama_produk: p.nama_produk,
                      harga: p.harga,
                      kategori: p.kategori,
                      foto_url: p.foto_url || "",
                      tersedia: !!p.tersedia,
                    });
                    setOpen(true);
                  }}
                >
                  Edit
                </button>
                <button className="flex-1 rounded-xl border py-2 text-sm text-red-600" onClick={() => remove(p.id_produk)}>
                  Hapus
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-20">
          <form onSubmit={save} className="card p-6 w-full max-w-md space-y-3">
            <h3 className="font-bold text-lg">{editId ? "Edit Menu" : "Tambah Menu"}</h3>
            <input
              required
              className="w-full rounded-xl border px-3 py-2"
              placeholder="Nama produk"
              value={form.nama_produk}
              onChange={(e) => setForm({ ...form, nama_produk: e.target.value })}
            />
            <input
              required
              type="number"
              min="0"
              className="w-full rounded-xl border px-3 py-2"
              placeholder="Harga"
              value={form.harga}
              onChange={(e) => setForm({ ...form, harga: e.target.value })}
            />
            <input
              required
              className="w-full rounded-xl border px-3 py-2"
              placeholder="Kategori"
              value={form.kategori}
              onChange={(e) => setForm({ ...form, kategori: e.target.value })}
            />
            <input
              className="w-full rounded-xl border px-3 py-2"
              placeholder="URL foto"
              value={form.foto_url}
              onChange={(e) => setForm({ ...form, foto_url: e.target.value })}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.tersedia}
                onChange={(e) => setForm({ ...form, tersedia: e.target.checked })}
              />
              Tersedia di POS
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)}>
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
