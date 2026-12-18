import { useEffect, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../lib/api";
import { toast } from "../lib/toast";
import { waktu } from "../lib/format";
import { Empty, Field, Modal, PrimaryButton, Skeleton, StatusBadge, TextInput } from "../components/ui";

export default function InventoryPage() {
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState({ total: 0, menipis: 0 });
  const [chart, setChart] = useState([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [stockIn, setStockIn] = useState(false);
  const [edit, setEdit] = useState(null);
  const [history, setHistory] = useState(null);
  const [opnameOpen, setOpnameOpen] = useState(false);
  const [opnames, setOpnames] = useState([]);
  const [opnameDetail, setOpnameDetail] = useState(null);

  async function load() {
    try {
      const [list, top, opname] = await Promise.all([api(`/inventory?q=${encodeURIComponent(q)}`), api("/inventory/top-products"), api("/inventory/opname")]);
      setRows(list.data);
      setMeta(list.meta);
      setChart(top.data);
      setOpnames(opname.data);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, [q]);

  if (!rows && !error) return <Skeleton className="h-80" />;
  if (error && !rows) return <Empty title="Gagal memuat stok" text={error} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Stok Menu</h1>
          <p className="text-sm text-stone-500">Metode: Perpetual Inventory (Finished Goods Tracking)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="h-12 rounded-2xl bg-white px-4 text-sm font-bold" onClick={() => setOpnameOpen(true)}>Stok Opname</button>
          <PrimaryButton onClick={() => setStockIn(true)}>Input Stok Masuk</PrimaryButton>
        </div>
      </div>
      <section className="grid gap-3 md:grid-cols-2">
        <article className="rounded-3xl bg-white p-5"><p className="text-sm font-bold text-stone-500">Total item menu</p><p className="text-3xl font-black">{meta.total}</p></article>
        <article className="rounded-3xl bg-white p-5"><p className="text-sm font-bold text-stone-500">Menu menipis / kritis</p><p className="text-3xl font-black">{meta.menipis}</p></article>
      </section>
      <div className="rounded-3xl bg-[#b23a1e] px-4 py-3 text-sm font-semibold text-white">Stok berkurang otomatis setiap pesanan lunas disimpan di kasir.</div>
      <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Cari menu" className="h-12 w-full rounded-2xl border border-orange-100 bg-white px-3" />
      <div className="overflow-x-auto rounded-3xl bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-stone-500"><tr><th className="px-4 py-3">Menu</th><th>Satuan</th><th>Stok</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((row) => {
              const level = Math.min(100, row.stok_minimum === 0 ? 100 : Math.round((row.jumlah_stok / (row.stok_minimum * 2)) * 100));
              return (
                <tr key={row.id_produk} className="border-t border-orange-50">
                  <td className="px-4 py-3 font-bold">{row.emoji} {row.nama_produk}</td>
                  <td>{row.satuan}</td>
                  <td className="w-48">
                    <p className="font-bold">{row.jumlah_stok}</p>
                    <div className="mt-1 h-2 rounded-full bg-orange-100"><div className="h-full rounded-full bg-[#d94f1a]" style={{ width: `${level}%` }} /></div>
                  </td>
                  <td><StatusBadge status={row.status_stok} /></td>
                  <td className="space-x-2 pr-4 text-right">
                    <button type="button" className="h-11 rounded-xl px-3 font-bold text-[#b23a1e]" onClick={() => setEdit(row)}>Edit</button>
                    <button type="button" className="h-11 rounded-xl px-3 font-bold" onClick={async () => setHistory((await api(`/inventory/movements?productId=${row.id_produk}`)).data)}>Riwayat</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <article className="rounded-3xl bg-white p-5">
        <h2 className="mb-3 font-extrabold">Tren Penjualan Menu</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart}>
              <XAxis dataKey="nama" tick={{ fontSize: 11 }} interval={0} angle={-15} height={70} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="jumlah" fill="#b23a1e" radius={8} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </article>
      <article className="rounded-3xl bg-white p-5">
        <h2 className="mb-3 font-extrabold">Riwayat Opname</h2>
        {opnames.length === 0 ? <p className="text-sm text-stone-500">Belum ada stok opname.</p> : (
          <div className="space-y-2 text-sm">
            {opnames.map((item) => (
              <button key={item.id} type="button" className="flex w-full items-center justify-between gap-3 rounded-2xl bg-orange-50 px-3 py-3 text-left" onClick={async () => setOpnameDetail((await api(`/inventory/opname/${item.id}`)).data)}>
                <span className="font-bold">{item.tanggal} · {item.nama_lengkap}</span>
                <span>Kurang {item.kurang} · Lebih {item.lebih}</span>
              </button>
            ))}
          </div>
        )}
      </article>
      {stockIn ? <StockInForm rows={rows} onClose={() => setStockIn(false)} onSaved={load} /> : null}
      {opnameOpen ? <OpnameForm rows={rows} onClose={() => setOpnameOpen(false)} onSaved={load} /> : null}
      {edit ? <AdjustForm item={edit} onClose={() => setEdit(null)} onSaved={load} /> : null}
      {opnameDetail ? (
        <Modal title={`Opname ${opnameDetail.tanggal}`} wide onClose={() => setOpnameDetail(null)}>
          <p className="mb-3 text-sm font-bold">Kurang {opnameDetail.kurang} · Lebih {opnameDetail.lebih} · {opnameDetail.nama_lengkap}</p>
          <div className="space-y-2 text-sm">
            {opnameDetail.items.filter((item) => item.selisih !== 0).map((item) => (
              <div key={item.id} className="rounded-2xl bg-orange-50 p-3">
                <p className="font-bold">{item.nama_produk} · selisih {item.selisih > 0 ? `+${item.selisih}` : item.selisih}</p>
                <p>Sistem {item.stok_sistem} → fisik {item.stok_fisik} {item.satuan}</p>
                <p className="text-stone-500">{item.keterangan || "-"}</p>
              </div>
            ))}
            {opnameDetail.items.every((item) => item.selisih === 0) ? <p>Semua stok fisik sama dengan stok sistem.</p> : null}
          </div>
        </Modal>
      ) : null}
      {history ? (
        <Modal title="Riwayat pergerakan stok" onClose={() => setHistory(null)}>
          <div className="space-y-2 text-sm">
            {history.length === 0 ? <p>Belum ada pergerakan.</p> : history.map((item) => (
              <div key={item.id} className="rounded-2xl bg-orange-50 p-3">
                <p className="font-bold">{labelPergerakan(item.tipe)} · {item.jumlah > 0 ? `+${item.jumlah}` : item.jumlah}</p>
                <p>{item.stok_sebelum} → {item.stok_sesudah} · {item.nama_lengkap}</p>
                <p className="text-stone-500">{waktu(item.dibuat_pada)} {item.catatan ? `· ${item.catatan}` : ""}</p>
              </div>
            ))}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function labelPergerakan(tipe) {
  if (tipe === "PENJUALAN") return "Keluar penjualan";
  if (tipe === "STOK_MASUK") return "Stok masuk";
  if (tipe === "PENYESUAIAN") return "Penyesuaian opname";
  if (tipe === "PEMBATALAN") return "Pembatalan";
  return tipe;
}

function StockInForm({ rows, onClose, onSaved }) {
  const [id, setId] = useState(String(rows[0]?.id_produk || ""));
  const [jumlah, setJumlah] = useState("");
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    if (!/^[1-9]\d*$/.test(jumlah.trim())) {
      setError("Format angka tidak valid!");
      return;
    }
    try {
      await api(`/inventory/${id}/stock-in`, { method: "POST", body: { jumlah: jumlah.trim() } });
      toast("ok", "Stok masuk tersimpan.");
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <Modal title="Input Stok Masuk" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <Field label="Menu">
          <select value={id} onChange={(event) => setId(event.target.value)} className="h-12 w-full rounded-2xl border border-orange-100 px-3">
            {rows.map((row) => <option key={row.id_produk} value={row.id_produk}>{row.nama_produk}</option>)}
          </select>
        </Field>
        <Field label="Jumlah"><TextInput value={jumlah} onChange={(event) => setJumlah(event.target.value)} inputMode="numeric" /></Field>
        {error ? <p className="text-sm font-semibold text-red-700">{error}</p> : null}
        <PrimaryButton type="submit" className="w-full">Simpan</PrimaryButton>
      </form>
    </Modal>
  );
}

function AdjustForm({ item, onClose, onSaved }) {
  const [jumlah, setJumlah] = useState(String(item.jumlah_stok));
  const [minimum, setMinimum] = useState(String(item.stok_minimum));
  const [alasan, setAlasan] = useState("");
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    if (!/^\d+$/.test(jumlah.trim()) || !/^\d+$/.test(minimum.trim())) {
      setError("Format angka tidak valid!");
      return;
    }
    try {
      await api(`/inventory/${item.id_produk}`, { method: "PATCH", body: { jumlah_stok: Number(jumlah), stok_minimum: Number(minimum), alasan } });
      toast("ok", "Stok berhasil diperbarui.");
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <Modal title={`Koreksi ${item.nama_produk}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <Field label="Jumlah stok hasil opname"><TextInput value={jumlah} onChange={(event) => setJumlah(event.target.value)} /></Field>
        <Field label="Stok minimum"><TextInput value={minimum} onChange={(event) => setMinimum(event.target.value)} /></Field>
        <Field label="Alasan"><TextInput value={alasan} onChange={(event) => setAlasan(event.target.value)} /></Field>
        {error ? <p className="text-sm font-semibold text-red-700">{error}</p> : null}
        <PrimaryButton type="submit" className="w-full">Simpan koreksi</PrimaryButton>
      </form>
    </Modal>
  );
}

function OpnameForm({ rows, onClose, onSaved }) {
  const [lines, setLines] = useState(rows.map((row) => ({
    id_produk: row.id_produk,
    nama_produk: row.nama_produk,
    satuan: row.satuan,
    stok_sistem: row.jumlah_stok,
    stok_fisik: String(row.jumlah_stok),
    keterangan: "",
  })));
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  function update(id, patch) {
    setLines((current) => current.map((line) => (line.id_produk === id ? { ...line, ...patch } : line)));
    setConfirm(false);
  }

  function validate() {
    for (const line of lines) {
      if (!/^\d+$/.test(String(line.stok_fisik).trim())) {
        return `Stok fisik ${line.nama_produk} harus angka 0 atau lebih.`;
      }
      const selisih = Number(line.stok_fisik) - line.stok_sistem;
      if (selisih !== 0 && line.keterangan.trim().length < 3) {
        return `Keterangan selisih wajib diisi untuk ${line.nama_produk}.`;
      }
    }
    return "";
  }

  async function save() {
    const message = validate();
    setError(message);
    if (message) {
      setConfirm(false);
      return;
    }
    setBusy(true);
    try {
      await api("/inventory/opname", {
        method: "POST",
        body: {
          items: lines.map((line) => ({
            id_produk: line.id_produk,
            stok_fisik: Number(line.stok_fisik),
            keterangan: line.keterangan.trim(),
          })),
        },
      });
      toast("ok", "Stok opname tersimpan. Stok sistem disesuaikan dengan stok fisik.");
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Stok Opname" wide onClose={onClose}>
      <p className="mb-3 text-sm text-stone-500">Hitung stok fisik menu jadi. Selisih dihitung otomatis: stok fisik dikurangi stok sistem. Setelah disimpan, stok sistem disamakan dengan stok fisik.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-stone-500">
            <tr>
              <th className="py-2">Menu</th>
              <th>Stok Sistem</th>
              <th>Stok Fisik</th>
              <th>Selisih</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => {
              const fisikValid = /^\d+$/.test(String(line.stok_fisik).trim());
              const selisih = fisikValid ? Number(line.stok_fisik) - line.stok_sistem : null;
              return (
                <tr key={line.id_produk} className="border-t border-orange-50">
                  <td className="py-2 pr-2 font-bold">{line.nama_produk}<span className="block text-xs font-medium text-stone-500">{line.satuan}</span></td>
                  <td>{line.stok_sistem}</td>
                  <td className="w-28"><TextInput value={line.stok_fisik} inputMode="numeric" onChange={(event) => update(line.id_produk, { stok_fisik: event.target.value })} /></td>
                  <td className={`font-bold ${selisih < 0 ? "text-red-700" : selisih > 0 ? "text-emerald-700" : ""}`}>{selisih == null ? "-" : selisih > 0 ? `+${selisih}` : selisih}</td>
                  <td className="w-56"><TextInput value={line.keterangan} placeholder={selisih ? "Alasan selisih" : ""} onChange={(event) => update(line.id_produk, { keterangan: event.target.value })} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {error ? <p className="mt-3 text-sm font-semibold text-red-700">{error}</p> : null}
      {confirm ? (
        <div className="mt-4 rounded-2xl bg-orange-50 p-3">
          <p className="text-sm font-bold">Simpan opname dan sesuaikan stok sistem dengan stok fisik?</p>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" className="h-12 rounded-2xl px-4 font-bold" onClick={() => setConfirm(false)}>Batal</button>
            <PrimaryButton disabled={busy} onClick={save}>{busy ? "Menyimpan..." : "Ya, simpan"}</PrimaryButton>
          </div>
        </div>
      ) : (
        <PrimaryButton className="mt-4 w-full" onClick={() => {
          const message = validate();
          setError(message);
          if (!message) setConfirm(true);
        }}>Simpan Opname</PrimaryButton>
      )}
    </Modal>
  );
}
