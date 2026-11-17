import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileBadge2,
  Landmark,
  Store,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { BrandLogo } from "../components/BrandLogo";
import { FileUpload } from "../components/FileUpload";
import { Button } from "../components/ui/Button";
import { useAppState } from "../context/AppStateContext";
import { cn, formatETB } from "../lib/utils";
import type { LanguageCode, StoreLicenseDocument } from "../types/lottery";

export const BecomeOrganizerPage: React.FC = () => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const { serverNowMs, submitStoreApplication, navigate, platformTitle } = useAppState();

  const plans = [
    {
      id: "standard",
      name: "Monthly Standard Subscription",
      price: 5000,
      equipmentFeeRate: 6,
      cadence: "/ month",
      recommended: false,
      summary: "Up to 2 concurrent campaigns",
    },
    {
      id: "pro",
      name: "Monthly Pro Subscription",
      price: 7500,
      equipmentFeeRate: 5,
      cadence: "/ month",
      recommended: true,
      summary: "Up to 5 concurrent campaigns",
    },
    {
      id: "enterprise",
      name: "Monthly Enterprise Subscription",
      price: 12000,
      equipmentFeeRate: 4,
      cadence: "/ month",
      recommended: false,
      summary: "Unlimited property & vehicle campaigns",
    },
  ];

  const [selectedPlanId, setSelectedPlanId] = useState("pro");
  const [storeNameEn, setStoreNameEn] = useState("");
  const [storeNameAm, setStoreNameAm] = useState("");
  const [permitNumber, setPermitNumber] = useState("");
  const [authority, setAuthority] = useState(
    "National Lottery Administration (Ethiopia)"
  );
  const [feeAgreed, setFeeAgreed] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const [draftDocs, setDraftDocs] = useState<StoreLicenseDocument[]>([
    {
      id: "draft-1",
      docType: "business_registration",
      fileName: "business_registration_sample.pdf",
      fileSizeKb: 820,
      uploadedAtUtc: "2026-11-15T12:00:00Z",
      status: "uploaded",
    },
    {
      id: "draft-2",
      docType: "lottery_permit",
      fileName: "lottery_permit_sample.pdf",
      fileSizeKb: 1050,
      uploadedAtUtc: "2026-11-15T12:02:00Z",
      expiryDateUtc: "2027-11-15T00:00:00Z",
      status: "uploaded",
    },
  ]);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[1];

  const handleFileSelected = (docId: string | null, file: File) => {
    const newDoc: StoreLicenseDocument = {
      id: docId || `draft-${Date.now()}`,
      docType: "supporting",
      fileName: file.name,
      fileSizeKb: Math.max(12, Math.round(file.size / 1024)),
      uploadedAtUtc: new Date(serverNowMs).toISOString(),
      expiryDateUtc: "2027-11-15T00:00:00Z",
      status: "uploaded",
    };

    if (docId) {
      setDraftDocs((prev) => prev.map((d) => (d.id === docId ? newDoc : d)));
    } else {
      setDraftDocs((prev) => [...prev, newDoc]);
    }
    toast.success(file.name);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feeAgreed) {
      setFormError(t("becomeOrganizer.feeAgreementError"));
      return;
    }
    if (!storeNameEn.trim() || !permitNumber.trim()) {
      setFormError(t("adminDashboard.reasonRequiredError"));
      return;
    }
    setFormError("");
    submitStoreApplication({
      storeNameEn: storeNameEn.trim(),
      storeNameAm: storeNameAm.trim(),
      permitNumber: permitNumber.trim(),
      authorityEn: authority.trim(),
      planName: selectedPlan.name,
      planAmountEtb: selectedPlan.price,
      perEquipmentFeePercent: selectedPlan.equipmentFeeRate,
      agreedToPlatformFees: true,
    });
    setSubmitted(true);
    toast.success(t("becomeOrganizer.applicationSubmitted"));
  };

  return (
    <div className="bg-[var(--bg-subtle)]">
      {/* Top Hero with Showroom Background Image */}
      <section className="relative overflow-hidden bg-[var(--navy-950)] text-white">
        <img
          src="/images/organizer-hero.webp"
          alt={t("becomeOrganizer.title")}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[var(--navy-950)]/90 via-[var(--navy-900)]/70 to-[var(--navy-900)]/35"
          aria-hidden="true"
        />
        <div className="relative container-marketplace py-14 sm:py-20">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2.5">
              <BrandLogo size="md" tone="gold" />
              <span className="text-sm font-semibold text-[var(--gold-100)]">
                {platformTitle[lang]}
              </span>
            </div>
            <h1 className="text-3xl font-bold leading-tight text-white sm:text-[42px]">
              {t("becomeOrganizer.title")}
            </h1>
          </div>
        </div>
        <div className="relative h-1 w-full bg-[var(--gold-500)]" aria-hidden="true" />
      </section>

      <div className="container-marketplace space-y-8 py-10 sm:py-12">
        {/* Monthly Subscription + Per-Equipment Sales Fee Plans */}
        <section aria-labelledby="plans-heading" className="space-y-4">
          <h2 id="plans-heading" className="text-xl font-bold text-[var(--navy-900)] sm:text-2xl">
            {t("becomeOrganizer.plansTitle")}
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {plans.map((p) => {
              const isSelected = selectedPlanId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlanId(p.id)}
                  aria-pressed={isSelected}
                  className={cn(
                    "relative flex flex-col justify-between rounded-[12px] border bg-white p-5 text-left shadow-sm space-y-3 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
                    isSelected
                      ? "border-2 border-[var(--navy-900)] ring-2 ring-[var(--gold-500)]/30 shadow-md"
                      : "border-[var(--border)] hover:border-[var(--navy-500)]"
                  )}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-[var(--navy-900)]">
                        {p.name}
                      </h3>
                      {p.recommended ? (
                        <span className="shrink-0 rounded-full bg-[var(--gold-100)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--gold-700)]">
                          {t("becomeOrganizer.recommendedBadge")}
                        </span>
                      ) : null}
                    </div>

                    <div className="text-2xl font-bold text-[var(--navy-900)] tabular-nums">
                      {formatETB(p.price)}{" "}
                      <span className="text-xs font-normal text-[var(--text-muted)]">
                        {p.cadence}
                      </span>
                    </div>

                    <div className="rounded-[8px] bg-[var(--emerald-100)]/60 px-3 py-1.5 text-xs font-semibold text-[var(--emerald-700)] tabular-nums">
                      {t("becomeOrganizer.perEquipmentLine", {
                        rate: p.equipmentFeeRate,
                      })}
                    </div>

                    <p className="text-xs text-[var(--text-muted)]">
                      {p.summary}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-xs font-semibold">
                    <span
                      className={cn(
                        isSelected ? "text-[var(--navy-900)]" : "text-[var(--text-muted)]"
                      )}
                    >
                      {isSelected ? t("becomeOrganizer.selectedBadge") : t("becomeOrganizer.selectPlanLabel")}
                    </span>
                    <CheckCircle2
                      className={cn(
                        "h-4 w-4",
                        isSelected ? "text-[var(--emerald-600)]" : "text-[var(--border)]"
                      )}
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Store Application + Sticky Summary */}
        <section
          aria-labelledby="apply-heading"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
        >
          <div className="rounded-[12px] border border-[var(--border)] bg-white p-6 shadow-sm space-y-6 lg:col-span-8">
            <h2 id="apply-heading" className="text-xl font-bold text-[var(--navy-900)]">
              {t("becomeOrganizer.applyTitle")}
            </h2>

            {submitted ? (
              <div className="rounded-[8px] border border-[var(--emerald-600)]/30 bg-[var(--emerald-100)]/60 p-5 space-y-3">
                <div className="flex items-center gap-2 font-semibold text-[var(--emerald-700)]">
                  <CheckCircle2 className="h-5 w-5 text-[var(--emerald-600)]" aria-hidden="true" />
                  <span>{t("becomeOrganizer.applicationSubmitted")}</span>
                </div>
                <Button
                  variant="primary"
                  onClick={() => navigate({ name: "admin-dashboard" })}
                >
                  {t("nav.adminDashboard")}
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="store-name-en"
                      className="block text-sm font-medium text-[var(--navy-900)]"
                    >
                      {t("becomeOrganizer.storeNameEn")}
                    </label>
                    <div className="relative">
                      <Store
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <input
                        id="store-name-en"
                        type="text"
                        placeholder="Abyssinia Mobility Store"
                        value={storeNameEn}
                        onChange={(e) => setStoreNameEn(e.target.value)}
                        className="min-h-[44px] w-full rounded-[8px] border border-[var(--border)] pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="store-name-am"
                      className="block text-sm font-medium text-[var(--navy-900)]"
                    >
                      {t("becomeOrganizer.storeNameAm")}
                    </label>
                    <div className="relative">
                      <Store
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <input
                        id="store-name-am"
                        type="text"
                        placeholder="አቢሲኒያ ሞቢሊቲ መደብር"
                        value={storeNameAm}
                        onChange={(e) => setStoreNameAm(e.target.value)}
                        className="min-h-[44px] w-full rounded-[8px] border border-[var(--border)] pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="permit-number"
                      className="block text-sm font-medium text-[var(--navy-900)]"
                    >
                      {t("becomeOrganizer.permitNumber")}
                    </label>
                    <div className="relative">
                      <FileBadge2
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <input
                        id="permit-number"
                        type="text"
                        placeholder="NLA-ET-2026-402"
                        value={permitNumber}
                        onChange={(e) => setPermitNumber(e.target.value)}
                        className="min-h-[44px] w-full rounded-[8px] border border-[var(--border)] pl-10 pr-3 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="issuing-authority"
                      className="block text-sm font-medium text-[var(--navy-900)]"
                    >
                      {t("becomeOrganizer.issuingAuthority")}
                    </label>
                    <div className="relative">
                      <Landmark
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <input
                        id="issuing-authority"
                        type="text"
                        value={authority}
                        onChange={(e) => setAuthority(e.target.value)}
                        className="min-h-[44px] w-full rounded-[8px] border border-[var(--border)] pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                      />
                    </div>
                  </div>
                </div>

                <FileUpload
                  documents={draftDocs}
                  serverNowMs={serverNowMs}
                  onFileSelected={handleFileSelected}
                />

                {/* Mandatory Fee Agreement (must agree first before submitting) */}
                <div className="rounded-[10px] border border-[var(--navy-900)]/20 bg-[var(--bg-subtle)] p-4 space-y-2">
                  <p className="text-xs font-semibold text-[var(--navy-900)]">
                    {t("becomeOrganizer.feeAgreementTitle")}
                  </p>
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={feeAgreed}
                      onChange={(e) => {
                        setFeeAgreed(e.target.checked);
                        if (e.target.checked) setFormError("");
                      }}
                      className="mt-1 h-5 w-5 shrink-0 rounded border-[var(--border)] accent-[var(--navy-900)]"
                    />
                    <span className="text-sm text-[var(--text)] leading-snug">
                      {t("becomeOrganizer.feeAgreementText")}
                    </span>
                  </label>
                </div>

                {formError ? (
                  <p
                    role="alert"
                    className="flex items-center gap-1.5 text-sm font-medium text-[var(--danger-600)]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{formError}</span>
                  </p>
                ) : null}

                <Button type="submit" variant="primary" size="lg">
                  {t("becomeOrganizer.submitApplication")}
                </Button>
              </form>
            )}
          </div>

          {/* Right Sticky Fee & Onboarding Summary Panel */}
          <aside className="rounded-[12px] border border-[var(--border)] bg-white p-6 shadow-sm space-y-4 lg:sticky lg:top-20 lg:col-span-4">
            <div className="flex items-center gap-2.5 border-b border-[var(--border)] pb-4">
              <BrandLogo size="sm" tone="navy" />
              <div>
                <h3 className="text-base font-bold text-[var(--navy-900)]">
                  {t("becomeOrganizer.summaryHeading")}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {selectedPlan.name}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">
                  {t("becomeOrganizer.summaryMonthly")}
                </span>
                <span className="font-bold text-[var(--navy-900)] tabular-nums">
                  {formatETB(selectedPlan.price)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">
                  {t("becomeOrganizer.summaryEquipmentFee")}
                </span>
                <span className="font-bold text-[var(--emerald-700)] tabular-nums">
                  {selectedPlan.equipmentFeeRate}%
                </span>
              </div>
            </div>

            <ul className="space-y-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--text)]">
              {[
                t("becomeOrganizer.summaryChecklist1"),
                t("becomeOrganizer.summaryChecklist2"),
                t("becomeOrganizer.summaryChecklist3"),
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--emerald-600)]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </aside>
        </section>
      </div>
    </div>
  );
};
