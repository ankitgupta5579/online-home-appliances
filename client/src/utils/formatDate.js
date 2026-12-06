/**
 * Format an ISO date string or Date into a clean Indian-locale readable date.
 * @param {string|Date} value
 * @param {{ includeTime?: boolean }} [options]
 * @returns {string}
 */
export function formatDate(value, { includeTime = false } = {}) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const options = {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  };

  return new Intl.DateTimeFormat("en-IN", options).format(date);
}
