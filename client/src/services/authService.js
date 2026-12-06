import api, { USE_MOCK, mockRequest, setAuthToken } from "./api";

// NOTE: localStorage is not a secure token store; HTTP-only secure cookies are the production goal.
const TOKEN_KEY = "nivaas_auth_token";
const USER_KEY = "nivaas_auth_user";

// In-memory mock user registry (passwords are never persisted to browser storage)
const MOCK_ACCOUNTS = [
  {
    id: "cust-1",
    name: "Ananya Sharma",
    email: "customer@nivaas.example",
    phone: "9820145101",
    role: "customer",
    city: "Mumbai",
  },
  {
    id: "admin-1",
    name: "Arvind Rao",
    email: "admin@nivaas.example",
    phone: "9820000001",
    role: "admin",
    city: "Bengaluru",
  },
];

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function persistSession(token, user) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota errors
  }
  setAuthToken(token);
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage errors
  }
  setAuthToken(null);
}

export async function login({ email, password }) {
  if (!USE_MOCK) {
    const { data } = await api.post("/auth/login", { email, password });
    return data;
  }

  return mockRequest(() => {
    const normalized = email.trim().toLowerCase();
    const matched = MOCK_ACCOUNTS.find((u) => u.email.toLowerCase() === normalized);

    if (!matched || !password || password.length < 6) {
      const error = new Error("Invalid email or password.");
      error.status = 401;
      throw error;
    }

    const token = `mock-jwt-${matched.role}-${Date.now()}`;
    return {
      message: "Login successful",
      token,
      user: { ...matched },
    };
  });
}

export async function register({ name, email, phone, password }) {
  if (!USE_MOCK) {
    const { data } = await api.post("/auth/register", {
      name,
      email,
      phone,
      password,
    });
    return data;
  }

  return mockRequest(() => {
    const normalized = email.trim().toLowerCase();
    const exists = MOCK_ACCOUNTS.some((u) => u.email.toLowerCase() === normalized);
    if (exists) {
      const error = new Error("An account with this email already exists.");
      error.status = 409;
      throw error;
    }

    // Security rule: role is always assigned as customer on registration, never admin.
    const newUser = {
      id: `cust-${Date.now()}`,
      name: name.trim(),
      email: normalized,
      phone: phone.trim(),
      role: "customer",
    };
    MOCK_ACCOUNTS.push(newUser);
    const token = `mock-jwt-customer-${Date.now()}`;

    return {
      message: "Registration successful",
      token,
      user: { ...newUser },
    };
  });
}

export async function forgotPassword(email) {
  if (!USE_MOCK) {
    const { data } = await api.post("/auth/forgot-password", { email });
    return data;
  }

  return mockRequest(() => ({
    message: `If an account exists for ${email}, a password reset link has been sent.`,
  }));
}

export async function getProfile() {
  if (!USE_MOCK) {
    const { data } = await api.get("/users/profile");
    return data;
  }

  return mockRequest(() => {
    const stored = getStoredUser();
    if (!stored) {
      const err = new Error("Unauthorized");
      err.status = 401;
      throw err;
    }
    return { user: stored };
  });
}

export async function updateProfile(updates) {
  if (!USE_MOCK) {
    const { data } = await api.put("/users/profile", updates);
    return data;
  }

  return mockRequest(() => {
    const stored = getStoredUser();
    if (!stored) throw new Error("Not authenticated");
    const updated = {
      ...stored,
      name: updates.name ?? stored.name,
      phone: updates.phone ?? stored.phone,
    };
    persistSession(getStoredToken(), updated);
    return { user: updated };
  });
}
