"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClass, inputClass, labelClass } from "@/components/auth/AuthCard";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget";
import { authErrorMessage } from "@/lib/auth/error-messages";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function SignUpForm() {
  const [captchaToken, setCaptchaToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setErrorMessage("");

    const { error } = await createSupabaseBrowserClient().auth.signUp({
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
      options: {
        captchaToken,
        data: { nama_lengkap: String(form.get("nama_lengkap")).trim() },
        // The confirmation email template builds its link from this address.
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
      },
    });

    // An already registered email looks exactly like a new one, so this form
    // cannot be used to find out who has an account.
    if (error && error.code !== "user_already_exists" && error.code !== "email_exists") {
      setErrorMessage(authErrorMessage(error));
      setCaptchaToken("");
      setAttempt((value) => value + 1);
      setSubmitting(false);
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div role="status" className="space-y-4">
        <p className="border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
          Periksa email Anda. Jika alamat tersebut dapat didaftarkan, kami mengirim tautan konfirmasi ke sana. Periksa juga folder spam.
        </p>
        <Link href="/masuk" className="block text-center text-sm font-bold text-[#205f97] underline">Ke halaman masuk</Link>
      </div>
    );
  }

  return (
    // method="post" keeps the password out of the URL if JavaScript fails.
    <form method="post" onSubmit={handleSubmit} className="space-y-4">
      <label className={labelClass}>
        Nama lengkap
        <input name="nama_lengkap" type="text" autoComplete="name" required maxLength={100} className={inputClass} />
      </label>
      <div>
        <label className={labelClass}>
          Email
          <input name="email" type="email" autoComplete="email" required aria-describedby="email-hint" className={inputClass} />
        </label>
        <p id="email-hint" className="mt-1 text-xs text-slate-600">Gunakan email kampus atau Gmail.</p>
      </div>
      <div>
        <label className={labelClass}>
          Kata sandi
          <input name="password" type="password" autoComplete="new-password" required minLength={8} aria-describedby="password-hint" className={inputClass} />
        </label>
        <p id="password-hint" className="mt-1 text-xs text-slate-600">Minimal 8 karakter.</p>
      </div>
      <TurnstileWidget key={attempt} onToken={setCaptchaToken} />
      {errorMessage && (
        <p role="alert" className="border border-red-300 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>
      )}
      <button type="submit" disabled={submitting || !captchaToken} className={buttonClass}>
        {submitting ? "Memproses…" : "Daftar"}
      </button>
      <p className="text-center text-sm text-slate-600">
        Sudah punya akun? <Link href="/masuk" className="font-bold text-[#205f97] underline">Masuk</Link>
      </p>
    </form>
  );
}
