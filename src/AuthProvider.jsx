import { useEffect, useState, useCallback } from "react";
import { AuthContext } from "./AuthContext";
import { API } from "./config";
import { setAccessToken } from "./token";
import { apiGet } from "./api";
import { signInWithCredential, GoogleAuthProvider } from "firebase/auth";
import { auth } from "./firebase";

// A small copy of the signed-in student, kept only on this device so the Library can open saved files with no
// internet. It carries no password or token, and it is removed on sign out.
const OFFLINE_USER_KEY = "unilib:offlineUser";
const OFFLINE_FIELDS = ["id", "displayName", "email", "photoURL", "role", "level", "semester", "universityId", "course", "faculty"];

function rememberUser(u) {
  try {
    if (!u) return;
    const slim = {};
    for (const k of OFFLINE_FIELDS) if (u[k] !== undefined) slim[k] = u[k];
    localStorage.setItem(OFFLINE_USER_KEY, JSON.stringify(slim));
  } catch { /* storage unavailable: offline sign-in just will not be offered */ }
}
function forgetUser() {
  try { localStorage.removeItem(OFFLINE_USER_KEY); } catch { /* ignore */ }
}
function rememberedUser() {
  try {
    const raw = localStorage.getItem(OFFLINE_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    const data = await apiGet('/users/me');
    rememberUser(data);
    setUser(data);
    return data;
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      await fetchMe();
    } catch {
      // silent — interceptor in api.js already tried refreshing once
    }
  }, [fetchMe]);

  const loginWithGoogle = useCallback(async (idToken) => {
  // 1. Sign into your backend
  const res = await fetch(`${API}/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ idToken }),
  });
  if (!res.ok) throw new Error("Google login failed");
  const data = await res.json();
  setAccessToken(data.accessToken);
  rememberUser(data.user);
  setUser(data.user);

  // 2. Also sign into Firebase Auth on the client so Firestore queries work
  const credential = GoogleAuthProvider.credential(idToken);
  await signInWithCredential(auth, credential);

  return data.user;
}, []);

  const logout = useCallback(async () => {
    try {
      await fetch(`${API}/auth/logout`, { method: "POST", credentials: "include" });
    } finally {
      forgetUser();
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
  async function restoreSession() {
    try {
      await fetch(`${API}/universities`, { method: "GET" }).catch(() => {});
      const res = await fetch(`${API}/auth/refresh`, { method: "POST", credentials: "include" });
      const data = await res.json();
      if (data.accessToken) {
        setAccessToken(data.accessToken);
        await fetchMe();
      } else {
        forgetUser();
        setUser(null);
      }
    } catch (err) {
      // No internet (the request itself failed): let a student who was signed in before open their saved
      // library files. Anything that needs the server still fails, so nothing else becomes reachable.
      const noNetwork = err instanceof TypeError || (typeof navigator !== "undefined" && navigator.onLine === false);
      const cached = noNetwork ? rememberedUser() : null;
      setUser(cached ? { ...cached, offlineMode: true } : null);
    } finally {
      setLoading(false);
    }
  }
  restoreSession();
}, [fetchMe]);

  // When the connection comes back, sign in properly again so every page works.
  useEffect(() => {
    if (!user?.offlineMode) return undefined;
    const onOnline = async () => {
      try {
        const res = await fetch(`${API}/auth/refresh`, { method: "POST", credentials: "include" });
        const data = await res.json();
        if (data.accessToken) {
          setAccessToken(data.accessToken);
          await fetchMe();
        } else {
          forgetUser();
          setUser(null);
        }
      } catch { /* still no usable connection: stay in saved-files mode */ }
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [user?.offlineMode, fetchMe]);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, loginWithGoogle, logout }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}