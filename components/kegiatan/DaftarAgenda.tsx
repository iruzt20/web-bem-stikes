import Link from "next/link";
import { bacaBulan, type Agenda } from "@/lib/kegiatan/baca";
import {
  barisWaktu,
  berlangsungHariIni,
  bulanDenganTahunLain,
  bulanPendek,
  hariPendek,
  namaBulan,
  sudahLewat,
  tanggalPanjang,
  tanggalWib,
} from "@/lib/waktu";
import { GagalMuat, HasilMuat } from "./GagalMuat";
import { duaKolom, fokus } from "./gaya";
import { KisiBulan } from "./KisiBulan";
import { Panah } from "./Panah";

// `bulan` is the short month under the date, for an item outside the shown month.
type PropsButir = { agenda: Agenda; now: number; bulanIni?: boolean; bulan?: string };

function Butir({ agenda, now, bulanIni = false, bulan }: PropsButir) {
  const { event_start: start, event_end: end } = agenda;
  // Past events are muted in the current month only.
  const lewat = bulanIni && sudahLewat(start, end, now);
  const hariIni = berlangsungHariIni(start, end, now);
  // A year under the date needs a wider column on narrow screens.
  const kolom = bulan?.includes(" ")
    ? "grid-cols-[4rem_minmax(0,1fr)_1.25rem]"
    : "grid-cols-[3.5rem_minmax(0,1fr)_1.25rem]";

  // The :target tint reaches past the text without moving it.
  return (
    <li id={`agenda-${agenda.id}`} className="group/butir target:bg-blue-tint target:[border-image:conic-gradient(var(--color-blue-tint)_0_0)_fill_0//0_12px] forced-colors:target:[border-image-source:none] forced-colors:target:outline-2 forced-colors:target:outline-[Highlight]">
      <Link
        href={`/kegiatan/${agenda.id}`}
        className={`group grid ${kolom} gap-x-3 py-5 wrap-break-word md:grid-cols-[4.5rem_minmax(0,1fr)_1.25rem] md:gap-x-6 ${lewat ? "text-ink-muted" : ""} ${fokus}`}
      >
        <time dateTime={tanggalWib(start)} className="col-start-1 row-span-2 row-start-1">
          <span className="sr-only">{tanggalPanjang(start)}</span>
          <span aria-hidden="true" className="block text-display-mobile">{Number(tanggalWib(start).slice(8))}</span>
          <span aria-hidden="true" className="block text-label">{hariPendek(start)}</span>
          {bulan && <span aria-hidden="true" className="block whitespace-nowrap text-label">{bulan}</span>}
        </time>
        <div className="col-start-2 row-start-1 min-w-0">
          <h3 className="text-title text-balance group-hover:text-primary group-hover:underline group-focus-visible:text-primary group-focus-visible:underline">
            {agenda.judul}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-body">
              {barisWaktu(start, end).map((baris) => (
                <span key={baris} className="block">{baris}</span>
              ))}
            </p>
            {hariIni && <p className="rounded-full bg-blue-tint px-3 py-0.5 text-label text-primary group-target/butir:bg-surface">Hari ini</p>}
            {lewat && <p className="rounded-full border border-border bg-canvas px-3 py-0.5 text-label text-ink-muted">Sudah lewat</p>}
          </div>
        </div>
        <div className="col-start-2 row-start-2 min-w-0">
          <p className="mt-1 text-body">{agenda.lokasi}</p>
          <p className="text-label text-ink-muted">{agenda.ormawa?.nama}</p>
        </div>
        <Panah
          bentuk="lanjut"
          className="col-start-3 row-span-2 row-start-1 self-center text-ink-muted group-hover:text-primary group-focus-visible:text-primary motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1"
        />
      </Link>
    </li>
  );
}

export async function DaftarAgenda({ bulan, sekarang, now }: { bulan: string; sekarang: string; now: number }) {
  const hasil = await bacaBulan(bulan, now);
  if (!hasil.ok) return <GagalMuat />;
  const { daftar, berikutnya } = hasil.data;

  const label = `Agenda ${namaBulan(bulan)}`;

  if (daftar.length === 0) {
    return (
      <HasilMuat label={label}>
        <div className={duaKolom}>
          <KisiBulan bulan={bulan} daftar={daftar} now={now} />
          <div className="min-w-0">
            <p className="py-10 text-body lg:pt-5">Belum ada agenda pada {namaBulan(bulan)}.</p>
            {berikutnya && (
              <>
                <h2 className="border-b border-border pb-3 text-title">Agenda berikutnya</h2>
                <ul className="border-b border-border">
                  <Butir agenda={berikutnya} now={now} bulan={bulanDenganTahunLain(berikutnya.event_start, now)} />
                </ul>
              </>
            )}
          </div>
        </div>
      </HasilMuat>
    );
  }

  return (
    <HasilMuat label={label}>
      <div className={duaKolom}>
        <KisiBulan bulan={bulan} daftar={daftar} now={now} />
        <ul className="min-w-0 divide-y divide-border border-b border-border">
          {daftar.map((agenda) => (
            <Butir
              key={agenda.id}
              agenda={agenda}
              now={now}
              bulanIni={bulan === sekarang}
              // Started in an earlier month: the date needs its month.
              bulan={tanggalWib(agenda.event_start).slice(0, 7) < bulan ? bulanPendek(agenda.event_start) : undefined}
            />
          ))}
        </ul>
      </div>
    </HasilMuat>
  );
}
