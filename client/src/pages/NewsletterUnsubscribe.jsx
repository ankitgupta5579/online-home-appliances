import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, MailX } from "lucide-react";
import { toast } from "sonner";
import {
  unsubscribeNewsletter,
  verifyUnsubscribeToken,
} from "../services/newsletterService";
import { usePageTitle } from "../utils/usePageTitle";
import Button from "../components/common/Button";
import { SkeletonBlock } from "../components/common/Loader";
import ErrorState from "../components/common/ErrorState";

export default function NewsletterUnsubscribe() {
  usePageTitle("Unsubscribe");

  const [searchParams] = useSearchParams();
  const { token: paramToken } = useParams();
  const token = (searchParams.get("token") || paramToken || "").trim();

  const [checking, setChecking] = useState(Boolean(token));
  const [tokenError, setTokenError] = useState(
    token
      ? ""
      : "An unsubscribe token is required. Please use the unsubscribe link from your Nivaas email."
  );
  const [maskedEmail, setMaskedEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [unsubscribed, setUnsubscribed] = useState(false);

  useEffect(() => {
    if (!token) return;

    let ignore = false;

    verifyUnsubscribeToken(token)
      .then((res) => {
        if (ignore) return;
        if (!res?.valid) {
          setTokenError(
            res?.message ||
              "This unsubscribe link is invalid, expired, or has already been used."
          );
        } else {
          setMaskedEmail(res.maskedEmail || "");
          setTokenError("");
        }
      })
      .catch((err) => {
        if (!ignore) {
          setTokenError(
            err.response?.data?.message ||
              err.message ||
              "This unsubscribe link is invalid, expired, or has already been used."
          );
        }
      })
      .finally(() => {
        if (!ignore) setChecking(false);
      });

    return () => {
      ignore = true;
    };
  }, [token]);

  const handleConfirmUnsubscribe = async () => {
    if (submitting || unsubscribed || !token) return;
    setSubmitting(true);
    try {
      const res = await unsubscribeNewsletter(token);
      setUnsubscribed(true);
      toast.success(
        res?.message || "You have been unsubscribed from Nivaas updates."
      );
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Could not process unsubscribe request.";
      setTokenError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)] sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-alt text-primary">
            <MailX className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-serif text-2xl font-semibold text-ink">
            Newsletter Preferences
          </h1>
        </div>

        {checking ? (
          <div className="space-y-3">
            <SkeletonBlock className="h-10 w-full" />
            <SkeletonBlock className="h-11 w-full" />
          </div>
        ) : tokenError ? (
          <div className="space-y-4">
            <ErrorState title="Unable to unsubscribe" message={tokenError} />
            <Link to="/" className="block">
              <Button variant="secondary" className="w-full">
                Return to storefront
              </Button>
            </Link>
          </div>
        ) : unsubscribed ? (
          <div className="space-y-5 rounded-[10px] border border-primary/25 bg-surface-alt p-4 text-[15px] text-ink">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p>
                You have been unsubscribed from Nivaas newsletter updates.
              </p>
            </div>
            <Link to="/" className="block">
              <Button variant="primary" className="w-full">
                Return to home
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-5 text-center">
            <p className="text-[15px] leading-relaxed text-muted">
              Confirm that you want to stop receiving newsletter emails
              {maskedEmail ? (
                <>
                  {" "}
                  for <strong className="text-ink">{maskedEmail}</strong>
                </>
              ) : null}
              .
            </p>
            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full"
              isLoading={submitting}
              disabled={submitting}
              onClick={handleConfirmUnsubscribe}
            >
              Confirm unsubscribe
            </Button>
            <Link to="/" className="block text-[14px] font-medium text-primary hover:underline">
              Keep my subscription and go home
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
