import Link from "next/link";
import { tautan } from "@/components/kegiatan/gaya";
import { Halaman } from "@/components/kegiatan/Halaman";
import { Panah } from "@/components/kegiatan/Panah";

export default function AgendaTidakAda() {
  return (
    <Halaman>
      <h1 className="text-headline">Agenda tidak ditemukan.</h1>
      <Link href="/kegiatan" className={`mt-4 gap-1.5 ${tautan}`}>
        <Panah bentuk="kembali" />
        Kembali ke kalender
      </Link>
    </Halaman>
  );
}
