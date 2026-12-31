"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { AccountMenu } from "@/components/auth/AccountMenu";
import { useViewerRole } from "@/components/auth/useViewerRole";
import { menuFor } from "@/lib/auth/roles";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export function SiteHeader() {
  const pathname = usePathname();
  // Links follow the role for convenience only; hiding one protects nothing.
  const role = useViewerRole();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  function closeOnEscape(event: React.KeyboardEvent) {
    if (event.key !== "Escape" || !open) return;
    setOpen(false);
    toggle.current?.focus();
  }

  return (
    <header onKeyDown={closeOnEscape} className="sticky top-0 z-50 border-b border-border bg-surface font-ui text-ink">
      <a
        href="#konten"
        className={`absolute left-4 top-2.5 z-10 -translate-y-[200%] rounded-control border border-border-control bg-surface px-4 py-3 text-label text-primary focus:translate-y-0 ${focusRing}`}
      >
        Lewati ke konten
      </a>
      <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-4 px-4 md:px-6 lg:px-10">
        <Link href="/" className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-control ${focusRing}`} aria-label="BEM KM Lentera ASA, beranda">
          <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-control bg-primary text-label font-bold text-surface">B</span>
          <span className="text-label font-bold">BEM KM Lentera ASA</span>
        </Link>

        <button
          ref={toggle}
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="menu-utama"
          className={`min-h-11 rounded-control border border-border-control px-4 text-label xl:hidden ${focusRing}`}
        >
          {open ? "Tutup" : "Menu"}
        </button>

        {/* One list and one account button for both layouts: a panel below the
            header on narrow screens, part of the row from 1280px. */}
        <div
          id="menu-utama"
          className={`${open ? "block" : "hidden"} absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-surface px-4 py-3 shadow-float md:px-6 lg:px-10 xl:static xl:flex xl:max-h-none xl:flex-1 xl:items-center xl:justify-between xl:gap-6 xl:overflow-visible xl:border-0 xl:p-0 xl:shadow-none`}
        >
          <nav aria-label="Navigasi utama" className="xl:flex-1">
            <ul className="flex flex-col gap-1 xl:flex-row xl:justify-center xl:gap-5">
              {menuFor(role).map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-11 items-center whitespace-nowrap rounded-control px-3 text-label transition-colors xl:rounded-none xl:border-b-2 xl:px-0 ${focusRing} ${active ? "bg-blue-tint text-primary xl:border-primary xl:bg-transparent" : "hover:text-primary xl:border-transparent"}`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          {/* Keeps its space while the session is unknown, so nothing jumps. */}
          <div className="mt-3 flex min-h-11 items-center border-t border-border pt-3 xl:mt-0 xl:min-w-32 xl:justify-end xl:border-0 xl:pt-0">
            <AccountMenu />
          </div>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-primary-deep py-6 font-ui text-label font-medium text-pretty text-surface">
      <div className="mx-auto flex max-w-page flex-col gap-2 px-4 md:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-10">
        <p>© BEM KM STIKes Dharma Husada Bandung</p>
        <p className="text-blue-soft">Kolaborasi mahasiswa untuk kampus dan masyarakat.</p>
      </div>
    </footer>
  );
}
