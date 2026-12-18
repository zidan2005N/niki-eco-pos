import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Printer, Search, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { antrian, rupiah, waktu } from "../lib/format";
import { toast } from "../lib/toast";
import { Empty, Modal, PrimaryButton, Skeleton, StatusBadge } from "../components/ui";

const CATEGORIES = ["Semua", "Makanan Berat", "Minuman Segar", "Snack & Tambahan"];
const PHONE = /^(08\d{8,12}|\+62\d{8,12})$/;

function customerError(name, phone, table) {
  if (!name.trim()) return "Nama customer wajib diisi.";
  const hp = phone.trim().replace(/[\s-]/g, "");
  const digits = hp.replace(/\D/g, "");
  if (!PHONE.test(hp) || digits.length < 10 || digits.length > 14) {
    return "No. HP customer wajib diisi dengan format 08xx atau +62xx (10–14 digit).";
  }
  if (!table.trim()) return "No. meja wajib diisi.";
  return "";
}

export default function PosPage() {
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState("Semua");
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState("");
  const [phone, setPhone] = useState("");
  const [table, setTable] = useState("");
  const [formError, setFormError] = useState("");
  const [orderType, setOrderType] = useState("MAKAN_DITEMPAT");
  const [payOpen, setPayOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [orders, setOrders] = useState([]);
  const [receipt, setReceipt] = useState(null);
  const [idem, setIdem] = useState("");

  async function loadMenu() {
    try {
      const result = await api("/pos/menu");
      setMenu(result.data);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadOrders() {
    const result = await api("/orders?pageSize=12");
    setOrders(result.data);
  }

  useEffect(() => { loadMenu(); }, []);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const visible = useMemo(() => menu.filter((item) => {
    const matchCategory = category === "Semua" || item.kategori === category;
    const matchQuery = item.nama_produk.toLowerCase().includes(debounced.trim().toLowerCase());
    return matchCategory && matchQuery;
  }), [menu, category, debounced]);

  const subtotal = cart.reduce((sum, item) => sum + item.harga * item.jumlah, 0);

  function add(item) {
    if (item.habis) return;
    setCart((current) => {
      const found = current.find((entry) => entry.id_produk === item.id_produk);
      if (!found) return [...current, { ...item, jumlah: 1 }];
      if (found.jumlah >= item.jumlah_stok) return current;
      return current.map((entry) => entry.id_produk === item.id_produk ? { ...entry, jumlah: entry.jumlah + 1 } : entry);
    });
  }

  function changeQty(id, delta) {
    setCart((current) => current.flatMap((item) => {
      if (item.id_produk !== id) return [item];
      const source = menu.find((menuItem) => menuItem.id_produk === id);
      const next = item.jumlah + delta;
      if (next <= 0) return [];
      if (source && next > source.jumlah_stok) return [item];
      return [{ ...item, jumlah: next }];
    }));
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-black">Kasir</h1>
          <button type="button" className="h-11 rounded-2xl bg-white px-4 text-sm font-bold" onClick={async () => { await loadOrders(); setOrdersOpen(true); }}>Pesanan Terbaru</button>
        </div>
        <div className="relative mb-3">
          <Search className="absolute left-3 top-3.5 text-stone-400" size={18} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama menu" className="h-12 w-full rounded-2xl border border-orange-100 bg-white pl-10 pr-3" />
        </div>
        <div className="mb-4 flex gap-2 overflow-auto">
          {CATEGORIES.map((item) => (
            <button key={item} type="button" className={`h-11 shrink-0 rounded-full px-4 text-sm font-bold ${category === item ? "bg-[#b23a1e] text-white" : "bg-white"}`} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
        {loading ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-40" />)}</div> : null}
        {error ? <Empty title="Menu gagal dimuat" text={error} /> : null}
        {!loading && visible.length === 0 ? <Empty title="Menu tidak ditemukan" text="Coba kata kunci lain." /> : null}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => (
            <article key={item.id_produk} className={`rounded-3xl bg-white p-4 shadow-sm ${item.habis ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-orange-50 text-2xl" aria-hidden>{item.emoji}</span>
                {item.habis ? <StatusBadge status="Habis" /> : <span className="text-xs font-bold text-stone-500">{item.jumlah_stok} {item.satuan}</span>}
              </div>
              <h2 className="mt-3 font-extrabold">{item.nama_produk}</h2>
              <p className="line-clamp-2 text-sm text-stone-500">{item.deskripsi}</p>
              <div className="mt-3 flex items-center justify-between">
                <p className="font-black text-[#b23a1e]">{rupiah(item.harga)}</p>
                <button type="button" disabled={item.habis} aria-label={`Tambah ${item.nama_produk}`} className="grid h-11 w-11 place-items-center rounded-2xl bg-[#d94f1a] text-white disabled:bg-stone-300" onClick={() => add(item)}><Plus size={18} /></button>
              </div>
            </article>
          ))}
        </div>
      </section>
      <aside className="h-fit rounded-[28px] bg-white p-4 shadow-sm xl:sticky xl:top-20">
        <h2 className="text-lg font-black">Keranjang Belanja</h2>
        <label className="mt-3 block text-sm font-bold">Nama Customer
          <input value={customer} onChange={(event) => setCustomer(event.target.value)} className="mt-1 h-11 w-full rounded-2xl border border-orange-100 px-3" />
        </label>
        <label className="mt-3 block text-sm font-bold">No. HP Customer
          <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" placeholder="08xx atau +62xx" className="mt-1 h-11 w-full rounded-2xl border border-orange-100 px-3" />
        </label>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-bold">
          <button type="button" className={`h-11 rounded-2xl ${orderType === "MAKAN_DITEMPAT" ? "bg-[#3f1d16] text-white" : "bg-orange-50"}`} onClick={() => setOrderType("MAKAN_DITEMPAT")}>Makan di Tempat</button>
          <button type="button" className={`h-11 rounded-2xl ${orderType === "BAWA_PULANG" ? "bg-[#3f1d16] text-white" : "bg-orange-50"}`} onClick={() => setOrderType("BAWA_PULANG")}>Bawa Pulang</button>
        </div>
        <label className="mt-3 block text-sm font-bold">No. Meja
          <input value={table} onChange={(event) => setTable(event.target.value)} placeholder="Wajib diisi" className="mt-1 h-11 w-full rounded-2xl border border-orange-100 px-3" />
        </label>
        {cart.length === 0 ? (
          <div className="my-8 text-center">
            <p className="text-4xl">🧺</p>
            <p className="mt-2 font-extrabold">Keranjang Kosong</p>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {cart.map((item) => (
              <li key={item.id_produk} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{item.nama_produk}</p>
                  <p className="text-sm text-stone-500">{rupiah(item.harga * item.jumlah)}</p>
                </div>
                <button type="button" className="grid h-11 w-11 place-items-center rounded-xl bg-orange-50" aria-label="Kurangi" onClick={() => changeQty(item.id_produk, -1)}><Minus size={16} /></button>
                <span className="w-6 text-center font-black">{item.jumlah}</span>
                <button type="button" className="grid h-11 w-11 place-items-center rounded-xl bg-orange-50" aria-label="Tambah jumlah" onClick={() => changeQty(item.id_produk, 1)}><Plus size={16} /></button>
                <button type="button" className="grid h-11 w-11 place-items-center rounded-xl text-red-700" aria-label="Hapus item" onClick={() => setCart((current) => current.filter((entry) => entry.id_produk !== item.id_produk))}><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><strong>{rupiah(subtotal)}</strong></div>
          <div className="flex justify-between text-lg"><span>Total</span><strong>{rupiah(subtotal)}</strong></div>
        </div>
        {formError ? <p className="mt-3 text-sm font-semibold text-red-700">{formError}</p> : null}
        <PrimaryButton className="mt-4 w-full" disabled={cart.length === 0} onClick={() => {
          const message = customerError(customer, phone, table);
          setFormError(message);
          if (message) return;
          setIdem(crypto.randomUUID());
          setPayOpen(true);
        }}>Bayar Sekarang</PrimaryButton>
      </aside>
      {payOpen ? <PaymentDialog total={subtotal} idem={idem} payload={{ items: cart.map((item) => ({ id_produk: item.id_produk, jumlah: item.jumlah })), nama_customer: customer.trim(), nama_pelanggan: customer.trim(), no_hp_customer: phone.trim().replace(/[\s-]/g, ""), keterangan_meja: table.trim(), tipe_pesanan: orderType }} onClose={() => setPayOpen(false)} onPaid={(order) => { setReceipt(order); setCart([]); setCustomer(""); setPhone(""); setTable(""); setPayOpen(false); loadMenu(); }} /> : null}
      {ordersOpen ? <OrdersDrawer orders={orders} onClose={() => setOrdersOpen(false)} onChanged={loadOrders} /> : null}
      {receipt ? <Receipt order={receipt} onClose={() => setReceipt(null)} /> : null}
    </div>
  );
}

function PaymentDialog({ total, payload, idem, onClose, onPaid }) {
  const [method, setMethod] = useState("TUNAI");
  const [cash, setCash] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const received = Number(cash);
  const change = method === "TUNAI" && Number.isInteger(received) ? received - total : 0;

  async function pay() {
    if (method === "TUNAI" && (!Number.isInteger(received) || received < total)) {
      setError("Uang diterima kurang dari total.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api("/orders", {
        method: "POST",
        headers: { "Idempotency-Key": idem },
        body: { ...payload, metode_pembayaran: method, jumlah_dibayar: method === "TUNAI" ? received : total },
      });
      if (result.data.warnings?.length) toast("ok", result.data.warnings[0]);
      else toast("ok", `Antrian ${antrian(result.data.no_antrian)} tersimpan.`);
      onPaid(result.data);
    } catch (err) {
      setError(err.message);
      toast("error", err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Pembayaran" onClose={onClose}>
      <p className="text-sm text-stone-500">Total yang harus dibayar</p>
      <p className="text-3xl font-black text-[#b23a1e]">{rupiah(total)}</p>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {["TUNAI", "QRIS", "TRANSFER"].map((item) => (
          <button key={item} type="button" className={`h-12 rounded-2xl text-sm font-bold ${method === item ? "bg-[#b23a1e] text-white" : "bg-orange-50"}`} onClick={() => setMethod(item)}>{item === "TUNAI" ? "Tunai" : item === "QRIS" ? "QRIS" : "Transfer"}</button>
        ))}
      </div>
      {method === "TUNAI" ? (
        <label className="mt-4 block text-sm font-bold">Uang diterima
          <input value={cash} onChange={(event) => setCash(event.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" className="mt-1 h-12 w-full rounded-2xl border border-orange-100 px-3" />
        </label>
      ) : <p className="mt-4 text-sm text-stone-600">Pastikan pembayaran sudah diterima, lalu catat di sistem. Tidak ada payment gateway.</p>}
      {method === "TUNAI" ? <p className="mt-3 font-bold">Kembalian: {rupiah(Math.max(0, change))}</p> : null}
      {error ? <p className="mt-3 text-sm font-semibold text-red-700">{error}</p> : null}
      <PrimaryButton className="mt-4 w-full" disabled={busy} onClick={pay}>{busy ? "Menyimpan..." : "Konfirmasi Pembayaran"}</PrimaryButton>
    </Modal>
  );
}

function OrdersDrawer({ orders, onClose, onChanged }) {
  async function finish(id) {
    await api(`/orders/${id}/status`, { method: "PATCH", body: { status_pesanan: "SELESAI" } });
    toast("ok", "Pesanan ditandai selesai.");
    onChanged();
  }
  return (
    <Modal title="Pesanan Terbaru" onClose={onClose}>
      <div className="space-y-3">
        {orders.map((order) => (
          <article key={order.id_transaksi} className="rounded-2xl bg-orange-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-extrabold">Antrian {antrian(order.no_antrian)} · {order.no_transaksi}</p>
              <StatusBadge status={order.status_pesanan} />
            </div>
            <p className="text-sm">{order.nama_customer || order.nama_pelanggan}{order.no_hp_customer ? ` · ${order.no_hp_customer}` : ""}{order.keterangan_meja ? ` · Meja ${order.keterangan_meja}` : ""}</p>
            <p className="text-sm text-stone-600">{order.items.map((item) => `${item.nama_produk_snapshot} ×${item.jumlah}`).join(", ")}</p>
            <p className="text-xs text-stone-500">{waktu(order.tanggal_transaksi)}</p>
            {order.status_pesanan === "PROSES" ? <button type="button" className="mt-2 h-11 rounded-xl bg-[#d94f1a] px-3 text-sm font-bold text-white" onClick={() => finish(order.id_transaksi)}>Tandai Selesai</button> : null}
          </article>
        ))}
      </div>
    </Modal>
  );
}

function Receipt({ order, onClose }) {
  return (
    <Modal title="Struk" onClose={onClose}>
      <div id="struk" className="text-sm">
        <img src="/logo-niki-eco.jpg" alt="Niki Eco" className="mx-auto h-16 w-auto object-contain" />
        <p className="text-center">Warung Mie Ayam Niki Eco</p>
        <p className="mt-3 text-center text-xs font-bold text-stone-500">Nomor Antrian</p>
        <p className="text-center text-4xl font-black text-[#b23a1e]">{antrian(order.no_antrian)}</p>
        <p className="mt-2">{order.no_transaksi}</p>
        <p>{waktu(order.tanggal_transaksi)}</p>
        <p>Kasir: {order.kasir}</p>
        <p>Pelanggan: {order.nama_customer || order.nama_pelanggan}</p>
        <p>No. HP: {order.no_hp_customer || "-"}</p>
        <p>Meja: {order.keterangan_meja || "-"}</p>
        <hr className="my-2" />
        {order.items.map((item) => (
          <div key={item.id_item_transaksi} className="flex justify-between gap-3">
            <span>{item.nama_produk_snapshot} ×{item.jumlah}</span>
            <span>{rupiah(item.subtotal_item)}</span>
          </div>
        ))}
        <hr className="my-2" />
        <div className="flex justify-between font-black"><span>Total</span><span>{rupiah(order.total_harga)}</span></div>
        <p>Metode: {order.metode_pembayaran}</p>
        {order.metode_pembayaran === "TUNAI" ? <p>Tunai {rupiah(order.jumlah_dibayar)} · Kembali {rupiah(order.kembalian)}</p> : null}
        <p className="mt-3 text-center">Terima kasih</p>
      </div>
      <button type="button" className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#3f1d16] font-bold text-white" onClick={() => window.print()}><Printer size={18} /> Cetak Struk</button>
    </Modal>
  );
}
