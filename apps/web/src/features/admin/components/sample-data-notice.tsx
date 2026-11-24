export function SampleDataNotice({ context }: { context?: string }) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground"
    >
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full bg-[var(--status-neutral)]"
      />
      <span>
        Dữ liệu mẫu phục vụ kiểm tra giao diện — chưa kết nối API <code>/api/v1</code>
        {context ? ` (${context})` : ''}.
      </span>
    </div>
  );
}

