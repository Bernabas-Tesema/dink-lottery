import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Circle,
  CreditCard,
  LockKeyhole,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../components/ui/Button";
import { useAppState } from "../context/AppStateContext";
import { api, type PaymentMethod, type PaymentOrder } from "../lib/api";
import { cn, formatETB, formatTicketNumber } from "../lib/utils";
import type { LanguageCode } from "../types/lottery";

interface CheckoutPageProps {
  campaignId: string;
  ticketNumbers: number[];
  quantity: number;
}

const ProviderLogo: React.FC<{ method: PaymentMethod }> = ({ method }) => {
  const [unavailable, setUnavailable] = useState(false);

  if (unavailable) {
    return (
      <span
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--navy-900)] text-sm font-bold text-white"
      >
        {method.name.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  return (
    <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-white p-2">
      <img
        src={method.logo_url}
        alt=""
        className="max-h-full max-w-full object-contain"
        onError={() => setUnavailable(true)}
      />
    </span>
  );
};

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  campaignId,
  ticketNumbers,
  quantity,
}) => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const { campaigns, navigate } = useAppState();
  const campaign = campaigns.find((item) => item.id === campaignId) || campaigns[0];
  const count = ticketNumbers.length > 0 ? ticketNumbers.length : quantity;
  const totalEtb = count * campaign.ticketPriceEtb;

  const [step, setStep] = useState<1 | 2>(1);
  const [termsChecked, setTermsChecked] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [paymentOrder, setPaymentOrder] = useState<PaymentOrder | null>(null);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [methodsLoaded, setMethodsLoaded] = useState(false);
  const [methodsLoading, setMethodsLoading] = useState(false);
  const [methodsError, setMethodsError] = useState(false);
  const [methodsReload, setMethodsReload] = useState(0);
  const [selectedMethod, setSelectedMethod] = useState("");
  const [initializingPayment, setInitializingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState("");

  useEffect(() => {
    if (step !== 2 || methodsLoaded) return;
    let cancelled = false;
    setMethodsLoading(true);
    setMethodsError(false);
    api.paymentMethods()
      .then(({ methods: availableMethods }) => {
        if (cancelled) return;
        setMethods(availableMethods);
        setMethodsLoaded(true);
        setSelectedMethod((current) =>
          availableMethods.some((method) => method.id === current)
            ? current
            : ""
        );
      })
      .catch(() => {
        if (!cancelled) {
          setMethodsError(true);
          setMethodsLoaded(true);
        }
      })
      .finally(() => {
        if (!cancelled) setMethodsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [step, methodsLoaded, methodsReload]);

  const handleReviewContinue = async () => {
    if (!termsChecked) {
      setTermsError(true);
      return;
    }
    setTermsError(false);
    setStep(2);
  };

  const handleContinueToPayment = async () => {
    if (!paymentOrder || !selectedMethod) {
      setPaymentError(t("checkout.invalidPaymentSelection"));
      return;
    }
    setPaymentError("");
    setInitializingPayment(true);
    try {
      const order =
        paymentOrder ||
        (await api.createPaymentOrder(campaign.id, ticketNumbers, count));
      setPaymentOrder(order);
      const payment = await api.initializeOrderPayment(
        order.order_reference,
        selectedMethod
      );
      window.location.assign(payment.checkout_url);
    } catch (error) {
      setPaymentError(
        error instanceof Error
          ? error.message
          : t("checkout.paymentInitializationFailed")
      );
      setInitializingPayment(false);
    }
  };

  const selectedProvider = methods.find((method) => method.id === selectedMethod);
  const summaryTotal = paymentOrder
    ? Number(paymentOrder.total_etb)
    : totalEtb;
  const summaryTickets = paymentOrder?.ticket_numbers || ticketNumbers;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[var(--bg-subtle)] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-5xl space-y-5">
        <button
          type="button"
          onClick={() =>
            navigate({ name: "campaign", campaignId: campaign.id })
          }
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg text-sm font-medium text-[var(--navy-900)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t("checkout.backToCampaign")}</span>
        </button>

        <header className="space-y-2">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--emerald-700)]">
            {t("checkout.securePayment")}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--navy-900)] sm:text-4xl">
            {step === 2
              ? t("checkout.choosePaymentMethod")
              : t("checkout.title")}
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-[var(--text-muted)] sm:text-base">
            {step === 2
              ? t("checkout.paymentMethodSubtitle")
              : t("checkout.reviewSubtitle")}
          </p>
        </header>

        <ol className="grid max-w-md grid-cols-2 gap-3 text-center text-xs font-semibold sm:text-sm">
          {[t("checkout.step1"), t("checkout.step2")].map((label, index) => (
            <li
              key={label}
              className={cn(
                "rounded-xl border px-3 py-3",
                step === index + 1
                  ? "border-[var(--navy-900)] bg-[var(--navy-900)] text-white"
                  : "border-[var(--emerald-600)]/30 bg-[var(--emerald-100)] text-[var(--emerald-700)]"
              )}
            >
              {label}
            </li>
          ))}
        </ol>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-sm sm:p-7">
            {step === 1 ? (
              <div className="space-y-6">
                <h2 className="text-lg font-bold text-[var(--navy-900)]">
                  {t("checkout.reviewTitle")}
                </h2>
                <dl className="space-y-4 rounded-xl bg-[var(--bg-subtle)] p-4 text-sm sm:p-5">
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
                    <dd className="font-semibold tabular-nums text-[var(--navy-900)]">
                      {count}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">
                      {t("checkout.allocationMode")}
                    </dt>
                    <dd className="max-w-[65%] text-right font-medium text-[var(--text)]">
                      {ticketNumbers.length > 0
                        ? ticketNumbers
                            .map((number) => formatTicketNumber(number))
                            .join(", ")
                        : t("checkout.autoAssigned")}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-[var(--border)] pt-4">
                    <dt className="font-semibold text-[var(--navy-900)]">
                      {t("checkout.subtotal")}
                    </dt>
                    <dd className="text-xl font-bold tabular-nums text-[var(--navy-900)]">
                      {formatETB(totalEtb)}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-2">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={termsChecked}
                      onChange={(event) => {
                        setTermsChecked(event.target.checked);
                        if (event.target.checked) setTermsError(false);
                      }}
                      className="mt-1 h-5 w-5 shrink-0 rounded border-[var(--border)] accent-[var(--navy-900)]"
                    />
                    <span className="text-sm leading-snug text-[var(--text)]">
                      {t("checkout.termsCheckbox")}
                    </span>
                  </label>
                  {termsError ? (
                    <p role="alert" className="flex gap-2 text-sm text-[var(--danger-600)]">
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {t("checkout.termsError")}
                    </p>
                  ) : null}
                </div>

                <Button
                  variant="primary"
                  size="lg"
                  onClick={handleReviewContinue}
                  className="w-full"
                >
                  {t("checkout.reviewContinue")}
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--emerald-100)] text-[var(--emerald-700)]">
                    <CreditCard className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-[var(--navy-900)]">
                      {t("checkout.choosePaymentMethod")}
                    </h2>
                    <p className="mt-1 text-sm leading-5 text-[var(--text-muted)]">
                      {t("checkout.paymentMethodSubtitle")}
                    </p>
                  </div>
                </div>

                {methodsLoading ? (
                  <div
                    role="status"
                    className="flex min-h-40 flex-col items-center justify-center gap-3 text-sm text-[var(--text-muted)]"
                  >
                    <LoaderCircle className="h-7 w-7 animate-spin text-[var(--navy-700)]" aria-hidden="true" />
                    {t("checkout.loadingMethods")}
                  </div>
                ) : methodsError ? (
                  <div className="rounded-xl border border-[var(--danger-600)]/25 bg-[var(--danger-100)]/60 p-4">
                    <p role="alert" className="text-sm text-[var(--danger-700)]">
                      {t("checkout.methodsFailed")}
                    </p>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setMethodsError(false);
                        setMethodsLoaded(false);
                        setMethodsReload((value) => value + 1);
                      }}
                      className="mt-3"
                    >
                      <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
                      {t("checkout.retryMethods")}
                    </Button>
                  </div>
                ) : methods.length === 0 ? (
                  <div className="rounded-xl border border-[var(--warning-600)]/25 bg-[var(--warning-100)]/60 p-4 text-sm text-[var(--warning-700)]">
                    {t("checkout.noMethods")}
                  </div>
                ) : (
                  <div role="radiogroup" aria-label={t("checkout.choosePaymentMethod")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {methods.map((method) => {
                      const selected = selectedMethod === method.id;
                      return (
                        <button
                          key={method.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => {
                            setSelectedMethod(method.id);
                            setPaymentError("");
                          }}
                          className={cn(
                            "group flex min-h-28 items-center gap-3 rounded-xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--navy-700)]",
                            selected
                              ? "border-[var(--navy-900)] bg-[var(--navy-900)]/[0.04] ring-1 ring-[var(--navy-900)]"
                              : "border-[var(--border)] bg-white hover:border-[var(--navy-900)]/40"
                          )}
                        >
                          <ProviderLogo method={method} />
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-[var(--navy-900)]">
                              {method.name}
                            </span>
                            <span className="mt-1 block text-xs leading-5 text-[var(--text-muted)]">
                              {t(`checkout.methodDescriptions.${method.id}`, {
                                defaultValue: t("checkout.methodDescriptionDefault"),
                              })}
                            </span>
                          </span>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                              selected
                                ? "bg-[var(--navy-900)] text-white"
                                : "text-[var(--text-muted)]"
                            )}
                          >
                            {selected ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <Circle className="h-5 w-5" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {paymentError ? (
                  <p role="alert" className="flex items-start gap-2 rounded-lg bg-[var(--danger-100)] p-3 text-sm text-[var(--danger-700)]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    {paymentError}
                  </p>
                ) : null}

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                  <Button
                    variant="secondary"
                    disabled={initializingPayment}
                    onClick={() => setStep(1)}
                  >
                    {t("checkout.backToReview")}
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    disabled={
                      methodsLoading ||
                      methodsError ||
                      methods.length === 0 ||
                      !selectedMethod ||
                      initializingPayment
                    }
                    onClick={handleContinueToPayment}
                    className="sm:min-w-64"
                  >
                    {initializingPayment ? (
                      <LoaderCircle className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : null}
                    {initializingPayment
                      ? t("checkout.initializingPayment")
                      : t("checkout.continueToPayment")}
                  </Button>
                </div>
              </div>
            )}
          </section>

          <aside className="space-y-4 lg:sticky lg:top-6">
            <div className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-[var(--navy-900)]">
                {t("checkout.paymentSummary")}
              </h2>
              <dl className="mt-4 space-y-4 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">
                    {t("checkout.campaignSummary")}
                  </dt>
                  <dd className="max-w-[62%] text-right font-semibold text-[var(--navy-900)]">
                    {campaign.title[lang]}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">
                    {t("checkout.orderReference")}
                  </dt>
                  <dd className="max-w-[62%] break-all text-right font-medium tabular-nums text-[var(--navy-900)]">
                    {paymentOrder?.order_reference || t("checkout.referenceOnContinue")}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">
                    {t("checkout.quantity")}
                  </dt>
                  <dd className="font-medium tabular-nums text-[var(--navy-900)]">
                    {paymentOrder?.ticket_numbers.length || count}
                  </dd>
                </div>
                {summaryTickets.length > 0 ? (
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">
                      {t("checkout.selectedNumbers")}
                    </dt>
                    <dd className="max-w-[62%] text-right font-medium tabular-nums text-[var(--navy-900)]">
                      {summaryTickets
                        .map((number) => formatTicketNumber(number))
                        .join(", ")}
                    </dd>
                  </div>
                ) : null}
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">
                    {t("checkout.ticketPrice")}
                  </dt>
                  <dd className="font-medium tabular-nums text-[var(--navy-900)]">
                    {formatETB(campaign.ticketPriceEtb)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-[var(--border)] pt-4">
                  <dt className="font-semibold text-[var(--navy-900)]">
                    {t("checkout.totalEtb")}
                  </dt>
                  <dd className="text-xl font-bold tabular-nums text-[var(--navy-900)]">
                    {formatETB(summaryTotal)}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">
                    {t("checkout.selectedPaymentMethod")}
                  </dt>
                  <dd className="text-right font-semibold text-[var(--navy-900)]">
                    {selectedProvider?.name || t("checkout.notSelected")}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex gap-3 rounded-2xl border border-[var(--emerald-600)]/20 bg-[var(--emerald-100)]/60 p-4">
              <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-[var(--emerald-700)]" aria-hidden="true" />
              <p className="text-xs leading-5 text-[var(--text)]">
                {t("checkout.chapaNotice")}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
