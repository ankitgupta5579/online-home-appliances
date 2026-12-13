import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { forgotPasswordSchema } from "../utils/validators";
import { forgotPassword } from "../services/authService";
import { usePageTitle } from "../utils/usePageTitle";
import Logo from "../components/common/Logo";
import Input from "../components/common/Input";
import Button from "../components/common/Button";
import BackToHomeButton from "../components/common/BackToHomeButton";

export default function ForgotPassword() {
  usePageTitle("Reset Password");
  const [sentMessage, setSentMessage] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values) => {
    try {
      const res = await forgotPassword(values.email);
      setSentMessage(res.message);
      toast.success("Password reset request processed");
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not process request."
      );
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="mb-4">
        <BackToHomeButton />
      </div>
      <div className="rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)] sm:p-8">
        <div className="mb-6 text-center">
          <Link to="/" className="inline-block">
            <Logo size="large" />
          </Link>
          <h1 className="mt-5 font-serif text-2xl font-semibold text-ink">
            Reset your password
          </h1>
          <p className="mt-1.5 text-[15px] text-muted">
            Enter your registered email address and we will send reset instructions.
          </p>
        </div>

        {sentMessage ? (
          <div className="space-y-5 rounded-[10px] border border-primary/25 bg-surface-alt p-4 text-[15px] text-ink">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p>{sentMessage}</p>
            </div>
            <Link to="/login" className="block">
              <Button variant="primary" className="w-full">
                Return to sign in
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Email address"
              type="email"
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register("email")}
            />
            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              className="w-full"
            >
              Send reset link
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
