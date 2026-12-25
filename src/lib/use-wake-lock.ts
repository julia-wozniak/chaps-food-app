import { useEffect } from "react";

/** Keeps the phone screen on while the component is shown, where the browser supports it. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let active = true;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock?.request("screen");
        if (active) lock = next;
        else void next?.release();
      } catch {}
    };
    void request();
    // The browser drops the lock whenever the page is hidden.
    document.addEventListener("visibilitychange", request);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", request);
      void lock?.release().catch(() => {});
    };
  }, []);
}
