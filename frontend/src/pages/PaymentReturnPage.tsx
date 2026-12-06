import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../components/ui/Button";
import { useAppState } from "../context/AppStateContext";
import { api } from "../lib/api";
import { formatETB, formatTicketNumber } from "../lib/utils";
import type { LanguageCode } from "../types/lottery";

interface PaymentReturnPageProps {
  orderReference: string;
  cancelled: boolean;
}

export const PaymentReturnPage: React.FC<PaymentReturnPageProps> = ({
  orderReference,
  cancelled,
}) => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const { navigate, loginAsRole } = useAppState();
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [payment, setPayment] = useState<Awaited<
    ReturnType<typeof api.verifyPayment>
  > | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api.verifyPayment(orderReference)
      .then((result) => {
        if (active) {
          loginAsRole(
            result.user.role,
            result.user.phone_e164,
            result.user.full_name
          );
          setPayment(result);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : t("paymentReturn.verifyError")
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderReference, reload, loginAsRole]);

  const isPaid = payment?.status === "paid";
  const isFailed = payment?.status === "failed";

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[var(--bg-subtle)] px-4 py-12">
      <section className="mx-auto max-w-xl rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-subtle)]">
          {loading ? (
            <LoaderCircle className="h-6 w-6 animate-spin text-[var(--navy-700)]" aria-hidden="true" />
          ) : isPaid ? (
            <CheckCircle2 className="h-6 w-6 text-[var(--emerald-700)]" aria-hidden="true" />
          ) : isFailed || error ? (
            <AlertCircle className="h-6 w-6 text-[var(--danger-600)]" aria-hidden="true" />
          ) : (
            <Clock className="h-6 w-6 text-[var(--warning-700)]" aria-hidden="true" />
          )}
        </div>

        <h1 className="text-2xl font-bold text-[var(--navy-900)]">
          {loading
            ? t("paymentReturn.verifying")
            : isPaid
              ? t("paymentReturn.successTitle")
              : isFailed
                ? t("paymentReturn.failedTitle")
                : error
                  ? t("paymentReturn.errorTitle")
                  : t("paymentReturn.pendingTitle")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
          {loading
            ? t("paymentReturn.verifyingBody")
            : isPaid
              ? t("paymentReturn.successBody")
              : isFailed
                ? t("paymentReturn.failedBody")
                : error
                  ? error
                  : cancelled
                    ? t("paymentReturn.cancelledBody")
                    : t("paymentReturn.pendingBody")}
        </p>

        <dl className="mt-6 space-y-3 rounded-xl bg-[var(--bg-subtle)] p-4 text-sm">
          <div className="flex items-start justify-between gap-4">
            <dt className="text-[var(--text-muted)]">
              {t("checkout.orderReference")}
            </dt>
            <dd className="break-all text-right font-semibold text-[var(--navy-900)]">
              {orderReference}
            </dd>
          </div>
          {payment ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-[var(--text-muted)]">
                  {t("checkout.campaignSummary")}
                </dt>
                <dd className="text-right font-semibold text-[var(--navy-900)]">
                  {lang === "am"
                    ? payment.campaign_title_am
                    : payment.campaign_title_en}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-[var(--text-muted)]">
                  {t("checkout.selectedNumbers")}
                </dt>
                <dd className="text-right font-medium tabular-nums text-[var(--navy-900)]">
                  {payment.ticket_numbers
                    .map((number) => formatTicketNumber(number))
                    .join(", ")}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-[var(--border)] pt-3">
                <dt className="font-semibold text-[var(--navy-900)]">
                  {t("checkout.totalEtb")}
                </dt>
                <dd className="font-bold tabular-nums text-[var(--navy-900)]">
                  {formatETB(Number(payment.total_etb))}
                </dd>
              </div>
            </>
          ) : null}
        </dl>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {!isPaid && !isFailed ? (
            <Button
              variant="secondary"
              onClick={() => setReload((value) => value + 1)}
              disabled={loading}
              className="flex-1"
            >
              {t("paymentReturn.checkAgain")}
            </Button>
          ) : null}
          <Button
            variant="primary"
            onClick={() => navigate({ name: "customer-dashboard" })}
            className="flex-1"
          >
            {t("paymentReturn.myTickets")}
          </Button>
        </div>
      </section>
    </div>
  );
};
