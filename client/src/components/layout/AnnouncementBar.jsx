import { brand } from "../../config/brand";

export default function AnnouncementBar() {
  return (
    <div className="bg-primary text-bone border-b border-primary-hover/60">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-xs sm:px-6">
        <p className="truncate font-medium tracking-wide">
          {brand.tagline} Complimentary delivery above ₹5,000 across serviceable PIN codes.
        </p>
        <p className="hidden shrink-0 text-bone/85 sm:block">
          Use <span className="font-semibold text-surface">WELCOME2000</span> for ₹2,000 off orders ₹25,000+
        </p>
      </div>
    </div>
  );
}
