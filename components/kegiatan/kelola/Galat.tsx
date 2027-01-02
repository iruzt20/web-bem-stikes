import { tautan } from "../gaya";

export type GalatUmum = { status: number; pesan: string };

/** A failure that belongs to no field. Takes the focus when the parent asks. */
export function Galat({ galat, ref, children }: { galat: GalatUmum; ref: React.Ref<HTMLDivElement>; children?: React.ReactNode }) {
  return (
    <div ref={ref} tabIndex={-1} role="alert" className="rounded-control bg-danger-tint p-3 text-body text-danger focus:outline-2 focus:outline-danger">
      <p>{galat.pesan}</p>
      {/* A new tab, so that nothing typed here is lost. */}
      {galat.status === 401 && (
        <a href="/masuk" target="_blank" rel="noreferrer" className={tautan}>
          Masuk lagi (tab baru)
        </a>
      )}
      {children}
    </div>
  );
}
