import React from "react";
import { useTranslation } from "react-i18next";
import { useAppState } from "../context/AppStateContext";
import type { LanguageCode } from "../types/lottery";
import { BrandLogo } from "./BrandLogo";

export const Footer: React.FC = () => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const { navigate, organizersFeatureEnabled, platformTitle } = useAppState();

  return (
    <footer className="border-t border-white/15 bg-[var(--navy-900)] text-white">
      <div className="container-marketplace py-4 space-y-2.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <div className="flex items-center gap-2 shrink-0">
              <BrandLogo size="sm" tone="gold" />
              <span className="text-sm font-bold">{platformTitle[lang]}</span>
            </div>
            <p className="text-xs text-white/80 leading-relaxed">
              {t("footer.about").replace(/Dink Lottery|ድንቅ ሎተሪ/g, platformTitle[lang])}
            </p>
          </div>

          <nav
            aria-label={t("footer.colPlatform")}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/80 shrink-0"
          >
            <button
              type="button"
              onClick={() => navigate({ name: "home" })}
              className="min-h-[32px] hover:text-white hover:underline cursor-pointer"
            >
              {t("nav.marketplace")}
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: "results" })}
              className="min-h-[32px] hover:text-white hover:underline cursor-pointer"
            >
              {t("nav.results")}
            </button>
            {organizersFeatureEnabled ? (
              <button
                type="button"
                onClick={() => navigate({ name: "become-organizer" })}
                className="min-h-[32px] hover:text-white hover:underline cursor-pointer"
              >
                {t("nav.becomeOrganizer")}
              </button>
            ) : null}
            <span className="text-white/50" aria-hidden="true">·</span>
            <span>{t("footer.terms")}</span>
            <span>{t("footer.privacy")}</span>
          </nav>
        </div>

        <div className="flex flex-col gap-1 border-t border-white/15 pt-2 text-[11px] text-white/75 sm:flex-row sm:items-center sm:justify-between">
          <span>
            {t("footer.copyright").replace(/Dink Lottery|ድንቅ ሎተሪ/g, platformTitle[lang])}
          </span>
          <span>{t("footer.contact")}</span>
        </div>
      </div>
    </footer>
  );
};
