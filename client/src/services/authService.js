
import api, { USE_MOCK, mockRequest, setCsrfToken } from "./api";

// In-memory mock user registry (only used when VITE_USE_MOCK=true)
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

let mockSessionUser = null;

const isValidPasswordLength = (password) =>
  typeof password === "string" &&
  password.length >= 8 &&
  password.length <= 128;

const isValidLoginPassword = (password) =>
  typeof password === "string" &&
  password.length > 0 &&
  password.length <= 128;

export async function login({ email, password }) {
  if (!USE_MOCK) {
    const { data } = await api.post("/auth/login", { email, password });

    if (data?.csrfToken) {
      setCsrfToken(data.csrfToken);
    }

    return data;
  }

  return mockRequest(() => {
    if (
      typeof email !== "string" ||
      !email.trim() ||
      !isValidLoginPassword(password)
    ) {
      const error = new Error("Please enter a valid email and password.");
      error.status = 400;
      throw error;
    }

    const normalized = email.trim().toLowerCase();

    const matched = MOCK_ACCOUNTS.find(
      (user) => user.email.toLowerCase() === normalized
    );

    if (!matched) {
      const error = new Error("Invalid email or password.");
      error.status = 401;
      throw error;
    }

    mockSessionUser = { ...matched };

    return {
      message: "Login successful",
      user: mockSessionUser,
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

    if (data?.csrfToken) {
      setCsrfToken(data.csrfToken);
    }

    return data;
  }

  return mockRequest(() => {
    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      typeof email !== "string" ||
      !email.trim() ||
      !isValidPasswordLength(password)
    ) {
      const error = new Error(
        "Please provide valid details. Password must be between 8 and 128 characters."
      );
      error.status = 400;
      throw error;
    }

    if (
      phone !== undefined &&
      phone !== null &&
      phone !== "" &&
      typeof phone !== "string"
    ) {
      const error = new Error("Please provide a valid phone number.");
      error.status = 400;
      throw error;
    }

    const normalized = email.trim().toLowerCase();

    const exists = MOCK_ACCOUNTS.some(
      (user) => user.email.toLowerCase() === normalized
    );

    if (exists) {
      const error = new Error(
        "An account with this email already exists."
      );
      error.status = 409;
      throw error;
    }

    const newUser = {
      id: `cust-${Date.now()}`,
      name: name.trim(),
      email: normalized,
      phone: typeof phone === "string" ? phone.trim() : "",
      role: "customer",
    };

    MOCK_ACCOUNTS.push(newUser);
    mockSessionUser = { ...newUser };

    return {
      message: "Registration successful",
      user: mockSessionUser,
    };
  });
}

export async function googleLogin(idToken) {
  if (USE_MOCK) {
    return {
      message: "Google sign-in successful (mock mode)",
      user: mockSessionUser,
    };
  }

  const { data } = await api.post(
    "/auth/google",
    { idToken },
    { timeout: 60000 }
  );
  if (data?.csrfToken) {
    setCsrfToken(data.csrfToken);
  }
  return data;
}

export async function logout() {
  if (!USE_MOCK) {
    try {
      await api.post("/auth/logout");
    } finally {
      setCsrfToken(null);
    }

    return;
  }

  mockSessionUser = null;
}

export async function forgotPassword(email) {
  if (!USE_MOCK) {
    const { data } = await api.post("/auth/forgot-password", { email });
    return data;
  }

  return mockRequest(() => ({
    message: `If an account exists for ${email}, password reset instructions have been sent.`,
  }));
}

export async function validateResetToken(token) {
  if (!USE_MOCK) {
    const { data } = await api.get(
      `/auth/reset-password/${encodeURIComponent(token)}`
    );

    return data;
  }

  return mockRequest(() => ({
    valid: Boolean(token && token.length >= 20),
  }));
}

export async function resetPassword({ token, password }) {
  if (!USE_MOCK) {
    const { data } = await api.post("/auth/reset-password", {
      token,
      password,
    });

    setCsrfToken(null);

    return data;
  }

  return mockRequest(() => {
    if (!isValidPasswordLength(password)) {
      const error = new Error(
        "Password must be between 8 and 128 characters."
      );
      error.status = 400;
      throw error;
    }

    if (typeof token !== "string" || token.length < 20) {
      const error = new Error("Invalid or expired password reset token.");
      error.status = 400;
      throw error;
    }

    return {
      message:
        "Your password has been reset. Please sign in with your new password.",
    };
  });
}

export async function getProfile() {
  if (!USE_MOCK) {
    const { data } = await api.get("/users/profile");

    if (data?.csrfToken) {
      setCsrfToken(data.csrfToken);
    }

    return data;
  }

  return mockRequest(() => {
    if (!mockSessionUser) {
      const error = new Error("Unauthorized");
      error.status = 401;
      throw error;
    }

    return { user: mockSessionUser };
  });
}

export async function updateProfile(updates) {
  if (!USE_MOCK) {
    const { data } = await api.put("/users/profile", updates);
    return data;
  }

  return mockRequest(() => {
    if (!mockSessionUser) {
      throw new Error("Not authenticated");
    }

    mockSessionUser = { ...mockSessionUser, name: updates.name ?? mockSessionUser.name, phone: updates.phone ?? mockSessionUser.phone };

    return { user: mockSessionUser };
  });
}

// Silently wake Render free-tier backend when visiting login/register pages.
export function warmupAuthBackend() {
  if (USE_MOCK) return;
  void api.get("/health", { timeout: 65000 }).catch(() => {});
}

// Provide clear human-readable auth errors including cold-start/network timeouts.
export function formatAuthErrorMessage(error, fallbackMessage) {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }

  if (
    error?.code === "ECONNABORTED" ||
    String(error?.message || "").toLowerCase().includes("timeout")
  ) {
    return "The server took too long to respond while waking up. Please try again in a few seconds.";
  }

  if (!error?.response && error?.request) {
    return "Unable to reach the Nivaas server right now (it may still be waking up). Please wait a moment and try again.";
  }

  return error?.message || fallbackMessage;
}
