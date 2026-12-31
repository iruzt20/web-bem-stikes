import { Halaman } from "@/components/kegiatan/Halaman";

/** Shape of the list and, from 1024px, the form. No data and no role yet. */
export default function Memuat() {
  const blok = "rounded-control bg-border";
  return (
    <Halaman>
      <h1 className="text-headline">Kelola Kegiatan</h1>
      <div role="status" className="mt-4">
        <span className="sr-only">Memuat agenda…</span>
        <div aria-hidden="true" className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
          <div className="divide-y divide-border">
            {[0, 1, 2].map((baris) => (
              <div key={baris} className="space-y-2 py-4">
                <div className={`h-5 w-3/5 ${blok}`} />
                <div className={`h-4 w-2/5 ${blok}`} />
              </div>
            ))}
          </div>
          <div className="hidden space-y-4 lg:block">
            {[0, 1, 2, 3, 4].map((baris) => (
              <div key={baris} className={`h-11 ${blok}`} />
            ))}
          </div>
        </div>
      </div>
    </Halaman>
  );
}
