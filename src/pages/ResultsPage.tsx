import React, { useMemo, useState } from "react";
import {
  Award,
  BellRing,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  ShieldCheck,
  Ticket,
  Video,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/Dialog";
import { useAppState } from "../context/AppStateContext";
import { cn, formatDateTime, formatTicketNumber, parseTicketNumberFromCode } from "../lib/utils";
import type { DrawResultRecord, LanguageCode } from "../types/lottery";

export const ResultsPage: React.FC = () => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const { drawResults, tickets, winnerDispatches, navigate, platformTitle } = useAppState();

  const [filter, setFilter] = useState<"all" | "completed" | "awaiting_draw">("all");
  const [selectedResult, setSelectedResult] = useState<DrawResultRecord | null>(null);

  const dispatchByDrawId = useMemo(() => {
    const map = new Map<string, (typeof winnerDispatches)[number]>();
    for (const disp of winnerDispatches) {
      if (!map.has(disp.drawId) || disp.matchedCustomerTicketId) {
        map.set(disp.drawId, disp);
      }
    }
    return map;
  }, [winnerDispatches]);

  const matchedCustomerWins = useMemo(() => {
    const matches: Array<{
      draw: DrawResultRecord;
      ticketCode: string;
      dispatch?: (typeof winnerDispatches)[number];
    }> = [];
    for (const draw of drawResults) {
      if (draw.status !== "completed") continue;
      const winNum = parseTicketNumberFromCode(draw.winningTicketCode);
      const winUpper = draw.winningTicketCode.trim().toUpperCase();
      const matchedTicket = tickets.find(
        (tkt) =>
          tkt.campaignId === draw.campaignId &&
          ((winNum !== null && tkt.ticketNumber === winNum) ||
            tkt.ticketCode.trim().toUpperCase() === winUpper)
      );
      if (matchedTicket) {
        matches.push({
          draw,
          ticketCode: formatTicketNumber(matchedTicket.ticketNumber),
          dispatch: dispatchByDrawId.get(draw.id),
        });
      }
    }
    return matches;
  }, [drawResults, tickets, dispatchByDrawId]);

  const filteredResults = useMemo(() => {
    if (filter === "all") return drawResults;
    return drawResults.filter((r) => r.status === filter);
  }, [drawResults, filter]);

  return (
    <div className="bg-[var(--bg-subtle)] py-10 sm:py-12">
      <div className="container-marketplace space-y-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--emerald-700)]">
              <ShieldCheck className="h-4 w-4 text-[var(--emerald-600)]" aria-hidden="true" />
              <span>{platformTitle[lang]}</span>
            </div>
            <h1 className="text-2xl font-bold text-[var(--navy-900)] sm:text-[32px]">
              {t("results.title")}
            </h1>
            <p className="text-sm text-[var(--text-muted)] sm:text-base">
              {t("results.subtitle")}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: t("results.filterAll") },
                { id: "completed", label: t("results.filterCompleted") },
                { id: "awaiting_draw", label: t("results.filterUpcoming") },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                aria-pressed={filter === tab.id}
                className={cn(
                  "min-h-[40px] rounded-[8px] px-3.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
                  filter === tab.id
                    ? "bg-[var(--navy-900)] text-white"
                    : "border border-[var(--border)] bg-white text-[var(--text)] hover:bg-[var(--bg-subtle)]"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Automated Customer Winner Match Banner */}
        {matchedCustomerWins.length > 0 ? (
          <section className="space-y-3">
            {matchedCustomerWins.map(({ draw, ticketCode, dispatch }) => {
              const channelsLabel = (dispatch?.channels || ["sms"])
                .map((c) =>
                  c === "sms" ? t("results.smsChannelLabel") : t("results.emailChannelLabel")
                )
                .join(" & ");
              return (
                <div
                  key={draw.id}
                  role="status"
                  className="rounded-[14px] border border-[var(--emerald-600)]/40 bg-white p-5 shadow-sm space-y-3"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-[var(--emerald-100)] text-[var(--emerald-700)]">
                        <BellRing className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--emerald-700)]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t("results.autoAlertBadge")}</span>
                        </div>
                        <h2 className="text-lg font-bold text-[var(--navy-900)]">
                          {t("results.winnerMatchBannerTitle", { code: ticketCode })}
                        </h2>
                        <p className="text-sm text-[var(--text-muted)]">
                          {t("results.winnerMatchBannerSubtitle", { channels: channelsLabel })}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedResult(draw)}
                      >
                        {t("results.viewDetails")}
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => navigate({ name: "customer-dashboard" })}
                      >
                        {t("results.viewMyTicketsCta")}
                      </Button>
                    </div>
                  </div>

                  {dispatch ? (
                    <div className="grid grid-cols-1 gap-2.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 text-xs sm:grid-cols-2">
                      {dispatch.smsMessage ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 font-semibold text-[var(--navy-900)]">
                            <MessageSquareText className="h-3.5 w-3.5 text-[var(--emerald-600)]" aria-hidden="true" />
                            <span>
                              {t("results.smsPreviewLabel")} ({dispatch.recipientPhone})
                            </span>
                          </div>
                          <p className="text-[var(--text-muted)] leading-relaxed">
                            {dispatch.smsMessage}
                          </p>
                        </div>
                      ) : null}
                      {dispatch.emailSubject ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 font-semibold text-[var(--navy-900)]">
                            <Mail className="h-3.5 w-3.5 text-[var(--navy-700)]" aria-hidden="true" />
                            <span>
                              {t("results.emailSubjectLabel")} ({dispatch.recipientEmail})
                            </span>
                          </div>
                          <p className="text-[var(--text-muted)] leading-relaxed">
                            {dispatch.emailSubject}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </section>
        ) : null}

        {/* Visual Winner & Draw Cards Grid */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredResults.map((row) => {
            const isCompleted = row.status === "completed";
            const dispatch = dispatchByDrawId.get(row.id);
            const dispatchChannels = (dispatch?.channels || ["sms"])
              .map((c) =>
                c === "sms" ? t("results.smsChannelLabel") : t("results.emailChannelLabel")
              )
              .join(" & ");
            return (
              <article
                key={row.id}
                className="flex flex-col overflow-hidden rounded-[12px] border border-[var(--border)] bg-white shadow-sm transition-shadow duration-150 hover:shadow-md"
              >
                {/* Prize photo */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--bg-subtle)]">
                  <img
                    src={row.prizeImage}
                    alt={row.campaignTitle[lang]}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-3 top-3">
                    <StatusBadge status={row.status} />
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        {row.organizerName[lang]}
                      </p>
                      <h2 className="text-lg font-bold text-[var(--navy-900)] leading-snug line-clamp-2">
                        {row.campaignTitle[lang]}
                      </h2>
                    </div>

                    {/* Winner portrait + details OR scheduled notice */}
                    {isCompleted && row.winnerPhoto ? (
                      <div className="flex items-center gap-3.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
                        <img
                          src={row.winnerPhoto}
                          alt={row.winnerName || t("results.winnerLabel")}
                          className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-[var(--emerald-600)]"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--emerald-700)]">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{t("results.winnerLabel")}</span>
                          </div>
                          <p className="truncate text-sm font-bold text-[var(--navy-900)]">
                            {row.winnerName}
                          </p>
                          <p className="truncate text-xs text-[var(--text-muted)]">
                            {row.winnerCity?.[lang]} · {row.winnerMaskedPhone}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
                        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--info-100)] text-[var(--info-700)]">
                          <Calendar className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-semibold text-[var(--navy-900)]">
                            {t("results.scheduledDrawLabel")}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] tabular-nums">
                            {formatDateTime(row.drawTimestampUtc, lang)}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Clean metadata rows (no hash strings) */}
                    <div className="space-y-1.5 border-t border-[var(--border)] pt-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--text-muted)]">
                          {t("results.colWinnerCode")}
                        </span>
                        <span className="font-bold text-[var(--navy-900)] tabular-nums">
                          {row.winningTicketCode}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--text-muted)]">
                          {t("results.colDrawDate")}
                        </span>
                        <span className="font-medium text-[var(--text)] tabular-nums">
                          {formatDateTime(row.drawTimestampUtc, lang)}
                        </span>
                      </div>
                      {isCompleted ? (
                        <div className="flex items-center justify-between gap-2 pt-1 text-[11px] font-medium text-[var(--emerald-700)]">
                          <span className="inline-flex items-center gap-1.5">
                            <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {t("results.autoAlertSentNote", { channels: dispatchChannels })}
                            </span>
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {row.tiktokUrl && /^https?:\/\//i.test(row.tiktokUrl) ? (
                      <a
                        href={row.tiktokUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--navy-900)] hover:bg-white"
                      >
                        <Video className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t("results.watchTiktok")}</span>
                        <ExternalLink className="h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />
                      </a>
                    ) : null}
                    <Button
                      variant="secondary"
                      onClick={() => setSelectedResult(row)}
                      className="w-full"
                    >
                      {t("results.viewDetails")}
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Draw & Winner Details Modal */}
      <Dialog
        open={Boolean(selectedResult)}
        onOpenChange={(open) => {
          if (!open) setSelectedResult(null);
        }}
      >
        <DialogContent className="max-w-xl">
          {selectedResult ? (
            <div className="space-y-5">
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <StatusBadge status={selectedResult.status} />
                </div>
                <DialogTitle className="pt-1">
                  {selectedResult.campaignTitle[lang]}
                </DialogTitle>
                <DialogDescription>
                  {t("results.modalTitle")}
                </DialogDescription>
              </DialogHeader>

              {/* Prize Image */}
              <div className="overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)]">
                <img
                  src={selectedResult.prizeImage}
                  alt={selectedResult.campaignTitle[lang]}
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>

              {/* Winner Card inside Detail Modal */}
              {selectedResult.status === "completed" && selectedResult.winnerPhoto ? (
                <div className="flex flex-col gap-4 rounded-[10px] border border-[var(--emerald-600)]/25 bg-[var(--emerald-100)]/35 p-4 sm:flex-row sm:items-center">
                  <img
                    src={selectedResult.winnerPhoto}
                    alt={selectedResult.winnerName || t("results.winnerLabel")}
                    className="h-20 w-20 shrink-0 rounded-full object-cover ring-2 ring-[var(--emerald-600)]"
                  />
                  <div className="space-y-1.5 min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--emerald-700)]">
                      <Award className="h-4 w-4" aria-hidden="true" />
                      <span>{t("results.winnerLabel")}</span>
                    </div>
                    <h3 className="text-lg font-bold text-[var(--navy-900)]">
                      {selectedResult.winnerName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                      {selectedResult.winnerCity ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{selectedResult.winnerCity[lang]}</span>
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{selectedResult.winnerMaskedPhone}</span>
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Structured Draw Details (no hash strings) */}
              <div className="grid grid-cols-1 gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-sm sm:grid-cols-2">
                <div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {t("results.colWinnerCode")}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 font-bold text-[var(--navy-900)] tabular-nums">
                    <Ticket className="h-4 w-4 text-[var(--gold-600)]" aria-hidden="true" />
                    <span>{selectedResult.winningTicketCode}</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {t("results.colDrawDate")}
                  </div>
                  <div className="mt-0.5 font-semibold text-[var(--navy-900)] tabular-nums">
                    {formatDateTime(selectedResult.drawTimestampUtc, lang)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {t("results.organizerLabel")}
                  </div>
                  <div className="mt-0.5 font-semibold text-[var(--navy-900)]">
                    {selectedResult.organizerName[lang]}
                  </div>
                </div>
                {selectedResult.organizerPermitNumber ? (
                  <div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {t("results.permitLabel")}
                    </div>
                    <div className="mt-0.5 font-semibold text-[var(--navy-900)] tabular-nums">
                      {selectedResult.organizerPermitNumber}
                    </div>
                  </div>
                ) : null}
              </div>

              {selectedResult.handoverSummary ? (
                <div className="space-y-1 text-sm">
                  <h4 className="font-semibold text-[var(--navy-900)]">
                    {t("results.handoverHeading")}
                  </h4>
                  <p className="text-[var(--text-muted)] leading-relaxed">
                    {selectedResult.handoverSummary[lang]}
                  </p>
                </div>
              ) : null}

              {selectedResult.status === "completed" &&
              dispatchByDrawId.get(selectedResult.id) ? (
                (() => {
                  const modalDispatch = dispatchByDrawId.get(selectedResult.id)!;
                  return (
                    <div className="space-y-2 rounded-[10px] border border-[var(--emerald-600)]/25 bg-[var(--emerald-100)]/25 p-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--emerald-700)]">
                          <BellRing className="h-4 w-4" aria-hidden="true" />
                          <span>{t("results.autoAlertSectionTitle")}</span>
                        </span>
                        <span className="font-semibold text-[var(--navy-900)]">
                          {modalDispatch.channels
                            .map((c) =>
                              c === "sms"
                                ? t("results.smsChannelLabel")
                                : t("results.emailChannelLabel")
                            )
                            .join(" + ")}
                        </span>
                      </div>
                      <div className="text-[var(--text-muted)] tabular-nums">
                        {t("results.recipientLabel")}:{" "}
                        <span className="font-medium text-[var(--navy-900)]">
                          {[modalDispatch.recipientPhone, modalDispatch.recipientEmail]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </div>
                      {modalDispatch.smsMessage ? (
                        <p className="rounded-[6px] border border-[var(--border)] bg-white p-2.5 text-[var(--navy-900)] leading-relaxed">
                          {modalDispatch.smsMessage}
                        </p>
                      ) : null}
                      {modalDispatch.emailSubject ? (
                        <p className="rounded-[6px] border border-[var(--border)] bg-white p-2.5 text-[var(--navy-900)] leading-relaxed">
                          <strong>{t("results.emailSubjectLabel")}:</strong>{" "}
                          {modalDispatch.emailSubject}
                        </p>
                      ) : null}
                    </div>
                  );
                })()
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-2">
                {selectedResult.tiktokUrl && /^https?:\/\//i.test(selectedResult.tiktokUrl) ? (
                  <a
                    href={selectedResult.tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--navy-900)] hover:bg-white"
                  >
                    <Video className="h-4 w-4" aria-hidden="true" />
                    <span>{t("results.watchTiktok")}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  </a>
                ) : null}
                <Button
                  variant="primary"
                  onClick={() => setSelectedResult(null)}
                >
                  {t("results.close")}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
};
