import React, { useRef, useState } from "react";
import { AlertTriangle, FileText, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn, daysUntil, formatDateOnly } from "../lib/utils";
import type { LanguageCode, StoreLicenseDocument } from "../types/lottery";
import { StatusBadge } from "./StatusBadge";
import { Button } from "./ui/Button";

interface FileUploadProps {
  documents: StoreLicenseDocument[];
  serverNowMs: number;
  onFileSelected: (docId: string | null, file: File) => void;
}

export const FileUpload: React.FC<FileUploadProps> = ({
  documents,
  serverNowMs,
  onFileSelected,
}) => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [targetDocId, setTargetDocId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const triggerPick = (docId: string | null) => {
    setTargetDocId(docId);
    inputRef.current?.click();
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onFileSelected(targetDocId, files[0]);
    setTargetDocId(null);
  };

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        className="sr-only"
        aria-label={t("storeDashboard.dropzoneLabel")}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Dashed dropzone */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => triggerPick(null)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            triggerPick(null);
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-[12px] border-2 border-dashed px-4 py-8 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
          dragging
            ? "border-[var(--navy-900)] bg-[var(--bg-subtle)]"
            : "border-[var(--border)] bg-[var(--bg-subtle)]/50 hover:border-[var(--navy-500)] hover:bg-[var(--bg-subtle)]"
        )}
      >
        <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-[var(--navy-900)] shadow-sm">
          <Upload className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-[var(--navy-900)]">
          {t("storeDashboard.dropzoneLabel")}
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {t("storeDashboard.dropzoneHint")}
        </p>
      </div>

      {/* Uploaded file list with per-file status & 30-day expiry warning */}
      <ul className="divide-y divide-[var(--border)] rounded-[12px] border border-[var(--border)] bg-white">
        {documents.map((doc) => {
          const daysLeft = doc.expiryDateUtc
            ? daysUntil(doc.expiryDateUtc, serverNowMs)
            : null;
          const isExpiringSoon = daysLeft !== null && daysLeft > 0 && daysLeft <= 30;

          return (
            <li
              key={doc.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[var(--bg-subtle)] text-[var(--navy-700)]">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-sm font-semibold text-[var(--navy-900)]">
                    {doc.fileName}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)] tabular-nums">
                    <span>{Math.round(doc.fileSizeKb)} KB</span>
                    {doc.expiryDateUtc ? (
                      <span>
                        {t("storeDashboard.fileExpiryLabel")}:{" "}
                        {formatDateOnly(doc.expiryDateUtc, lang)}
                      </span>
                    ) : null}
                  </div>
                  {doc.reviewerNote ? (
                    <p className="text-xs font-medium text-[var(--danger-700)]">
                      {doc.reviewerNote}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <StatusBadge status={doc.status} />
                {isExpiringSoon ? (
                  <StatusBadge
                    status="expiring_soon"
                    label={t("storeDashboard.expiringSoonBadge")}
                  />
                ) : null}
                {daysLeft !== null && daysLeft <= 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--danger-700)]">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("status.expired")}
                  </span>
                ) : null}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => triggerPick(doc.id)}
                >
                  {t("storeDashboard.replaceFile")}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
