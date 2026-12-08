import React from 'react';
import { PASSWORD_MAX_LENGTH, evaluatePasswordRules } from '../utils/passwordValidator';

const PasswordRequirements = ({ password = '', confirmPassword = '', showConfirm = true }) => {
  const allRules = evaluatePasswordRules(password, confirmPassword);
  const rules = showConfirm ? allRules : allRules.filter((rule) => rule.id !== 'confirm');
  const hasInput = password.length > 0 || confirmPassword.length > 0;

  return (
    <div
      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800"
      aria-live="polite"
    >
      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-2">
        Password Requirements
      </p>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
        {rules.map((rule) => {
          const isMaxLengthViolation = rule.id === 'maxLength' && password.length > PASSWORD_MAX_LENGTH;
          const colorClass = rule.met
            ? 'text-emerald-600 dark:text-emerald-400'
            : isMaxLengthViolation
              ? 'text-red-600 dark:text-red-400'
              : hasInput
                ? 'text-slate-500 dark:text-slate-400'
                : 'text-slate-400 dark:text-slate-500';

          return (
            <li
              key={rule.id}
              className={`flex items-center gap-1.5 text-[11px] font-medium transition-colors ${colorClass}`}
            >
              <span
                className="material-symbols-outlined text-[14px] shrink-0"
                aria-hidden="true"
              >
                {rule.met ? 'check_circle' : isMaxLengthViolation ? 'cancel' : 'radio_button_unchecked'}
              </span>
              <span>{rule.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default PasswordRequirements;
