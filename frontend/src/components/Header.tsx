import React, { useState } from "react";
import { Menu, User, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppState } from "../context/AppStateContext";
import { cn, formatPhoneDisplay } from "../lib/utils";
import { BrandLogo } from "./BrandLogo";
import { LanguageSelector } from "./LanguageSelector";
import { Button } from "./ui/Button";

export const Header: React.FC = () => {
  const { t } = useTranslation();
  const { route, navigate, session, logout, organizersFeatureEnabled } = useAppState();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    {
      label: t("nav.marketplace"),
      active: route.name === "home" || route.name === "campaign",
      onClick: () => {
        navigate({ name: "home" });
        setMobileOpen(false);
      },
    },
    ...(organizersFeatureEnabled
      ? [
          {
            label: t("organizerProfile.verifiedOrganizersNav"),
            active: route.name === "organizer",
            onClick: () => {
              navigate({ name: "organizer", storeId: "store-abyssinia" });
              setMobileOpen(false);
            },
          },
        ]
      : []),
    {
      label: t("nav.results"),
      active: route.name === "results",
      onClick: () => {
        navigate({ name: "results" });
        setMobileOpen(false);
      },
    },
    ...(organizersFeatureEnabled
      ? [
          {
            label: t("nav.becomeOrganizer"),
            active: route.name === "become-organizer",
            onClick: () => {
              navigate({ name: "become-organizer" });
              setMobileOpen(false);
            },
          },
        ]
      : []),
  ];

  const goToDashboard = () => {
    setMobileOpen(false);
    if (session.role === "admin") {
      navigate({ name: "admin-dashboard" });
    } else if (session.role === "store_owner") {
      navigate({ name: "store-dashboard" });
    } else {
      navigate({ name: "customer-dashboard" });
    }
  };

  const dashboardLabel =
    session.role === "admin"
      ? t("nav.adminDashboard")
      : session.role === "store_owner"
        ? t("nav.storeDashboard")
        : t("nav.customerDashboard");

  const isLanding = route.name === "home";

  return (
    <header
      className={cn(
        "sticky top-0 z-40 text-white transition-colors duration-300",
        isLanding
          ? "border-b border-white/10 bg-[#090614]/75 backdrop-blur-xl supports-[backdrop-filter]:bg-[#090614]/65"
          : "border-b border-white/10 bg-[var(--navy-900)]"
      )}
    >
      <div className="container-marketplace flex h-[70px] items-center justify-between gap-4">
        {/* Left: Logo + Nav links */}
        <div className="flex items-center gap-8 min-w-0">
          <button
            type="button"
            onClick={() => {
              navigate({ name: "home" });
              setMobileOpen(false);
            }}
            className="group inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 rounded-[8px] py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)] cursor-pointer"
          >
            {isLanding ? (
              <span
                className="grid h-10 w-10 place-items-center rounded-[13px] bg-gradient-to-br from-[#ff4d9d] to-[#ffb627] text-lg font-extrabold text-white shadow-[0_10px_28px_rgba(255,77,157,0.4)] -rotate-6 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-105"
                aria-hidden="true"
              >
                K
              </span>
            ) : (
              <BrandLogo size="md" tone="gold" />
            )}
            <span className="text-lg font-extrabold tracking-tight text-white">
              {t("brand.name")}
            </span>
          </button>

          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-6"
          >
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={cn(
                  "min-h-[44px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors duration-150 border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
                  item.active
                    ? "border-[var(--gold-500)] text-white"
                    : "border-transparent text-white/80 hover:text-white"
                )}
              >
                {item.label}
              </button>
            ))}
            {session.isAuthenticated ? (
              <button
                type="button"
                onClick={goToDashboard}
                className={cn(
                  "min-h-[44px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors duration-150 border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
                  route.name.endsWith("dashboard")
                    ? "border-[var(--gold-500)] text-white"
                    : "border-transparent text-white/80 hover:text-white"
                )}
              >
                {dashboardLabel}
              </button>
            ) : null}
          </nav>
        </div>

        {/* Right (Desktop): Language Selector + Login / Sign up */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <LanguageSelector tone="dark" />
          {session.isAuthenticated ? (
            <div className="flex items-center gap-2">
              <Button
                variant="ghost-dark"
                onClick={goToDashboard}
                className="text-white"
              >
                <User className="h-4 w-4 text-[var(--gold-500)]" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{dashboardLabel}</span>
              </Button>
              <Button variant="secondary" onClick={logout} className="border-white/25 bg-transparent text-white hover:bg-white/10">
                {t("nav.logout")}
              </Button>
            </div>
          ) : (
            <>
              <Button
                variant="ghost-dark"
                onClick={() => navigate({ name: "auth", initialMode: "login" })}
              >
                {t("nav.login")}
              </Button>
              <Button
                variant="accent"
                onClick={() => navigate({ name: "auth", initialMode: "signup" })}
              >
                {t("nav.signup")}
              </Button>
            </>
          )}
        </div>

        {/* Right (Mobile): compact Login CTA + Hamburger */}
        <div className="flex md:hidden items-center gap-2 shrink-0">
          {!session.isAuthenticated ? (
            <Button
              variant="accent"
              size="sm"
              onClick={() => {
                setMobileOpen(false);
                navigate({ name: "auth", initialMode: "login" });
              }}
              className="px-3 text-xs"
            >
              {t("nav.login")}
            </Button>
          ) : (
            <Button
              variant="accent"
              size="sm"
              onClick={goToDashboard}
              className="px-3 text-xs"
            >
              {t("nav.dashboard")}
            </Button>
          )}
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t("nav.closeMenu") : t("nav.menu")}
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border border-white/20 text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)] cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-white/10 bg-[var(--navy-950)] px-4 py-4 md:hidden"
        >
          <div className="space-y-2">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={cn(
                  "flex min-h-[44px] w-full items-center rounded-[8px] px-3 text-left text-sm font-medium transition-colors",
                  item.active
                    ? "bg-[var(--navy-700)] text-white"
                    : "text-white/85 hover:bg-white/10"
                )}
              >
                {item.label}
              </button>
            ))}

            {session.isAuthenticated ? (
              <button
                type="button"
                onClick={goToDashboard}
                className="flex min-h-[44px] w-full items-center justify-between rounded-[8px] bg-[var(--navy-700)] px-3 text-left text-sm font-semibold text-white"
              >
                <span>{dashboardLabel}</span>
                <span className="text-xs text-white/75 tabular-nums">
                  {formatPhoneDisplay(session.phoneE164)}
                </span>
              </button>
            ) : null}

            <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
              <span className="text-sm text-white/80">{t("language.label")}</span>
              <LanguageSelector tone="dark" />
            </div>

            {session.isAuthenticated ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setMobileOpen(false);
                  logout();
                }}
                className="w-full border-white/25 bg-transparent text-white hover:bg-white/10"
              >
                {t("nav.logout")}
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Button
                  variant="ghost-dark"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate({ name: "auth", initialMode: "login" });
                  }}
                  className="border border-white/20"
                >
                  {t("nav.login")}
                </Button>
                <Button
                  variant="accent"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate({ name: "auth", initialMode: "signup" });
                  }}
                >
                  {t("nav.signup")}
                </Button>
              </div>
            )}
          </div>
        </nav>
      ) : null}
    </header>
  );
};
