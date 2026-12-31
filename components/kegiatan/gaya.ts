// Classes shared by the calendar pages.
export const fokus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
export const tombol = `inline-flex min-h-11 items-center justify-center rounded-control border border-border-control bg-surface px-4 text-label text-ink transition-colors hover:bg-blue-tint ${fokus}`;
export const tautan = `inline-flex min-h-11 items-center rounded-control text-label text-primary underline underline-offset-4 hover:text-primary-hover ${fokus}`;

/** `/kegiatan`: month grid beside the list from 1024px, above it below that. */
export const duaKolom = "lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-10";
export const tombolUtama = `inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-5 text-label text-surface transition-colors hover:bg-primary-hover aria-disabled:opacity-60 ${fokus}`;

export const tombolBahaya = `inline-flex min-h-11 items-center rounded-control bg-danger px-5 text-label text-surface aria-disabled:opacity-60 ${fokus}`;

export const dialogKotak =
  "m-auto w-[min(28rem,calc(100%-2rem))] rounded-box border border-border bg-surface p-6 text-ink shadow-float backdrop:bg-primary-deep/50";
