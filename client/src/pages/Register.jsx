import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { normalizeIndianPhone, registerSchema } from "../utils/validators";
import { useAuth } from "../hooks/useAuth";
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

export default function Register() {
  usePageTitle("Create Account");
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const [slowNotice, setSlowNotice] = useState(false);

  const rawFrom = location.state?.from;
  const redirectTo =
    typeof rawFrom === "string" && !rawFrom.startsWith("/admin") ? rawFrom : "/";

  useEffect(() => {
    warmupAuthBackend();
  }, []);

  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
    },
  });

  const handleGoogleSuccess = useCallback(
    (loggedInUser) => {
      toast.success(
        `Welcome to ${brand.name}, ${loggedInUser.name.split(" ")[0]}!`
      );
      if (
        loggedInUser.role === "admin" &&
        (redirectTo === "/" || redirectTo === "/order-success")
      ) {
        navigate("/admin", { replace: true });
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
      await registerAccount({
        name: values.name,
        email: values.email,
        phone: values.phone,
        password: values.password,
      });
      toast.success(`Account created. Welcome to ${brand.name}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setServerError(
        formatAuthErrorMessage(err, "Could not create account.")
      );
    } finally {
      clearTimeout(slowTimer);
      setSlowNotice(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-6 pb-20 lg:py-8">
      <div className="mb-3">
        <BackToHomeButton />
      </div>
      <div className="rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)] sm:p-7">
        <div className="mb-4 text-center">
          <Link to="/" className="inline-block">
            <Logo size="large" />
          </Link>
          <h1 className="mt-3 font-serif text-2xl font-semibold text-ink">
            Create your {brand.name} account
          </h1>
          <p className="mt-1 text-sm text-muted">
            Save addresses, manage your wishlist, and track deliveries.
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
            label="Full name"
            type="text"
            autoComplete="name"
            placeholder="Ananya Sharma"
            error={errors.name?.message}
            {...register("name")}
          />

          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register("email")}
          />

          <Controller
            name="phone"
            control={control}
            render={({ field }) => (
              <Input
                label="Mobile number (10 digits)"
                type="tel"
                inputMode="numeric"
                maxLength={20}
                autoComplete="tel-national"
                placeholder="9820145101"
                error={errors.phone?.message}
                name={field.name}
                ref={field.ref}
                value={field.value}
                onBlur={field.onBlur}
                onChange={(event) => {
                  field.onChange(normalizeIndianPhone(event.target.value));
                }}
              />
            )}
          />

          <Input
            label="Password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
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

          <Input
            label="Confirm password"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            error={errors.confirmPassword?.message}
            rightElement={
              <button
                type="button"
                onClick={() => setShowConfirmPassword((s) => !s)}
                aria-label={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
                className="flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded text-muted hover:text-ink"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            }
            {...register("confirmPassword")}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSubmitting}
            className="w-full"
          >
            Create account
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
          onSuccess={handleGoogleSuccess}
          onError={setServerError}
        />

        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
