import type { Agenda } from "@/lib/kegiatan/baca";
import { kisiBulan, namaBulan, tandaiHari, tanggalPanjang, tanggalWib } from "@/lib/waktu";
import { fokus } from "./gaya";
import { TautanHari } from "./TautanHari";

const HARI = [
  ["Sn", "Senin"],
  ["Sl", "Selasa"],
  ["Rb", "Rabu"],
  ["Km", "Kamis"],
  ["Jm", "Jumat"],
  ["Sb", "Sabtu"],
  ["Mg", "Minggu"],
];

// 44px at least in both directions; the border is there on every day so that
// today's ring does not move its number.
const SEL = "relative flex h-[46px] w-full items-center justify-center rounded-control border-2 text-label";

/**
 * The days of the event that is `:target` in the list. Driven by CSS alone, so
 * it follows the URL hash on a click, on Back, and on a direct link. The hidden
 * ", dipilih" joins the day's accessible name only while it is shown.
 */
function gayaDipilih(daftar: Agenda[]) {
  const pilih = daftar.map((agenda, i) => `:root:has(#agenda-${agenda.id}:target) [data-acara~=e${i}]`);
  return `${pilih.join(",")}{
border-color:var(--color-primary);background:var(--color-primary);color:var(--color-surface);
&[aria-current]{border-color:var(--color-primary-deep)}
&:focus-visible{outline-color:var(--color-primary-deep);box-shadow:0 0 0 2px var(--color-surface)}
[data-cue],[data-cincin]{display:inline}
@media (forced-colors:active){
forced-color-adjust:none;border-color:Highlight;background:Highlight;color:HighlightText;
&[aria-current]{border-color:CanvasText}
&:focus-visible{outline-color:CanvasText}
[data-cincin]{border-color:HighlightText}
}}`;
}

export function KisiBulan({ bulan, daftar, now }: { bulan: string; daftar: Agenda[]; now: number }) {
  const { kosong, hari } = kisiBulan(bulan);
  const tanda = tandaiHari(hari, daftar);
  const hariIni = tanggalWib(new Date(now).toISOString());
  const sel: (string | null)[] = [...Array<null>(kosong).fill(null), ...hari];
  while (sel.length % 7) sel.push(null);

  // Sticky below the header, within the list's height, when the window is tall enough.
  return (
    <div className="border-b border-border py-5 lg:border-b-0 lg:[@media(min-height:30rem)]:sticky lg:[@media(min-height:30rem)]:top-18">
      {daftar.length > 0 && <style>{gayaDipilih(daftar)}</style>}
      <table className="w-full table-fixed border-collapse text-center proportional-nums">
        <caption className="sr-only">Kalender {namaBulan(bulan)}</caption>
        <thead>
          <tr>
            {HARI.map(([pendek, panjang]) => (
              <th key={pendek} scope="col" className="h-8 p-0 text-label text-ink-muted">
                <span aria-hidden="true">{pendek}</span>
                <span className="sr-only">{panjang}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: sel.length / 7 }, (_, minggu) => (
            <tr key={minggu}>
              {sel.slice(minggu * 7, minggu * 7 + 7).map((tanggal, kolom) => (
                <td key={kolom} className="p-px">
                  {tanggal && (
                    <Hari tanggal={tanggal} acara={tanda.get(tanggal)} daftar={daftar} hariIni={tanggal === hariIni} />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type PropsHari = { tanggal: string; acara?: string[]; daftar: Agenda[]; hariIni: boolean };

function Hari({ tanggal, acara, daftar, hariIni }: PropsHari) {
  const angka = Number(tanggal.slice(8));
  // Forced colors would draw a transparent border, so it takes the page colour.
  const cincin = hariIni
    ? "border-primary forced-colors:border-[CanvasText]"
    : "border-transparent forced-colors:border-[Canvas]";
  const current = hariIni ? "date" : undefined;

  if (!acara) {
    return (
      <span aria-current={current} className={`${SEL} ${cincin}`}>
        {angka}
      </span>
    );
  }
  return (
    <TautanHari
      href={`#agenda-${acara[0]}`}
      data-acara={acara.map((id) => `e${daftar.findIndex((agenda) => agenda.id === id)}`).join(" ")}
      aria-current={current}
      className={`${SEL} ${cincin} bg-blue-tint text-primary transition-colors hover:bg-blue-soft focus-visible:z-10 ${fokus}`}
    >
      <span className="sr-only">
        {tanggalPanjang(`${tanggal}T12:00:00+07:00`)}, {acara.length} agenda
        <span data-cue className="hidden">, dipilih</span>
      </span>
      <span aria-hidden="true">{angka}</span>
      {/* A border, not a background, so forced colors keep the dot. */}
      <span aria-hidden="true" className="absolute bottom-[5px] size-1.5 rounded-full border-[3px] border-current" />
      {/* Today's second ring, shown while the day is selected. */}
      {hariIni && <span data-cincin aria-hidden="true" className="absolute inset-px hidden rounded-[3px] border-2 border-surface" />}
    </TautanHari>
  );
}
