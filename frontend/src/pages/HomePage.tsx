import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Dices,
  FileCheck2,
  Moon,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Ticket,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { CampaignCard } from "../components/CampaignCard";
import { useAppState } from "../context/AppStateContext";
import { cn, formatETB } from "../lib/utils";
import type { CampaignCategory, LanguageCode } from "../types/lottery";

const GLOBE_COLORS = [
  "#8b5cf6",
  "#ff4d9d",
  "#ffb627",
  "#27d9f0",
  "#4ade80",
  "#f472b6",
  "#60a5fa",
  "#fb923c",
];

interface GlobeBall {
  id: number;
  num: number;
  color: string;
  left: string;
  top: string;
  x1: string;
  y1: string;
  x2: string;
  y2: string;
  x3: string;
  y3: string;
  duration: string;
}

function createGlobeBalls(): GlobeBall[] {
  const randOffset = () => `${Math.round((Math.random() - 0.5) * 210)}px`;
  return Array.from({ length: 14 }, (_, i) => ({
    id: i,
    num: 1 + Math.floor(Math.random() * 49),
    color: GLOBE_COLORS[i % GLOBE_COLORS.length],
    left: `${18 + Math.random() * 58}%`,
    top: `${18 + Math.random() * 58}%`,
    x1: randOffset(),
    y1: randOffset(),
    x2: randOffset(),
    y2: randOffset(),
    x3: randOffset(),
    y3: randOffset(),
    duration: `${4 + Math.random() * 4}s`,
  }));
}

export const HomePage: React.FC = () => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const {
    campaigns,
    categories: dynamicCategories,
    organizersFeatureEnabled,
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

  const [landingTheme, setLandingTheme] = useState<"dark" | "light">(() => {
    try {
      const saved = localStorage.getItem("koko-theme");
      return saved === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });

  const [scrollProg, setScrollProg] = useState(0);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Lucky number globe interactive state
  const [globeBalls] = useState<GlobeBall[]>(() => createGlobeBalls());
  const [slots, setSlots] = useState<Array<string | number>>(["?", "?", "?", "?", "?"]);
  const [slotStates, setSlotStates] = useState<Array<"idle" | "rolling" | "done">>([
    "idle",
    "idle",
    "idle",
    "idle",
    "idle",
  ]);
  const [spinning, setSpinning] = useState(false);

  const toggleTheme = () => {
    setLandingTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("koko-theme", next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      setScrollProg(max > 0 ? (h.scrollTop / max) * 100 : 0);
    };
    const onMouseMove = (e: MouseEvent) => {
      if (glowRef.current) {
        glowRef.current.style.left = `${e.clientX}px`;
        glowRef.current.style.top = `${e.clientY}px`;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("mousemove", onMouseMove);
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>(".k-rv"));
    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    const pool = Array.from({ length: 49 }, (_, i) => i + 1)
      .sort(() => Math.random() - 0.5)
      .slice(0, 5)
      .sort((a, b) => a - b);

    setSlotStates(["rolling", "rolling", "rolling", "rolling", "rolling"]);
    let settledCount = 0;

    const iv = window.setInterval(() => {
      setSlots((prev) =>
        prev.map((val, idx) =>
          idx < settledCount ? val : 1 + Math.floor(Math.random() * 49)
        )
      );
    }, 60);

    pool.forEach((num, idx) => {
      window.setTimeout(() => {
        settledCount = Math.max(settledCount, idx + 1);
        setSlots((prev) => {
          const next = [...prev];
          next[idx] = num;
          return next;
        });
        setSlotStates((prev) => {
          const next = [...prev];
          next[idx] = "done";
          return next;
        });
        if (idx === 4) {
          window.clearInterval(iv);
          setSpinning(false);
        }
      }, 850 + idx * 380);
    });
  };

  const publicCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (c.status !== "active" && c.status !== "closed") return false;
      if (!organizersFeatureEnabled && c.ownership === "store") return false;
      return true;
    });
  }, [campaigns, organizersFeatureEnabled]);

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicCampaigns.filter((c) => {
      if (categoryFilter !== "all" && c.category !== categoryFilter) return false;
      if (
        organizersFeatureEnabled &&
        ownershipFilter !== "all" &&
        c.ownership !== ownershipFilter
      ) {
        return false;
      }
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
  }, [
    publicCampaigns,
    organizersFeatureEnabled,
    categoryFilter,
    ownershipFilter,
    searchQuery,
  ]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    categoryFilter !== "all" ||
    (organizersFeatureEnabled && ownershipFilter !== "all");

  const categories: Array<{ id: CampaignCategory | "all"; label: string }> = [
    { id: "all", label: t("marketplace.categoryAll") },
    ...dynamicCategories.map((c) => ({ id: c.id, label: c.label[lang] })),
  ];

  const scrollToCatalogue = () => {
    const el = document.getElementById("campaigns-catalogue");
    el?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div
      ref={rootRef}
      data-landing-theme={landingTheme}
      className="koko-landing overflow-x-hidden"
    >
      {/* Scroll progress + cursor ambient glow + atmospheric background */}
      <div className="k-prog" style={{ width: `${scrollProg}%` }} aria-hidden="true" />
      <div ref={glowRef} className="k-glow" aria-hidden="true" />
      <div className="k-bg" aria-hidden="true">
        <div className="k-grid-bg" />
      </div>

      {/* Hero Section */}
      <section className="container-marketplace pt-10 pb-14 lg:pt-16 lg:pb-16">
        <div className="flex justify-end mb-4">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={landingTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--k-line)] bg-[var(--k-panel)] text-[var(--k-text)] transition-transform duration-200 hover:bg-[var(--k-panel2)] hover:rotate-12 cursor-pointer"
          >
            {landingTheme === "dark" ? (
              <Moon className="h-4 w-4 text-[var(--k-amber)]" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4 text-[var(--k-amber)]" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Left: Brand headline, subtitle, CTAs, trust badges */}
          <div>
            <span className="k-rv inline-flex items-center gap-2.5 rounded-full border border-[var(--k-line)] bg-[var(--k-panel)] px-4 py-2 text-xs font-bold text-[var(--k-text)]">
              <span className="k-pulse-dot" aria-hidden="true" />
              <span>{t("brand.tagline")}</span>
            </span>

            <h1 className="k-rv mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              <span className="k-grad">{t("hero.title")}</span>
            </h1>

            <p className="k-rv mt-5 max-w-xl text-base leading-relaxed text-[var(--k-muted)] sm:text-lg">
              {t("marketplace.sectionSubtitle")}
            </p>

            <div className="k-rv mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={scrollToCatalogue}
                className="k-btn-brand inline-flex min-h-[48px] items-center gap-2 rounded-full px-7 py-3 text-sm font-bold cursor-pointer"
              >
                <span>{t("hero.primaryCta")}</span>
                <span aria-hidden="true">→</span>
              </button>

              {organizersFeatureEnabled ? (
                <button
                  type="button"
                  onClick={() => navigate({ name: "become-organizer" })}
                  className="k-btn-ghost inline-flex min-h-[48px] items-center gap-2 rounded-full px-7 py-3 text-sm font-bold cursor-pointer"
                >
                  {t("hero.secondaryCta")}
                </button>
              ) : null}
            </div>

            <div className="k-rv mt-7 flex flex-wrap gap-2.5">
              {[
                t("status.licenseVerified"),
                t("trust.pillar2Title"),
                `${t("language.en")} & ${t("language.am")}`,
              ].map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--k-line)] bg-[var(--k-panel)] px-3.5 py-2 text-xs font-semibold text-[var(--k-muted)]"
                >
                  <span className="font-bold text-[var(--k-ok)]" aria-hidden="true">
                    ✓
                  </span>
                  <span>{badge}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Right: Interactive Lucky Number Globe & Tray */}
          <div className="k-rv relative grid place-items-center">
            <div className={cn("k-globe", spinning && "spin")} aria-hidden="true">
              {globeBalls.map((ball) => (
                <div
                  key={ball.id}
                  className="k-ball"
                  style={
                    {
                      "--c": ball.color,
                      "--x1": ball.x1,
                      "--y1": ball.y1,
                      "--x2": ball.x2,
                      "--y2": ball.y2,
                      "--x3": ball.x3,
                      "--y3": ball.y3,
                      "--d": ball.duration,
                      left: ball.left,
                      top: ball.top,
                    } as React.CSSProperties
                  }
                >
                  {ball.num}
                </div>
              ))}
            </div>

            <div className="relative z-10 -mt-7 w-[min(430px,96%)] rounded-[26px] border border-[var(--k-line)] bg-[var(--k-panel2)] p-5 shadow-[var(--k-shadow)] backdrop-blur-xl">
              <div className="mb-4 flex justify-center gap-2.5">
                {slots.map((val, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "k-slot",
                      slotStates[idx] === "rolling" && "rolling",
                      slotStates[idx] === "done" && "done"
                    )}
                  >
                    {val}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleSpin}
                disabled={spinning}
                className="k-btn-brand flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold cursor-pointer disabled:opacity-80"
              >
                <Dices className="h-4 w-4" aria-hidden="true" />
                <span>
                  {lang === "am" ? "ዕድለኛ ቁጥሮቼን አሽከርክር" : "Spin lucky numbers"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Live Campaigns Ticker */}
      {publicCampaigns.length > 0 ? (
        <div className="k-ticker" aria-label={t("marketplace.sectionTitle")}>
          <div className="k-track">
            {[...publicCampaigns, ...publicCampaigns].map((c, idx) => (
              <span
                key={`${c.id}-${idx}`}
                className="inline-flex items-center gap-2.5 text-sm font-semibold text-[var(--k-muted)]"
              >
                <Ticket className="h-4 w-4 text-[var(--k-pink)]" aria-hidden="true" />
                <b className="text-[var(--k-text)]">{c.title[lang]}</b>
                <em className="not-italic font-bold text-[var(--k-amber)]">
                  {formatETB(c.ticketPriceEtb)}
                </em>
                <span className="opacity-70">· {c.organizerName[lang]}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {/* Active Prize Draws Section */}
      <section
        id="campaigns-catalogue"
        className="py-16 lg:py-24"
        aria-labelledby="catalogue-heading"
      >
        <div className="container-marketplace space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="k-grad inline-block text-xs font-extrabold uppercase tracking-[0.16em]">
                {t("nav.marketplace")}
              </span>
              <h2
                id="catalogue-heading"
                className="text-3xl font-extrabold tracking-tight sm:text-4xl"
              >
                {t("marketplace.sectionTitle")}
              </h2>
              <p className="text-sm text-[var(--k-muted)] sm:text-base">
                {t("marketplace.sectionSubtitle")}
              </p>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="space-y-4 rounded-[22px] border border-[var(--k-line)] bg-[var(--k-panel)] p-4 sm:p-5 backdrop-blur-md">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-xl">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--k-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="campaign-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("marketplace.searchPlaceholder")}
                  aria-label={t("marketplace.searchLabel")}
                  className="min-h-[44px] w-full rounded-full border border-[var(--k-line)] bg-[var(--k-bg2)] pl-10 pr-10 text-sm text-[var(--k-text)] placeholder:text-[var(--k-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--k-pink)]"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label={t("marketplace.clearSearch")}
                    className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--k-muted)] hover:bg-[var(--k-panel2)] hover:text-[var(--k-text)] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {organizersFeatureEnabled ? (
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: "all", label: t("marketplace.ownershipAll") },
                      { id: "platform", label: t("marketplace.ownershipPlatform") },
                      { id: "store", label: t("marketplace.ownershipStore") },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setOwnershipFilter(opt.id)}
                      aria-pressed={ownershipFilter === opt.id}
                      className={cn(
                        "min-h-[40px] rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer",
                        ownershipFilter === opt.id ? "k-chip-on" : "k-chip"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Category chips */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  aria-pressed={categoryFilter === cat.id}
                  className={cn(
                    "min-h-[38px] rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer",
                    categoryFilter === cat.id ? "k-chip-on" : "k-chip"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {hasActiveFilters ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--k-muted)]">
              <span className="font-semibold text-[var(--k-text)]">
                {t("marketplace.resultsCount", { count: filteredCampaigns.length })}
              </span>
              <button
                type="button"
                onClick={resetMarketplaceFilters}
                className="font-bold text-[var(--k-pink)] hover:underline cursor-pointer"
              >
                {t("marketplace.resetFilters")}
              </button>
            </div>
          ) : null}

          {filteredCampaigns.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[24px] border border-[var(--k-line)] bg-[var(--k-panel)] px-6 py-14 text-center">
              <h3 className="text-lg font-bold text-[var(--k-text)]">
                {t("marketplace.emptyTitle")}
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-[var(--k-muted)]">
                {t("marketplace.emptyBody")}
              </p>
              <button
                type="button"
                onClick={resetMarketplaceFilters}
                className="k-btn-ghost mt-5 inline-flex min-h-[42px] items-center rounded-full px-6 py-2 text-sm font-bold cursor-pointer"
              >
                {t("marketplace.resetFilters")}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCampaigns.map((campaign, index) => (
                <CampaignCard
                  key={campaign.id}
                  campaign={campaign}
                  serverNowMs={serverNowMs}
                  variant="landing"
                  animationDelayMs={index * 60}
                  onSelect={(id) =>
                    navigate({ name: "campaign", campaignId: id })
                  }
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How Participation Works */}
      <section className="py-16 lg:py-24" aria-labelledby="how-heading">
        <div className="container-marketplace space-y-12">
          <div className="mx-auto max-w-2xl text-center space-y-2.5">
            <span className="k-grad2 inline-block text-xs font-extrabold uppercase tracking-[0.16em]">
              {t("nav.howItWorks")}
            </span>
            <h2
              id="how-heading"
              className="text-3xl font-extrabold tracking-tight sm:text-4xl"
            >
              {t("howItWorks.title")}
            </h2>
            <p className="text-sm text-[var(--k-muted)] sm:text-base">
              {t("howItWorks.subtitle")}
            </p>
          </div>

          <div className="k-steps-grid grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                num: "1",
                Icon: FileCheck2,
                title: t("howItWorks.step1Title"),
                body: t("howItWorks.step1Body"),
              },
              {
                num: "2",
                Icon: Smartphone,
                title: t("howItWorks.step2Title"),
                body: t("howItWorks.step2Body"),
              },
              {
                num: "3",
                Icon: Ticket,
                title: t("howItWorks.step3Title"),
                body: t("howItWorks.step3Body"),
              },
            ].map((step) => (
              <div
                key={step.num}
                className="k-rv relative rounded-[24px] border border-[var(--k-line)] bg-[var(--k-panel)] p-7 text-center transition-all duration-300 hover:-translate-y-1.5 hover:bg-[var(--k-panel2)]"
              >
                <div className="k-step-num relative z-10 mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full text-xl font-extrabold text-white">
                  {step.num}
                </div>
                <h3 className="text-lg font-bold text-[var(--k-text)]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--k-muted)]">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust & Compliance Section */}
      <section className="py-16 lg:py-24" aria-labelledby="trust-heading">
        <div className="container-marketplace grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
          <div className="k-rv space-y-6">
            <div className="space-y-2.5">
              <span className="k-grad inline-block text-xs font-extrabold uppercase tracking-[0.16em]">
                {t("status.licenseVerified")}
              </span>
              <h2
                id="trust-heading"
                className="text-3xl font-extrabold tracking-tight sm:text-4xl"
              >
                {t("trust.title")}
              </h2>
              <p className="text-sm text-[var(--k-muted)] sm:text-base">
                {t("trust.subtitle")}
              </p>
            </div>

            <div className="grid gap-3.5">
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
                  className="flex gap-4 rounded-[20px] border border-[var(--k-line)] bg-[var(--k-panel)] p-5 transition-all duration-300 hover:translate-x-2 hover:border-[rgba(39,217,240,0.55)]"
                >
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-[15px] bg-[var(--k-panel2)]">
                    <pillar.Icon className="h-5 w-5 text-[var(--k-cyan)]" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[var(--k-text)]">
                      {pillar.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--k-muted)]">
                      {pillar.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Verification Shield Preview */}
          <div className="k-rv k-shield p-7 sm:p-9">
            <div className="relative z-10 space-y-5">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-[var(--k-amber)]">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-2xl font-extrabold tracking-tight text-[var(--k-text)]">
                  {t("trust.pillar1Title")}
                </h3>
                <p className="mt-1.5 text-sm text-[var(--k-muted)]">
                  {t("trust.pillar1Body")}
                </p>
              </div>

              <div className="rounded-[18px] border border-[var(--k-line)] bg-[var(--k-bg2)] px-5 py-2">
                <div className="flex items-center justify-between border-b border-[var(--k-line)] py-3 text-sm">
                  <span className="text-[var(--k-muted)]">{t("campaignDetail.organizerLabel")}</span>
                  <b className="font-bold text-[var(--k-text)]">{t("card.storeBadge")}</b>
                </div>
                <div className="flex items-center justify-between border-b border-[var(--k-line)] py-3 text-sm">
                  <span className="text-[var(--k-muted)]">{t("trust.pillar2Title")}</span>
                  <b className="font-bold text-[var(--k-text)]">ETB · Chapa</b>
                </div>
                <div className="flex items-center justify-between border-b border-[var(--k-line)] py-3 text-sm">
                  <span className="text-[var(--k-muted)]">{t("trust.pillar3Title")}</span>
                  <b className="font-bold text-[var(--k-text)]">{t("status.approved")}</b>
                </div>
                <div className="flex items-center justify-between py-3 text-sm">
                  <span className="text-[var(--k-muted)]">{t("status.licenseVerified")}</span>
                  <span className="font-extrabold text-[var(--k-ok)]">
                    ● {t("status.verified")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
