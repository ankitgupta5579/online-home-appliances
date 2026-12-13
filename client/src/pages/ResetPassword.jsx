import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { resetPasswordSchema } from "../utils/validators";
import {
  resetPassword,
  validateResetToken,
} from "../services/authService";
import { usePageTitle } from "../utils/usePageTitle";
import Logo from "../components/common/Logo";
import Input from "../components/common/Input";
import Button from "../components/common/Button";
import { SkeletonBlock } from "../components/common/Loader";
import ErrorState from "../components/common/ErrorState";
import BackToHomeButton from "../components/common/BackToHomeButton";

export default function ResetPassword() {
  usePageTitle("Choose New Password");

  const [searchParams] = useSearchParams();
  const { token: paramToken } = useParams();
  const token = (searchParams.get("token") || paramToken || "").trim();

  const [checkingToken, setCheckingToken] = useState(Boolean(token));
  const [tokenError, setTokenError] = useState(
    token ? "" : "Password reset link is missing or invalid."
  );
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const [resetDone, setResetDone] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  useEffect(() => {
    if (!token) return;

    let ignore = false;

    validateResetToken(token)
      .then((res) => {
        if (ignore) return;
        if (!res?.valid) {
          setTokenError(
            res?.message || "Password reset link is invalid or has expired."
          );
        } else {
          setTokenError("");
        }
      })
      .catch((err) => {
        if (!ignore) {
          setTokenError(
            err.response?.data?.message ||
              err.message ||
              "Password reset link is invalid or has expired."
          );
        }
      })
      .finally(() => {
        if (!ignore) setCheckingToken(false);
      });

    return () => {
      ignore = true;
    };
  }, [token]);

  const onSubmit = async (values) => {
    setServerError("");
    try {
      const res = await resetPassword({
        token,
        password: values.password,
      });
      setResetDone(true);
      toast.success(res?.message || "Password reset successful");
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Could not reset password. Please request a new link.";
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="mb-4">
        <BackToHomeButton />
      </div>
      <div className="rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)] sm:p-8">
        <div className="mb-6 text-center">
          <Link to="/" className="inline-block">
            <Logo size="large" />
          </Link>
          <h1 className="mt-5 font-serif text-2xl font-semibold text-ink">
            Set a new password
          </h1>
          <p className="mt-1.5 text-[15px] text-muted">
            Choose a strong password for your Nivaas account.
          </p>
        </div>

        {checkingToken ? (
          <div className="space-y-3">
            <SkeletonBlock className="h-11 w-full" />
            <SkeletonBlock className="h-11 w-full" />
          </div>
        ) : tokenError ? (
          <div className="space-y-4">
            <ErrorState title="Invalid reset link" message={tokenError} />
            <Link to="/forgot-password" className="block">
              <Button variant="primary" className="w-full">
                Request a new reset link
              </Button>
            </Link>
          </div>
        ) : resetDone ? (
          <div className="space-y-5 rounded-[10px] border border-primary/25 bg-surface-alt p-4 text-[15px] text-ink">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p>
                Your password has been updated and previous sessions have been signed out.
              </p>
            </div>
            <Link to="/login" className="block">
              <Button variant="primary" className="w-full">
                Sign in with new password
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {serverError && (
              <div
                role="alert"
                className="rounded-[8px] border border-sale/30 bg-sale/5 px-3.5 py-2.5 text-xs font-medium text-sale"
              >
                {serverError}
              </div>
            )}

            <Input
              label="New password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              error={errors.password?.message}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="flex h-9 w-9 items-center justify-center rounded text-muted hover:text-ink cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
              {...register("password")}
            />

            <Input
              label="Confirm new password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              error={errors.confirmPassword?.message}
              {...register("confirmPassword")}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              className="w-full"
            >
              Update password
            </Button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
