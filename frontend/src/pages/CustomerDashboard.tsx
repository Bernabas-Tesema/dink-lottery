import React, { useMemo, useState } from "react";
import { Check, Copy, Link2, QrCode, Share2, Ticket } from "lucide-react";
import { useTranslation } from "react-i18next";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/Dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/Tabs";
import { useAppState } from "../context/AppStateContext";
import { buildReferralUrl, getUserReferralCode } from "../lib/referral";
import { formatDateTime, formatETB, formatPhoneDisplay, formatTicketNumber } from "../lib/utils";
import type { CustomerOrder, CustomerTicket, LanguageCode } from "../types/lottery";

export const CustomerDashboard: React.FC = () => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const { tickets, orders, notifications, session, navigate } = useAppState();
  const [selectedTicket, setSelectedTicket] = useState<CustomerTicket | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const referralCode = useMemo(
    () => getUserReferralCode(session.phoneE164, session.fullName),
    [session.phoneE164, session.fullName]
  );
  const referralUrl = useMemo(() => buildReferralUrl(referralCode), [referralCode]);

  const handleCopyReferral = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiedRef(true);
      toast.success(t("referral.copied"));
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      toast.error(referralUrl);
    }
  };

  const handleShareReferral = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: t("brand.name"),
          text: t("referral.subtitle"),
          url: referralUrl,
        });
        return;
      } catch {
        // user cancelled or share unavailable; fall back to copy
      }
    }
    await handleCopyReferral();
  };

  const groupedTickets = useMemo(() => {
    const map = new Map<
      string,
      {
        campaignId: string;
        campaignTitle: string;
        organizerName: string;
        items: CustomerTicket[];
      }
    >();

    for (const tkt of tickets) {
      const existing = map.get(tkt.campaignId);
      if (existing) {
        existing.items.push(tkt);
      } else {
        map.set(tkt.campaignId, {
          campaignId: tkt.campaignId,
          campaignTitle: tkt.campaignTitle[lang],
          organizerName: tkt.organizerName[lang],
          items: [tkt],
        });
      }
    }
    return Array.from(map.values());
  }, [tickets, lang]);

  const pendingOrdersCount = orders.filter((o) => o.status === "pending").length;

  const orderColumns: DataTableColumn<CustomerOrder>[] = [
    {
      key: "ref",
      header: t("customerDashboard.colOrderRef"),
      render: (row) => (
        <div className="space-y-0.5 tabular-nums">
          <div className="font-semibold text-[var(--navy-900)]">
            {row.orderReference}
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            {row.chapaReference}
          </div>
        </div>
      ),
    },
    {
      key: "campaign",
      header: t("customerDashboard.colCampaign"),
      render: (row) => (
        <span className="font-medium text-[var(--text)]">
          {row.campaignTitle[lang]}
        </span>
      ),
    },
    {
      key: "qty",
      header: t("customerDashboard.colQty"),
      align: "right",
      render: (row) => <span className="tabular-nums">{row.ticketCount}</span>,
    },
    {
      key: "amount",
      header: t("customerDashboard.colAmount"),
      align: "right",
      render: (row) => (
        <span className="font-semibold text-[var(--navy-900)] tabular-nums">
          {formatETB(row.totalEtb)}
        </span>
      ),
    },
    {
      key: "status",
      header: t("customerDashboard.colStatus"),
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "date",
      header: t("customerDashboard.colDate"),
      render: (row) => (
        <span className="text-xs text-[var(--text-muted)] tabular-nums">
          {formatDateTime(row.createdAtUtc, lang)}
        </span>
      ),
    },
  ];

  return (
    <div className="bg-[var(--bg-subtle)] py-8 sm:py-10 min-h-[calc(100vh-64px)]">
      <div className="container-marketplace space-y-6">
        {/* Heading */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-[var(--navy-900)] sm:text-[30px]">
              {t("customerDashboard.title")}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              {t("customerDashboard.subtitle")}
            </p>
          </div>
          <StatusBadge
            status="verifiedPhone"
            label={`${t("status.verifiedPhone")} · ${formatPhoneDisplay(
              session.phoneE164 || "+251911245810"
            )}`}
          />
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {t("customerDashboard.summaryConfirmed")}
            </div>
            <div className="mt-1 text-2xl font-bold text-[var(--navy-900)] tabular-nums">
              {tickets.length}
            </div>
          </div>
          <div className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {t("customerDashboard.summaryCampaigns")}
            </div>
            <div className="mt-1 text-2xl font-bold text-[var(--navy-900)] tabular-nums">
              {groupedTickets.length}
            </div>
          </div>
          <div className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {t("customerDashboard.summaryPending")}
            </div>
            <div className="mt-1 text-2xl font-bold text-[var(--navy-900)] tabular-nums">
              {pendingOrdersCount}
            </div>
          </div>
        </div>

        {/* Personal Referral Link Card */}
        <section
          aria-labelledby="referral-heading"
          className="rounded-[12px] border border-[var(--border)] bg-white p-5 shadow-sm"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link2 className="h-4 w-4 text-[var(--gold-600)]" aria-hidden="true" />
                <h2 id="referral-heading" className="text-base font-bold text-[var(--navy-900)]">
                  {t("referral.title")}
                </h2>
                <span className="inline-flex items-center rounded-full bg-[var(--gold-100)] px-2.5 py-0.5 text-xs font-bold text-[var(--gold-700)] tabular-nums">
                  {t("referral.codeLabel")}: {referralCode}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] sm:text-sm">
                {t("referral.subtitle")}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                readOnly
                value={referralUrl}
                aria-label={t("referral.linkLabel")}
                onFocus={(e) => e.currentTarget.select()}
                className="min-h-[42px] w-full sm:w-72 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-medium text-[var(--navy-900)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
              />
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="primary" size="sm" onClick={handleCopyReferral}>
                  {copiedRef ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>{t("referral.copied")}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>{t("referral.copyLink")}</span>
                    </>
                  )}
                </Button>
                <Button variant="secondary" size="sm" onClick={handleShareReferral}>
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t("referral.shareLink")}</span>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Tabs: My tickets / Orders / Notifications */}
        <Tabs defaultValue="tickets">
          <TabsList aria-label={t("customerDashboard.title")}>
            <TabsTrigger value="tickets">
              {t("customerDashboard.tabTickets")}
            </TabsTrigger>
            <TabsTrigger value="orders">
              {t("customerDashboard.tabOrders")}
            </TabsTrigger>
            <TabsTrigger value="notifications">
              {t("customerDashboard.tabNotifications")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tickets" className="space-y-4">
            {groupedTickets.length === 0 ? (
              <div className="rounded-[12px] border border-[var(--border)] bg-white p-10 text-center space-y-3">
                <h2 className="text-lg font-semibold text-[var(--navy-900)]">
                  {t("customerDashboard.noTicketsTitle")}
                </h2>
                <p className="text-sm text-[var(--text-muted)]">
                  {t("customerDashboard.noTicketsBody")}
                </p>
                <Button variant="primary" onClick={() => navigate({ name: "home" })}>
                  {t("customerDashboard.browseMarketplace")}
                </Button>
              </div>
            ) : (
              groupedTickets.map((group) => (
                <section
                  key={group.campaignId}
                  className="rounded-[12px] border border-[var(--border)] bg-white p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-lg font-semibold text-[var(--navy-900)]">
                        {group.campaignTitle}
                      </h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        {group.organizerName} · {t("customerDashboard.tapForQr")}
                      </p>
                    </div>
                    <StatusBadge status="paid" />
                  </div>

                  {/* Interactive ticket chips opening QR dialog on tap */}
                  <div className="flex flex-wrap gap-2.5">
                    {group.items.map((tkt) => (
                      <button
                        key={tkt.id}
                        type="button"
                        onClick={() => setSelectedTicket(tkt)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm font-semibold text-[var(--navy-900)] tabular-nums transition-colors hover:border-[var(--navy-900)] hover:bg-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]"
                      >
                        <Ticket className="h-4 w-4 text-[var(--emerald-600)]" aria-hidden="true" />
                        <span>{formatTicketNumber(tkt.ticketNumber)}</span>
                        {tkt.ticketCode !== formatTicketNumber(tkt.ticketNumber) ? (
                          <span className="text-xs font-normal text-[var(--text-muted)]">
                            {tkt.ticketCode}
                          </span>
                        ) : null}
                        <QrCode className="h-4 w-4 text-[var(--navy-700)]" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </section>
              ))
            )}
          </TabsContent>

          <TabsContent value="orders">
            <DataTable
              columns={orderColumns}
              rows={orders}
              rowKey={(r) => r.id}
              caption={t("customerDashboard.tabOrders")}
            />
          </TabsContent>

          <TabsContent value="notifications" className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[var(--navy-900)]">
                    {n.title[lang]}
                  </h2>
                  <span className="text-xs text-[var(--text-muted)] tabular-nums">
                    {formatDateTime(n.createdAtUtc, lang)}
                  </span>
                </div>
                <p className="text-sm text-[var(--text)] leading-relaxed">
                  {n.body[lang]}
                </p>
              </div>
            ))}
          </TabsContent>
        </Tabs>
      </div>

      {/* Focus-trapped Ticket QR Modal */}
      <Dialog
        open={Boolean(selectedTicket)}
        onOpenChange={(open) => {
          if (!open) setSelectedTicket(null);
        }}
      >
        <DialogContent closeLabel={t("customerDashboard.closeModal")}>
          {selectedTicket ? (
            <div className="space-y-5">
              <DialogHeader>
                <DialogTitle>{t("customerDashboard.qrModalTitle")}</DialogTitle>
                <DialogDescription>
                  {selectedTicket.campaignTitle[lang]}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--bg-subtle)] p-6 space-y-3">
                <div className="rounded-[8px] bg-white p-3 shadow-sm">
                  <QRCodeSVG value={selectedTicket.qrPayload} size={160} />
                </div>
                <StatusBadge status="paid" />
              </div>

              <dl className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">
                    {t("customerDashboard.ticketNumberLabel")}
                  </dt>
                  <dd className="font-bold text-[var(--navy-900)] tabular-nums">
                    {formatTicketNumber(selectedTicket.ticketNumber)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">
                    {t("customerDashboard.ticketCodeLabel")}
                  </dt>
                  <dd className="font-semibold text-[var(--navy-900)] tabular-nums">
                    {selectedTicket.ticketCode}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">
                    {t("customerDashboard.orderRefLabel")}
                  </dt>
                  <dd className="tabular-nums">{selectedTicket.orderReference}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">
                    {t("customerDashboard.chapaRefLabel")}
                  </dt>
                  <dd className="tabular-nums">{selectedTicket.chapaReference}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">
                    {t("customerDashboard.purchasedLabel")}
                  </dt>
                  <dd className="tabular-nums">
                    {formatDateTime(selectedTicket.purchasedAtUtc, lang)}
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-[var(--text-muted)]">
                {t("customerDashboard.qrModalNote")}
              </p>

              <Button
                variant="primary"
                onClick={() => setSelectedTicket(null)}
                className="w-full"
              >
                {t("customerDashboard.closeModal")}
              </Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
};
