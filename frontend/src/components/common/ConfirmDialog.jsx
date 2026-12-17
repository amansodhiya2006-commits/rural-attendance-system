import React, { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger', // 'danger' | 'primary' | 'success'
  withInput = false,
  inputLabel = 'Remarks',
  inputPlaceholder = '',
  defaultInputValue = '',
  isLoading = false,
  onConfirm,
  onCancel,
}) {
  const [inputValue, setInputValue] = useState(defaultInputValue);

  useEffect(() => {
    if (open) {
      setInputValue(defaultInputValue || '');
    }
  }, [open, defaultInputValue]);

  if (!open) return null;

  const variantConfig = {
    danger: {
      iconBg: 'bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400',
      Icon: AlertTriangle,
      btnClass: 'bg-red-600 hover:bg-red-700 text-white',
    },
    success: {
      iconBg: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400',
      Icon: CheckCircle2,
      btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    },
    primary: {
      iconBg: 'bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400',
      Icon: Info,
      btnClass: 'bg-blue-600 hover:bg-blue-700 text-white',
    },
  };

  const cfg = variantConfig[variant] || variantConfig.primary;
  const Icon = cfg.Icon;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cfg.iconBg}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h3>
              {message && (
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  {message}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {withInput && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {inputLabel}
            </label>
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={inputPlaceholder}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 text-xs">
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold transition"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onConfirm(withInput ? inputValue : undefined)}
            className={`px-4 py-2 rounded-lg font-bold shadow-sm transition disabled:opacity-50 ${cfg.btnClass}`}
          >
            {isLoading ? '...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
