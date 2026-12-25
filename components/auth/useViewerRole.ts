"use client";

import { useEffect, useState } from "react";
import type { Role } from "@/lib/admin/role-change";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

// Role of the signed-in visitor, to choose which links to show. Null for guests,
// while loading, and when the request fails, so only public links appear.
export function useViewerRole(): Role | null {
  const [role, setRole] = useState<Role | null>(null);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    let active = true;

    const load = async () => {
      let next: Role | null = null;
      try {
        const response = await fetch("/api/me", { cache: "no-store" });
        if (response.ok) next = (await response.json()).role;
      } catch {
        // Keep the public menu.
      }
      if (active) setRole(next);
    };
    // Fires once on subscribe and again on sign-in and sign-out. setTimeout
    // avoids calling Supabase from inside its own callback.
    const { data: listener } = createSupabaseBrowserClient().auth.onAuthStateChange(() => {
      setTimeout(load, 0);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return role;
}
