import Link from "next/link";
import { duaKolom, tautan } from "./gaya";
import { Panah } from "./Panah";

/** The detail page's shape: back link, title, facts, description. */
export function MemuatDetail() {
  const garis = "h-4 rounded-control bg-border";
  return (
    <>
      <Link href="/kegiatan" className={`gap-1.5 ${tautan}`}>
        <Panah bentuk="kembali" />
        Kalender
      </Link>
      <div role="status" className="mt-4">
        <span className="sr-only">Memuat agenda…</span>
        <div aria-hidden="true" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:grid-rows-[auto_1fr] lg:gap-x-16">
          <div className="h-9 w-4/5 rounded-control bg-border" />
          <div className="space-y-4 border-y border-border py-5 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
            {[0, 1, 2].map((baris) => (
              <div key={baris} className="space-y-2">
                <div className={`w-1/4 ${garis}`} />
                <div className={`w-3/4 ${garis}`} />
              </div>
            ))}
          </div>
          <div className="max-w-[70ch] space-y-3">
            <div className={`w-full ${garis}`} />
            <div className={`w-full ${garis}`} />
            <div className={`w-2/3 ${garis}`} />
          </div>
        </div>
      </div>
    </>
  );
}

/** Line skeleton with a spoken label. */
export function Memuat() {
  return (
    <div role="status">
      <span className="sr-only">Memuat agenda…</span>
      <div aria-hidden="true" className={duaKolom}>
        {/* The month grid: weekday row and five weeks. */}
        <div className="grid grid-cols-7 border-b border-border py-5 lg:border-b-0">
          {Array.from({ length: 42 }, (_, sel) => (
            <div key={sel} className={`flex items-center justify-center ${sel < 7 ? "h-8" : "h-[46px]"}`}>
              <div className={`rounded-control bg-border ${sel < 7 ? "h-4 w-5" : "size-7"}`} />
            </div>
          ))}
        </div>
        <div className="divide-y divide-border">
          {[0, 1, 2].map((baris) => (
            <div key={baris} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3 py-5 md:grid-cols-[4.5rem_minmax(0,1fr)] md:gap-x-6">
              <div className="h-14 w-10 rounded-control bg-border" />
              <div className="space-y-2">
                <div className="h-5 w-3/5 rounded-control bg-border" />
                <div className="h-4 w-2/5 rounded-control bg-border" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
