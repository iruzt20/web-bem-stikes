"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string;
      remove: (widgetId: string) => void;
    };
  }
}

// A token can be used only once: the parent changes the `key` of this component
// after every attempt to get a fresh widget. `onToken` must be stable.
export function TurnstileWidget({ onToken }: { onToken: (token: string) => void }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const turnstile = window.turnstile;
    if (!ready || !siteKey || !turnstile || !container.current) return;

    const widgetId = turnstile.render(container.current, {
      sitekey: siteKey,
      language: "id",
      size: "flexible",
      callback: (token: string) => {
        setFailed(false);
        onToken(token);
      },
      "expired-callback": () => onToken(""),
      "error-callback": () => {
        setFailed(true);
        onToken("");
      },
    });
    return () => turnstile.remove(widgetId);
  }, [ready, siteKey, onToken]);

  if (!siteKey) {
    return (
      <p role="alert" className="text-xs text-red-700">
        Verifikasi keamanan belum dikonfigurasi. Hubungi pengelola BEM.
      </p>
    );
  }

  return (
    <div>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)}
        onError={() => setFailed(true)}
      />
      <div ref={container} className="min-h-[65px]" />
      {failed && (
        <p role="alert" className="mt-1 text-xs text-red-700">
          Verifikasi keamanan tidak dapat dimuat. Periksa koneksi, lalu muat ulang halaman.
        </p>
      )}
    </div>
  );
}
