import React from 'react';
import { Check, X } from 'lucide-react';
import { getPasswordStrength } from '../../utils/validators';

export default function PasswordStrengthMeter({ password = '' }) {
  if (!password) return null;
  const { checks, passed, label } = getPasswordStrength(password);
  const barWidth = `${Math.max(15, (passed / 5) * 100)}%`;
  const barColor =
    passed <= 2 ? 'bg-red-500' : passed <= 4 ? 'bg-amber-500' : 'bg-emerald-500';
  const textColor =
    passed <= 2 ? 'text-red-600' : passed <= 4 ? 'text-amber-600' : 'text-emerald-600';

  const rules = [
    { ok: checks.minLength, text: 'Min 8 chars' },
    { ok: checks.hasUpper, text: '1 Uppercase (A-Z)' },
    { ok: checks.hasSpecial, text: '1 Special (@#$%&!*)' },
    { ok: checks.noSpaces, text: 'No spaces' },
  ];

  return (
    <div className="mt-1.5 space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-500 font-medium">Password strength:</span>
        <span className={`font-bold ${textColor}`}>{label}</span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
        <div className={`h-full transition-all duration-300 ${barColor}`} style={{ width: barWidth }} />
      </div>
      <div className="grid grid-cols-2 gap-1 text-[10px]">
        {rules.map((r) => (
          <span
            key={r.text}
            className={`inline-flex items-center gap-1 font-medium ${
              r.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'
            }`}
          >
            {r.ok ? <Check className="w-3 h-3 shrink-0" /> : <X className="w-3 h-3 shrink-0 text-red-500" />}
            <span>{r.text}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
