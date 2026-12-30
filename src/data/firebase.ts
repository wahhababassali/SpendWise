import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const env = import.meta.env;
export const emulators = env.VITE_USE_EMULATORS === "true";
export const configured = emulators || Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID);

/** Null when no project is configured; the app then offers only the sample ledger. */
export const services = configured
  ? (() => {
      const app = initializeApp({
        apiKey: env.VITE_FIREBASE_API_KEY || "demo-key",
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: env.VITE_FIREBASE_PROJECT_ID || "demo-spendwise",
        appId: env.VITE_FIREBASE_APP_ID,
      });
      const auth = getAuth(app);
      // Memory cache only: nothing financial is left on the device, so offline means read what is already open.
      const db = getFirestore(app);
      if (emulators) {
        connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
        connectFirestoreEmulator(db, "127.0.0.1", 8080);
      }
      return { auth, db };
    })()
  : null;
