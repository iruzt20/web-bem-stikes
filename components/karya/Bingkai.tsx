import Link from "next/link";
import type { ReactNode } from "react";
import { tautan } from "@/components/kegiatan/gaya";
import { Halaman } from "@/components/kegiatan/Halaman";
import { Panah } from "@/components/kegiatan/Panah";

/** The frame of the signed-in pages of works: a way back and the title. */
export function Bingkai({ judul, kembali, children }: { judul: string; kembali: "/karya" | "/karya/saya"; children: ReactNode }) {
  return (
    <Halaman>
      <Link href={kembali} className={`gap-1.5 ${tautan}`}>
        <Panah bentuk="kembali" />
        {kembali === "/karya" ? "Karya" : "Karya saya"}
      </Link>
      <h1 className="mt-4 text-headline">{judul}</h1>
      {children}
    </Halaman>
  );
}

/** For a signed-in page the viewer cannot use now. */
export function Ditolak({ forbidden }: { forbidden: boolean }) {
  return (
    <p role="alert" className="mt-4 text-body">
      {forbidden
        ? "Anda tidak berwenang membuka halaman ini."
        : "Layanan masuk sedang bermasalah. Coba muat ulang halaman."}
    </p>
  );
}
