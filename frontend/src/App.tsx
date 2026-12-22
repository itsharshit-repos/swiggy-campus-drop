import { Link, Navigate, Route, Routes } from "react-router-dom";

import { AppHeader } from "@/components/AppHeader";
import { PrototypeBanner } from "@/components/PrototypeBanner";
import { CartCheckoutPage } from "@/pages/CartCheckoutPage";
import { LandingPage } from "@/pages/LandingPage";
import { OrdersListPage } from "@/pages/OrdersListPage";
import { OrderTrackingPage } from "@/pages/OrderTrackingPage";
import { RestaurantMenuPage } from "@/pages/RestaurantMenuPage";

function ConsolePlaceholder({ title }: { title: string }) {
  return (
    <div className="min-h-screen bg-surface-muted/40">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold text-ink-primary">{title}</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Next up in Milestone M3/M4 — backend endpoints are already live.
        </p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-xl bg-swiggy-orange px-5 py-2.5 text-sm font-bold text-white"
        >
          Back to Student Experience
        </Link>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <>
      <PrototypeBanner />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/discover" element={<LandingPage />} />
        <Route path="/restaurant/:id" element={<RestaurantMenuPage />} />
        <Route path="/cart" element={<CartCheckoutPage />} />
        <Route path="/checkout" element={<CartCheckoutPage />} />
        <Route path="/orders" element={<OrdersListPage />} />
        <Route path="/orders/:id" element={<OrderTrackingPage />} />
        <Route
          path="/restaurant-console"
          element={<ConsolePlaceholder title="Restaurant Prep Console" />}
        />
        <Route path="/ops" element={<ConsolePlaceholder title="Operations & Unit Economics" />} />
        <Route
          path="/collection"
          element={<ConsolePlaceholder title="Collection Attendant PIN Console" />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}