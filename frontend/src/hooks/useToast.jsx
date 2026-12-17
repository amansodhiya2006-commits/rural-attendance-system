import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext({
  showToast: () => {},
  success: () => {},
  error: () => {},
  warning: () => {},
  info: () => {},
});

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'info', durationMs = 4000) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      if (durationMs > 0) {
        setTimeout(() => removeToast(id), durationMs);
      }
      return id;
    },
    [removeToast]
  );

  const api = {
    showToast,
    success: (msg, ms) => showToast(msg, 'success', ms),
    error: (msg, ms) => showToast(msg, 'error', ms),
    warning: (msg, ms) => showToast(msg, 'warning', ms),
    info: (msg, ms) => showToast(msg, 'info', ms),
  };

  const styles = {
    success: 'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-950/95 dark:border-emerald-700 dark:text-emerald-100',
    error: 'bg-red-50 border-red-300 text-red-900 dark:bg-red-950/95 dark:border-red-700 dark:text-red-100',
    warning: 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/95 dark:border-amber-700 dark:text-amber-100',
    info: 'bg-blue-50 border-blue-300 text-blue-900 dark:bg-blue-950/95 dark:border-blue-700 dark:text-blue-100',
  };

  const icons = {
    success: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />,
    error: <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />,
    warning: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />,
    info: <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />,
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none no-print">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto p-3.5 rounded-xl border shadow-lg backdrop-blur-sm flex items-start gap-2.5 text-xs transition-all duration-200 ${styles[toast.type] || styles.info}`}
          >
            {icons[toast.type] || icons.info}
            <p className="flex-1 font-medium leading-relaxed">{toast.message}</p>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 transition"
              aria-label="Close notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
