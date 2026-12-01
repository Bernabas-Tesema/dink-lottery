import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
  Sparkles,
  Ticket,
  User,
  UserPlus,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { BrandLogo } from "../components/BrandLogo";
import { PhoneInput } from "../components/PhoneInput";
import { Button } from "../components/ui/Button";
import { useAppState } from "../context/AppStateContext";
import { api, saveAuth } from "../lib/api";
import {
  cn,
  formatPhoneDisplay,
  formatPhoneE164,
  isValidEthiopianPhone,
} from "../lib/utils";
import type { UserRole } from "../types/lottery";

interface AuthPageProps {
  returnTo?: string;
  initialMode?: "login" | "signup";
}

export const AuthPage: React.FC<AuthPageProps> = ({
  returnTo,
  initialMode = "login",
}) => {
  const { t } = useTranslation();
  const { navigate, loginAsRole, pendingCheckout, setPendingCheckout } = useAppState();

  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [step, setStep] = useState<"credentials" | "otp">("credentials");

  const [fullName, setFullName] = useState("");
  const [phoneLocal, setPhoneLocal] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);

  const [errors, setErrors] = useState<{
    phone?: string;
    password?: string;
    confirmPassword?: string;
    terms?: string;
    otp?: string;
    general?: string;
  }>({});

  useEffect(() => {
    setMode(initialMode);
    setStep("credentials");
    setErrors({});
  }, [initialMode]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const id = window.setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [resendSeconds]);

  const completeNavigationAfterAuth = (role: UserRole) => {
    if (pendingCheckout && (role === "customer" || returnTo?.startsWith("checkout:"))) {
      const target = pendingCheckout;
      setPendingCheckout(null);
      navigate({
        name: "checkout",
        campaignId: target.campaignId,
        ticketNumbers: target.ticketNumbers,
        quantity: target.quantity,
      });
      return;
    }

    if (role === "admin") {
      navigate({ name: "admin-dashboard" });
    } else if (role === "store_owner") {
      navigate({ name: "store-dashboard" });
    } else {
      navigate({ name: "customer-dashboard" });
    }
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof errors = {};

    if (!isValidEthiopianPhone(phoneLocal)) {
      nextErrors.phone = t("auth.phoneErrorInvalid");
    }
    if (password.length < 8) {
      nextErrors.password = t("auth.passwordErrorShort");
    }
    if (mode === "signup") {
      if (password !== confirmPassword) {
        nextErrors.confirmPassword = t("auth.passwordMismatch");
      }
      if (!termsAccepted) {
        nextErrors.terms = t("auth.termsRequired");
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    try {
      if (mode === "login") {
        const response = await api.login(formatPhoneE164(phoneLocal), password);
        saveAuth(response);
        loginAsRole(response.user.role, response.user.phone_e164, response.user.full_name || fullName);
        toast.success(t("status.verifiedPhone"));
        completeNavigationAfterAuth(response.user.role);
        return;
      }
      const response = await api.requestOtp(formatPhoneE164(phoneLocal));
      setStep("otp");
      setResendSeconds(60);
      toast.success(t("auth.otpTitle"));
    } catch (error) {
      setErrors({ general: error instanceof Error ? error.message : "Unable to request OTP." });
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await api.verifyOtp(
        formatPhoneE164(phoneLocal),
        otpCode.trim(),
        fullName,
        password
      );
      saveAuth(response);
      loginAsRole(response.user.role, response.user.phone_e164, response.user.full_name || fullName);
      toast.success(t("status.verifiedPhone"));
      completeNavigationAfterAuth(response.user.role);
    } catch (error) {
      setErrors({ otp: error instanceof Error ? error.message : t("auth.otpErrorInvalid") });
    }
  };

  const displayPhone = formatPhoneDisplay(formatPhoneE164(phoneLocal || "911234567"));

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#f3f5f8] px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-[24px] bg-white shadow-[0_24px_80px_-28px_rgba(7,20,38,0.28)] lg:min-h-[min(760px,calc(100vh-104px))] lg:grid-cols-[1fr_0.92fr]">
        <section
          className="relative flex min-h-[250px] flex-col justify-between overflow-hidden bg-[var(--navy-950)] p-6 text-white sm:min-h-[300px] sm:p-9 lg:min-h-[680px] lg:p-12"
          aria-label={t("auth.brandPanelTitle")}
        >
          <img
            src="/images/addis-apartment.webp"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
          <div
            className="absolute inset-0 bg-gradient-to-br from-[rgba(7,20,38,0.96)] via-[rgba(7,20,38,0.74)] to-[rgba(7,20,38,0.52)]"
            aria-hidden="true"
          />
          <div
            className="absolute -right-24 -top-24 h-72 w-72 rounded-full border border-white/10"
            aria-hidden="true"
          />
          <div
            className="absolute -right-12 -top-12 h-48 w-48 rounded-full border border-white/10"
            aria-hidden="true"
          />

          <div className="relative flex items-center gap-3">
            <BrandLogo size="lg" tone="gold" />
            <div>
              <p className="text-lg font-bold tracking-tight text-white">
                {t("brand.name")}
              </p>
              <p className="text-sm text-white/70">{t("brand.tagline")}</p>
            </div>
          </div>

          <div className="relative mt-8 max-w-lg">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-[var(--gold-100)] backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("auth.brandPanelEyebrow")}</span>
            </div>
            <h2 className="max-w-md text-3xl font-bold leading-tight text-white sm:text-4xl lg:text-[2.75rem]">
              {t("auth.brandPanelTitle")}
            </h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-white/75 sm:text-base">
              {t("auth.brandPanelSubtitle")}
            </p>
            <ul className="mt-7 hidden space-y-3 sm:block">
              {[
                t("auth.brandHighlight1"),
                t("auth.brandHighlight2"),
                t("auth.brandHighlight3"),
              ].map((highlight) => (
                <li key={highlight} className="flex items-center gap-3 text-sm text-white/85">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--gold-500)]/15 text-[var(--gold-100)]">
                    <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  {highlight}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mt-6 hidden items-center gap-2 text-xs text-white/60 lg:flex">
            <ShieldCheck className="h-4 w-4 text-[var(--gold-500)]" aria-hidden="true" />
            <span>{t("auth.brandPanelFooter")}</span>
          </div>
        </section>

        <section className="flex flex-col justify-center px-5 py-6 sm:px-10 sm:py-9 lg:px-12 lg:py-10">
        <button
          type="button"
          onClick={() => navigate({ name: "home" })}
          className="mb-4 inline-flex min-h-[44px] items-center gap-2 self-start text-sm font-medium text-[var(--navy-900)] transition-colors hover:text-[var(--gold-700)] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t("campaignDetail.backToMarketplace")}</span>
        </button>

        <div className="overflow-hidden rounded-[20px] border border-[var(--border)] bg-white shadow-[0_12px_36px_-24px_rgba(7,20,38,0.35)]">
          <div className="h-1 w-full bg-gradient-to-r from-[var(--navy-900)] via-[var(--gold-500)] to-[var(--navy-900)]" aria-hidden="true" />

          <div className="space-y-6 p-5 sm:p-8">
            {/* Brand Header inside Card */}
            <div className="flex items-center gap-3">
              <BrandLogo size="md" tone="navy" />
              <div className="min-w-0">
                <div className="text-base font-bold text-[var(--navy-900)]">
                  {t("brand.name")}
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  {t("brand.tagline")}
                </div>
              </div>
            </div>

            {pendingCheckout || returnTo ? (
              <div className="flex items-start gap-2 rounded-[8px] bg-[var(--info-100)] p-3 text-xs font-medium text-[var(--info-700)]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("auth.returnNotice")}</span>
              </div>
            ) : null}

            {/* Elevated Top Login / Sign Up Switcher Buttons */}
            {step === "credentials" ? (
              <div className="grid grid-cols-2 gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg-subtle)] p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrors({});
                  }}
                  aria-pressed={mode === "login"}
                  className={cn(
                    "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] px-3 text-sm font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
                    mode === "login"
                      ? "bg-[var(--navy-900)] text-white shadow-sm"
                      : "text-[var(--text-muted)] hover:bg-white/70 hover:text-[var(--navy-900)]"
                  )}
                >
                  <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("auth.modeLogin")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setErrors({});
                  }}
                  aria-pressed={mode === "signup"}
                  className={cn(
                    "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] px-3 text-sm font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
                    mode === "signup"
                      ? "bg-[var(--navy-900)] text-white shadow-sm"
                      : "text-[var(--text-muted)] hover:bg-white/70 hover:text-[var(--navy-900)]"
                  )}
                >
                  <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("auth.modeSignup")}</span>
                </button>
              </div>
            ) : null}

            <div className="space-y-1">
              <h1 className="text-2xl font-bold text-[var(--navy-900)]">
                {step === "otp"
                  ? t("auth.otpTitle")
                  : mode === "login"
                    ? t("auth.loginTitle")
                    : t("auth.signupTitle")}
              </h1>
              <p className="text-sm text-[var(--text-muted)]">
                {step === "otp"
                  ? t("auth.otpPrompt", { phone: displayPhone })
                  : t("auth.subtitle")}
              </p>
            </div>

            {step === "credentials" ? (
              <form onSubmit={handleCredentialsSubmit} noValidate className="space-y-4">
                {mode === "signup" ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-fullname"
                      className="block text-sm font-medium text-[var(--navy-900)]"
                    >
                      {t("auth.fullNameLabel")}
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={t("auth.fullNamePlaceholder")}
                        className="min-h-[44px] w-full rounded-[8px] border border-[var(--border)] bg-white pl-10 pr-3 text-base text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                      />
                    </div>
                  </div>
                ) : null}

                <PhoneInput
                  id="auth-phone"
                  label={t("auth.phoneLabel")}
                  value={phoneLocal}
                  onChange={setPhoneLocal}
                  error={errors.phone}
                />

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-[var(--navy-900)]"
                  >
                    {t("auth.passwordLabel")}
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("auth.passwordPlaceholder")}
                      aria-invalid={Boolean(errors.password)}
                      className={cn(
                        "min-h-[44px] w-full rounded-[8px] border bg-white pl-10 pr-11 text-base text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]",
                        errors.password
                          ? "border-[var(--danger-600)]"
                          : "border-[var(--border)]"
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword
                          ? t("auth.hidePassword")
                          : t("auth.showPassword")
                      }
                      className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--navy-900)] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {errors.password ? (
                    <p
                      role="alert"
                      className="flex items-start gap-1.5 text-sm font-medium text-[var(--danger-600)]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{errors.password}</span>
                    </p>
                  ) : (
                    <p className="text-sm text-[var(--text-muted)]">
                      {t("auth.passwordHelper")}
                    </p>
                  )}
                </div>

                {mode === "signup" ? (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="auth-confirm-password"
                        className="block text-sm font-medium text-[var(--navy-900)]"
                      >
                        {t("auth.confirmPasswordLabel")}
                      </label>
                      <div className="relative">
                        <ShieldCheck
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-confirm-password"
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder={t("auth.confirmPasswordPlaceholder")}
                          aria-invalid={Boolean(errors.confirmPassword)}
                          className={cn(
                            "min-h-[44px] w-full rounded-[8px] border bg-white pl-10 pr-11 text-base text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]",
                            errors.confirmPassword
                              ? "border-[var(--danger-600)]"
                              : "border-[var(--border)]"
                          )}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          aria-label={
                            showConfirmPassword
                              ? t("auth.hidePassword")
                              : t("auth.showPassword")
                          }
                          className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--navy-900)] cursor-pointer"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      {errors.confirmPassword ? (
                        <p
                          role="alert"
                          className="flex items-start gap-1.5 text-sm font-medium text-[var(--danger-600)]"
                        >
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{errors.confirmPassword}</span>
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(e) => setTermsAccepted(e.target.checked)}
                          className="mt-1 h-5 w-5 shrink-0 rounded border-[var(--border)] accent-[var(--navy-900)]"
                        />
                        <span className="text-sm text-[var(--text)] leading-snug">
                          {t("auth.acceptTerms")}
                        </span>
                      </label>
                      {errors.terms ? (
                        <p
                          role="alert"
                          className="flex items-start gap-1.5 text-sm font-medium text-[var(--danger-600)]"
                        >
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{errors.terms}</span>
                        </p>
                      ) : null}
                    </div>
                  </>
                ) : null}

                <Button
                  type="submit"
                  variant={mode === "signup" ? "accent" : "primary"}
                  size="lg"
                  className="w-full rounded-[10px] shadow-sm"
                >
                  {mode === "signup" ? (
                    <>
                      <span>{t("auth.sendOtpButton")}</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t("auth.loginButton")}</span>
                    </>
                  )}
                </Button>

              </form>
            ) : (
              <form onSubmit={handleOtpSubmit} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-otp"
                    className="block text-sm font-medium text-[var(--navy-900)]"
                  >
                    {t("auth.otpLabel")}
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      className="min-h-[44px] w-full rounded-[8px] border border-[var(--border)] bg-white pl-10 pr-3 text-center text-lg font-bold tracking-widest text-[var(--navy-900)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                    />
                  </div>
                  {errors.otp ? (
                    <p
                      role="alert"
                      className="flex items-start gap-1.5 text-sm font-medium text-[var(--danger-600)]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{errors.otp}</span>
                    </p>
                  ) : (
                    <p className="text-sm text-[var(--text-muted)]">
                      {t("auth.otpHelper")}
                    </p>
                  )}
                </div>

                <Button type="submit" variant="primary" size="lg" className="w-full rounded-[10px]">
                  {t("auth.verifyOtpButton")}
                </Button>

                <div className="text-center">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={resendSeconds > 0}
                    onClick={() => setResendSeconds(60)}
                    className="text-xs"
                  >
                    {resendSeconds > 0
                      ? t("auth.resendIn", { seconds: resendSeconds })
                      : t("auth.resendOtp")}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
        </section>
      </div>
    </div>
  );
};
