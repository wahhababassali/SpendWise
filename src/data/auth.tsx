import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword, GithubAuthProvider, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut, type User,
} from "firebase/auth";
import { services } from "./firebase";

const Context = createContext<{ user: User | null; loading: boolean }>({ user: null, loading: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: User | null; loading: boolean }>({ user: null, loading: !!services });
  useEffect(() => services && onAuthStateChanged(services.auth, (user) => setState({ user, loading: false })) || undefined, []);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}

export const useAuth = () => useContext(Context);

const auth = () => {
  if (!services) throw new Error("Firebase is not configured.");
  return services.auth;
};

export const signUp = (email: string, password: string) => createUserWithEmailAndPassword(auth(), email, password);
export const signIn = (email: string, password: string) => signInWithEmailAndPassword(auth(), email, password);
export type Provider = "google" | "github";
export function signInWith(provider: Provider) {
  return signInWithPopup(auth(), provider === "google" ? new GoogleAuthProvider() : new GithubAuthProvider());
}
export const logOut = () => signOut(auth());

/** Succeeds silently for unknown addresses, so it cannot be used to probe for accounts. */
export async function resetPassword(email: string) {
  try {
    await sendPasswordResetEmail(auth(), email);
  } catch (error) {
    if ((error as { code?: string }).code !== "auth/user-not-found") throw error;
  }
}

export function authMessage(error: unknown): string {
  switch ((error as { code?: string }).code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found": return "Email or password is wrong.";
    case "auth/email-already-in-use": return "We couldn't create that account. Try signing in or resetting your password.";
    case "auth/weak-password": return "Choose a longer password.";
    case "auth/too-many-requests": return "Too many attempts. Wait a few minutes and try again.";
    case "auth/network-request-failed": return "Can't reach the server. Check your connection and try again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled": return "";
    case "auth/popup-blocked": return "Your browser blocked the sign-in window. Allow pop-ups for this site and try again.";
    case "auth/account-exists-with-different-credential": return "That email already has an account. Sign in the way you did the first time.";
    case "auth/operation-not-allowed": return "That sign-in method isn't turned on yet.";
    case "auth/unauthorized-domain": return "Sign-in isn't allowed from this web address yet.";
    default: return "Something went wrong. Please try again.";
  }
}
