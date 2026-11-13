import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';
type ToastMessage = { id: number; message: string; kind: ToastKind };
type ToastContextValue = { notify: (message: string, kind?: ToastKind) => void; dismiss: () => void };
const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const nextId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setToast(null);
  }, []);
  const notify = useCallback((message: string, kind: ToastKind = 'success') => {
    if (timer.current) clearTimeout(timer.current);
    const id = ++nextId.current;
    setToast({ id, message, kind });
    timer.current = setTimeout(() => setToast(current => current?.id === id ? null : current), kind === 'error' ? 4000 : 3000);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return <ToastContext.Provider value={{ notify, dismiss }}>
    {children}
    {toast && <div className="pointer-events-none fixed right-4 top-4 z-[100] w-[min(24rem,calc(100vw-2rem))]" aria-live={toast.kind === 'error' ? 'assertive' : 'polite'}>
      <div key={toast.id} role={toast.kind === 'error' ? 'alert' : 'status'} className={`pointer-events-auto flex items-start gap-3 border bg-white px-4 py-3 text-sm shadow-lg ${toast.kind === 'error' ? 'border-rose-200 text-rose-800' : toast.kind === 'success' ? 'border-emerald-200 text-emerald-800' : 'border-border text-charcoal'}`}>
        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${toast.kind === 'error' ? 'bg-rose-500' : toast.kind === 'success' ? 'bg-emerald-500' : 'bg-navy'}`} aria-hidden="true" />
        <span className="min-w-0 flex-1 leading-5">{toast.message}</span>
        <button type="button" onClick={dismiss} aria-label="Đóng thông báo" className="-mr-1 -mt-1 p-1 text-muted hover:text-charcoal"><X className="h-4 w-4" /></button>
      </div>
    </div>}
  </ToastContext.Provider>;
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast cần được dùng bên trong ToastProvider.');
  return value;
}
