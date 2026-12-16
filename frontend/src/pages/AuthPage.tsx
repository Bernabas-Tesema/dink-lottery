import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  LogIn,
  ShieldCheck,
  User,
  UserPlus,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { PhoneInput } from "../components/PhoneInput";
import { Button } from "../components/ui/Button";
import { useAppState } from "../context/AppStateContext";
import { api, saveAuth } from "../lib/api";
import { getStoredReferredBy, setStoredReferredBy } from "../lib/referral";
import { useLandingTheme } from "../lib/useLandingTheme";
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
  const { theme: landingTheme } = useLandingTheme();

  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [step, setStep] = useState<"credentials" | "otp">("credentials");

  const [fullName, setFullName] = useState("");
  const [phoneLocal, setPhoneLocal] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [referralCode, setReferralCode] = useState(() => getStoredReferredBy());
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);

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
    if (submitting) return;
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
    setSubmitting(true);
    try {
      if (mode === "login") {
        const response = await api.login(formatPhoneE164(phoneLocal), password);
        saveAuth(response);
        loginAsRole(response.user.role, response.user.phone_e164, response.user.full_name || fullName);
        toast.success(t("status.verifiedPhone"));
        completeNavigationAfterAuth(response.user.role);
        return;
      }
      await api.requestOtp(formatPhoneE164(phoneLocal));
      setStep("otp");
      setResendSeconds(60);
      toast.success(t("auth.otpTitle"));
    } catch (error) {
      setErrors({
        general:
          error instanceof Error ? error.message : t("auth.genericAuthError"),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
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
    } finally {
      setSubmitting(false);
    }
  };

  const displayPhone = formatPhoneDisplay(formatPhoneE164(phoneLocal || "911234567"));

  return (
    <div
      data-landing-theme={landingTheme}
      className="koko-landing flex min-h-[calc(100vh-70px)] items-center justify-center px-4 py-8 sm:px-6 sm:py-12"
    >
      <div className="k-bg" aria-hidden="true">
        <div className="k-grid-bg" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-lg">
        <button
          type="button"
          onClick={() => navigate({ name: "home" })}
          className="mb-4 inline-flex min-h-[44px] items-center gap-2 self-start text-sm font-semibold text-[var(--k-muted)] transition-colors hover:text-[var(--k-text)] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t("campaignDetail.backToMarketplace")}</span>
        </button>

        <div className="overflow-hidden rounded-[28px] border border-[var(--k-line)] bg-[var(--k-panel2)] shadow-[var(--k-shadow)] backdrop-blur-xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#ff4d9d] via-[#ffb627] to-[#8b5cf6]" aria-hidden="true" />

          <div className="space-y-6 p-6 sm:p-8">
            {pendingCheckout || returnTo ? (
              <div className="flex items-start gap-2 rounded-[12px] border border-[var(--k-line)] bg-[var(--k-panel)] p-3 text-xs font-medium text-[var(--k-text)]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--k-cyan)]" aria-hidden="true" />
                <span>{t("auth.returnNotice")}</span>
              </div>
            ) : null}

            {/* Elevated Top Login / Sign Up Switcher Buttons */}
            {step === "credentials" ? (
              <div className="grid grid-cols-2 gap-2 rounded-full border border-[var(--k-line)] bg-[var(--k-panel)] p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrors({});
                  }}
                  aria-pressed={mode === "login"}
                  className={cn(
                    "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-3 text-sm font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--k-pink)]",
                    mode === "login"
                      ? "k-btn-brand text-white shadow-sm"
                      : "text-[var(--k-muted)] hover:bg-[var(--k-panel2)] hover:text-[var(--k-text)]"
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
                    "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-3 text-sm font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--k-pink)]",
                    mode === "signup"
                      ? "k-btn-brand text-white shadow-sm"
                      : "text-[var(--k-muted)] hover:bg-[var(--k-panel2)] hover:text-[var(--k-text)]"
                  )}
                >
                  <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("auth.modeSignup")}</span>
                </button>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-[var(--k-text)] sm:text-3xl">
                <span className="k-grad">
                  {step === "otp"
                    ? t("auth.otpTitle")
                    : mode === "login"
                      ? t("auth.loginTitle")
                      : t("auth.signupTitle")}
                </span>
              </h1>
              <p className="text-sm text-[var(--k-muted)]">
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
                      className="block text-sm font-medium text-[var(--k-text)]"
                    >
                      {t("auth.fullNameLabel")}
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--k-muted)]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={t("auth.fullNamePlaceholder")}
                        className="min-h-[44px] w-full rounded-[12px] border border-[var(--k-line)] bg-[var(--k-bg2)] pl-10 pr-3 text-base text-[var(--k-text)] placeholder:text-[var(--k-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--k-pink)]"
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
                  variant="landing"
                />

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-[var(--k-text)]"
                  >
                    {t("auth.passwordLabel")}
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--k-muted)]"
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
                        "min-h-[44px] w-full rounded-[12px] border bg-[var(--k-bg2)] pl-10 pr-11 text-base text-[var(--k-text)] placeholder:text-[var(--k-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--k-pink)]",
                        errors.password
                          ? "border-[var(--danger-600)]"
                          : "border-[var(--k-line)]"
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
                      className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[8px] text-[var(--k-muted)] hover:bg-[var(--k-panel)] hover:text-[var(--k-text)] cursor-pointer"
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
                    <p className="text-sm text-[var(--k-muted)]">
                      {t("auth.passwordHelper")}
                    </p>
                  )}
                </div>

                {mode === "signup" ? (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="auth-confirm-password"
                        className="block text-sm font-medium text-[var(--k-text)]"
                      >
                        {t("auth.confirmPasswordLabel")}
                      </label>
                      <div className="relative">
                        <ShieldCheck
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--k-muted)]"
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
                            "min-h-[44px] w-full rounded-[12px] border bg-[var(--k-bg2)] pl-10 pr-11 text-base text-[var(--k-text)] placeholder:text-[var(--k-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--k-pink)]",
                            errors.confirmPassword
                              ? "border-[var(--danger-600)]"
                              : "border-[var(--k-line)]"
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
                          className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[8px] text-[var(--k-muted)] hover:bg-[var(--k-panel)] hover:text-[var(--k-text)] cursor-pointer"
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
                      <label
                        htmlFor="auth-referral"
                        className="block text-sm font-medium text-[var(--k-text)]"
                      >
                        {t("referral.signupFieldLabel")}
                      </label>
                      <div className="relative">
                        <Link2
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--k-muted)]"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-referral"
                          type="text"
                          value={referralCode}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase();
                            setReferralCode(val);
                            setStoredReferredBy(val);
                          }}
                          placeholder={t("referral.signupFieldPlaceholder")}
                          className="min-h-[44px] w-full rounded-[12px] border border-[var(--k-line)] bg-[var(--k-bg2)] pl-10 pr-3 text-base text-[var(--k-text)] placeholder:text-[var(--k-muted)]/70 tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--k-pink)]"
                        />
                      </div>
                      {referralCode.trim() ? (
                        <p className="text-xs font-medium text-[var(--k-ok)]">
                          {t("referral.signupApplied", { code: referralCode.trim() })}
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(e) => setTermsAccepted(e.target.checked)}
                          className="mt-1 h-5 w-5 shrink-0 rounded border-[var(--k-line)] accent-[var(--k-pink)]"
                        />
                        <span className="text-sm text-[var(--k-text)] leading-snug">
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

                {errors.general ? (
                  <p
                    role="alert"
                    className="flex items-start gap-1.5 rounded-[12px] bg-[var(--danger-100)] px-3 py-2 text-sm font-medium text-[var(--danger-600)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{errors.general}</span>
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  aria-busy={submitting}
                  className="k-btn-brand flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white cursor-pointer disabled:opacity-70"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                      <span>
                        {mode === "signup" ? t("auth.sendingOtp") : t("auth.loggingIn")}
                      </span>
                    </>
                  ) : mode === "signup" ? (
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
                </button>
              </form>
            ) : (
              <form onSubmit={handleOtpSubmit} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-otp"
                    className="block text-sm font-medium text-[var(--k-text)]"
                  >
                    {t("auth.otpLabel")}
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--k-muted)]"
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
                      className="min-h-[44px] w-full rounded-[12px] border border-[var(--k-line)] bg-[var(--k-bg2)] pl-10 pr-3 text-center text-lg font-bold tracking-widest text-[var(--k-text)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--k-pink)]"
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
                    <p className="text-sm text-[var(--k-muted)]">
                      {t("auth.otpHelper")}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  aria-busy={submitting}
                  className="k-btn-brand flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white cursor-pointer disabled:opacity-70"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                      <span>{t("auth.verifyingOtp")}</span>
                    </>
                  ) : (
                    t("auth.verifyOtpButton")
                  )}
                </button>

                <div className="text-center">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={resendSeconds > 0}
                    onClick={() => setResendSeconds(60)}
                    className="text-xs text-[var(--k-muted)] hover:text-[var(--k-text)]"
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
