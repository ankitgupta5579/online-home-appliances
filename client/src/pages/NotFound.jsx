import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { usePageTitle } from "../utils/usePageTitle";
import Button from "../components/common/Button";
import Logo from "../components/common/Logo";

export default function NotFound() {
  usePageTitle("Page Not Found");

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <Logo size="large" />
      <p className="mt-8 text-xs font-semibold uppercase tracking-[0.16em] text-accent">
        Error 404
      </p>
      <h1 className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
        The appliance or link you requested may have moved. Return to the storefront to explore our current collection.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link to="/">
          <Button variant="primary">
            <ArrowLeft className="h-4 w-4" />
            Back to storefront
          </Button>
        </Link>
        <Link to="/products">
          <Button variant="secondary">Browse appliances</Button>
        </Link>
      </div>
    </div>
  );
}
