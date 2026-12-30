/** Everything that needs Firebase, loaded only when someone signs in or uses their own ledger. */
import { Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./data/auth";
import { FirestoreLedger } from "./data/firestore";
import { Onboarding } from "./features/Onboarding";
import { Auth } from "./public/Auth";
import { DeleteAccount } from "./public/DeleteAccount";
import { AppShell } from "./shell/AppShell";

/** The key drops one user's data before another's loads. */
function Private() {
  const { user, loading } = useAuth();
  if (loading) return <p className="auth" role="status">Loading…</p>;
  if (!user) return <Navigate to="/signin" replace />;
  return (
    <FirestoreLedger key={user.uid} uid={user.uid} onboarding={<Onboarding uid={user.uid} />}>
      <AppShell />
    </FirestoreLedger>
  );
}

export default function Account({ page }: { page: "signup" | "signin" | "reset" | "delete" | "app" }) {
  return <AuthProvider>{page === "app" ? <Private /> : page === "delete" ? <DeleteAccount /> : <Auth key={page} mode={page} />}</AuthProvider>;
}
