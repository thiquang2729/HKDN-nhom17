import type { FormEvent, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';

export interface ActionDialogCopy {
  title: string;
  description: string;
  confirmLabel: string;
}

interface ActionDialogProps extends ActionDialogCopy {
  children?: ReactNode;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (event: FormEvent<HTMLFormElement>) => void;
}

export function ActionDialog({ title, description, confirmLabel, children, busy, onCancel, onConfirm }: ActionDialogProps) {
  return (
    <Dialog open role="alertdialog" showCloseButton={false} isDismissable={false}
      onOpenChange={open => { if (!open && !busy) onCancel(); }}
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <form className="grid gap-4" onSubmit={onConfirm}>
        {children}
        <DialogFooter>
          <Button type="button" variant="outline" autoFocus={!children} isDisabled={busy} onClick={onCancel}>Quay lại</Button>
          <Button type="submit" variant="destructive" isDisabled={busy}>
            {busy && <Spinner data-icon="inline-start" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
