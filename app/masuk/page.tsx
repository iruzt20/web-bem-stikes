import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";
import { SignInForm } from "@/components/auth/SignInForm";
import { safeNextPath } from "@/lib/auth/next-path";

export const metadata: Metadata = { title: "Masuk | BEM KM STIKes Dharma Husada" };

export default async function MasukPage({ searchParams }: PageProps<"/masuk">) {
  const { next, error } = await searchParams;
  const notice =
    error === "konfirmasi"
      ? "Tautan konfirmasi tidak berlaku atau sudah dipakai. Coba masuk; jika belum bisa, daftar ulang dengan email yang sama."
      : undefined;

  return (
    <AuthCard title="Masuk" description="Gunakan email dan kata sandi akun Anda.">
      <SignInForm nextPath={safeNextPath(next)} notice={notice} />
    </AuthCard>
  );
}
