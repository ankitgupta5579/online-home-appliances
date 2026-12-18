import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { loginSchema } from "../utils/validators";
import { useAuth } from "../hooks/useAuth";
import { USE_MOCK } from "../services/api";
import {
  formatAuthErrorMessage,
  warmupAuthBackend,
} from "../services/authService";
import { brand } from "../config/brand";
import { usePageTitle } from "../utils/usePageTitle";
import Logo from "../components/common/Logo";
import Input from "../components/common/Input";
import Button from "../components/common/Button";
import GoogleSignInButton from "../components/auth/GoogleSignInButton";
import BackToHomeButton from "../components/common/BackToHomeButton";

export default function Login() {
  usePageTitle("Sign in");
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const [slowNotice, setSlowNotice] = useState(false);

  const redirectTo = location.state?.from || "/";

  useEffect(() => {
    warmupAuthBackend();
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { email: "", password: "" },
  });

  const handleLoginSuccess = useCallback(
    (loggedInUser) => {
      toast.success(
        `Welcome back to ${brand.name}, ${loggedInUser.name.split(" ")[0]}`
      );
      const isAdminTarget =
        typeof redirectTo === "string" && redirectTo.startsWith("/admin");

      if (
        loggedInUser.role === "admin" &&
        (redirectTo === "/" || redirectTo === "/order-success")
      ) {
        navigate("/admin", { replace: true });
      } else if (loggedInUser.role !== "admin" && isAdminTarget) {
        navigate("/", { replace: true });
      } else {
        navigate(redirectTo, { replace: true });
      }
    },
    [navigate, redirectTo]
  );

  const onSubmit = async (values) => {
    setServerError("");
    setSlowNotice(false);
    const slowTimer = setTimeout(() => setSlowNotice(true), 3500);
    try {
      const loggedInUser = await login(values);
      handleLoginSuccess(loggedInUser);
    } catch (err) {
      setServerError(
        formatAuthErrorMessage(
          err,
          "Unable to sign in. Please check your credentials."
        )
      );
    } finally {
      clearTimeout(slowTimer);
      setSlowNotice(false);
    }
  };

  const fillMockAccount = (email) => {
    setValue("email", email, { shouldValidate: true });
    setValue("password", "demo-pass-123", { shouldValidate: true });
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 pt-10 pb-24 lg:py-12">
      <div className="mb-4">
        <BackToHomeButton />
      </div>
      <div className="rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)] sm:p-8">
        <div className="mb-6 text-center">
          <Link to="/" className="inline-block">
            <Logo size="large" />
          </Link>
          <h1 className="mt-5 font-serif text-2xl font-semibold text-ink">
            Sign in to {brand.name}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Access your orders, wishlist, and saved delivery addresses.
          </p>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mb-4 rounded-[8px] border border-sale/30 bg-sale/5 px-3.5 py-2.5 text-xs font-medium text-sale"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register("email")}
          />

          <Input
            label="Password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            error={errors.password?.message}
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded text-muted hover:text-ink cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            {...register("password")}
          />

          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSubmitting}
            className="w-full"
          >
            Sign in
          </Button>

          {slowNotice && (
            <p className="text-center text-xs text-muted">
              Waking up the server (free-tier startup can take up to 30–50 seconds)...
            </p>
          )}
        </form>

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <span className="text-[14px] text-muted">or</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <GoogleSignInButton
          label="Continue with Google"
          onSuccess={handleLoginSuccess}
          onError={setServerError}
        />

        {USE_MOCK && (
          <div className="mt-6 rounded-[10px] border border-border bg-surface-alt p-3.5 text-[14px]">
            <p className="font-semibold text-ink">
              Mock Mode Preview Accounts (dev only)
            </p>
            <p className="mt-0.5 text-muted">
              Active because <code className="font-mono">VITE_USE_MOCK=true</code>.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fillMockAccount("customer@nivaas.example")}
                className="rounded-[8px] border border-border bg-white px-2.5 py-1.5 font-medium text-ink hover:border-accent cursor-pointer"
              >
                Mock Customer
              </button>
              <button
                type="button"
                onClick={() => fillMockAccount("admin@nivaas.example")}
                className="rounded-[8px] border border-border bg-white px-2.5 py-1.5 font-medium text-ink hover:border-accent cursor-pointer"
              >
                Mock Admin
              </button>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-muted">
          New to {brand.name}?{" "}
          <Link
            to="/register"
            state={{
              from: redirectTo.startsWith("/admin") ? "/" : redirectTo,
            }}
            className="font-semibold text-primary hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
