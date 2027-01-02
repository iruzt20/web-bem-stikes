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
  // The list can be rendered after the browser has looked for the fragment: on
  // Back there is then no :target, and on a fresh load (streamed content) no
  // scroll. Follow it again, keeping the router's history state.
  useEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    if (!target) return;
    if (target.matches(":target")) {
      if (window.scrollY === 0) target.scrollIntoView();
      return;
    }
    const state = window.history.state;
    window.location.replace(window.location.hash);
    window.history.replaceState(state, "");
  }, []);

  return (
    <div ref={ref} tabIndex={-1} role="group" aria-label={label} className={fokus}>
      {children}
    </div>
  );
}

export function GagalMuat({ pesan = "Agenda tidak dapat dimuat." }: { pesan?: string }) {
  const router = useRouter();
  const [mencoba, mulai] = useTransition();
  // Still showing the error after a retry: it failed.
  useEffect(() => {
    if (!mencoba) fokuskanHasil = false;
  }, [mencoba]);

  return (
    <div role="alert" className="py-10">
      <p className="text-body">{pesan}</p>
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
