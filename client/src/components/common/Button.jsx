import { forwardRef } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";

const VARIANT_CLASSES = {
  primary:
    "bg-primary text-white border border-transparent hover:bg-primary-deep hover:border-accent hover:-translate-y-px active:translate-y-0",
  secondary:
    "bg-white text-primary border border-primary hover:bg-surface-alt",
  outline:
    "bg-transparent text-primary border border-primary hover:bg-primary hover:text-white",
  ghost:
    "bg-transparent text-ink border border-transparent hover:bg-surface-alt",
  danger:
    "bg-sale text-white border border-transparent hover:opacity-90",
};

const SIZE_CLASSES = {
  sm: "min-h-[40px] px-3.5 py-2 text-[14px] font-medium",
  md: "min-h-[44px] px-5 py-2.5 text-[15px] font-medium",
  lg: "min-h-[52px] px-7 py-3 text-[15px] font-semibold",
};

const Button = forwardRef(function Button(
  {
    children,
    variant = "primary",
    size = "md",
    isLoading = false,
    disabled = false,
    className = "",
    type = "button",
    to,
    ...rest
  },
  ref
) {
  const classes = `inline-flex items-center justify-center gap-2 rounded-[10px] transition-all duration-200 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
    VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
  } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`;

  if (to) {
    return (
      <Link ref={ref} to={to} className={classes} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      className={classes}
      {...rest}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});

export default Button;
