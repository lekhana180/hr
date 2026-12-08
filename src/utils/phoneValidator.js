/**
 * Phone number sanitization and validation utilities.
 * Enforces digit-only input and strict country-code digit lengths.
 */

export const COUNTRY_CODES = [
  { code: '+91', country: 'India', flag: '🇮🇳', length: 10, placeholder: '9876543210' },
  { code: '+1', country: 'United States', flag: '🇺🇸', length: 10, placeholder: '5552345678' },
  { code: '+44', country: 'United Kingdom', flag: '🇬🇧', length: 10, placeholder: '7911123456' },
  { code: '+971', country: 'UAE', flag: '🇦🇪', length: 9, placeholder: '501234567' },
  { code: '+1', country: 'Canada', flag: '🇨🇦', length: 10, placeholder: '4165550199' },
  { code: '+61', country: 'Australia', flag: '🇦🇺', length: 9, placeholder: '412345678' },
  { code: '+49', country: 'Germany', flag: '🇩🇪', length: 10, placeholder: '1512345678' },
  { code: '+33', country: 'France', flag: '🇫🇷', length: 9, placeholder: '612345678' },
  { code: '+65', country: 'Singapore', flag: '🇸🇬', length: 8, placeholder: '81234567' },
  { code: '+966', country: 'Saudi Arabia', flag: '🇸🇦', length: 9, placeholder: '501234567' },
  { code: '+81', country: 'Japan', flag: '🇯🇵', length: 10, placeholder: '9012345678' }
];

// Sorted by dial-code length descending so +971 / +966 match before +91 / +1
const CODES_BY_PREFIX_LEN = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);

export function hasAlphabets(value = '') {
  return /[a-zA-Z]/.test(String(value || ''));
}

export function getCountryPhoneRule(countryCode = '') {
  const clean = String(countryCode || '').trim();
  return COUNTRY_CODES.find((c) => c.code === clean) || null;
}

export function getPhoneLengthForCountryCode(countryCode = '') {
  const rule = getCountryPhoneRule(countryCode);
  return rule ? rule.length : 10;
}

/**
 * Detect country rule from an international phone string starting with "+<code>"
 */
export function detectCountryRuleFromPhone(value = '') {
  const compact = String(value || '').replace(/[\s\-()]/g, '');
  if (!compact.startsWith('+')) return null;
  return CODES_BY_PREFIX_LEN.find((c) => compact.startsWith(c.code)) || null;
}

/**
 * Strips all non-digit characters and enforces the exact max digit count for the selected country code.
 */
export function sanitizeLocalPhoneInput(value = '', countryCodeOrMax = 10) {
  const maxDigits =
    typeof countryCodeOrMax === 'string'
      ? getPhoneLengthForCountryCode(countryCodeOrMax)
      : Number(countryCodeOrMax) || 10;
  return String(value || '').replace(/\D/g, '').slice(0, maxDigits);
}

/**
 * Strips alphabetic/invalid characters and caps digits according to the detected country code
 * (or 10 local digits when no "+" country code prefix is entered).
 */
export function sanitizePhoneInput(value = '') {
  let cleaned = String(value || '').replace(/[^0-9+\-\s()]/g, '');
  // Allow '+' only at the very beginning
  if (cleaned.includes('+')) {
    const startsWithPlus = cleaned.trimStart().startsWith('+');
    cleaned = (startsWithPlus ? '+' : '') + cleaned.replace(/\+/g, '');
  }

  const rule = detectCountryRuleFromPhone(cleaned);
  const codeDigitsLen = rule ? rule.code.replace(/\D/g, '').length : 0;
  const maxTotalDigits = rule
    ? codeDigitsLen + rule.length
    : (cleaned.startsWith('+') ? 15 : 10);

  let digitCount = 0;
  let result = '';
  for (const ch of cleaned) {
    if (/\d/.test(ch)) {
      if (digitCount >= maxTotalDigits) continue;
      digitCount += 1;
    }
    result += ch;
  }
  return result;
}

/**
 * Validates an optional phone number string against alphabet rules and country-code digit lengths.
 */
export function validatePhoneNumber(value = '', { countryCode = '' } = {}) {
  const raw = String(value || '').trim();
  if (!raw) return { valid: true };

  if (hasAlphabets(raw)) {
    return { valid: false, message: 'Phone number cannot contain letters.' };
  }

  if (/[^0-9+\-\s()]/.test(raw)) {
    return { valid: false, message: 'Phone number contains invalid characters.' };
  }

  const digits = raw.replace(/\D/g, '');
  if (!digits) {
    return { valid: false, message: 'Please enter a valid phone number.' };
  }

  // Case 1: Explicit countryCode dropdown (e.g. Register page)
  if (countryCode) {
    const rule = getCountryPhoneRule(countryCode);
    if (rule) {
      if (digits.length !== rule.length) {
        return {
          valid: false,
          message: `Phone number for ${rule.country} (${rule.code}) must be exactly ${rule.length} digits.`
        };
      }
      return { valid: true };
    }
  }

  // Case 2: International format starting with "+<code>"
  const detected = detectCountryRuleFromPhone(raw);
  if (detected) {
    const codeDigitsLen = detected.code.replace(/\D/g, '').length;
    const localDigitsLen = digits.length - codeDigitsLen;
    if (localDigitsLen !== detected.length) {
      return {
        valid: false,
        message: `Phone number for ${detected.country} (${detected.code}) must have exactly ${detected.length} digits after ${detected.code}.`
      };
    }
    return { valid: true };
  }

  // Case 3: Local number without "+" prefix
  if (!raw.startsWith('+')) {
    if (digits.length !== 10) {
      return {
        valid: false,
        message: 'Phone number must be 10 digits (or include a country code like +91, +971, +65).'
      };
    }
    return { valid: true };
  }

  if (digits.length < 7 || digits.length > 15) {
    return {
      valid: false,
      message: 'Phone number must be between 7 and 15 digits.'
    };
  }

  return { valid: true };
}
