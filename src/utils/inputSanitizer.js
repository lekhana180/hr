/**
 * Global input sanitization and multi-vector injection guard.
 * Blocks XSS/HTML, SQL injection, NoSQL/MongoDB operators, command/shell injection,
 * template injection (SSTI), path traversal, and prototype pollution across all inputs.
 */

const CODE_INJECTION_PATTERNS = [
  // 1. HTML / XML / Script tags & encoded angle brackets
  /[<>]/,
  /%3[ce]/i,
  /&(?:lt|gt|#0*60|#0*62|#x0*3c|#x0*3e);/i,

  // 2. Dangerous URI schemes & inline JS event handlers
  /\b(?:javascript|vbscript|livescript)\s*:/i,
  /data\s*:\s*(?:text\/html|application\/javascript|text\/javascript)/i,
  /\bon(?:abort|blur|change|click|dblclick|error|focus|input|keydown|keypress|keyup|load|mousedown|mouseenter|mouseleave|mousemove|mouseout|mouseover|mouseup|reset|resize|scroll|select|submit|toggle|unload)\s*=/i,

  // 3. JavaScript execution, DOM/BOM access & prototype pollution
  /\b(?:eval|Function|setTimeout|setInterval|alert|prompt|confirm|execScript)\s*\(/i,
  /\b(?:document\.(?:cookie|write|writeln|domain|location|body)|window\.(?:location|open|eval)|localStorage|sessionStorage|innerHTML|outerHTML|XMLHttpRequest)\b/i,
  /\b(?:__proto__|constructor\s*\[\s*['"]prototype['"]\s*\]|Object\.prototype)\b/i,

  // 4. Template / Server-side code tags (SSTI, PHP, JSP, ASP)
  /\$\{[^}]*\}/,
  /\{\{[^}]*\}\}/,
  /\{%[^%]*%\}/,
  /<\?|\?>|<%|%>/,

  // 5. SQL Injection patterns (handles compact forms like select*from as well as spaced SQL)
  /(?:['"`]\s*(?:or|and)\s+['"`]?\w+['"`]?\s*=\s*['"`]?\w+['"`]?)/i,
  /(?:\bor\b|\band\b)\s+['"]?\d+['"]?\s*=\s*['"]?\d+['"]?/i,
  /\bunion\s+(?:all\s+)?select\b/i,
  /\bselect\s*\*\s*from\b/i,
  /\bselect\s+(?:distinct\s+)?[a-z0-9_.,\s*]+\s+from\s+[a-z0-9_`"\[\]]+/i,
  /\b(?:drop|truncate|alter)\s+(?:table|database|schema|collection|index|view|user)\b/i,
  /\bdelete\s+from\s+[a-z0-9_`"\[\]]+/i,
  /\binsert\s+into\s+[a-z0-9_`"\[\]]+/i,
  /\bupdate\s+[a-z0-9_`"\[\]]+\s+set\s+[a-z0-9_]+\s*=/i,
  /\b(?:create|replace)\s+(?:table|database|user|function|procedure|trigger)\b/i,
  /\b(?:xp_cmdshell|waitfor\s+delay|benchmark\s*\(|pg_sleep\s*\(|sleep\s*\(\s*\d|information_schema|sysobjects|syscolumns)\b/i,
  /(?:['"`]\s*;\s*(?:select|drop|delete|insert|update|exec|execute|shutdown|create|alter)\b)/i,
  /;\s*(?:select|drop|delete|insert|update|exec|execute|shutdown|create|alter|union)\b/i,
  /(?:['"`]\s*--)|\/\*[\s\S]*?\*\//,

  // 6. NoSQL / MongoDB operator injection
  /\$(?:gt|gte|lt|lte|ne|eq|in|nin|regex|where|or|and|not|nor|exists|expr|function|accumulator|lookup|merge|out|set|unset|push|pull|addToSet)\b/i,

  // 7. OS / Shell command injection & path traversal
  /`[^`]*`/,
  /\$\([^)]*\)/,
  /(?:&&|\|\|)/,
  /;\s*(?:rm|cat|ls|dir|curl|wget|bash|sh|zsh|cmd|powershell|nc|netcat|python|node|perl|php|chmod|chown|sudo)\b/i,
  /\|\s*(?:sh|bash|zsh|cmd|powershell|nc|cat|curl|wget)\b/i,
  /(?:\.\.[/\\]){2,}/
];

const SKIP_FIELD_KEYS = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'confirmPassword',
  'temporaryPassword',
  'avatar',
  'logo',
  'image',
  'profilePhoto',
  'fileData',
  'attachment'
]);

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const BASE64_MEDIA_PREFIX = /^data:(?:image|application\/pdf)\/[a-zA-Z0-9.+-]+;base64,/i;

export function containsCodeInjection(value) {
  if (typeof value !== 'string' || !value) return false;
  if (BASE64_MEDIA_PREFIX.test(value.trim())) return false;
  return CODE_INJECTION_PATTERNS.some((pattern) => pattern.test(value));
}

export function stripCodeFromText(value = '') {
  if (typeof value !== 'string') return value;
  return value
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/[<>`]/g, '')
    .replace(/%3[ce]/gi, '')
    .replace(/&(?:lt|gt|#0*60|#0*62|#x0*3c|#x0*3e);/gi, '')
    .replace(/\b(?:javascript|vbscript|livescript)\s*:/gi, '')
    .replace(/data\s*:\s*(?:text\/html|application\/javascript|text\/javascript)/gi, '')
    .replace(/\bon[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\bon[a-z]+\s*=/gi, '')
    .replace(/\b(?:eval|Function|setTimeout|setInterval|alert|prompt|confirm|execScript)\s*\([^)]*\)/gi, '')
    .replace(/\b(?:document\.(?:cookie|write|writeln|domain|location|body)|window\.(?:location|open|eval)|localStorage|sessionStorage|innerHTML|outerHTML|XMLHttpRequest)\b/gi, '')
    .replace(/\$\{[^}]*\}/g, '')
    .replace(/\$\([^)]*\)/g, '')
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/\{%[^%]*%\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(?:&&|\|\|)/g, '')
    .replace(/\$(?:gt|gte|lt|lte|ne|eq|in|nin|regex|where|or|and|not|nor|exists|expr|function|accumulator|lookup|merge|out|set|unset|push|pull|addToSet)\b/gi, '')
    .replace(/(?:\.\.[/\\]){2,}/g, '')
    .replace(/\bselect\s*\*\s*from\s*[a-z0-9_`"\[\]]*;?/gi, '')
    .replace(/\bselect\s+(?:distinct\s+)?[a-z0-9_.,\s*]+\s+from\s+[a-z0-9_`"\[\]]+;?/gi, '')
    .replace(/\b(?:union\s+(?:all\s+)?select|(?:drop|truncate|alter)\s+(?:table|database|schema|collection|index|view|user)|delete\s+from\s+\w+|insert\s+into\s+\w+|update\s+\w+\s+set\s+\w+\s*=)\b/gi, '')
    .trim();
}

export function sanitizePersonNameInput(value = '') {
  return String(value || '').replace(/[^a-zA-Z\s.'-]/g, '');
}

export function validatePersonName(value = '', label = 'Full name') {
  const trimmed = String(value || '').trim();
  if (!trimmed) return { valid: false, message: `${label} is required.` };
  if (trimmed.length < 2) return { valid: false, message: `${label} must be at least 2 characters.` };
  if (containsCodeInjection(trimmed) || !/^[a-zA-Z][a-zA-Z\s.'-]*$/.test(trimmed)) {
    return { valid: false, message: `${label} must contain letters only (no code or special symbols).` };
  }
  return { valid: true };
}

export function findCodeInjectionInPayload(payload, parentKey = '') {
  if (payload == null) return null;

  if (typeof payload === 'string') {
    if (SKIP_FIELD_KEYS.has(parentKey) || BASE64_MEDIA_PREFIX.test(payload.trim())) {
      return null;
    }
    return containsCodeInjection(payload) ? (parentKey || 'input') : null;
  }

  if (Array.isArray(payload)) {
    for (let i = 0; i < payload.length; i += 1) {
      const found = findCodeInjectionInPayload(payload[i], parentKey);
      if (found) return found;
    }
    return null;
  }

  if (typeof payload === 'object') {
    for (const [key, val] of Object.entries(payload)) {
      if (key.startsWith('$') || FORBIDDEN_OBJECT_KEYS.has(key)) {
        return key;
      }
      if (SKIP_FIELD_KEYS.has(key)) continue;
      const found = findCodeInjectionInPayload(val, key);
      if (found) return found;
    }
  }

  return null;
}

function isTextEditableElement(el) {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName !== 'INPUT') return false;
  const type = (el.type || 'text').toLowerCase();
  return ['text', 'search', 'email', 'url', 'tel'].includes(type);
}

function isPasswordField(el) {
  if (!el || el.tagName !== 'INPUT') return false;
  if ((el.type || '').toLowerCase() === 'password') return true;
  const attrs = [
    el.name || '',
    el.id || '',
    el.getAttribute('autocomplete') || '',
    el.getAttribute('placeholder') || ''
  ]
    .join(' ')
    .toLowerCase();
  return attrs.includes('password') || attrs.includes('••••');
}

function setNativeInputValue(el, nextValue) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (valueSetter) {
    valueSetter.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Installs document-level capture listeners so every input & textarea across the entire app
 * blocks HTML, scripts, SQLi, NoSQLi, and shell/code payloads during typing, pasting, dropping, or submitting.
 */
export function installGlobalInputCodeGuard(onBlocked) {
  let lastNoticeAt = 0;
  let isSanitizing = false;
  let activeTipEl = null;
  let activeInvalidInput = null;
  let clearTipTimer = null;

  const clearFieldValidation = (el) => {
    if (clearTipTimer) {
      clearTimeout(clearTipTimer);
      clearTipTimer = null;
    }
    const target = el || activeInvalidInput;
    if (target) {
      target.classList.remove('input-code-invalid');
      target.removeAttribute('aria-invalid');
    }
    if (activeTipEl && activeTipEl.parentNode) {
      activeTipEl.parentNode.removeChild(activeTipEl);
    }
    activeTipEl = null;
    if (!el || el === activeInvalidInput) {
      activeInvalidInput = null;
    }
  };

  const showFieldValidation = (el, msg) => {
    if (!el || !(el instanceof HTMLElement)) return;
    clearFieldValidation();

    activeInvalidInput = el;
    el.classList.add('input-code-invalid');
    el.setAttribute('aria-invalid', 'true');

    const rect = el.getBoundingClientRect();
    const tip = document.createElement('div');
    tip.className = 'input-code-error-tip';
    tip.setAttribute('role', 'alert');
    tip.textContent = msg;

    const top = Math.min(window.innerHeight - 40, rect.bottom + 6);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - 348));
    tip.style.top = `${top}px`;
    tip.style.left = `${left}px`;

    document.body.appendChild(tip);
    activeTipEl = tip;

    clearTipTimer = setTimeout(() => {
      clearFieldValidation(el);
    }, 3500);
  };

  const notifyBlocked = (el, msg) => {
    showFieldValidation(el, msg);
    const now = Date.now();
    if (now - lastNoticeAt < 2200) return;
    lastNoticeAt = now;
    if (typeof onBlocked === 'function') {
      onBlocked(msg);
    }
  };

  const handleKeyDown = (e) => {
    const el = e.target;
    if (!isTextEditableElement(el) || isPasswordField(el)) return;
    if (e.key === '<' || e.key === '>' || e.key === '`') {
      e.preventDefault();
      notifyBlocked(el, 'Code characters (<, >, `) and scripts are not allowed.');
    }
  };

  const handleBeforeInput = (e) => {
    const el = e.target;
    if (!isTextEditableElement(el) || isPasswordField(el)) return;

    const inserted = typeof e.data === 'string' ? e.data : '';
    if (!inserted) return;

    if (/[<>`]/.test(inserted) || containsCodeInjection(inserted)) {
      e.preventDefault();
      notifyBlocked(el, 'Code snippets, scripts, and HTML tags are not allowed.');
      return;
    }

    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const candidate = el.value.slice(0, start) + inserted + el.value.slice(end);
    if (containsCodeInjection(candidate)) {
      e.preventDefault();
      notifyBlocked(el, 'Code snippets, SQL/NoSQL queries, and scripts are not allowed.');
      return;
    }

    // Valid character entered: clear any previous inline error on this field
    if (el === activeInvalidInput) {
      clearFieldValidation(el);
    }
  };

  const handlePaste = (e) => {
    const el = e.target;
    if (!isTextEditableElement(el) || isPasswordField(el)) return;

    const pasted = e.clipboardData?.getData('text/plain') || '';
    if (!pasted) return;

    if (containsCodeInjection(pasted)) {
      e.preventDefault();
      const cleaned = stripCodeFromText(pasted);
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      const nextValue = el.value.slice(0, start) + cleaned + el.value.slice(end);
      isSanitizing = true;
      try {
        setNativeInputValue(el, nextValue);
      } finally {
        isSanitizing = false;
      }
      notifyBlocked(el, 'Code snippets and HTML/script tags were blocked from pasted text.');
    }
  };

  const handleDrop = (e) => {
    const el = e.target;
    if (!isTextEditableElement(el) || isPasswordField(el)) return;

    const dropped = e.dataTransfer?.getData('text/plain') || '';
    if (dropped && containsCodeInjection(dropped)) {
      e.preventDefault();
      notifyBlocked(el, 'Dropping code snippets or HTML tags into input fields is not allowed.');
    }
  };

  const handleInputFallback = (e) => {
    if (isSanitizing) return;
    const el = e.target;
    if (!isTextEditableElement(el) || isPasswordField(el)) return;

    if (containsCodeInjection(el.value)) {
      const cleaned = stripCodeFromText(el.value);
      isSanitizing = true;
      try {
        setNativeInputValue(el, cleaned);
      } finally {
        isSanitizing = false;
      }
      notifyBlocked(el, 'Code snippets and scripts are not allowed in input fields.');
    } else if (el === activeInvalidInput) {
      clearFieldValidation(el);
    }
  };

  const handleBlur = (e) => {
    if (e.target === activeInvalidInput) {
      clearFieldValidation(e.target);
    }
  };

  const handleSubmit = (e) => {
    const form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    const fields = form.querySelectorAll('input, textarea');
    for (const field of fields) {
      if (!isTextEditableElement(field) || isPasswordField(field)) continue;
      if (containsCodeInjection(field.value)) {
        e.preventDefault();
        e.stopPropagation();
        field.focus();
        notifyBlocked(field, 'Invalid input: code, scripts, or injection payloads are not allowed.');
        return;
      }
    }
  };

  document.addEventListener('keydown', handleKeyDown, true);
  document.addEventListener('beforeinput', handleBeforeInput, true);
  document.addEventListener('paste', handlePaste, true);
  document.addEventListener('drop', handleDrop, true);
  document.addEventListener('input', handleInputFallback, true);
  document.addEventListener('blur', handleBlur, true);
  document.addEventListener('submit', handleSubmit, true);

  return () => {
    clearFieldValidation();
    document.removeEventListener('keydown', handleKeyDown, true);
    document.removeEventListener('beforeinput', handleBeforeInput, true);
    document.removeEventListener('paste', handlePaste, true);
    document.removeEventListener('drop', handleDrop, true);
    document.removeEventListener('input', handleInputFallback, true);
    document.removeEventListener('blur', handleBlur, true);
    document.removeEventListener('submit', handleSubmit, true);
  };
}
