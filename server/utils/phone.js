const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;

/**
 * Normalize Indian mobile input (handles +91 prefix, trunk 0 prefix, spaces, or dashes)
 * without truncating valid 10-digit numbers that begin with 91.
 */
const normalizeIndianPhone = (value) => {
  let digits = String(value ?? "").replace(/\D/g, "");
  while (
    digits.length > 10 &&
    (digits.startsWith("0") || digits.startsWith("91"))
  ) {
    digits = digits.startsWith("91") ? digits.slice(2) : digits.slice(1);
  }
  return digits.slice(0, 10);
};

module.exports = {
  INDIAN_PHONE_REGEX,
  normalizeIndianPhone,
};
