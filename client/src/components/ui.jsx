import { useEffect, useState } from "react";
import { bindToast } from "../lib/toast";

export function ToastHost() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    bindToast((item) => {
      setItems((current) => [...current, item]);
      setTimeout(() => setItems((current) => current.filter((entry) => entry.id !== item.id)), 3800);
    });
  }, []);
  return (
    <div className="fixed right-4 top-4 z-[80] flex w-[min(92vw,360px)] flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          className={`rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${item.type === "error" ? "bg-red-700" : "bg-[#b23a1e]"}`}
        >
          {item.message}
        </div>
      ))}
    </div>
  );
}

export function Modal({ title, children, onClose, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 p-4 sm:items-center">
      <div className={`max-h-[90vh] w-full overflow-auto rounded-3xl bg-white p-5 shadow-2xl ${wide ? "max-w-4xl" : "max-w-lg"}`}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <button type="button" className="grid h-11 w-11 place-items-center rounded-full bg-stone-100" onClick={onClose} aria-label="Tutup">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }) {
  return (
    <label className="block text-sm font-semibold text-stone-700">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

export function TextInput(props) {
  return <input {...props} className={`h-12 w-full rounded-2xl border border-orange-100 bg-orange-50/40 px-3 outline-none ${props.className || ""}`} />;
}

export function PrimaryButton({ children, className = "", ...props }) {
  return (
    <button {...props} className={`inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#d94f1a] px-4 font-bold text-white disabled:cursor-not-allowed disabled:bg-stone-300 ${className}`}>
      {children}
    </button>
  );
}

export function StatusBadge({ status }) {
  const tone = status === "Kritis" || status === "Habis" ? "bg-red-100 text-red-800" : status === "Menipis" || status === "PROSES" ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-800";
  const label = status === "PROSES" ? "Proses" : status === "SELESAI" ? "Selesai" : status;
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>{label}</span>;
}

export function Empty({ title, text }) {
  return (
    <div className="rounded-3xl border border-dashed border-orange-200 bg-white px-6 py-10 text-center">
      <p className="text-lg font-extrabold">{title}</p>
      {text ? <p className="mt-1 text-sm text-stone-500">{text}</p> : null}
    </div>
  );
}

export function Skeleton({ className = "" }) {
  return <div className={`animate-pulse rounded-2xl bg-orange-100 ${className}`} />;
}
