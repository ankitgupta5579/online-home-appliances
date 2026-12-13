import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import { AuthContext } from "./AuthContextDefinition";
import * as authService from "../services/authService";
import {
  USE_MOCK,
  registerUnauthorizedHandler,
  setCsrfToken,
} from "../services/api";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(() => !USE_MOCK);
  const userRef = useRef(user);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Clear any legacy localStorage auth keys from earlier versions.
  useEffect(() => {
    try {
      localStorage.removeItem("nivaas_auth_token");
      localStorage.removeItem("nivaas_auth_user");
    } catch {
      // ignore storage errors
    }
  }, []);

  // Logout customer/admin and clear HTTP-only cookie on server.
  const logout = useCallback(async (silent = false) => {
    try {
      await authService.logout();
    } catch {
      setCsrfToken(null);
    } finally {
      setUser(null);
      if (!silent) {
        toast.success("Signed out");
      }
    }
  }, []);

  // Handle mid-session 401 expiration cleanly.
  useEffect(() => {
    registerUnauthorizedHandler(() => {
      const wasSignedIn = Boolean(userRef.current);
      setCsrfToken(null);
      setUser(null);

      if (wasSignedIn) {
        toast.error("Your session expired. Please sign in again.");
      }
    });
  }, []);

  // Verify HTTP-only cookie session on app mount.
  useEffect(() => {
    if (USE_MOCK) return;

    let active = true;

    authService
      .getProfile()
      .then((res) => {
        if (active && res?.user) {
          setUser(res.user);
        }
      })
      .catch(() => {
        if (active) {
          setCsrfToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setIsInitializing(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await authService.login(credentials);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await authService.register(payload);
    setUser(res.user);
    return res.user;
  }, []);

  const googleLogin = useCallback(async (idToken) => {
    const res = await authService.googleLogin(idToken);
    setUser(res.user);
    return res.user;
  }, []);

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser);
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === "admin",
    isInitializing,
    login,
    register,
    googleLogin,
    logout,
    updateUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
