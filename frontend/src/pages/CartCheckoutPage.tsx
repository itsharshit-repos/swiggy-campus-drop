import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
} from "lucide-react";

import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { createOrder } from "@/lib/api";
import { formatPaise, formatShortTime } from "@/lib/format";

export function CartCheckoutPage() {
  const {
    campusId,
    campusName,
    restaurant,
    window: dropWindow,
    entries,
    idempotencyKey,
    itemTotalPaise,
    dropFeePaise,
    grandTotalPaise,
    totalWeightG,
    totalVolumeMl,
    addItem,
    decrementItem,
    clearCart,
  } = useCart();

  const { token, profile, signInAsRole } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const handleSimulatedCheckout = async () => {
    if (!campusId || !restaurant || !dropWindow || entries.length === 0) return;

    setSubmitting(true);
    setErrorMessage(null);

    try {
      // Ensure we hold a verified Student JWT before calling POST /api/v1/orders
      let studentToken = token;
      if (!studentToken || profile?.role !== "student") {
        const signedIn = await signInAsRole("student");
        studentToken = signedIn.token;
      }

      const order = await createOrder(
        studentToken,
        {
          campus_id: campusId,
          restaurant_id: restaurant.id,
          window_id: dropWindow.id,
          items: entries.map((entry) => ({
            menu_item_id: entry.menuItem.id,
            quantity: entry.quantity,
            options: {},
          })),
        },
        idempotencyKey
      );

      clearCart();
      await queryClient.invalidateQueries({ queryKey: ["batch-by-window", dropWindow.id] });
      await queryClient.invalidateQueries({ queryKey: ["my-orders"] });
      navigate(`/orders/${order.id}`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not place simulated order."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-muted/40 text-ink-primary">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link
          to={restaurant ? `/restaurant/${restaurant.id}` : "/"}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {restaurant ? `Back to ${restaurant.name}` : "Back to Discover"}
        </Link>

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
          Individual Cart & Simulated Checkout
        </h1>

        {entries.length === 0 || !restaurant || !dropWindow ? (
          <div className="mt-6 rounded-3xl border border-border-subtle bg-white p-10 text-center shadow-xs">
            <p className="text-lg font-extrabold text-ink-primary">Your cart is empty</p>
            <p className="mt-1 text-sm text-ink-muted">
              Pick a meal from Campus Kitchen to join the 9:30 PM scheduled campus drop.
            </p>
            <Link
              to="/"
              className="mt-5 inline-block rounded-xl bg-swiggy-orange px-6 py-3 text-sm font-extrabold text-white hover:bg-swiggy-orange-dark"
            >
              Browse Active Drops
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            {/* Left Column: Items & Scheduled Collection Disclosure */}
            <div className="space-y-5 lg:col-span-7">
              <section className="rounded-3xl border border-border-subtle bg-white p-6 shadow-xs">
                <div className="border-b border-border-subtle pb-4">
                  <h2 className="text-lg font-extrabold text-ink-primary">
                    {restaurant.name}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-ink-muted">
                    {campusName} • {dropWindow.label}
                  </p>
                </div>

                <div className="divide-y divide-border-subtle">
                  {entries.map((entry) => (
                    <div
                      key={entry.menuItem.id}
                      className="flex items-center justify-between gap-4 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-ink-primary">
                          {entry.menuItem.name}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {formatPaise(entry.menuItem.price_paise)} each
                        </p>
                      </div>

                      <div className="inline-flex items-center gap-3 rounded-xl border border-border-strong px-2.5 py-1 text-sm font-extrabold text-status-green">
                        <button
                          type="button"
                          onClick={() => decrementItem(entry.menuItem.id)}
                          className="cursor-pointer p-0.5 hover:text-status-mint-ink"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span>{entry.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            addItem(entry.menuItem, {
                              campusId: campusId!,
                              campusName,
                              restaurant,
                              window: dropWindow,
                            })
                          }
                          className="cursor-pointer p-0.5 hover:text-status-mint-ink"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="w-20 text-right text-sm font-extrabold text-ink-primary">
                        {formatPaise(entry.menuItem.price_paise * entry.quantity)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Transparent Scheduled Pickup & Trade-Off Terms */}
              <section className="rounded-3xl border border-border-subtle bg-white p-6 shadow-xs">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-ink-secondary">
                  Scheduled Campus Pickup Terms
                </h3>
                <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-ink-muted">
                  <li className="flex items-start gap-2">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-swiggy-orange" />
                    <span>
                      <strong>Cutoff & Collection:</strong> Window cutoff is{" "}
                      {formatShortTime(dropWindow.cutoff_at)}. Batch dispatches only after
                      reaching {dropWindow.min_orders} orders and passing capacity checks.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-swiggy-orange" />
                    <span>
                      <strong>Authorised Drop Point:</strong> Collect your sealed individual
                      package at the campus collection desk using a one-time pickup PIN.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-status-green" />
                    <span>
                      <strong>Underfilled Batch Policy:</strong> You are never charged a Campus
                      Drop fee if a batch fails to meet threshold before cutoff.
                    </span>
                  </li>
                </ul>
              </section>
            </div>

            {/* Right Column: Bill Breakdown & Simulated Pay CTA */}
            <div className="lg:col-span-5">
              <section className="sticky top-14 rounded-3xl border border-border-subtle bg-white p-6 shadow-xs">
                <h2 className="text-base font-extrabold text-ink-primary">Bill Details</h2>

                <div className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between text-ink-secondary">
                    <span>Item Total</span>
                    <span className="font-semibold">{formatPaise(itemTotalPaise)}</span>
                  </div>
                  <div className="flex justify-between text-ink-secondary">
                    <span>Campus Drop Fee (Pooled)</span>
                    <span className="font-semibold text-status-green">
                      {formatPaise(dropFeePaise)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-ink-muted">
                    <span>Package Weight / Volume</span>
                    <span>
                      {totalWeightG}g • {totalVolumeMl}ml
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-border-subtle pt-3 text-base font-extrabold text-ink-primary">
                    <span>Simulated Total</span>
                    <span>{formatPaise(grandTotalPaise)}</span>
                  </div>
                </div>

                <div className="mt-5 rounded-xl bg-status-mint px-3.5 py-2.5 text-xs font-semibold text-status-mint-ink">
                  Simulated prototype checkout — no real money is collected and no live Swiggy
                  order is placed.
                </div>

                {errorMessage && (
                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-semibold text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSimulatedCheckout()}
                  className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-swiggy-orange px-5 py-4 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-swiggy-orange-dark disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submitting
                    ? "Confirming & Batching Order..."
                    : `Confirm Simulated Order (${formatPaise(grandTotalPaise)})`}
                </button>

                <p className="mt-3 text-center text-[11px] text-ink-muted">
                  Idempotency Key: <code className="font-mono">{idempotencyKey.slice(0, 14)}</code>
                </p>
              </section>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}