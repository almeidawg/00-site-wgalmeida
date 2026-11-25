// Keep explicit international prefix; never infer country from the UI language.
export function formatContactPhone(value = '') {
  const raw = String(value).trimStart();
  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) return '+' + digits;
  if (digits.length > 11) return digits;
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  const split = digits.length <= 10 ? 6 : 7;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, split)}-${digits.slice(split)}`;
}
export function isValidContactPhone(value = '') {
  const raw = String(value).trim();
  const digits = raw.replace(/\D/g, '');
  return raw.startsWith('+') ? /^[1-9]\d{6,14}$/.test(digits) : /^\d{10,11}$/.test(digits);
}
export function isValidEstimateArea(value) {
  const area = Number(value);
  return String(value).trim() !== '' && Number.isFinite(area) && area > 0 && area <= 1000000;
}
