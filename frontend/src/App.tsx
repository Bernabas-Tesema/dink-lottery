/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Toaster } from "sonner";
import "./i18n";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { AppStateProvider, useAppState } from "./context/AppStateContext";
import { useLandingTheme } from "./lib/useLandingTheme";
import { AdminDashboard } from "./pages/AdminDashboard";
import { AuthPage } from "./pages/AuthPage";
import { BecomeOrganizerPage } from "./pages/BecomeOrganizerPage";
import { CampaignDetailPage } from "./pages/CampaignDetailPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { CustomerDashboard } from "./pages/CustomerDashboard";
import { HomePage } from "./pages/HomePage";
import { OrganizerProfilePage } from "./pages/OrganizerProfilePage";
import { PaymentReturnPage } from "./pages/PaymentReturnPage";
import { ResultsPage } from "./pages/ResultsPage";
import { StoreOwnerDashboard } from "./pages/StoreOwnerDashboard";

const AppShell: React.FC = () => {
  const { route, organizersFeatureEnabled } = useAppState();
  const { theme: landingTheme } = useLandingTheme();

  const renderPage = () => {
    switch (route.name) {
      case "home":
        return <HomePage />;
      case "campaign":
        return <CampaignDetailPage campaignId={route.campaignId} />;
      case "organizer":
        return organizersFeatureEnabled ? (
          <OrganizerProfilePage storeId={route.storeId} />
        ) : (
          <HomePage />
        );
      case "auth":
        return <AuthPage returnTo={route.returnTo} initialMode={route.initialMode} />;
      case "checkout":
        return (
          <CheckoutPage
            campaignId={route.campaignId}
            ticketNumbers={route.ticketNumbers}
            quantity={route.quantity}
          />
        );
      case "payment-return":
        return (
          <PaymentReturnPage
            orderReference={route.orderReference}
            cancelled={route.cancelled}
          />
        );
      case "results":
        return <ResultsPage />;
      case "become-organizer":
        return organizersFeatureEnabled ? <BecomeOrganizerPage /> : <HomePage />;
      case "customer-dashboard":
        return <CustomerDashboard />;
      case "store-dashboard":
        return <StoreOwnerDashboard />;
      case "admin-dashboard":
        return <AdminDashboard />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div
      data-landing-theme={landingTheme}
      className="koko-landing flex min-h-screen flex-col"
    >
      <div className="k-bg" aria-hidden="true">
        <div className="k-grid-bg" />
      </div>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[8px] focus:bg-[var(--gold-500)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#1b1235]"
      >
        Skip to content
      </a>
      <Header />
      <main id="main-content" className="relative z-10 flex-1">
        {renderPage()}
      </main>
      <Footer />
      <Toaster position="bottom-right" richColors closeButton />
    </div>
  );
};

export default function App() {
  return (
    <AppStateProvider>
      <AppShell />
    </AppStateProvider>
  );
}
