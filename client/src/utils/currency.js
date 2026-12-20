/**
 * Format integer paise to INR string, e.g. 15050 -> "₹150.50", -15050 -> "-₹150.50".
 */
export function formatPaise(paise, { showPlus = false } = {}) {
  const value = Number.isInteger(paise) ? paise : Math.round(Number(paise) || 0);
  const sign = value < 0 ? '-' : value > 0 && showPlus ? '+' : '';
  const absPaise = Math.abs(value);
  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;
  return `${sign}₹${rupees.toLocaleString('en-IN')}.${String(remPaise).padStart(2, '0')}`;
}

/**
 * Convert a Rupee decimal string/number (up to 2 decimal places) into positive integer paise.
 * Returns null if invalid or <= 0.
 */
export function rupeesToPaise(rawValue) {
  if (rawValue === null || rawValue === undefined) return null;
  const trimmed = String(rawValue).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const [wholePart, fracPart = ''] = trimmed.split('.');
  const paise = Number(wholePart) * 100 + Number(fracPart.padEnd(2, '0'));
  if (!Number.isSafeInteger(paise) || paise <= 0) {
    return null;
  }
  return paise;
}

/**
 * Convert integer paise into a Rupee input string (e.g. 15050 -> "150.50").
 */
export function paiseToRupeeInput(paise) {
  if (!Number.isInteger(paise) || paise <= 0) return '';
  const rupees = Math.floor(paise / 100);
  const rem = paise % 100;
  return `${rupees}.${String(rem).padStart(2, '0')}`;
}

/**
 * Mirror backend equal split calculation for live UI preview.
 */
export function computeEqualPreview(totalPaise, participantIds) {
  if (!Number.isInteger(totalPaise) || totalPaise <= 0 || participantIds.length === 0) {
    return [];
  }
  const n = participantIds.length;
  if (totalPaise < n) return [];
  const base = Math.floor(totalPaise / n);
  const remainder = totalPaise % n;
  return participantIds.map((userId, idx) => ({
    userId,
    amount: base + (idx < remainder ? 1 : 0),
  }));
}
