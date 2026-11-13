interface InlineActionFeedbackProps {
  message: string | null;
  onDismiss: () => void;
}

export function InlineActionFeedback({
  message,
  onDismiss,
}: InlineActionFeedbackProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, 3000);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) {
    return null;
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-sm text-foreground"
    >
      <span className="inline-flex items-center gap-2">
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full bg-[var(--status-occupied)]"
        />
        {message}
      </span>
      <button
        type="button"
        onClick={onDismiss}
        className="text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        Ẩn thông báo
      </button>
    </div>
  );
}

import { useEffect } from 'react';

