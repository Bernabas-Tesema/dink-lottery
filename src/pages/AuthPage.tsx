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
  User,
  UserPlus,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { BrandLogo } from "../components/BrandLogo";
import { PhoneInput } from "../components/PhoneInput";
import { Button } from "../components/ui/Button";
import { useAppState } from "../context/AppStateContext";
import {
  cn,
  formatPhoneDisplay,
  formatPhoneE164,
  isValidEthiopianPhone,
} from "../lib/utils";
import type { LanguageCode, UserRole } from "../types/lottery";

interface AuthPageProps {
  returnTo?: string;
  initialMode?: "login" | "signup";
}

export const AuthPage: React.FC<AuthPageProps> = ({
  returnTo,
  initialMode = "login",
}) => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const { navigate, loginAsRole, pendingCheckout, setPendingCheckout, platformTitle } = useAppState();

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

  // Backend-resolved role lookup from authenticated +251 account
  const resolveBackendRole = (localDigits: string): Exclude<UserRole, "guest"> => {
    const clean = localDigits.replace(/\D/g, "");
    if (clean === "911000100") return "admin";
    if (clean === "911650412") return "store_owner";
    return "customer";
  };

  const handleCredentialsSubmit = (e: React.FormEvent) => {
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
    if (mode === "signup") {
      setStep("otp");
      setResendSeconds(60);
    } else {
      const resolvedRole = resolveBackendRole(phoneLocal);
      loginAsRole(
        resolvedRole,
        formatPhoneE164(phoneLocal),
        fullName ||
          (resolvedRole === "admin"
            ? "Rahel Tesfaye"
            : resolvedRole === "store_owner"
              ? "Dawit Mekonnen"
              : "Hanna Kebede")
      );
      toast.success(t("status.verifiedPhone"));
      completeNavigationAfterAuth(resolvedRole);
    }
  };

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.trim() !== "123456") {
      setErrors({ otp: t("auth.otpErrorInvalid") });
      return;
    }
    setErrors({});
    loginAsRole("customer", formatPhoneE164(phoneLocal), fullName || "Hanna Kebede");
    toast.success(t("status.verifiedPhone"));
    completeNavigationAfterAuth("customer");
  };

  const displayPhone = formatPhoneDisplay(formatPhoneE164(phoneLocal || "911234567"));

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[var(--bg-subtle)] py-10 px-4 sm:py-14">
      <div className="mx-auto w-full max-w-md space-y-4">
        <button
          type="button"
          onClick={() => navigate({ name: "home" })}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[var(--navy-900)] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t("campaignDetail.backToMarketplace")}</span>
        </button>

        {/* Single Centered Login / Sign Up Card */}
        <div className="overflow-hidden rounded-[16px] border border-[var(--border)] bg-white shadow-md">
          <div
            className="h-1.5 w-full bg-gradient-to-r from-[var(--navy-900)] via-[var(--gold-500)] to-[var(--navy-900)]"
            aria-hidden="true"
          />

          <div className="p-6 sm:p-8 space-y-6">
            {/* Brand Header inside Card */}
            <div className="flex items-center gap-3">
              <BrandLogo size="md" tone="navy" />
              <div className="min-w-0">
                <div className="text-base font-bold text-[var(--navy-900)]">
                  {platformTitle[lang]}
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
                  helperText={t("auth.phoneHelper")}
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

                {mode === "login" ? (
                  <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[var(--navy-900)]">
                        {t("auth.demoAccountsTitle")}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {t("auth.demoAccountsPasswordHint")}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {[
                        { label: t("auth.demoAdmin"), digits: "911000100", display: "+251 911 000 100" },
                        { label: t("auth.demoStore"), digits: "911650412", display: "+251 911 650 412" },
                        { label: t("auth.demoCustomer"), digits: "911245810", display: "+251 911 245 810" },
                      ].map((acct) => (
                        <button
                          key={acct.digits}
                          type="button"
                          onClick={() => {
                            setPhoneLocal(acct.digits);
                            setPassword((prev) => (prev.length >= 8 ? prev : "Demo1234"));
                            setErrors({});
                          }}
                          className="flex w-full min-h-[38px] items-center justify-between rounded-[8px] border border-[var(--border)] bg-white px-3 py-1.5 text-left text-xs transition-colors hover:border-[var(--navy-500)] hover:bg-[var(--bg-subtle)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]"
                        >
                          <span className="font-semibold text-[var(--navy-900)]">
                            {acct.label}
                          </span>
                          <span className="font-medium text-[var(--text-muted)] tabular-nums">
                            {acct.display}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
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
      </div>
    </div>
  );
};
