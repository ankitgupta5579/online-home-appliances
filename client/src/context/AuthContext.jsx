import {
  useCallback,
  useEffect,
  useState,
} from "react";
import { toast } from "sonner";

import { AuthContext } from "./AuthContextDefinition";
import * as authService from "../services/authService";

import {
  USE_MOCK,
  registerUnauthorizedHandler,
  setAuthToken,
} from "../services/api";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(
    () => authService.getStoredToken()
  );

  const [user, setUser] = useState(
    () => authService.getStoredUser()
  );

  const [isInitializing, setIsInitializing] = useState(
    () => Boolean(authService.getStoredToken()) && !USE_MOCK
  );

  // Logout customer.
  const logout = useCallback((silent = false) => {
    authService.clearSession();
    setAuthToken(null);
    setToken(null);
    setUser(null);

    if (!silent) {
      toast.success("Signed out");
    }
  }, []);

  // Update API authorization token.
  useEffect(() => {
    setAuthToken(token || null);
  }, [token]);

  // Handle unauthorized API responses.
  useEffect(() => {
    registerUnauthorizedHandler(() => {
      authService.clearSession();
      setAuthToken(null);
      setToken(null);
      setUser(null);

      toast.error(
        "Your session expired. Please sign in again."
      );
    });
  }, []);

  // Verify stored login session.
  useEffect(() => {
    let active = true;

    async function verifySession() {
      if (!token || USE_MOCK) {
        setIsInitializing(false);
        return;
      }

      setIsInitializing(true);

      try {
        const res = await authService.getProfile();

        if (active && res?.user) {
          setUser(res.user);
          authService.persistSession(token, res.user);
        }
      } catch {
        if (active) {
          authService.clearSession();
          setAuthToken(null);
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    }

    verifySession();

    return () => {
      active = false;
    };
  }, [token]);

  // Login customer.
  const login = useCallback(async (credentials) => {
    const res = await authService.login(credentials);

    authService.persistSession(res.token, res.user);
    setAuthToken(res.token);
    setToken(res.token);
    setUser(res.user);

    return res.user;
  }, []);

  // Register customer.
  const register = useCallback(async (payload) => {
    const res = await authService.register(payload);

    authService.persistSession(res.token, res.user);
    setAuthToken(res.token);
    setToken(res.token);
    setUser(res.user);

    return res.user;
  }, []);

  // Update customer profile.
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

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
