import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useAuth } from "../../hooks/useAuth";
import { updateProfile } from "../../services/authService";
import { profileSchema } from "../../utils/validators";
import { usePageTitle } from "../../utils/usePageTitle";
import Input from "../../components/common/Input";
import Button from "../../components/common/Button";

export default function MyProfile() {
  usePageTitle("My Profile");
  const { user, updateUser } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    values: {
      name: user?.name || "",
      phone: user?.phone || "",
    },
  });

  const onSubmit = async (values) => {
    try {
      const res = await updateProfile(values);
      if (res?.user) {
        updateUser(res.user);
      }
      toast.success("Profile updated");
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Could not update profile."
      );
    }
  };

  return (
    <div className="rounded-[12px] border border-bone bg-surface p-6">
      <h2 className="font-serif text-xl font-semibold text-ink">
        Profile Details
      </h2>
      <p className="mt-1 text-sm text-muted">
        Manage your personal contact information for delivery and GST invoices.
      </p>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="mt-6 max-w-lg space-y-4"
        noValidate
      >
        <Input
          label="Full name"
          error={errors.name?.message}
          {...register("name")}
        />

        <Input
          label="Email address"
          value={user?.email || ""}
          disabled
          helperText="Email address cannot be changed directly."
        />

        <Input
          label="Mobile number (10 digits)"
          type="tel"
          inputMode="numeric"
          maxLength={10}
          helperText="Optional for Google accounts; required for order SMS/delivery updates"
          error={errors.phone?.message}
          {...register("phone", {
            onChange: (event) => {
              event.target.value = event.target.value.replace(/\D/g, "").slice(0, 10);
            },
          })}
        />

        <Button type="submit" variant="primary" isLoading={isSubmitting}>
          Save changes
        </Button>
      </form>
    </div>
  );
}
