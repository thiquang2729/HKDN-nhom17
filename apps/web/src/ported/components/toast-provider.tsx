import { createContext, useCallback, useContext, useRef, type ReactNode } from 'react';
import { toast } from '@/components/ui/toast';

type ToastKind = 'success' | 'error' | 'info';
type ToastContextValue = { notify: (message: string, kind?: ToastKind) => void; dismiss: () => void };
const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const activeToastId = useRef<string | null>(null);

  const dismiss = useCallback(() => {
    if (activeToastId.current) {
      toast.close(activeToastId.current);
      activeToastId.current = null;
    }
  }, []);

  const notify = useCallback((message: string, kind: ToastKind = 'success') => {
    activeToastId.current = toast.add({
      title: message,
      type: kind,
      timeout: kind === 'error' ? 4000 : 3000,
    });
  }, []);

  return <ToastContext.Provider value={{ notify, dismiss }}>{children}</ToastContext.Provider>;
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast cần được dùng bên trong ToastProvider.');
  return value;
}
