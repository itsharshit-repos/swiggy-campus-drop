import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  ShieldCheck,
} from "lucide-react";

import { AppHeader } from "@/components/AppHeader";
import { BatchProgressCard } from "@/components/BatchProgressCard";
import { Footer } from "@/components/Footer";
import { RefreshButton } from "@/components/RefreshButton";
import { useAuth } from "@/context/AuthContext";
import { fetchBatchProgress, fetchOrderById, generatePickupPin } from "@/lib/api";
import { formatDateTime, formatPaise, formatShortTime, formatStatusLabel } from "@/lib/format";
import type { PickupPinResponse } from "@/types/api";

const ORDER_STEPS = [
  { key: "confirmed", label: "Confirmed" },
  { key: "batched", label: "Batched" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "picked_up", label: "Picked Up" },
  { key: "at_drop_point", label: "At Drop Point" },
  { key: "collected", label: "Collected" },
];

export function OrderTrackingPage() {
  const { id: orderId = "" } = useParams<{ id: string }>();
  const { token, profile, signInAsRole, isAuthenticating } = useAuth();

  const [pinData, setPinData] = useState<PickupPinResponse | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinLoading, setPinLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const {
    data: order,
    isLoading,
    isFetching: orderFetching,
    dataUpdatedAt: orderUpdatedAt,
    refetch: refetchOrder,
    error,
  } = useQuery({
    queryKey: ["order", orderId, token],
    queryFn: () => fetchOrderById(token!, orderId),
    enabled: Boolean(token && orderId),
    refetchInterval: 4000,
  });

  const {
    data: batchProgress,
    isFetching: batchFetching,
    refetch: refetchBatch,
  } = useQuery({
    queryKey: ["batch-progress", order?.batch_id],
    queryFn: () => fetchBatchProgress(order!.batch_id!),
    enabled: Boolean(order?.batch_id),
    refetchInterval: 4000,
  });

  const currentStepIndex = order
    ? ORDER_STEPS.findIndex((step) => step.key === order.status)
    : -1;

  const handleGeneratePin = async () => {
    if (!token || !order) return;
    setPinLoading(true);
    setPinError(null);
    try {
      const response = await generatePickupPin(token, order.id);
      setPinData(response);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "Could not generate pickup PIN.");
    } finally {
      setPinLoading(false);
    }
  };

  const handleCopyPin = async () => {
    if (!pinData) return;
    await navigator.clipboard.writeText(pinData.pickup_pin);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-surface-muted/40 text-ink-primary">
      <AppHeader />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All My Orders
          </Link>

          {token && order && (
            <RefreshButton
              label="Refresh Status"
              isFetching={orderFetching || batchFetching}
              dataUpdatedAt={orderUpdatedAt}
              onRefresh={() =>
                Promise.all([
                  refetchOrder(),
                  order.batch_id ? refetchBatch() : Promise.resolve(),
                ])
              }
            />
          )}
        </div>

        {!token ? (
          <div className="mt-6 rounded-3xl border border-border-subtle bg-white p-10 text-center">
            <p className="text-base font-extrabold">Sign in to view this order</p>
            <button
              type="button"
              disabled={isAuthenticating}
              onClick={() => void signInAsRole("student")}
              className="mt-4 cursor-pointer rounded-xl bg-black px-5 py-2.5 text-sm font-bold text-white"
            >
              Sign in as Demo Student (Aarav)
            </button>
          </div>
        ) : isLoading ? (
          <div className="mt-6 space-y-4">
            <div className="h-44 animate-pulse rounded-3xl bg-surface-muted" />
            <div className="h-44 animate-pulse rounded-3xl bg-surface-muted" />
          </div>
        ) : error || !order ? (
          <div className="mt-6 rounded-3xl border border-red-200 bg-red-50 p-6 text-sm font-semibold text-red-700">
            {error instanceof Error ? error.message : "Order could not be loaded."}
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            {/* Order Status Timeline */}
            <section className="rounded-3xl border border-border-subtle bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-bold text-ink-muted">
                    ORDER #{order.id.slice(0, 8).toUpperCase()}
                  </p>
                  <h1 className="mt-1 text-2xl font-extrabold text-ink-primary">
                    {formatStatusLabel(order.status)}
                  </h1>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Placed {formatDateTime(order.created_at)} • Live status refreshes
                    automatically
                  </p>
                </div>

                <span className="rounded-xl bg-status-green px-3.5 py-1.5 text-xs font-extrabold text-white">
                  {formatPaise(order.total_paise)} (Simulated)
                </span>
              </div>

              {/* 7-Step Horizontal Timeline */}
              <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-7">
                {ORDER_STEPS.map((step, idx) => {
                  const completed = currentStepIndex >= idx;
                  const active = currentStepIndex === idx;
                  return (
                    <div key={step.key} className="flex flex-col items-center text-center">
                      <span
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold transition-colors ${
                          completed
                            ? "bg-status-green text-white"
                            : "border border-border-strong bg-surface-muted text-ink-muted"
                        } ${active ? "ring-4 ring-status-mint" : ""}`}
                      >
                        {completed ? <Check className="h-4 w-4" /> : idx + 1}
                      </span>
                      <span
                        className={`mt-2 text-[11px] font-bold leading-tight ${
                          completed ? "text-ink-primary" : "text-ink-muted"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* One-Time Pickup PIN Card */}
            <section className="rounded-3xl border border-border-subtle bg-surface-dark p-6 text-white shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-swiggy-orange">
                    <KeyRound className="h-4 w-4" />
                    Secure One-Time Collection Code
                  </span>
                  <h2 className="mt-1.5 text-xl font-extrabold text-white">
                    {order.status === "collected"
                      ? "Order Collected Successfully"
                      : order.status === "at_drop_point"
                        ? "Batch Arrived — Generate Your Pickup PIN"
                        : "PIN Unlocks When Rider Reaches Drop Point"}
                  </h2>
                  <p className="mt-1 max-w-xl text-xs leading-relaxed text-neutral-400">
                    Stored as a keyed HMAC-SHA256 hash on the server, expires in 30 minutes,
                    rate-limited against guessing, and invalidated immediately on redemption.
                  </p>
                </div>

                {order.status === "at_drop_point" && profile?.role === "student" && (
                  <button
                    type="button"
                    disabled={pinLoading}
                    onClick={() => void handleGeneratePin()}
                    className="cursor-pointer rounded-xl bg-swiggy-orange px-5 py-3 text-sm font-extrabold text-white transition-colors hover:bg-swiggy-orange-dark disabled:opacity-60"
                  >
                    {pinLoading
                      ? "Generating..."
                      : pinData
                        ? "Regenerate Fresh PIN"
                        : "Generate One-Time PIN"}
                  </button>
                )}
              </div>

              {order.status === "collected" && (
                <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-status-green/20 px-4 py-2.5 text-xs font-bold text-status-mint">
                  <CheckCircle2 className="h-4 w-4" />
                  Handoff verified by collection attendant. Any replay of the previous PIN will
                  be rejected.
                </div>
              )}

              {pinError && (
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-500/20 px-4 py-2.5 text-xs font-semibold text-red-200">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {pinError}
                </div>
              )}

              {pinData && order.status === "at_drop_point" && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-700 bg-white/5 p-5">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                      Show to Gate Collection Attendant
                    </p>
                    <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.28em] text-swiggy-orange">
                      {pinData.pickup_pin}
                    </p>
                    <p className="mt-1 text-xs text-neutral-400">
                      Expires at {formatShortTime(pinData.expires_at)} • Single use only
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyPin()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/10"
                  >
                    {copied ? <Check className="h-4 w-4 text-status-mint" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copied" : "Copy PIN"}
                  </button>
                </div>
              )}
            </section>

            {/* Live Batch Progress */}
            {batchProgress && <BatchProgressCard progress={batchProgress} />}

            {/* Order Items Receipt */}
            <section className="rounded-3xl border border-border-subtle bg-white p-6 shadow-xs">
              <h2 className="text-base font-extrabold text-ink-primary">Order Items</h2>
              <div className="mt-3 divide-y divide-border-subtle text-sm">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-3">
                    <span className="font-semibold text-ink-secondary">
                      {item.item_name_snapshot} x{item.quantity}
                    </span>
                    <span className="font-bold text-ink-primary">
                      {formatPaise(item.unit_price_paise * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between py-3 text-xs text-ink-muted">
                  <span>Campus Drop Fee</span>
                  <span className="font-semibold text-status-green">
                    {formatPaise(order.drop_fee_paise)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-3 font-extrabold text-ink-primary">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-status-green" />
                    Total (Simulated)
                  </span>
                  <span>{formatPaise(order.total_paise)}</span>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}