import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";
import { SignUpForm } from "@/components/auth/SignUpForm";

export const metadata: Metadata = { title: "Daftar | BEM KM STIKes Dharma Husada" };

export default function DaftarPage() {
  return (
    <AuthCard title="Daftar" description="Buat akun dengan email kampus Anda.">
      <SignUpForm />
    </AuthCard>
  );
}
