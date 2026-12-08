export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 64;

const UPPERCASE_REGEX = /[A-Z]/;
const LOWERCASE_REGEX = /[a-z]/;
const NUMBER_REGEX = /[0-9]/;
const SPECIAL_CHAR_REGEX = /[^A-Za-z0-9\s]/;

export function evaluatePasswordRules(password = '', confirmPassword = '') {
  const pwd = typeof password === 'string' ? password : '';
  const confirm = typeof confirmPassword === 'string' ? confirmPassword : '';

  return [
    {
      id: 'minLength',
      label: `Minimum length (${PASSWORD_MIN_LENGTH} characters)`,
      met: pwd.length >= PASSWORD_MIN_LENGTH
    },
    {
      id: 'maxLength',
      label: `Maximum length (${PASSWORD_MAX_LENGTH} characters)`,
      met: pwd.length > 0 && pwd.length <= PASSWORD_MAX_LENGTH
    },
    {
      id: 'uppercase',
      label: 'Uppercase letter (A–Z)',
      met: UPPERCASE_REGEX.test(pwd)
    },
    {
      id: 'lowercase',
      label: 'Lowercase letter (a–z)',
      met: LOWERCASE_REGEX.test(pwd)
    },
    {
      id: 'number',
      label: 'Number (0–9)',
      met: NUMBER_REGEX.test(pwd)
    },
    {
      id: 'special',
      label: 'Special character (!@#$...)',
      met: SPECIAL_CHAR_REGEX.test(pwd)
    },
    {
      id: 'confirm',
      label: 'Confirm password matches',
      met: pwd.length > 0 && confirm.length > 0 && pwd === confirm
    }
  ];
}

export function validatePassword(password, confirmPassword) {
  if (typeof password !== 'string' || password.length === 0) {
    return { valid: false, message: 'Password is required.' };
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return {
      valid: false,
      message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`
    };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return {
      valid: false,
      message: `Password must not exceed ${PASSWORD_MAX_LENGTH} characters.`
    };
  }
  if (!UPPERCASE_REGEX.test(password)) {
    return {
      valid: false,
      message: 'Password must include at least one uppercase letter (A–Z).'
    };
  }
  if (!LOWERCASE_REGEX.test(password)) {
    return {
      valid: false,
      message: 'Password must include at least one lowercase letter (a–z).'
    };
  }
  if (!NUMBER_REGEX.test(password)) {
    return {
      valid: false,
      message: 'Password must include at least one number (0–9).'
    };
  }
  if (!SPECIAL_CHAR_REGEX.test(password)) {
    return {
      valid: false,
      message: 'Password must include at least one special character (e.g. !@#$%^&*).'
    };
  }
  if (typeof confirmPassword !== 'string' || confirmPassword.length === 0) {
    return { valid: false, message: 'Please confirm your password.' };
  }
  if (password !== confirmPassword) {
    return { valid: false, message: 'Passwords do not match.' };
  }
  return { valid: true, message: '' };
}

export function getPasswordStrength(password = '') {
  if (!password) return { label: '', color: '', percent: '0%' };
  const rules = evaluatePasswordRules(password, password).filter((r) => r.id !== 'confirm');
  const metCount = rules.filter((r) => r.met).length;

  if (password.length > PASSWORD_MAX_LENGTH) {
    return { label: 'Too Long', color: 'bg-red-500', percent: '100%' };
  }
  if (metCount <= 2) return { label: 'Weak', color: 'bg-red-500', percent: '25%' };
  if (metCount <= 4) return { label: 'Fair', color: 'bg-amber-500', percent: '55%' };
  if (metCount === 5) return { label: 'Good', color: 'bg-blue-500', percent: '80%' };
  return { label: 'Strong', color: 'bg-emerald-500', percent: '100%' };
}
