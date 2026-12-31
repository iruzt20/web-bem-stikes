"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const itemClass =
  "inline-flex min-h-11 shrink-0 items-center rounded-control border border-border-control bg-surface px-5 text-label text-ink transition-colors hover:bg-blue-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60";

// "Masuk" link or "Keluar" button. It only changes what is shown; access is
// enforced by RLS. Without configuration it renders nothing, so pages still work.
export function AccountMenu() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const supabase = createSupabaseBrowserClient();
    let active = true;

    const check = async () => {
      const { data } = await supabase.auth.getClaims();
      if (active) setSignedIn(Boolean(data?.claims));
    };
    // The event's session is ignored: the old client on some pages broadcasts
    // its own events under the same key. The cookies are read again instead.
    // setTimeout avoids calling Supabase from inside its own callback.
    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      setTimeout(check, 0);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function signOut() {
    setBusy(true);
    setFailed(false);
    // "local" signs out this device only; other sessions stay signed in.
    const { error } = await createSupabaseBrowserClient().auth.signOut({ scope: "local" });
    if (error) {
      setFailed(true);
      setBusy(false);
      return;
    }
    // Full navigation on purpose: drop all client state after signing out.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  if (signedIn === null) return null;
  if (!signedIn) return <Link href="/masuk" className={itemClass}>Masuk</Link>;

  return (
    <button type="button" onClick={signOut} disabled={busy} className={itemClass}>
      <span aria-live="polite">{failed ? "Gagal, coba lagi" : "Keluar"}</span>
    </button>
  );
}
