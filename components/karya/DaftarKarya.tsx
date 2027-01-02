import Link from "next/link";
import { GagalMuat, HasilMuat } from "@/components/kegiatan/GagalMuat";
import { fokus, tautan, tombol } from "@/components/kegiatan/gaya";
import { bacaDaftar, type Karya } from "@/lib/karya/baca";
import { cuplikan } from "@/lib/karya/tampil";
import { Gambar } from "./Gambar";

const alamat = (halaman: number) => (halaman === 1 ? "/karya" : `/karya?halaman=${halaman}`);

// The work leads: the image, or the opening lines of the poem.
function Item({ karya }: { karya: Karya }) {
  const { gambar, isiPuisi } = karya;
  return (
    <Link href={`/karya/${karya.id}`} className={`group block rounded-box wrap-break-word ${fokus}`}>
      {gambar && (
        <span className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-box border border-border bg-surface">
          <Gambar url={gambar.url} alt={`${karya.judul}, karya ${karya.kontributor}`} className="size-full object-contain" />
        </span>
      )}
      {isiPuisi && (
        // The padding stays outside the clamp, or the next line shows inside it.
        // The clamp puts its own ellipsis on a line that wraps past the limit.
        <span className={`block ${gambar ? "mt-3" : "rounded-box border border-border bg-surface p-5"}`}>
          <span className={`whitespace-pre-line text-body ${gambar ? "line-clamp-2" : "line-clamp-6"}`}>
            {cuplikan(isiPuisi, gambar ? 2 : 6)}
          </span>
        </span>
      )}
      <span className="mt-3 block text-title underline-offset-4 transition-colors group-hover:text-primary group-hover:underline group-focus-visible:text-primary group-focus-visible:underline">
        {karya.judul}
      </span>
      <span className="mt-1 block text-label text-ink-muted">
        {karya.kategori} · {karya.kontributor}
      </span>
    </Link>
  );
}

export async function DaftarKarya({ halaman }: { halaman: number }) {
  const hasil = await bacaDaftar(halaman);
  if (!hasil.ok) return <GagalMuat pesan="Karya tidak dapat dimuat." />;
  const { karya, adaBerikutnya } = hasil.data;

  return (
    <HasilMuat label="Daftar karya">
      {karya.length === 0 ? (
        <div className="py-10">
          <p className="text-body">
            {halaman === 1 ? "Belum ada karya yang ditampilkan." : "Tidak ada karya di halaman ini."}
          </p>
          {halaman > 1 && (
            <Link href="/karya" className={`mt-2 ${tautan}`}>
              Ke halaman pertama
            </Link>
          )}
        </div>
      ) : (
        <ul className="mt-6 grid items-start gap-x-6 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
          {karya.map((item) => (
            <li key={item.id} className="min-w-0">
              <Item karya={item} />
            </li>
          ))}
        </ul>
      )}
      {karya.length > 0 && (halaman > 1 || adaBerikutnya) && (
        <nav aria-label="Halaman karya" className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {halaman > 1 ? <Link href={alamat(halaman - 1)} className={tombol}>Sebelumnya</Link> : <span />}
          <span className="text-label text-ink-muted">Halaman {halaman}</span>
          {adaBerikutnya ? <Link href={alamat(halaman + 1)} className={tombol}>Berikutnya</Link> : <span />}
        </nav>
      )}
    </HasilMuat>
  );
}
