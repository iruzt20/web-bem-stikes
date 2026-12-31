const BENTUK = {
  kiri: "M12.5 4.5 7 10l5.5 5.5",
  kanan: "M7.5 4.5 13 10l-5.5 5.5",
  lanjut: "M3.5 10h12M11 5l5 5-5 5",
  kembali: "M16.5 10h-12M9 5l-5 5 5 5",
};

/** Decorative arrow; the link or button around it carries the name. */
export function Panah({ bentuk, className = "" }: { bentuk: keyof typeof BENTUK; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={`size-5 shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={BENTUK[bentuk]} />
    </svg>
  );
}
