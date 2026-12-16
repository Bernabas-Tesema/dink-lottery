import React from "react";
import { useTranslation } from "react-i18next";
import { useAppState } from "../context/AppStateContext";
import { useLandingTheme } from "../lib/useLandingTheme";
import { cn } from "../lib/utils";
import { BrandLogo } from "./BrandLogo";

export const Footer: React.FC = () => {
  const { t } = useTranslation();
  const { navigate, organizersFeatureEnabled, route } = useAppState();
  const { theme } = useLandingTheme();
  const isLanding = route.name === "home" || route.name === "auth";
  const isBright = isLanding && theme === "light";

  return (
    <footer
      className={cn(
        "transition-colors duration-300",
        isLanding
          ? isBright
            ? "border-t border-[#1b1235]/10 bg-[#faf7ff] text-[#1b1235]"
            : "border-t border-white/10 bg-[#090614] text-white"
          : "border-t border-white/15 bg-[var(--navy-900)] text-white"
      )}
    >
      <div className="container-marketplace py-8 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <div className="flex items-center gap-2.5 shrink-0">
              {isLanding ? (
                <span
                  className="grid h-8 w-8 place-items-center rounded-[10px] bg-gradient-to-br from-[#ff4d9d] to-[#ffb627] text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(255,77,157,0.35)] -rotate-6"
                  aria-hidden="true"
                >
                  K
                </span>
              ) : (
                <BrandLogo size="sm" tone="gold" />
              )}
              <span className="text-sm font-bold">{t("brand.name")}</span>
            </div>
            <p
              className={cn(
                "text-xs leading-relaxed",
                isBright ? "text-[#1b1235]/75" : "text-white/75"
              )}
            >
              {t("footer.about")}
            </p>
          </div>

          <nav
            aria-label={t("footer.colPlatform")}
            className={cn(
              "flex flex-wrap items-center gap-x-4 gap-y-1 text-xs shrink-0",
              isBright ? "text-[#1b1235]/75" : "text-white/80"
            )}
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

        <div
          className={cn(
            "flex flex-col gap-1 border-t pt-2 text-[11px] sm:flex-row sm:items-center sm:justify-between",
            isBright
              ? "border-[#1b1235]/10 text-[#1b1235]/70"
              : "border-white/15 text-white/75"
          )}
        >
          <span>{t("footer.copyright")}</span>
          <span>{t("footer.contact")}</span>
        </div>
      </div>
    </footer>
  );
};
