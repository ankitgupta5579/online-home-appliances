export const ORDER_STATUS_LABELS = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const ORDER_STATUS_BADGES = {
  delivered: "bg-success/15 text-success",
  cancelled: "bg-sale/10 text-sale",
  out_for_delivery: "bg-accent/20 text-accent-text",
  shipped: "bg-primary/10 text-primary",
  processing: "bg-accent/15 text-accent-text",
  confirmed: "bg-bone text-ink",
  pending: "bg-bone text-muted",
};

export function formatOrderStatus(status) {
  const key = String(status || "pending").toLowerCase();
  return ORDER_STATUS_LABELS[key] || key.replaceAll("_", " ");
}

export function getOrderStatusBadgeClass(status) {
  const key = String(status || "pending").toLowerCase();
  return ORDER_STATUS_BADGES[key] || "bg-bone text-ink";
}
