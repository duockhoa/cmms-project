import React, { useEffect, useState, useCallback, useMemo, createContext, useContext } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from '../ui/button';
import { cn } from '@/lib/utils';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
}

interface ToastContextType {
  showToast: (type: ToastType, title: string, message?: string, duration?: number) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export const useToast = (): ToastContextType => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};

const iconMap: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 size={18} className="text-emerald-600" />,
  error: <XCircle size={18} className="text-red-600" />,
  warning: <AlertTriangle size={18} className="text-amber-600" />,
  info: <Info size={18} className="text-blue-600" />,
};

const barClassMap: Record<ToastType, string> = {
  success: 'bg-emerald-500',
  error: 'bg-red-500',
  warning: 'bg-amber-500',
  info: 'bg-blue-500',
};

const SingleToast: React.FC<{ item: ToastItem; onDismiss: (id: string) => void }> = ({ item, onDismiss }) => {
  const [exiting, setExiting] = useState(false);
  const [progress, setProgress] = useState(100);
  const duration = item.duration || 3800;

  useEffect(() => {
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(pct);
      if (pct <= 0) {
        clearInterval(interval);
        setExiting(true);
        setTimeout(() => onDismiss(item.id), 250);
      }
    }, 30);
    return () => clearInterval(interval);
  }, [duration, item.id, onDismiss]);

  const handleClose = () => {
    setExiting(true);
    setTimeout(() => onDismiss(item.id), 250);
  };

  return (
    <div
      style={{
        animation: exiting ? 'toast-slide-out 0.25s ease-in forwards' : 'toast-slide-in 0.25s ease-out',
      }}
      className="pointer-events-auto relative flex w-full sm:w-[380px] max-w-[calc(100vw-24px)] items-start gap-3 overflow-hidden rounded-xl border border-border bg-card px-4 py-3.5 text-card-foreground shadow-xl"
    >
      <div className="mt-0.5 shrink-0">{iconMap[item.type]}</div>
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-semibold text-foreground leading-snug">{item.title}</div>
        {item.message && (
          <div className="mt-0.5 text-xs text-muted-foreground leading-relaxed">{item.message}</div>
        )}
      </div>
      <button
        type="button"
        onClick={handleClose}
        className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer border-0 bg-transparent"
      >
        <X size={15} />
      </button>
      <div
        className={cn('absolute bottom-0 left-0 h-[3px] transition-[width] duration-75', barClassMap[item.type])}
        style={{ width: `${progress}%` }}
      />
    </div>
  );
};

interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
  resolve?: (v: boolean) => void;
}

interface ConfirmDialogContextType {
  confirm: (
    title: string,
    message: string,
    opts?: { confirmText?: string; cancelText?: string; type?: 'danger' | 'warning' | 'info' },
  ) => Promise<boolean>;
}

const ConfirmDialogContext = createContext<ConfirmDialogContextType | null>(null);

export const useConfirmDialog = (): ConfirmDialogContextType => {
  const ctx = useContext(ConfirmDialogContext);
  if (!ctx) throw new Error('useConfirmDialog must be used within ToastProvider');
  return ctx;
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState>({ open: false, title: '', message: '' });

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((type: ToastType, title: string, message?: string, duration?: number) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, title, message, duration }]);
  }, []);

  const toastCtx: ToastContextType = useMemo(
    () => ({
      showToast,
      success: (t, m) => showToast('success', t, m),
      error: (t, m) => showToast('error', t, m),
      warning: (t, m) => showToast('warning', t, m),
      info: (t, m) => showToast('info', t, m),
    }),
    [showToast],
  );

  const confirmFn = useCallback(
    (
      title: string,
      message: string,
      opts?: { confirmText?: string; cancelText?: string; type?: 'danger' | 'warning' | 'info' },
    ): Promise<boolean> => {
      return new Promise((resolve) => {
        setConfirmState({
          open: true,
          title,
          message,
          confirmText: opts?.confirmText,
          cancelText: opts?.cancelText,
          type: opts?.type || 'danger',
          resolve,
        });
      });
    },
    [],
  );

  const handleConfirmClose = (v: boolean) => {
    confirmState.resolve?.(v);
    setConfirmState({ open: false, title: '', message: '' });
  };

  const confirmCtx = useMemo(() => ({ confirm: confirmFn }), [confirmFn]);

  return (
    <ToastContext.Provider value={toastCtx}>
      <ConfirmDialogContext.Provider value={confirmCtx}>
        {children}

        <div className="pointer-events-none fixed top-4 right-3 sm:right-5 z-[10000] flex flex-col gap-2.5 items-end">
          {toasts.map((t) => (
            <SingleToast key={t.id} item={t} onDismiss={dismissToast} />
          ))}
        </div>

        <Modal
          isOpen={confirmState.open}
          onClose={() => handleConfirmClose(false)}
          title={confirmState.title}
          maxWidth="440px"
        >
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground leading-relaxed m-0">{confirmState.message}</p>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => handleConfirmClose(false)}>
                {confirmState.cancelText || 'Hủy'}
              </Button>
              <Button
                type="button"
                variant={confirmState.type === 'danger' ? 'destructive' : 'default'}
                onClick={() => handleConfirmClose(true)}
              >
                {confirmState.confirmText || 'Xác nhận'}
              </Button>
            </div>
          </div>
        </Modal>
      </ConfirmDialogContext.Provider>
    </ToastContext.Provider>
  );
};
