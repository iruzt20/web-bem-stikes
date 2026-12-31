"use client";

import type { ComponentProps } from "react";

/**
 * A native fragment link, so that `:target` follows it (a router link would use
 * pushState, which does not). The new history entry has no state, and the router
 * ignores Back to such an entry, so the current state is copied onto it.
 */
export function TautanHari(props: ComponentProps<"a">) {
  return (
    <a
      {...props}
      onClick={() => {
        const state = window.history.state;
        // Runs after the browser has followed the link.
        setTimeout(() => window.history.replaceState(state, ""));
      }}
    />
  );
}
