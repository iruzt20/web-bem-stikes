import Link from "next/link";
import { tautan } from "@/components/kegiatan/gaya";
import { Halaman } from "@/components/kegiatan/Halaman";
import { Panah } from "@/components/kegiatan/Panah";

export default function KaryaTidakAda() {
  return (
    <Halaman>
      <h1 className="text-headline">Karya tidak ditemukan.</h1>
      <Link href="/karya" className={`mt-4 gap-1.5 ${tautan}`}>
        <Panah bentuk="kembali" />
        Kembali ke daftar karya
      </Link>
    </Halaman>
  );
}
