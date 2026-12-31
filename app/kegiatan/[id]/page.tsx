import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { GagalMuat, HasilMuat } from "@/components/kegiatan/GagalMuat";
import { tautan } from "@/components/kegiatan/gaya";
import { Halaman } from "@/components/kegiatan/Halaman";
import { MemuatDetail } from "@/components/kegiatan/Memuat";
import { Panah } from "@/components/kegiatan/Panah";
import { bacaAgenda } from "@/lib/kegiatan/baca";
import { barisWaktu, tanggalDenganHari, tanggalWib } from "@/lib/waktu";

// One read for both the tab title and the page.
const agendaDari = cache(bacaAgenda);

export async function generateMetadata({ params }: PageProps<"/kegiatan/[id]">): Promise<Metadata> {
  const hasil = await agendaDari((await params).id);
  const judul = !hasil.ok ? "Detail Agenda" : (hasil.data?.judul ?? "Agenda tidak ditemukan");
  return { title: `${judul} | BEM KM STIKes Dharma Husada` };
}

const kembali = (href: string) => (
  <Link href={href} className={`gap-1.5 ${tautan}`}>
    <Panah bentuk="kembali" />
    Kalender
  </Link>
);

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const hasil = await agendaDari((await params).id);
  if (!hasil.ok) {
    return (
      <>
        {kembali("/kegiatan")}
        <h1 className="sr-only">Detail agenda</h1>
        <GagalMuat />
      </>
    );
  }
  const agenda = hasil.data;
  if (!agenda) notFound();

  const { event_start: start, event_end: end } = agenda;
  const satuHari = !end || tanggalWib(start) === tanggalWib(end);
  const rincian = "text-label text-ink-muted";

  return (
    <>
      {kembali(`/kegiatan?bulan=${tanggalWib(start).slice(0, 7)}`)}
      <HasilMuat label={agenda.judul}>
        <article className="mt-4 grid gap-6 wrap-break-word lg:grid-cols-[minmax(0,1fr)_18rem] lg:grid-rows-[auto_1fr] lg:gap-x-16">
          <h1 className="text-headline text-balance">{agenda.judul}</h1>
          <dl className="space-y-4 border-y border-border py-5 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
            <div>
              <dt className={rincian}>Waktu</dt>
              <dd className="text-body">
                {satuHari && <span className="block">{tanggalDenganHari(start)}</span>}
                {barisWaktu(start, end).map((baris) => (
                  <span key={baris} className="block">{baris}</span>
                ))}
              </dd>
            </div>
            <div>
              <dt className={rincian}>Lokasi</dt>
              <dd className="text-body">{agenda.lokasi}</dd>
            </div>
            {agenda.ormawa && (
              <div>
                <dt className={rincian}>Penyelenggara</dt>
                <dd className="text-body">{agenda.ormawa.nama}</dd>
              </div>
            )}
          </dl>
          {agenda.deskripsi && <p className="max-w-[70ch] whitespace-pre-line text-body">{agenda.deskripsi}</p>}
        </article>
      </HasilMuat>
    </>
  );
}

export default function HalamanAgenda({ params }: PageProps<"/kegiatan/[id]">) {
  return (
    <Halaman>
      <Suspense fallback={<MemuatDetail />}>
        <Detail params={params} />
      </Suspense>
    </Halaman>
  );
}
