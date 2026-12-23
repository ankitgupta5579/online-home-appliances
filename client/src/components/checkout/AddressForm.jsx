import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addressSchema, normalizeIndianPhone } from "../../utils/validators";
import Input from "../common/Input";
import Button from "../common/Button";

export default function AddressForm({
  defaultValues,
  onSubmit,
  onCancel,
  submitLabel = "Save address",
}) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(addressSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: {
      label: "Home",
      fullName: "",
      phone: "",
      line1: "",
      line2: "",
      city: "",
      state: "",
      pincode: "",
      isDefault: false,
      ...defaultValues,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Address label"
          placeholder="Home, Office, Parents"
          error={errors.label?.message}
          {...register("label")}
        />
        <Input
          label="Recipient full name"
          placeholder="Ananya Sharma"
          error={errors.fullName?.message}
          {...register("fullName")}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          name="phone"
          control={control}
          render={({ field }) => (
            <Input
              label="10-digit mobile number"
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
          label="PIN code (6 digits)"
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="400050"
          error={errors.pincode?.message}
          {...register("pincode", {
            onChange: (event) => {
              event.target.value = event.target.value.replace(/\D/g, "").slice(0, 6);
            },
          })}
        />
      </div>

      <Input
        label="Address line 1"
        placeholder="Flat / House No., Building, Street"
        error={errors.line1?.message}
        {...register("line1")}
      />

      <Input
        label="Address line 2 (optional)"
        placeholder="Landmark, Locality"
        error={errors.line2?.message}
        {...register("line2")}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="City"
          placeholder="Mumbai"
          error={errors.city?.message}
          {...register("city")}
        />
        <Input
          label="State"
          placeholder="Maharashtra"
          error={errors.state?.message}
          {...register("state")}
        />
      </div>

      <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
        <input
          type="checkbox"
          {...register("isDefault")}
          className="h-4 w-4 accent-primary"
        />
        <span>Set as default delivery address</span>
      </label>

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="primary" isLoading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
