const STREET_PATTERN =
  /\b(\d+|street|st\.?|road|rd\.?|highway|hwy|avenue|ave\.?|lane|ln\.?|close|crescent|drive|dr\.?|plot|block|flat|suite|way|express|expwy|junction|bus\s*stop|phase|estate|plaza|mall|building|no\.?)\b/i;

/**
 * Formats a salon location for compact mobile cards:
 * - Short "Town, State" locations (e.g. "Awkuzu, Anambra State") are kept as-is.
 * - Long addresses or street addresses with commas (e.g. "39 eastern highway, Cross River State")
 *   are shortened to just the state ("Cross River State").
 */
export function formatShortLocation(raw?: string | null, maxLength = 24): string {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';

  const parts = cleaned
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length <= 1) {
    return cleaned;
  }

  const statePart = parts[parts.length - 1];

  if (parts.length === 2 && cleaned.length <= maxLength && !STREET_PATTERN.test(parts[0])) {
    return `${parts[0]}, ${statePart}`;
  }

  return statePart;
}
