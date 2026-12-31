"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type ReactNode } from "react";
import { fokus } from "./gaya";

// Set by "Coba lagi", read by the content that replaces the error.
let fokuskanHasil = false;

/** Loaded content. Takes the focus, and is announced, after a successful retry. */
export function HasilMuat({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!fokuskanHasil) return;
    fokuskanHasil = false;
    ref.current?.focus();
  }, []);

  return (
    <div ref={ref} tabIndex={-1} role="group" aria-label={label} className={fokus}>
      {children}
    </div>
  );
}

export function GagalMuat() {
  const router = useRouter();
  const [mencoba, mulai] = useTransition();
  // Still showing the error after a retry: it failed.
  useEffect(() => {
    if (!mencoba) fokuskanHasil = false;
  }, [mencoba]);

  return (
    <div role="alert" className="py-10">
      <p className="text-body">Agenda tidak dapat dimuat.</p>
      {/* aria-disabled keeps the focus on the button while it retries. */}
      <button
        type="button"
        aria-disabled={mencoba}
        onClick={() => {
          if (mencoba) return;
          fokuskanHasil = true;
          mulai(() => router.refresh());
        }}
        className={`mt-4 inline-flex min-h-11 items-center rounded-control bg-primary px-5 text-label text-surface transition-colors hover:bg-primary-hover aria-disabled:opacity-60 ${fokus}`}
      >
        {mencoba ? "Mencoba lagi…" : "Coba lagi"}
      </button>
    </div>
  );
}
