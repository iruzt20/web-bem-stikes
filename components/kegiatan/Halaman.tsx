import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export function Halaman({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas font-ui text-ink">
      <SiteHeader />
      <main id="konten" className="mx-auto w-full max-w-page flex-1 px-4 py-10 md:px-6 lg:px-10">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
