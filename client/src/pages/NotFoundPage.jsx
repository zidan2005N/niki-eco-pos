import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="grid min-h-screen place-items-center px-4 text-center">
      <div>
        <p className="text-5xl font-black text-[#b23a1e]">404</p>
        <p className="mt-2 font-semibold">Halaman tidak ditemukan.</p>
        <Link to="/" className="mt-4 inline-flex h-12 items-center rounded-2xl bg-[#d94f1a] px-4 font-bold text-white">Kembali</Link>
      </div>
    </div>
  );
}
