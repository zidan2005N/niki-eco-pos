import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Search, Trash2 } from "lucide-react";
import api, { formatRupiah } from "../api";

export default function POS() {
  const [produk, setProduk] = useState([]);
  const [kategori, setKategori] = useState(["Semua"]);
  const [filter, setFilter] = useState("Semua");
  const [q, setQ] = useState("");
  const [cart, setCart] = useState([]);
  const [metode, setMetode] = useState("Cash");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [p, k] = await Promise.all([
      api.get("/produk", { params: { availableOnly: true, q, kategori: filter } }),
      api.get("/produk/kategori"),
    ]);
    setProduk(p.data);
    setKategori(["Semua", ...k.data]);
  }

  useEffect(() => {
    load().catch(() => setMsg("Gagal memuat katalog"));
  }, [filter, q]);

  function add(p) {
    setCart((c) => {
      const i = c.find((x) => x.id_produk === p.id_produk);
      if (i) return c.map((x) => (x.id_produk === p.id_produk ? { ...x, jumlah: x.jumlah + 1 } : x));
      return [...c, { ...p, jumlah: 1 }];
    });
  }

  function qty(id, d) {
    setCart((c) =>
      c
        .map((x) => (x.id_produk === id ? { ...x, jumlah: x.jumlah + d } : x))
        .filter((x) => x.jumlah > 0)
    );
  }

  const subtotal = useMemo(
    () => cart.reduce((s, i) => s + Number(i.harga) * i.jumlah, 0),
    [cart]
  );

  async function bayar() {
    setMsg("");
    setBusy(true);
    try {
      const { data } = await api.post("/transaksi", {
        metode_pembayaran: metode,
        items: cart.map((i) => ({ id_produk: i.id_produk, jumlah: i.jumlah })),
      });
      setMsg(`Transaksi #${data.id_transaksi} berhasil. Total ${formatRupiah(data.total_harga)}`);
      setCart([]);
    } catch (e) {
      setMsg(e.response?.data?.message || "Pembayaran gagal");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid lg:grid-cols-[1fr_380px] gap-4 min-h-[calc(100vh-3.5rem)]">
      <section className="space-y-4">
        <div>
          <h1 className="text-2xl font-extrabold">Point of Sales</h1>
          <p className="text-sm text-stone-500">Katalog menu Niki Eco · non-PPN</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <div className="relative flex-1 min-w-56">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              className="w-full rounded-xl border border-stone-200 pl-9 pr-3 py-2"
              placeholder="Cari menu..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          {kategori.map((k) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`rounded-full px-4 py-2 text-sm font-medium ${
                filter === k ? "bg-brand text-white" : "bg-white border border-orange-100"
              }`}
            >
              {k}
            </button>
          ))}
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {produk.map((p) => (
            <article key={p.id_produk} className="card overflow-hidden">
              <div className="h-32 bg-orange-50">
                {p.foto_url ? (
                  <img src={p.foto_url} alt="" className="w-full h-full object-cover" />
                ) : null}
              </div>
              <div className="p-3">
                <p className="text-xs text-brand font-semibold">{p.kategori}</p>
                <h3 className="font-bold">{p.nama_produk}</h3>
                <div className="flex items-center justify-between mt-2">
                  <span className="font-extrabold">{formatRupiah(p.harga)}</span>
                  <button
                    onClick={() => add(p)}
                    className="h-9 w-9 rounded-full bg-brand text-white flex items-center justify-center"
                    aria-label={`Tambah ${p.nama_produk}`}
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <aside className="card p-5 h-fit sticky top-6 space-y-4">
        <h2 className="font-bold text-lg">Keranjang Belanja</h2>
        {cart.length === 0 && <p className="text-sm text-stone-500">Belum ada menu.</p>}
        <div className="space-y-3 max-h-72 overflow-auto">
          {cart.map((i) => (
            <div key={i.id_produk} className="flex items-center gap-2">
              <div className="flex-1">
                <p className="text-sm font-semibold">{i.nama_produk}</p>
                <p className="text-xs text-stone-500">{formatRupiah(i.harga)}</p>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => qty(i.id_produk, -1)} className="h-7 w-7 rounded-lg bg-stone-100">
                  <Minus size={14} className="mx-auto" />
                </button>
                <span className="w-6 text-center text-sm font-bold">{i.jumlah}</span>
                <button onClick={() => qty(i.id_produk, 1)} className="h-7 w-7 rounded-lg bg-stone-100">
                  <Plus size={14} className="mx-auto" />
                </button>
              </div>
              <button onClick={() => setCart((c) => c.filter((x) => x.id_produk !== i.id_produk))}>
                <Trash2 size={14} className="text-stone-400" />
              </button>
            </div>
          ))}
        </div>
        <div className="border-t border-orange-100 pt-3 space-y-1 text-sm">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
          <div className="flex justify-between text-stone-500">
            <span>PPN</span>
            <span>Tidak dikenakan</span>
          </div>
          <div className="flex justify-between font-extrabold text-lg">
            <span>Total</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {["Cash", "Transfer", "QRIS"].map((m) => (
            <button
              key={m}
              onClick={() => setMetode(m)}
              className={`rounded-xl py-2 text-sm font-semibold border ${
                metode === m ? "bg-brand text-white border-brand" : "bg-white border-orange-100"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <button
          disabled={!cart.length || busy}
          onClick={bayar}
          className="w-full rounded-xl bg-brand text-white font-bold py-3 disabled:opacity-50"
        >
          {busy ? "Memproses..." : "Bayar Sekarang"}
        </button>
        {msg && <p className="text-sm text-stone-600">{msg}</p>}
      </aside>
    </div>
  );
}
