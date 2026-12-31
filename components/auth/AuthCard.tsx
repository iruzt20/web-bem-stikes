import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export const inputClass =
  "mt-1 w-full border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-[#205f97] focus:outline-2 focus:outline-[#205f97] sm:text-sm";
export const labelClass = "block text-xs font-bold text-slate-700";
export const buttonClass =
  "w-full bg-[#205f97] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#17344f] disabled:cursor-not-allowed disabled:opacity-60";

export function AuthCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="konten" className="flex-1 bg-slate-50 px-3 py-10 sm:px-6">
        <div className="mx-auto max-w-md border border-slate-200 bg-white p-3 sm:p-6">
          <h1 className="text-2xl font-bold text-[#17344f]">{title}</h1>
          <p className="mt-2 text-sm text-slate-600">{description}</p>
          <div className="mt-6">{children}</div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
