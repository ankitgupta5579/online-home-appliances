const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/**
 * Format a numeric amount in Indian Rupees (e.g., ₹28,990).
 * @param {number} amount
 * @returns {string}
 */
export function formatCurrency(amount) {
  const numeric = Number(amount);
  if (Number.isNaN(numeric)) return "₹0";
  return inrFormatter.format(numeric);
}
