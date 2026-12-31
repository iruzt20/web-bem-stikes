import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { RoleForm } from "@/components/admin/RoleForm";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import type { Role } from "@/lib/admin/role-change";
import { requireRole } from "@/lib/auth/require-role";
import { SUPER_ADMIN_ROLES } from "@/lib/auth/roles";

export const metadata: Metadata = { title: "Kelola Pengguna | BEM KM STIKes Dharma Husada" };

const PAGE_SIZE = 25;
const linkClass = "border border-[#205f97] px-3 py-2 text-xs font-bold text-[#205f97] hover:bg-[#d9ecff]";

function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="konten" className="flex-1 bg-slate-50 px-3 py-10 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-2xl font-bold text-[#17344f]">Kelola Pengguna</h1>
          {children}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

export default async function AdminPenggunaPage({ searchParams }: PageProps<"/admin/pengguna">) {
  // Display check only: ubah_role and RLS enforce access. The BEM officer can
  // read profiles by policy but must not see this page.
  const access = await requireRole(SUPER_ADMIN_ROLES);
  if (access.status === "guest") redirect("/masuk?next=/admin/pengguna");
  if (access.status !== "ok") {
    return (
      <Shell>
        <p role="alert" className="mt-4 border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          {access.status === "forbidden"
            ? "Anda tidak berwenang membuka halaman ini."
            : "Layanan masuk sedang bermasalah. Coba muat ulang halaman."}
        </p>
      </Shell>
    );
  }

  const { supabase, userId } = access;
  const { halaman } = await searchParams;
  const page = Math.max(1, Math.trunc(Number(halaman)) || 1);
  const from = (page - 1) * PAGE_SIZE;

  const [accounts, ormawa] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, nama_lengkap, role, ormawa_id", { count: "exact" })
      .order("email")
      .order("id")
      .range(from, from + PAGE_SIZE - 1),
    supabase.from("ormawa").select("id, nama").eq("aktif", true).neq("kode", "bem").order("nama"),
  ]);

  // PGRST103: the requested page is past the last row.
  if (accounts.error?.code === "PGRST103") redirect("/admin/pengguna");
  if (accounts.error || ormawa.error) {
    return (
      <Shell>
        <p role="alert" className="mt-4 border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Data tidak bisa dimuat. Muat ulang halaman.
        </p>
      </Shell>
    );
  }

  const total = accounts.count ?? accounts.data.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <Shell>
      <p className="mt-2 text-sm text-slate-600">{total} akun. Ubah peran dan ormawa per akun.</p>
      <ul className="mt-6 space-y-3">
        {accounts.data.map((account) => (
          <li key={account.id} className="border border-slate-200 bg-white p-3 sm:p-4">
            <p className="break-words text-sm font-bold text-slate-900">
              {account.nama_lengkap || "(Tanpa nama)"}
              {account.id === userId && <span className="ml-2 text-xs font-semibold text-[#205f97]">Akun Anda</span>}
            </p>
            <p className="break-all text-sm text-slate-600">{account.email}</p>
            <RoleForm
              userId={account.id}
              role={account.role as Role}
              ormawaId={account.ormawa_id}
              ormawa={ormawa.data}
              isSelf={account.id === userId}
            />
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label="Halaman daftar akun" className="mt-6 flex items-center justify-between gap-3">
          {page > 1 ? <Link href={`/admin/pengguna?halaman=${page - 1}`} className={linkClass}>Sebelumnya</Link> : <span />}
          <span className="text-xs text-slate-600">Halaman {page} dari {pages}</span>
          {page < pages ? <Link href={`/admin/pengguna?halaman=${page + 1}`} className={linkClass}>Berikutnya</Link> : <span />}
        </nav>
      )}
    </Shell>
  );
}
