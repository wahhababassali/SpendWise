import { deleteUser, EmailAuthProvider, GithubAuthProvider, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup, type User } from "firebase/auth";
import { collection, deleteDoc, doc, getDocFromServer, getDocsFromServer, setDoc, writeBatch } from "firebase/firestore";
import { services } from "./firebase";
import { eraseRecords } from "./erase";

export const signInMethod = (user: User) => {
  const ids = user.providerData.map((p) => p.providerId);
  return ids.includes("password") ? "password" : ids.includes("github.com") && !ids.includes("google.com") ? "GitHub" : "Google";
};

/**
 * Proves it is really you, erases the records, then removes the login.
 * Reauthentication comes first: Firebase refuses to delete a stale login, and by then the records would be gone.
 */
export async function deleteAccount(user: User, password: string) {
  const method = signInMethod(user);
  if (method === "password") await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, password));
  else await reauthenticateWithPopup(user, method === "GitHub" ? new GithubAuthProvider() : new GoogleAuthProvider());

  const db = services!.db;
  const profile = doc(db, "users", user.uid);
  await eraseRecords({
    // Read from the server: an empty cache must not look like an empty account.
    hasProfile: async () => (await getDocFromServer(profile)).exists(),
    mark: () => setDoc(profile, { deleting: true }, { merge: true }),
    ids: async (name) => (await getDocsFromServer(collection(db, "users", user.uid, name))).docs.map((d) => d.id),
    remove: (name, ids) => {
      const batch = writeBatch(db);
      ids.forEach((id) => batch.delete(doc(db, "users", user.uid, name, id)));
      return batch.commit();
    },
    removeProfile: () => deleteDoc(profile),
  });
  await deleteUser(user);
}
