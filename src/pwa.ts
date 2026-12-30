/** Service worker, install prompt and connection state. */
import { useSyncExternalStore } from "react";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}

let installEvent: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
const subscribe = (f: () => void) => {
  listeners.add(f);
  addEventListener("online", f);
  addEventListener("offline", f);
  return () => {
    listeners.delete(f);
    removeEventListener("online", f);
    removeEventListener("offline", f);
  };
};

export function registerApp() {
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e as InstallEvent;
    changed();
  });
  addEventListener("appinstalled", () => {
    installEvent = null;
    changed();
  });
  // The preview is a single file with no server, so it has no service worker.
  if (import.meta.env.PROD && import.meta.env.MODE !== "preview" && "serviceWorker" in navigator) {
    addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  }
}

export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine);

export function useInstall() {
  const available = useSyncExternalStore(subscribe, () => !!installEvent);
  return available
    ? async () => {
        await installEvent?.prompt();
        installEvent = null; // a prompt can be used once
        changed();
      }
    : null;
}
