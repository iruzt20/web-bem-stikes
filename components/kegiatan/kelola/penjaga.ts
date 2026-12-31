import { useEffect, useRef, useState, type RefObject } from "react";

/** The part of the Navigation API used here. Not every browser has it. */
type Navigasi = EventTarget & { traverseTo: (key: string) => { finished: Promise<unknown> } };
type PindahRiwayat = Event & { navigationType: string; destination: { url: string; key: string } };

/**
 * Holds back a navigation that would drop unsaved input. `berubah` answers
 * whether the form differs from what it opened with; `ubah` is the event now
 * being edited. Links and the Back button ask with a dialog (`tunda`); leaving
 * the document asks with the browser's own prompt.
 *
 * A link that changes what the form edits is followed through `pindah`, asked or
 * not, so that the page can lock the form while the other event loads.
 */
export function usePenjaga(
  dasar: string,
  ubah: string | null,
  berubah: RefObject<() => boolean>,
  pindah: (url: string, scroll: boolean) => void,
) {
  const [tunda, setTunda] = useState<{ lanjut: () => void } | null>(null);
  // Set while a confirmed history move is under way.
  const lepas = useRef(false);

  useEffect(() => {
    // The form stays, with its input, on any address of this page that edits the same thing.
    const tetap = (url: URL) => url.pathname === dasar && url.searchParams.get("edit") === ubah;
    const akanHilang = (url: URL) => berubah.current() && !tetap(url);

    function klik(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const tautan = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
      if (!tautan || (tautan.target && tautan.target !== "_self") || tautan.hasAttribute("download")) return;
      const url = new URL(tautan.href);
      // Another origin unloads the document; a fragment on this page loses nothing.
      if (url.origin !== location.origin) return;
      if (url.hash && url.pathname === location.pathname && url.search === location.search) return;
      const gantiIsi = url.pathname === dasar && !tetap(url);
      const tanya = akanHilang(url);
      if (!gantiIsi && !tanya) return;
      // Next's Link does nothing with a click whose default is prevented.
      event.preventDefault();
      const lanjut = () => pindah(url.pathname + url.search + url.hash, !url.searchParams.has("edit"));
      if (tanya) setTunda({ lanjut });
      else lanjut();
    }

    function tinggalkan(event: BeforeUnloadEvent) {
      if (lepas.current || !berubah.current()) return;
      event.preventDefault();
      event.returnValue = "";
    }

    // Back and Forward inside the app change no document, so beforeunload stays silent.
    const navigasi = (window as unknown as { navigation?: Navigasi }).navigation;
    function riwayat(event: Event) {
      const { navigationType, destination } = event as PindahRiwayat;
      if (lepas.current || navigationType !== "traverse" || !event.cancelable || !akanHilang(new URL(destination.url))) return;
      event.preventDefault();
      setTunda({
        lanjut: () => {
          lepas.current = true;
          navigasi?.traverseTo(destination.key).finished.finally(() => (lepas.current = false));
        },
      });
    }

    // On window, in the capture phase: before React hands the click to Link.
    window.addEventListener("click", klik, true);
    window.addEventListener("beforeunload", tinggalkan);
    navigasi?.addEventListener("navigate", riwayat);
    return () => {
      window.removeEventListener("click", klik, true);
      window.removeEventListener("beforeunload", tinggalkan);
      navigasi?.removeEventListener("navigate", riwayat);
    };
  }, [dasar, ubah, berubah, pindah]);

  return {
    tunda,
    /** Runs `lanjut` now, or after the person agrees to drop the input. */
    minta: (lanjut: () => void) => (berubah.current() ? setTunda({ lanjut }) : lanjut()),
    tutup: () => setTunda(null),
  };
}
