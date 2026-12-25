"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { inputClass, labelClass } from "@/components/auth/AuthCard";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/admin/role-change";

type Props = {
  userId: string;
  role: Role;
  ormawaId: string | null;
  ormawa: { id: string; nama: string }[];
  isSelf: boolean;
};

export function RoleForm({ userId, role, ormawaId, ormawa, isSelf }: Props) {
  const router = useRouter();
  const [nextRole, setNextRole] = useState(role);
  const [nextOrmawaId, setNextOrmawaId] = useState(ormawaId ?? "");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const needsOrmawa = nextRole === "pengurus_ormawa";
  const unchanged = nextRole === role && (!needsOrmawa || nextOrmawaId === (ormawaId ?? ""));

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSelf && nextRole !== role && !window.confirm("Ubah peran akun Anda sendiri? Akses admin Anda akan hilang.")) {
      return;
    }
    setBusy(true);
    setResult(null);

    try {
      const response = await fetch(`/api/admin/pengguna/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole, ormawaId: needsOrmawa ? nextOrmawaId : null }),
      });
      if (response.ok) {
        setResult({ ok: true, message: "Tersimpan." });
        router.refresh();
      } else {
        const body = await response.json().catch(() => null);
        setResult({ ok: false, message: body?.error?.message ?? "Terjadi kesalahan. Coba lagi." });
      }
    } catch {
      setResult({ ok: false, message: "Terjadi kesalahan. Periksa koneksi Anda, lalu coba lagi." });
    }
    setBusy(false);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      <label className={`${labelClass} sm:w-48`}>
        Peran
        <select
          value={nextRole}
          onChange={(event) => {
            setNextRole(event.target.value as Role);
            setResult(null);
          }}
          className={inputClass}
        >
          {ROLES.map((value) => (
            <option key={value} value={value}>{ROLE_LABELS[value]}</option>
          ))}
        </select>
      </label>
      {needsOrmawa && (
        <label className={`${labelClass} min-w-0 sm:w-72`}>
          Ormawa
          <select
            value={nextOrmawaId}
            onChange={(event) => {
              setNextOrmawaId(event.target.value);
              setResult(null);
            }}
            required
            className={inputClass}
          >
            <option value="">Pilih ormawa</option>
            {ormawa.map((item) => (
              <option key={item.id} value={item.id}>{item.nama}</option>
            ))}
          </select>
        </label>
      )}
      <button
        type="submit"
        disabled={busy || unchanged}
        className="bg-[#205f97] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#17344f] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? "Menyimpan…" : "Simpan"}
      </button>
      <p role="status" className={`text-sm sm:py-2.5 ${result?.ok ? "text-green-800" : "text-red-800"}`}>
        {result?.message}
      </p>
    </form>
  );
}
