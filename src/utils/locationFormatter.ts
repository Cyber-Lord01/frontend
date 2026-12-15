/**
 * Location Formatter Utility
 *
 * Formats full addresses into concise "District/Area, State" strings
 * for header bars, cards, and previews while leaving the full address
 * intact in UserContext / database for GPS and Google Maps routing.
 */

const STREET_SEGMENT_RE =
  /^\s*(\d+|no\.?\s*\d+|plot\s*\d+|block\s*\d+|flat\s*\d+|suite\s*\d+|off\s+)/i;
const STREET_KEYWORD_RE =
  /\b(street|str\.?|road|rd\.?|crescent|crecent|cresent|avenue|ave\.?|close|lane|way|drive|boulevard|expressway|junction|estate|plaza|mall|tower|building|house|hotel|centre|center|floor)\b/i;

function isFctState(raw: string): boolean {
  return (
    /federal\s+capital\s+territory/i.test(raw) ||
    /\bf\.?\s*c\.?\s*t\.?\b/i.test(raw)
  );
}

function cleanStateName(raw: string): string {
  let s = raw.trim().replace(/\.+$/, '');
  if (isFctState(s)) {
    return 'Abuja';
  }
  // Strip trailing "State" (e.g. "Anambra State" -> "Anambra", "Lagos State" -> "Lagos")
  s = s.replace(/\s+state$/i, '').trim();
  return s;
}

function titleCase(str: string): string {
  return str
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (/^(ii|iii|iv|v|vi|vii|viii|ix|x)$/i.test(w)) return w.toUpperCase();
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');
}

export function formatDisplayLocation(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return 'Abuja';
  const trimmed = raw.trim();
  if (!trimmed) return 'Abuja';

  const parts = trimmed
    .split(',')
    .map((p) => p.trim().replace(/\.+$/, ''))
    .filter(Boolean);

  // Omit trailing country name
  const knownCountries = new Set([
    'nigeria',
    'ghana',
    'kenya',
    'bahamas',
    'united kingdom',
    'usa',
    'united states',
    'canada',
  ]);
  while (parts.length > 1 && knownCountries.has(parts[parts.length - 1].toLowerCase())) {
    parts.pop();
  }

  if (parts.length === 0) return 'Abuja';

  const rawState = parts[parts.length - 1];
  const stateIsFct = isFctState(rawState);
  const state = titleCase(cleanStateName(rawState));

  if (parts.length === 1) {
    return stateIsFct ? 'Abuja, FCT' : state || 'Abuja';
  }

  // Pick the town/district segment right before state, skipping pure street-address segments
  let town = '';
  for (let i = parts.length - 2; i >= 0; i--) {
    let candidate = parts[i].trim();
    // Strip repeated state name inside town segment (e.g. "Maitama Abuja" -> "Maitama")
    if (state) {
      candidate = candidate.replace(new RegExp(`\\b${state}\\b`, 'gi'), '').trim();
    }
    if (!candidate) continue;

    // Skip pure street/house number lines (e.g. "11 Bala Crecent", "Plot 12 Adamu Road")
    if (STREET_SEGMENT_RE.test(candidate) || STREET_KEYWORD_RE.test(candidate)) {
      continue;
    }

    town = titleCase(candidate);
    break;
  }

  if (!town || town.toLowerCase() === state.toLowerCase()) {
    // Only a street + FCT was given: Abuja is the town, FCT is the state
    if (stateIsFct) return 'Abuja, FCT';
    return state || 'Abuja';
  }

  return `${town}, ${state}`;
}
