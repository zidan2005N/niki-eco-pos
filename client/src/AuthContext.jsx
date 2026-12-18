import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api, setCsrf } from "./lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  async function refresh() {
    try {
      const result = await api("/auth/me");
      setCsrf(result.data.csrf);
      setUser(result.data.user);
    } catch {
      setCsrf("");
      setUser(null);
    } finally {
      setReady(true);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function login(username, password) {
    const result = await api("/auth/login", { method: "POST", body: { username, password } });
    setCsrf(result.data.csrf);
    setUser(result.data.user);
    return result.data.user;
  }

  async function logout() {
    await api("/auth/logout", { method: "POST", body: {} });
    setCsrf("");
    setUser(null);
  }

  const value = useMemo(() => ({ user, ready, login, logout, refresh }), [user, ready]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
