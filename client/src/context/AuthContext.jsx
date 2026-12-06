import { createContext, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import * as authService from "../services/authService";
import {
  USE_MOCK,
  registerUnauthorizedHandler,
  setAuthToken,
} from "../services/api";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => authService.getStoredToken());
  const [user, setUser] = useState(() => authService.getStoredUser());
  const [isInitializing, setIsInitializing] = useState(() => Boolean(authService.getStoredToken()) && !USE_MOCK);

  const logout = useCallback((silent = false) => {
    authService.clearSession();
    setToken(null);
    setUser(null);
    if (!silent) {
      toast.success("Signed out");
    }
  }, []);

  useEffect(() => {
    if (token) {
      setAuthToken(token);
    }
  }, [token]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      authService.clearSession();
      setToken(null);
      setUser(null);
      toast.error("Your session expired. Please sign in again.");
    });
  }, []);

  useEffect(() => {
    let active = true;
    async function verifySession() {
      if (!token || USE_MOCK) {
        setIsInitializing(false);
        return;
      }
      try {
        const res = await authService.getProfile();
        if (active && res?.user) {
          setUser(res.user);
          authService.persistSession(token, res.user);
        }
      } catch {
        if (active) {
          authService.clearSession();
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setIsInitializing(false);
      }
    }
    verifySession();
    return () => {
      active = false;
    };
  }, [token]);

  const login = useCallback(async (credentials) => {
    const res = await authService.login(credentials);
    authService.persistSession(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await authService.register(payload);
    authService.persistSession(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser);
    const currentToken = authService.getStoredToken();
    if (currentToken) {
      authService.persistSession(currentToken, updatedUser);
    }
  }, []);

  const value = {
    user,
    token,
    isAuthenticated: Boolean(token && user),
    isAdmin: user?.role === "admin",
    isInitializing,
    login,
    register,
    logout,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
