import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

// Placeholder until the consultation feature is built (Stage 3.4). The old mock
// screen can be viewed in commit 68ee888.
export default function KonsultasiPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-800">
      <SiteHeader />
      <main id="konten" className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <h1 className="text-3xl font-bold leading-tight text-slate-900 sm:text-4xl">
          Konsultasi Ormawa
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Layanan konsultasi sedang disiapkan dan belum dapat digunakan.
        </p>
        <Link href="/" className="mt-6 inline-block text-sm font-semibold text-blue-700 underline">
          Kembali ke beranda
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
