import React, { useMemo } from "react";
import {
  CheckCircle2,
  ChevronDown,
  CreditCard,
  FileCheck2,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { CampaignCard } from "../components/CampaignCard";
import { Button } from "../components/ui/Button";
import { useAppState } from "../context/AppStateContext";
import { cn } from "../lib/utils";
import type { CampaignCategory, LanguageCode } from "../types/lottery";

export const HomePage: React.FC = () => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const {
    campaigns,
    categories: dynamicCategories,
    organizersFeatureEnabled,
    platformTitle,
    searchQuery,
    setSearchQuery,
    categoryFilter,
    setCategoryFilter,
    ownershipFilter,
    setOwnershipFilter,
    resetMarketplaceFilters,
    serverNowMs,
    navigate,
  } = useAppState();

  const publicCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (c.status !== "active" && c.status !== "closed" && c.status !== "completed") {
        return false;
      }
      if (!organizersFeatureEnabled && c.ownership === "store") return false;
      return true;
    });
  }, [campaigns, organizersFeatureEnabled]);

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicCampaigns.filter((c) => {
      if (categoryFilter !== "all" && c.category !== categoryFilter) return false;
      if (organizersFeatureEnabled && ownershipFilter !== "all" && c.ownership !== ownershipFilter) return false;
      if (!q) return true;
      return (
        c.title.en.toLowerCase().includes(q) ||
        c.title.am.toLowerCase().includes(q) ||
        c.organizerName.en.toLowerCase().includes(q) ||
        c.organizerName.am.toLowerCase().includes(q) ||
        c.location.en.toLowerCase().includes(q) ||
        c.location.am.toLowerCase().includes(q)
      );
    });
  }, [publicCampaigns, organizersFeatureEnabled, categoryFilter, ownershipFilter, searchQuery]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    categoryFilter !== "all" ||
    (organizersFeatureEnabled && ownershipFilter !== "all");

  const categories: Array<{ id: CampaignCategory | "all"; label: string }> = [
    { id: "all", label: t("marketplace.categoryAll") },
    ...dynamicCategories.map((c) => ({ id: c.id, label: c.label[lang] })),
  ];

  const resetFilters = () => {
    resetMarketplaceFilters();
  };

  const scrollToCatalogue = () => {
    const el = document.getElementById("campaigns-catalogue");
    el?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div>
      {/* Clean Navy Hero Banner: Lottery Name + Primary Actions */}
      <section className="bg-[var(--navy-900)] text-white">
        <div className="container-marketplace py-7 sm:py-9">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-[32px] font-bold leading-tight text-white sm:text-[40px]">
              {platformTitle[lang]}
            </h1>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button variant="accent" size="lg" onClick={scrollToCatalogue}>
                {t("hero.primaryCta")}
              </Button>
              {organizersFeatureEnabled ? (
                <Button
                  variant="ghost-dark"
                  size="lg"
                  onClick={() => navigate({ name: "become-organizer" })}
                  className="border border-white/25"
                >
                  {t("hero.secondaryCta")}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
        <div className="h-1 w-full bg-[var(--gold-500)]" aria-hidden="true" />
      </section>

      {/* Active Prize Draws Grid */}
      <section
        id="campaigns-catalogue"
        className="bg-white py-12 sm:py-16"
        aria-labelledby="catalogue-heading"
      >
        <div className="container-marketplace space-y-6">
          <div className="space-y-1.5">
            <h2
              id="catalogue-heading"
              className="text-2xl font-bold text-[var(--navy-900)] sm:text-[32px]"
            >
              {t("marketplace.sectionTitle")}
            </h2>
            <p className="max-w-2xl text-sm text-[var(--text-muted)] sm:text-base">
              {t("marketplace.sectionSubtitle").replace(/Dink Lottery|ድንቅ ሎተሪ/g, platformTitle[lang])}
            </p>
          </div>

          {/* Search & filters bar */}
          <div className="grid grid-cols-1 gap-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg-subtle)] p-4 lg:grid-cols-12 lg:items-end">
            <div className={organizersFeatureEnabled ? "lg:col-span-5 space-y-1.5" : "lg:col-span-8 space-y-1.5"}>
              <label
                htmlFor="campaign-search"
                className="block text-sm font-medium text-[var(--navy-900)]"
              >
                {t("marketplace.searchLabel")}
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="campaign-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("marketplace.searchPlaceholder")}
                  aria-label={t("marketplace.searchLabel")}
                  className="min-h-[44px] w-full rounded-[8px] border border-[var(--border)] bg-white pl-9 pr-10 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label={t("marketplace.clearSearch")}
                    className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--navy-900)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>

            {organizersFeatureEnabled ? (
              <div className="lg:col-span-4 flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "all", label: t("marketplace.ownershipAll") },
                    { id: "platform", label: platformTitle[lang] },
                    { id: "store", label: t("marketplace.ownershipStore") },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOwnershipFilter(opt.id)}
                    aria-pressed={ownershipFilter === opt.id}
                    className={cn(
                      "min-h-[44px] rounded-[8px] px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
                      ownershipFilter === opt.id
                        ? "bg-[var(--navy-900)] text-white"
                        : "border border-[var(--border)] bg-white text-[var(--text)] hover:bg-[var(--bg-subtle)]"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : null}

            <div className={organizersFeatureEnabled ? "lg:col-span-3 space-y-1.5" : "lg:col-span-4 space-y-1.5"}>
              <label
                htmlFor="campaign-category"
                className="block text-sm font-medium text-[var(--navy-900)]"
              >
                {t("marketplace.categoryLabel")}
              </label>
              <div className="relative">
                <SlidersHorizontal
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <select
                  id="campaign-category"
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as CampaignCategory | "all")
                  }
                  className="min-h-[44px] w-full appearance-none rounded-[8px] border border-[var(--border)] bg-white pl-9 pr-9 text-sm font-medium text-[var(--navy-900)] focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)] cursor-pointer"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          {hasActiveFilters ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-medium text-[var(--navy-900)]">
                {t("marketplace.resultsCount", { count: filteredCampaigns.length })}
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-[var(--navy-900)] hover:underline cursor-pointer"
              >
                {t("marketplace.resetFilters")}
              </button>
            </div>
          ) : null}

          {filteredCampaigns.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--bg-subtle)] px-6 py-12 text-center">
              <h3 className="text-lg font-semibold text-[var(--navy-900)]">
                {t("marketplace.emptyTitle")}
              </h3>
              <p className="mt-1 max-w-md text-sm text-[var(--text-muted)]">
                {t("marketplace.emptyBody")}
              </p>
              <Button variant="secondary" onClick={resetFilters} className="mt-5">
                {t("marketplace.resetFilters")}
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCampaigns.map((campaign) => (
                <CampaignCard
                  key={campaign.id}
                  campaign={campaign}
                  serverNowMs={serverNowMs}
                  onSelect={(id) =>
                    navigate({ name: "campaign", campaignId: id })
                  }
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How it works — 3-step strip */}
      <section
        className="border-t border-[var(--border)] bg-[var(--bg-subtle)] py-12 sm:py-16"
        aria-labelledby="how-heading"
      >
        <div className="container-marketplace space-y-8">
          <div className="max-w-2xl space-y-1.5">
            <h2
              id="how-heading"
              className="text-2xl font-bold text-[var(--navy-900)] sm:text-[28px]"
            >
              {t("howItWorks.title")}
            </h2>
            <p className="text-sm text-[var(--text-muted)] sm:text-base">
              {t("howItWorks.subtitle")}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                Icon: FileCheck2,
                title: t("howItWorks.step1Title"),
                body: t("howItWorks.step1Body"),
              },
              {
                Icon: Smartphone,
                title: t("howItWorks.step2Title"),
                body: t("howItWorks.step2Body"),
              },
              {
                Icon: CreditCard,
                title: t("howItWorks.step3Title"),
                body: t("howItWorks.step3Body"),
              },
            ].map((step) => (
              <div
                key={step.title}
                className="rounded-[12px] border border-[var(--border)] bg-white p-6 shadow-sm space-y-3"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] bg-[var(--navy-900)] text-[var(--gold-500)]">
                  <step.Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-[var(--navy-900)]">
                  {step.title}
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust & compliance section */}
      <section
        className="border-t border-[var(--border)] bg-white py-12 sm:py-16"
        aria-labelledby="trust-heading"
      >
        <div className="container-marketplace space-y-8">
          <div className="max-w-2xl space-y-1.5">
            <h2
              id="trust-heading"
              className="text-2xl font-bold text-[var(--navy-900)] sm:text-[28px]"
            >
              {t("trust.title")}
            </h2>
            <p className="text-sm text-[var(--text-muted)] sm:text-base">
              {t("trust.subtitle")}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                Icon: ShieldCheck,
                title: t("trust.pillar1Title"),
                body: t("trust.pillar1Body"),
              },
              {
                Icon: CheckCircle2,
                title: t("trust.pillar2Title"),
                body: t("trust.pillar2Body"),
              },
              {
                Icon: FileCheck2,
                title: t("trust.pillar3Title"),
                body: t("trust.pillar3Body"),
              },
            ].map((pillar) => (
              <div
                key={pillar.title}
                className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-subtle)] p-6 space-y-2.5"
              >
                <pillar.Icon
                  className="h-6 w-6 text-[var(--emerald-600)]"
                  aria-hidden="true"
                />
                <h3 className="text-base font-semibold text-[var(--navy-900)]">
                  {pillar.title}
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  {pillar.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
