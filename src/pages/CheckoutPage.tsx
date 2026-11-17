import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  MessageSquareText,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/Button";
import { useAppState } from "../context/AppStateContext";
import { cn, formatETB, formatPhoneDisplay, formatTicketNumber } from "../lib/utils";
import type { CustomerOrder, CustomerTicket, LanguageCode } from "../types/lottery";

interface CheckoutPageProps {
  campaignId: string;
  ticketNumbers: number[];
  quantity: number;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  campaignId,
  ticketNumbers,
  quantity,
}) => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const { campaigns, session, navigate, completeChapaOrder, platformTitle } = useAppState();

  const campaign =
    campaigns.find((c) => c.id === campaignId) || campaigns[0];

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [termsChecked, setTermsChecked] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [reserveSecLeft, setReserveSecLeft] = useState(600); // 10 min temporary reservation
  const [outcomeOrder, setOutcomeOrder] = useState<CustomerOrder | null>(null);
  const [issuedTickets, setIssuedTickets] = useState<CustomerTicket[]>([]);

  useEffect(() => {
    if (step === 3 || reserveSecLeft <= 0) return;
    const id = window.setInterval(() => {
      setReserveSecLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [step, reserveSecLeft]);

  const count = ticketNumbers.length > 0 ? ticketNumbers.length : quantity;
  const totalEtb = count * campaign.ticketPriceEtb;
  const mm = String(Math.floor(reserveSecLeft / 60)).padStart(2, "0");
  const ss = String(reserveSecLeft % 60).padStart(2, "0");

  const handleProceedToChapa = () => {
    if (!termsChecked) {
      setTermsError(true);
      return;
    }
    setTermsError(false);
    setStep(2);
  };

  const handleChapaSimulation = (outcome: "paid" | "pending" | "failed") => {
    const res = completeChapaOrder({
      campaignId: campaign.id,
      ticketNumbers,
      quantity: count,
      outcome,
    });
    setOutcomeOrder(res.order);
    setIssuedTickets(res.issuedTickets);
    setStep(3);
    if (outcome === "paid") {
      toast.success(
        res.order.smsMessage
          ? `${res.order.smsSender || platformTitle.en}: ${res.order.smsMessage}`
          : t("checkout.confirmedTitle")
      );
    } else if (outcome === "pending") {
      toast.info(t("checkout.pendingTitle"));
    } else {
      toast.error(t("checkout.failedTitle"));
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[var(--bg-subtle)] py-10 px-4">
      <div className="mx-auto w-full max-w-lg space-y-4">
        <button
          type="button"
          onClick={() => navigate({ name: "campaign", campaignId: campaign.id })}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[var(--navy-900)] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t("checkout.backToCampaign")}</span>
        </button>

        <div className="rounded-[12px] border border-[var(--border)] bg-white p-6 shadow-sm space-y-6">
          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-[var(--navy-900)]">
              {t("checkout.title")}
            </h1>

            {/* Clear step indicator */}
            <ol className="grid grid-cols-3 gap-2 text-center text-xs font-semibold">
              {[
                { idx: 1, label: t("checkout.step1") },
                { idx: 2, label: t("checkout.step2") },
                { idx: 3, label: t("checkout.step3") },
              ].map((s) => (
                <li
                  key={s.idx}
                  className={cn(
                    "rounded-[8px] border px-2 py-2",
                    step === s.idx
                      ? "border-[var(--navy-900)] bg-[var(--navy-900)] text-white"
                      : step > s.idx
                        ? "border-[var(--emerald-600)]/40 bg-[var(--emerald-100)] text-[var(--emerald-700)]"
                        : "border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                  )}
                >
                  {s.label}
                </li>
              ))}
            </ol>
          </div>

          {step < 3 ? (
            <div
              className={cn(
                "flex items-center gap-2 rounded-[8px] px-3 py-2.5 text-xs font-semibold tabular-nums",
                reserveSecLeft > 0
                  ? "bg-[var(--info-100)] text-[var(--info-700)]"
                  : "bg-[var(--danger-100)] text-[var(--danger-700)]"
              )}
            >
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {reserveSecLeft > 0
                  ? t("checkout.reservationBanner", { time: `${mm}:${ss}` })
                  : t("checkout.reservationExpired")}
              </span>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-5">
              <dl className="space-y-3 rounded-[8px] bg-[var(--bg-subtle)] p-4 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">
                    {t("checkout.campaignSummary")}
                  </dt>
                  <dd className="text-right font-semibold text-[var(--navy-900)]">
                    {campaign.title[lang]}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">
                    {t("checkout.quantity")}
                  </dt>
                  <dd className="font-semibold text-[var(--navy-900)] tabular-nums">
                    {count}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">
                    {t("checkout.allocationMode")}
                  </dt>
                  <dd className="text-right font-medium text-[var(--text)] tabular-nums">
                    {ticketNumbers.length > 0
                      ? ticketNumbers.map((n) => formatTicketNumber(n)).join(", ")
                      : t("checkout.autoAssigned")}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-[var(--border)] pt-3">
                  <dt className="font-semibold text-[var(--navy-900)]">
                    {t("checkout.subtotal")}
                  </dt>
                  <dd className="text-lg font-bold text-[var(--navy-900)] tabular-nums">
                    {formatETB(totalEtb)}
                  </dd>
                </div>
              </dl>

              <div className="space-y-1.5">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={termsChecked}
                    onChange={(e) => {
                      setTermsChecked(e.target.checked);
                      if (e.target.checked) setTermsError(false);
                    }}
                    className="mt-1 h-5 w-5 shrink-0 rounded border-[var(--border)] accent-[var(--navy-900)]"
                  />
                  <span className="text-sm text-[var(--text)] leading-snug">
                    {t("checkout.termsCheckbox")}
                  </span>
                </label>
                {termsError ? (
                  <p
                    role="alert"
                    className="flex items-start gap-1.5 text-sm font-medium text-[var(--danger-600)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t("checkout.termsError")}</span>
                  </p>
                ) : null}
              </div>

              <Button
                variant="primary"
                size="lg"
                disabled={reserveSecLeft <= 0}
                onClick={handleProceedToChapa}
                className="w-full"
              >
                {t("checkout.payWithChapa", { amount: formatETB(totalEtb) })}
              </Button>
            </div>
          ) : step === 2 ? (
            <div className="space-y-4">
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-sm space-y-2">
                <div className="flex items-center gap-2 font-semibold text-[var(--navy-900)]">
                  <ShieldCheck className="h-5 w-5 text-[var(--emerald-600)]" aria-hidden="true" />
                  <span>{t("checkout.simulateOutcomeTitle")}</span>
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {t("checkout.chapaNotice")}
                </p>
              </div>

              <div className="space-y-2.5">
                <Button
                  variant="accent"
                  size="lg"
                  onClick={() => handleChapaSimulation("paid")}
                  className="w-full"
                >
                  {t("checkout.simulateSuccess")}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleChapaSimulation("pending")}
                  className="w-full"
                >
                  {t("checkout.simulatePending")}
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => handleChapaSimulation("failed")}
                  className="w-full"
                >
                  {t("checkout.simulateFailed")}
                </Button>
              </div>
            </div>
          ) : outcomeOrder?.status === "paid" ? (
            <div className="space-y-5">
              <div className="rounded-[8px] border border-[var(--emerald-600)]/30 bg-[var(--emerald-100)]/60 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-[var(--emerald-700)] font-semibold">
                  <CheckCircle2 className="h-5 w-5 text-[var(--emerald-600)]" aria-hidden="true" />
                  <span>{t("checkout.confirmedTitle")}</span>
                </div>
                <p className="text-sm text-[var(--text)]">
                  {t("checkout.confirmedSubtitle", {
                    phone: formatPhoneDisplay(
                      outcomeOrder.smsRecipientPhone || session.phoneE164 || "+251911245810"
                    ),
                  })}
                </p>
                <p className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                  {t("checkout.paymentReference")}: {outcomeOrder.chapaReference}
                </p>
              </div>

              {outcomeOrder.smsMessage ? (
                <div className="rounded-[10px] border border-[var(--navy-900)]/15 bg-[var(--bg-subtle)] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--navy-900)]">
                      <MessageSquareText className="h-4 w-4 text-[var(--navy-700)]" aria-hidden="true" />
                      <span>{t("checkout.smsBoxTitle")}</span>
                    </span>
                    <span className="font-semibold text-[var(--emerald-700)]">
                      {t("checkout.smsDeliveredLabel")}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span>
                      {t("checkout.smsSenderLabel")}:{" "}
                      <strong className="text-[var(--navy-900)]">
                        {outcomeOrder.smsSender || platformTitle.en}
                      </strong>
                    </span>
                    <span className="tabular-nums">
                      {t("checkout.smsRecipientLabel")}:{" "}
                      <strong className="text-[var(--navy-900)]">
                        {formatPhoneDisplay(
                          outcomeOrder.smsRecipientPhone || session.phoneE164 || "+251911245810"
                        )}
                      </strong>
                    </span>
                  </div>
                  <div className="rounded-[8px] border border-[var(--border)] bg-white px-3.5 py-2.5 text-sm font-semibold text-[var(--navy-900)] tabular-nums">
                    {outcomeOrder.smsMessage}
                  </div>
                </div>
              ) : null}

              {/* Issued QR Tickets */}
              <div className="space-y-3">
                {issuedTickets.map((tkt) => (
                  <div
                    key={tkt.id}
                    className="flex items-center justify-between gap-4 rounded-[8px] border border-[var(--border)] bg-white p-3"
                  >
                    <div className="space-y-1">
                      <StatusBadge status="paid" />
                      <div className="text-sm font-bold text-[var(--navy-900)] tabular-nums">
                        {formatTicketNumber(tkt.ticketNumber)}
                      </div>
                    </div>
                    <QRCodeSVG value={tkt.qrPayload} size={56} />
                  </div>
                ))}
              </div>

              <Button
                variant="primary"
                size="lg"
                onClick={() => navigate({ name: "customer-dashboard" })}
                className="w-full"
              >
                {t("checkout.goToMyTickets")}
              </Button>
            </div>
          ) : outcomeOrder?.status === "pending" ? (
            <div className="space-y-4">
              <div className="rounded-[8px] border border-[var(--warning-600)]/30 bg-[var(--warning-100)]/70 p-4 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-[var(--warning-700)]">
                  <Clock className="h-5 w-5 text-[var(--warning-600)]" aria-hidden="true" />
                  <span>{t("checkout.pendingTitle")}</span>
                </div>
                <p className="text-sm text-[var(--text)]">
                  {t("checkout.pendingBody", { ref: outcomeOrder.chapaReference })}
                </p>
              </div>
              <Button
                variant="primary"
                onClick={() => navigate({ name: "customer-dashboard" })}
                className="w-full"
              >
                {t("checkout.goToMyTickets")}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-[8px] border border-[var(--danger-600)]/30 bg-[var(--danger-100)]/70 p-4 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-[var(--danger-700)]">
                  <XCircle className="h-5 w-5 text-[var(--danger-600)]" aria-hidden="true" />
                  <span>{t("checkout.failedTitle")}</span>
                </div>
                <p className="text-sm text-[var(--text)]">
                  {t("checkout.failedBody")}
                </p>
              </div>
              <Button
                variant="primary"
                onClick={() => setStep(1)}
                className="w-full"
              >
                {t("checkout.tryAgain")}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
