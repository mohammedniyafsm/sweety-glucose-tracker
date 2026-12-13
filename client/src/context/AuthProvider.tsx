import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { api, getStoredToken, setStoredToken } from "../api";
import type { User } from "../types";
import { AuthContext } from "./AuthContext";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(() => !getStoredToken());

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;

    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setStoredToken(null))
      .finally(() => setAuthChecked(true));
  }, []);

  const setAuthenticatedUser = useCallback((loggedInUser: User) => {
    setUser(loggedInUser);
    toast.success(`Signed in as ${loggedInUser.name}`);
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    toast("Signed out");
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, authChecked, setAuthenticatedUser, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
