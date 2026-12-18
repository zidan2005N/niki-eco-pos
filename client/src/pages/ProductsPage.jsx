import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { rupiah } from "../lib/format";
import { toast } from "../lib/toast";
import { Empty, Field, Modal, PrimaryButton, Skeleton, TextInput } from "../components/ui";

const CATEGORIES = ["Semua", "Makanan Berat", "Minuman Segar", "Snack & Tambahan"];

const EMPTY = { nama_produk: "", kategori: "Makanan Berat", harga: "", satuan: "porsi", stok_awal: "0", stok_minimum: "5", harga_modal: "", deskripsi: "", url_foto: "" };

export default function ProductsPage() {
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState({ total: 0, aktif: 0, habis: 0, page: 1, pageSize: 8 });
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("Semua");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(null);
  const [remove, setRemove] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      const result = await api(`/products?q=${encodeURIComponent(q)}&kategori=${encodeURIComponent(category)}&page=${page}&pageSize=8`);
      setRows(result.data);
      setMeta(result.meta);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, [q, category, page]);

  async function toggle(row) {
    await api(`/products/${row.id_produk}/availability`, { method: "PATCH", body: { tersedia: !row.tersedia } });
    toast("ok", row.tersedia ? "Menu ditandai habis." : "Menu tersedia lagi.");
    load();
  }

  if (!rows && !error) return <Skeleton className="h-80" />;

  return (
    <div className="space-y-5">
      <p className="text-sm font-semibold text-stone-500">Products / Manajemen Produk</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Manajemen Produk</h1>
        <PrimaryButton onClick={() => setForm({ ...EMPTY })}>Tambah Produk Baru</PrimaryButton>
      </div>
      <section className="grid gap-3 md:grid-cols-2">
        <article className="rounded-3xl bg-white p-5"><p className="text-sm font-bold text-stone-500">Total produk aktif</p><p className="text-3xl font-black">{meta.aktif}</p></article>
        <article className="rounded-3xl bg-white p-5"><p className="text-sm font-bold text-stone-500">Stok habis</p><p className="text-3xl font-black">{meta.habis}</p></article>
      </section>
      <div className="flex gap-2 overflow-auto">
        {CATEGORIES.map((item) => <button key={item} type="button" className={`h-11 shrink-0 rounded-full px-4 text-sm font-bold ${category === item ? "bg-[#b23a1e] text-white" : "bg-white"}`} onClick={() => { setCategory(item); setPage(1); }}>{item}</button>)}
      </div>
      <input value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} placeholder="Cari nama atau SKU" className="h-12 w-full rounded-2xl border border-orange-100 bg-white px-3" />
      {error ? <Empty title="Gagal memuat produk" text={error} /> : null}
      <div className="overflow-x-auto rounded-3xl bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="text-stone-500"><tr><th className="px-4 py-3">Menu</th><th>Kategori</th><th>Harga</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows?.map((row) => (
              <tr key={row.id_produk} className="border-t border-orange-50">
                <td className="px-4 py-3">
                  <p className="font-extrabold">{row.emoji} {row.nama_produk}</p>
                  <p className="text-xs text-stone-500">{row.sku} · stok {row.jumlah_stok} {row.satuan}</p>
                </td>
                <td><span className="rounded-full bg-orange-50 px-2 py-1 text-xs font-bold">{row.kategori}</span></td>
                <td className="font-bold">{rupiah(row.harga)}</td>
                <td>
                  <button type="button" className={`h-11 rounded-full px-3 text-xs font-bold ${row.tersedia ? "bg-emerald-100 text-emerald-800" : "bg-stone-200"}`} onClick={() => toggle(row)}>{row.tersedia ? "Tersedia" : "Habis"}</button>
                </td>
                <td className="space-x-2 pr-4 text-right">
                  <button type="button" className="h-11 font-bold text-[#b23a1e]" onClick={() => setForm(row)}>Edit</button>
                  <button type="button" className="h-11 font-bold text-red-700" onClick={() => setRemove(row)}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-sm font-bold">
        <span>{meta.total} produk</span>
        <div className="space-x-2">
          <button type="button" className="h-11 rounded-xl bg-white px-3" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Sebelumnya</button>
          <button type="button" className="h-11 rounded-xl bg-white px-3" disabled={page * meta.pageSize >= meta.total} onClick={() => setPage((value) => value + 1)}>Berikutnya</button>
        </div>
      </div>
      {form ? <ProductForm initial={form} onClose={() => setForm(null)} onSaved={load} /> : null}
      {remove ? (
        <Modal title="Hapus produk" onClose={() => setRemove(null)}>
          <p>Hapus {remove.nama_produk} dari katalog? Riwayat transaksi tetap tersimpan.</p>
          <PrimaryButton className="mt-4 w-full" onClick={async () => { await api(`/products/${remove.id_produk}`, { method: "DELETE" }); toast("ok", "Produk dihapus dari katalog."); setRemove(null); load(); }}>Ya, hapus</PrimaryButton>
        </Modal>
      ) : null}
    </div>
  );
}

function ProductForm({ initial, onClose, onSaved }) {
  const editing = Boolean(initial.id_produk);
  const [form, setForm] = useState({
    nama_produk: initial.nama_produk || "",
    kategori: initial.kategori || "Makanan Berat",
    harga: initial.harga ?? "",
    satuan: initial.satuan || "porsi",
    stok_awal: initial.stok_awal ?? "0",
    stok_minimum: initial.stok_minimum ?? "5",
    harga_modal: initial.harga_modal ?? "",
    deskripsi: initial.deskripsi || "",
    url_foto: initial.url_foto || "",
  });
  const [error, setError] = useState("");
  function set(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  async function save(event) {
    event.preventDefault();
    try {
      if (editing) {
        await api(`/products/${initial.id_produk}`, { method: "PATCH", body: { nama_produk: form.nama_produk, kategori: form.kategori, harga: Number(form.harga), satuan: form.satuan, deskripsi: form.deskripsi, harga_modal: form.harga_modal === "" ? null : Number(form.harga_modal) } });
      } else {
        await api("/products", { method: "POST", body: { ...form, harga: Number(form.harga), stok_awal: Number(form.stok_awal), stok_minimum: Number(form.stok_minimum), harga_modal: form.harga_modal === "" ? null : Number(form.harga_modal) } });
      }
      toast("ok", "Produk tersimpan dan langsung tampil di kasir.");
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <Modal title={editing ? "Edit produk" : "Tambah Produk Baru"} onClose={onClose}>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <Field label="Nama menu"><TextInput value={form.nama_produk} onChange={(event) => set("nama_produk", event.target.value)} required /></Field>
        <Field label="Kategori">
          <select value={form.kategori} onChange={(event) => set("kategori", event.target.value)} className="h-12 w-full rounded-2xl border border-orange-100 px-3">
            {CATEGORIES.filter((item) => item !== "Semua").map((item) => <option key={item}>{item}</option>)}
          </select>
        </Field>
        <Field label="Harga"><TextInput value={form.harga} onChange={(event) => set("harga", event.target.value)} inputMode="numeric" required /></Field>
        <Field label="Harga modal (opsional)"><TextInput value={form.harga_modal} onChange={(event) => set("harga_modal", event.target.value)} /></Field>
        <Field label="Satuan"><TextInput value={form.satuan} onChange={(event) => set("satuan", event.target.value)} /></Field>
        {!editing ? <Field label="Stok awal"><TextInput value={form.stok_awal} onChange={(event) => set("stok_awal", event.target.value)} /></Field> : null}
        {!editing ? <Field label="Stok minimum"><TextInput value={form.stok_minimum} onChange={(event) => set("stok_minimum", event.target.value)} /></Field> : null}
        <Field label="URL foto"><TextInput value={form.url_foto} onChange={(event) => set("url_foto", event.target.value)} placeholder="https://" /></Field>
        <div className="sm:col-span-2"><Field label="Deskripsi"><TextInput value={form.deskripsi} onChange={(event) => set("deskripsi", event.target.value)} /></Field></div>
        {error ? <p className="text-sm font-semibold text-red-700 sm:col-span-2">{error}</p> : null}
        <PrimaryButton type="submit" className="sm:col-span-2">Simpan</PrimaryButton>
      </form>
    </Modal>
  );
}
