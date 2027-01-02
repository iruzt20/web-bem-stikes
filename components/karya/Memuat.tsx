const blok = "rounded-control bg-border";

export function MemuatDaftar() {
  return (
    <div role="status" className="mt-6 grid gap-x-6 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
      <span className="sr-only">Memuat karya…</span>
      {[0, 1, 2].map((item) => (
        <div key={item} aria-hidden="true">
          <div className={`aspect-4/3 ${blok}`} />
          <div className={`mt-3 h-6 w-3/4 ${blok}`} />
          <div className={`mt-2 h-4 w-1/2 ${blok}`} />
        </div>
      ))}
    </div>
  );
}

export function MemuatKarya() {
  return (
    <div role="status" className="mt-4 max-w-3xl">
      <span className="sr-only">Memuat karya…</span>
      <div aria-hidden="true">
        <div className={`h-8 w-2/3 ${blok}`} />
        <div className={`mt-2 h-4 w-1/3 ${blok}`} />
        <div className={`mt-6 aspect-4/3 ${blok}`} />
      </div>
    </div>
  );
}

export function MemuatForm() {
  return (
    <div role="status" className="mt-6 max-w-2xl">
      <span className="sr-only">Memuat form…</span>
      <div aria-hidden="true" className="space-y-5">
        {[0, 1, 2, 3].map((baris) => (
          <div key={baris} className="h-11 rounded-control bg-border" />
        ))}
      </div>
    </div>
  );
}

export function MemuatSaya() {
  return (
    <div role="status" className="mt-6">
      <span className="sr-only">Memuat karya…</span>
      <div aria-hidden="true" className="divide-y divide-border">
        {[0, 1, 2].map((baris) => (
          <div key={baris} className="space-y-2 py-4">
            <div className="h-5 w-3/5 rounded-control bg-border" />
            <div className="h-4 w-2/5 rounded-control bg-border" />
          </div>
        ))}
      </div>
    </div>
  );
}
