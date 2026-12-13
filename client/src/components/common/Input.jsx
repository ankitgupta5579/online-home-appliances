import { forwardRef, useId } from "react";

const Input = forwardRef(function Input(
  {
    label,
    error,
    helperText,
    rightElement,
    className = "",
    inputClassName = "",
    id,
    ...rest
  },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-sm font-medium text-ink"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={`w-full min-h-[44px] rounded-[10px] border bg-white px-3.5 py-2.5 text-[15px] text-ink placeholder:text-muted transition-colors duration-150 focus:outline-none ${
            error
              ? "border-sale focus:border-sale"
              : "border-border focus:border-accent"
          } ${rightElement ? "pr-11" : ""} ${inputClassName}`}
          {...rest}
        />
        {rightElement && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-2">
            {rightElement}
          </div>
        )}
      </div>
      {error && (
        <p id={`${inputId}-error`} className="mt-1.5 text-[14px] font-medium text-sale">
          {error}
        </p>
      )}
      {!error && helperText && (
        <p className="mt-1.5 text-[14px] text-muted">{helperText}</p>
      )}
    </div>
  );
});

export default Input;
