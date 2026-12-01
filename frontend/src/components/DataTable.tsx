import React from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "../lib/utils";
import { Button } from "./ui/Button";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  retryLabel?: string;
  emptyTitle?: string;
  emptyBody?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  caption?: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  error = null,
  onRetry,
  retryLabel = "Retry",
  emptyTitle = "No records found",
  emptyBody = "Records will appear here once available.",
  emptyActionLabel,
  onEmptyAction,
  caption,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div
        aria-busy="true"
        className="space-y-3 rounded-[12px] border border-[var(--border)] bg-white p-4"
      >
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-12 w-full animate-pulse rounded-[8px] bg-[var(--bg-subtle)]"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center rounded-[12px] border border-[var(--danger-600)]/30 bg-[var(--danger-100)]/40 px-4 py-10 text-center"
      >
        <AlertCircle className="mb-2 h-6 w-6 text-[var(--danger-600)]" aria-hidden="true" />
        <p className="text-sm font-semibold text-[var(--navy-900)]">{error}</p>
        {onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
            {retryLabel}
          </Button>
        ) : null}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[12px] border border-[var(--border)] bg-white px-4 py-10 text-center">
        <p className="text-base font-semibold text-[var(--navy-900)]">{emptyTitle}</p>
        <p className="mt-1 max-w-md text-sm text-[var(--text-muted)]">{emptyBody}</p>
        {emptyActionLabel && onEmptyAction ? (
          <Button variant="primary" size="sm" onClick={onEmptyAction} className="mt-4">
            {emptyActionLabel}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Desktop & tablet table (>= 768px) */}
      <div className="hidden md:block overflow-x-auto rounded-[12px] border border-[var(--border)] bg-white shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--bg-subtle)]">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    "px-4 py-3 text-xs font-semibold text-[var(--navy-900)] whitespace-nowrap",
                    col.align === "right" ? "text-right" : "text-left"
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className="even:bg-[var(--bg-subtle)]/55 hover:bg-[var(--bg-subtle)] transition-colors duration-150"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      "px-4 py-3.5 align-middle text-[var(--text)]",
                      col.align === "right" ? "text-right tabular-nums" : "text-left"
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked cards (< 768px) */}
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <div
            key={rowKey(row)}
            className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm space-y-2.5"
          >
            {columns.map((col) => (
              <div
                key={col.key}
                className="flex items-start justify-between gap-3 text-sm"
              >
                <span className="shrink-0 text-xs font-medium text-[var(--text-muted)]">
                  {col.header}
                </span>
                <div
                  className={cn(
                    "min-w-0 text-right",
                    col.align === "right" ? "tabular-nums" : ""
                  )}
                >
                  {col.render(row)}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
