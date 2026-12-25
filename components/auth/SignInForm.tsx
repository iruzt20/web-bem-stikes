"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClass, inputClass, labelClass } from "@/components/auth/AuthCard";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget";
import { authErrorMessage } from "@/lib/auth/error-messages";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

// `nextPath` must already be checked with safeNextPath.
export function SignInForm({ nextPath, notice }: { nextPath: string; notice?: string }) {
  const [captchaToken, setCaptchaToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setErrorMessage("");

    const { error } = await createSupabaseBrowserClient().auth.signInWithPassword({
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
      options: { captchaToken },
    });

    if (error) {
      setErrorMessage(authErrorMessage(error));
      setCaptchaToken("");
      setAttempt((value) => value + 1);
      setSubmitting(false);
      return;
    }
    // Full navigation, so the server sees the new session cookies.
    window.location.assign(nextPath);
  }

  return (
    // method="post" keeps the password out of the URL if JavaScript fails.
    <form method="post" onSubmit={handleSubmit} className="space-y-4">
      {notice && (
        <p role="status" className="border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{notice}</p>
      )}
      <label className={labelClass}>
        Email
        <input name="email" type="email" autoComplete="email" required className={inputClass} />
      </label>
      <label className={labelClass}>
        Kata sandi
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </label>
      <TurnstileWidget key={attempt} onToken={setCaptchaToken} />
      {errorMessage && (
        <p role="alert" className="border border-red-300 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>
      )}
      <button type="submit" disabled={submitting || !captchaToken} className={buttonClass}>
        {submitting ? "Memproses…" : "Masuk"}
      </button>
      <p className="text-center text-sm text-slate-600">
        Belum punya akun? <Link href="/daftar" className="font-bold text-[#205f97] underline">Daftar</Link>
      </p>
    </form>
  );
}
