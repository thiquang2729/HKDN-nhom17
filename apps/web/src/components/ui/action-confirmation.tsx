import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { ActionDialog, type ActionDialogCopy } from '@/components/ui/action-dialog';

type ConfirmAction = (copy: ActionDialogCopy) => Promise<boolean>;
const ActionConfirmationContext = createContext<ConfirmAction | null>(null);

export function ActionConfirmationProvider({ children }: { children: ReactNode }) {
  const { key } = useLocation();
  const [copy, setCopy] = useState<ActionDialogCopy | null>(null);
  const resolvePending = useRef<((confirmed: boolean) => void) | null>(null);

  const finish = useCallback((confirmed: boolean) => {
    const resolve = resolvePending.current;
    resolvePending.current = null;
    setCopy(null);
    resolve?.(confirmed);
  }, []);

  useEffect(() => () => finish(false), [key, finish]);

  const confirmAction = useCallback<ConfirmAction>((details) => {
    if (resolvePending.current) return Promise.resolve(false);
    return new Promise<boolean>(resolve => {
      resolvePending.current = resolve;
      setCopy(details);
    });
  }, []);

  return (
    <ActionConfirmationContext.Provider value={confirmAction}>
      {children}
      {copy && <ActionDialog {...copy} onCancel={() => finish(false)} onConfirm={event => {
        event.preventDefault();
        finish(true);
      }} />}
    </ActionConfirmationContext.Provider>
  );
}

export function useActionConfirmation() {
  const confirmAction = useContext(ActionConfirmationContext);
  if (!confirmAction) throw new Error('ActionConfirmationProvider is missing.');
  return confirmAction;
}
