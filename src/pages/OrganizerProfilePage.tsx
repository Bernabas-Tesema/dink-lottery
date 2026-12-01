import React, { useMemo } from "react";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Globe,
  Instagram,
  Landmark,
  MapPin,
  Send,
  ShieldCheck,
  Video,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { BrandLogo } from "../components/BrandLogo";
import { CampaignCard } from "../components/CampaignCard";
import { StatusBadge } from "../components/StatusBadge";
import { useAppState } from "../context/AppStateContext";
import { cn, formatDateOnly } from "../lib/utils";
import type { LanguageCode } from "../types/lottery";

interface OrganizerProfilePageProps {
  storeId: string;
}

export const OrganizerProfilePage: React.FC<OrganizerProfilePageProps> = ({
  storeId,
}) => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const { stores, campaigns, serverNowMs, navigate, platformTitle } = useAppState();

  const isPlatform = storeId === "platform";
  const matchedStore = isPlatform
    ? undefined
    : stores.find((s) => s.id === storeId) || stores[0];

  // Unified organizer view model supporting both Dink Lottery (platform) and licensed third-party stores
  const profile = useMemo(() => {
    if (isPlatform || !matchedStore) {
      return {
        id: "platform",
        name: platformTitle,
        ownerName: "Rahel Tesfaye",
        ownerPhoto: "/images/organizer-tigist.webp",
        coverPhoto: "/images/organizer-hero.webp",
        city: { en: "Addis Ababa, Ethiopia", am: "አዲስ አበባ፣ ኢትዮጵያ" },
        licenseNumber: "NLA-PLT-2026-001",
        issuingAuthority: {
          en: "National Lottery Administration (Ethiopia)",
          am: "ብሔራዊ ሎተሪ አስተዳደር (ኢትዮጵያ)",
        },
        licenseExpiryUtc: "2027-12-31T00:00:00Z",
        isRestricted: false,
        bio: {
          en: `${platformTitle.en} operates official platform prize draws with independent prize inspections, dual-signed draw execution, and server-verified Chapa ETB escrow across Ethiopia.`,
          am: `${platformTitle.am} በመላው ኢትዮጵያ በተረጋገጠ የሽልማት ምርመራ፣ በሁለትዮሽ ፈቃድ እና በቻፓ ክፍያ ይፋዊ የመድረክ ዕጣዎችን ያካሂዳል።`,
        },
        socialLinks: {
          tiktok: "https://www.tiktok.com/@dinklottery",
          telegram: "https://t.me/dinklottery",
          instagram: "https://instagram.com/dinklottery",
          website: "https://dinklottery.et",
        },
      };
    }

    return {
      id: matchedStore.id,
      name: matchedStore.name,
      ownerName: matchedStore.ownerName,
      ownerPhoto: matchedStore.ownerPhoto || "/images/organizer-dawit.webp",
      coverPhoto: matchedStore.coverPhoto || "/images/organizer-hero.webp",
      city: matchedStore.city,
      licenseNumber: matchedStore.licenseNumber,
      issuingAuthority: matchedStore.issuingAuthority,
      licenseExpiryUtc: matchedStore.licenseExpiryUtc,
      isRestricted:
        matchedStore.status !== "active" ||
        matchedStore.licenseStatus === "expired" ||
        matchedStore.licenseStatus === "revoked",
      bio:
        matchedStore.bio || {
          en: "Verified Ethiopian prize draw organizer operating under active licensing and Chapa ETB escrow.",
          am: "በንቁ ፈቃድ እና በቻፓ ክፍያ የሚሰራ የተረጋገጠ የኢትዮጵያ የዕጣ አዘጋጅ።",
        },
      socialLinks: matchedStore.socialLinks || {
        tiktok: "https://www.tiktok.com/@dinklottery",
      },
    };
  }, [isPlatform, matchedStore, platformTitle]);

  const organizerCampaigns = useMemo(() => {
    if (profile.id === "platform") {
      return campaigns.filter(
        (c) =>
          c.ownership === "platform" &&
          (c.status === "active" || c.status === "closed" || c.status === "completed")
      );
    }
    return campaigns.filter(
      (c) =>
        c.storeId === profile.id &&
        (c.status === "active" || c.status === "closed" || c.status === "completed")
    );
  }, [campaigns, profile.id]);

  // Combine organizer's campaign TikTok links for the announcements strip
  const tiktokAnnouncements = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      imageUrl: string;
      tiktokUrl: string;
      campaignId?: string;
    }> = [];
    const seenUrls = new Set<string>();

    organizerCampaigns.forEach((c) => {
      if (c.tiktokUrl && /^https?:\/\//i.test(c.tiktokUrl)) {
        const key = `${c.id}-${c.tiktokUrl}`;
        if (!seenUrls.has(key)) {
          seenUrls.add(key);
          items.push({
            id: key,
            title: c.title[lang],
            imageUrl: c.customImageUrl || `${c.imageBase}-480.webp`,
            tiktokUrl: c.tiktokUrl,
            campaignId: c.id,
          });
        }
      }
    });

    return items;
  }, [organizerCampaigns, lang]);

  const verifiedSwitcher = useMemo(
    () => [
      { id: "platform", label: platformTitle },
      ...stores
        .filter((s) => s.status === "active")
        .map((s) => ({ id: s.id, label: s.name })),
    ],
    [stores, platformTitle]
  );

  return (
    <div className="bg-[var(--bg-subtle)] pb-14">
      {/* Top Bar: Back + Switch Verified Organizers */}
      <div className="border-b border-[var(--border)] bg-white">
        <div className="container-marketplace flex flex-wrap items-center justify-between gap-3 py-3">
          <button
            type="button"
            onClick={() => navigate({ name: "home" })}
            className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[var(--navy-900)] hover:underline cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t("organizerProfile.backToMarketplace")}</span>
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-[var(--text-muted)]">
              {t("organizerProfile.verifiedOrganizersNav")}:
            </span>
            {verifiedSwitcher.map((org) => (
              <button
                key={org.id}
                type="button"
                onClick={() => navigate({ name: "organizer", storeId: org.id })}
                aria-pressed={profile.id === org.id}
                className={cn(
                  "min-h-[34px] rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer",
                  profile.id === org.id
                    ? "bg-[var(--navy-900)] text-white"
                    : "border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--navy-900)] hover:bg-white"
                )}
              >
                {org.label[lang]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Editorial Cover Banner */}
      <section className="relative h-56 w-full overflow-hidden bg-[var(--navy-950)] sm:h-72">
        <img
          src={profile.coverPhoto}
          alt={profile.name[lang]}
          className="h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[var(--navy-950)]/90 via-[var(--navy-900)]/45 to-transparent"
          aria-hidden="true"
        />
        <div
          className="absolute bottom-0 left-0 right-0 h-1 bg-[var(--gold-500)]"
          aria-hidden="true"
        />
      </section>

      <div className="container-marketplace space-y-10">
        {/* Overlapping Organizer Portrait + Verified Identity + Social Channels Card */}
        <section className="-mt-20 relative z-10 rounded-[16px] border border-[var(--border)] bg-white p-6 shadow-md sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              {/* Portrait Image of the Organizer */}
              <div className="relative shrink-0 self-start">
                <img
                  src={profile.ownerPhoto}
                  alt={profile.ownerName}
                  className="h-28 w-28 rounded-[16px] object-cover ring-4 ring-white shadow-md sm:h-32 sm:w-32"
                />
                <span
                  className="absolute -bottom-2 -right-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--emerald-600)] text-white ring-2 ring-white shadow-sm"
                  title={t("organizerProfile.licenseBadge")}
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <div className="space-y-3 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    status={profile.isRestricted ? "expired" : "licenseVerified"}
                    label={
                      profile.isRestricted
                        ? t("status.expired")
                        : t("organizerProfile.licenseBadge")
                    }
                  />
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
                    <MapPin className="h-3.5 w-3.5 text-[var(--navy-700)]" aria-hidden="true" />
                    <span>{profile.city[lang]}</span>
                  </span>
                </div>

                <div>
                  <div className="flex items-center gap-2.5">
                    <BrandLogo size="sm" tone="navy" />
                    <h1 className="text-2xl font-bold text-[var(--navy-900)] sm:text-[32px]">
                      {profile.name[lang]}
                    </h1>
                  </div>
                  <p className="mt-1 text-sm font-medium text-[var(--navy-700)]">
                    {t("organizerProfile.representativeLabel")}:{" "}
                    <span className="font-semibold text-[var(--navy-900)]">
                      {profile.ownerName}
                    </span>
                  </p>
                </div>

                <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                  {profile.bio[lang]}
                </p>

                {/* Social Media & TikTok Links */}
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-semibold text-[var(--navy-900)]">
                    {t("organizerProfile.socialHeading")}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {profile.socialLinks.tiktok ? (
                      <a
                        href={profile.socialLinks.tiktok}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] bg-[var(--navy-900)] px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[var(--navy-700)]"
                      >
                        <Video className="h-4 w-4 text-[var(--gold-500)]" aria-hidden="true" />
                        <span>{t("organizerProfile.tiktokChannel")}</span>
                        <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                      </a>
                    ) : null}
                    {profile.socialLinks.telegram ? (
                      <a
                        href={profile.socialLinks.telegram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--navy-900)] transition-colors hover:bg-white"
                      >
                        <Send className="h-3.5 w-3.5 text-[var(--info-600)]" aria-hidden="true" />
                        <span>{t("organizerProfile.telegramChannel")}</span>
                      </a>
                    ) : null}
                    {profile.socialLinks.instagram ? (
                      <a
                        href={profile.socialLinks.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--navy-900)] transition-colors hover:bg-white"
                      >
                        <Instagram className="h-3.5 w-3.5 text-[var(--navy-700)]" aria-hidden="true" />
                        <span>{t("organizerProfile.instagramChannel")}</span>
                      </a>
                    ) : null}
                    {profile.socialLinks.website ? (
                      <a
                        href={profile.socialLinks.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--navy-900)] transition-colors hover:bg-white"
                      >
                        <Globe className="h-3.5 w-3.5 text-[var(--navy-700)]" aria-hidden="true" />
                        <span>{t("organizerProfile.websiteLink")}</span>
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            {/* Verified Permit Details Box */}
            <dl className="w-full shrink-0 space-y-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-xs lg:w-72">
              <div className="flex items-start gap-2.5">
                <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-[var(--navy-900)]" aria-hidden="true" />
                <div>
                  <dt className="text-[var(--text-muted)]">
                    {t("organizerProfile.authorityLabel")}
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--navy-900)]">
                    {profile.issuingAuthority[lang]}
                  </dd>
                </div>
              </div>
              <div className="border-t border-[var(--border)] pt-2.5">
                <dt className="text-[var(--text-muted)]">
                  {t("organizerProfile.permitLabel")}
                </dt>
                <dd className="mt-0.5 font-bold text-[var(--navy-900)] tabular-nums">
                  {profile.licenseNumber}
                </dd>
              </div>
              <div className="flex items-center gap-2 border-t border-[var(--border)] pt-2.5">
                <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                <div>
                  <dt className="text-[var(--text-muted)]">
                    {t("organizerProfile.validUntilLabel")}
                  </dt>
                  <dd className="font-semibold text-[var(--navy-900)] tabular-nums">
                    {formatDateOnly(profile.licenseExpiryUtc, lang)}
                  </dd>
                </div>
              </div>
            </dl>
          </div>
        </section>

        {/* TikTok Draw Announcements Showcase */}
        {tiktokAnnouncements.length > 0 ? (
          <section aria-labelledby="tiktok-heading" className="space-y-4">
            <div className="space-y-1">
              <h2
                id="tiktok-heading"
                className="text-xl font-bold text-[var(--navy-900)] sm:text-2xl"
              >
                {t("organizerProfile.announcementsHeading")}
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                {t("organizerProfile.announcementsSubtitle")}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {tiktokAnnouncements.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-4 rounded-[12px] border border-[var(--border)] bg-white p-3.5 shadow-sm"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-16 w-24 shrink-0 rounded-[8px] object-cover border border-[var(--border)]"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <h3 className="truncate text-sm font-semibold text-[var(--navy-900)]">
                      {item.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={item.tiktokUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--navy-900)] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[var(--navy-700)]"
                      >
                        <Video className="h-3.5 w-3.5 text-[var(--gold-500)]" aria-hidden="true" />
                        <span>{t("organizerProfile.watchOnTiktok")}</span>
                        <ExternalLink className="h-3 w-3 opacity-80" aria-hidden="true" />
                      </a>
                      {item.campaignId ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigate({
                              name: "campaign",
                              campaignId: item.campaignId!,
                            })
                          }
                          className="text-xs font-semibold text-[var(--navy-700)] hover:underline cursor-pointer"
                        >
                          {t("card.viewDetails")}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Active Prize Draws Hosted by This Organizer */}
        <section aria-labelledby="org-draws-heading" className="space-y-4">
          <h2
            id="org-draws-heading"
            className="text-xl font-bold text-[var(--navy-900)] sm:text-2xl"
          >
            {t("organizerProfile.activeDrawsHeading")}
          </h2>

          {organizerCampaigns.length === 0 ? (
            <div className="rounded-[12px] border border-[var(--border)] bg-white p-8 text-center text-sm text-[var(--text-muted)]">
              {t("organizerProfile.noActiveDraws")}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {organizerCampaigns.map((cmp) => (
                <CampaignCard
                  key={cmp.id}
                  campaign={cmp}
                  serverNowMs={serverNowMs}
                  onSelect={(id) => navigate({ name: "campaign", campaignId: id })}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
