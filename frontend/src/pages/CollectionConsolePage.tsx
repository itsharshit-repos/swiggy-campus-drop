import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from "lucide-react";

import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/context/AuthContext";
import { fetchCollectionBatches, redeemCollectionPin } from "@/lib/api";
import { formatStatusLabel } from "@/lib/format";

interface OrderFeedback {
  type: "success" | "error";
  message: string;
}

export function CollectionConsolePage() {
  const { token, profile, signInAsRole, isAuthenticating } = useAuth();
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});
  const [feedbackByOrder, setFeedbackByOrder] = useState<Record<string, OrderFeedback>>({});
  const queryClient = useQueryClient();

  const isAttendant = Boolean(
    token && (profile?.role === "collection_attendant" || profile?.role === "platform_admin")
  );

  const {
    data: batches = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["collection-batches", profile?.user_id],
    queryFn: () => fetchCollectionBatches(token!),
    enabled: isAttendant,
    refetchInterval: 5000,
  });

  const redeemMutation = useMutation({
    mutationFn: (vars: { orderId: string; pin: string }) =>
      redeemCollectionPin(token!, vars.orderId, vars.pin),
    onSuccess: async (data) => {
      setFeedbackByOrder((prev) => ({
        ...prev,
        [data.order_id]: {
          type: "success",
          message:
            "PIN verified! Hand over sealed package. Click Verify again to test replay rejection.",
        },
      }));
      await queryClient.invalidateQueries({ queryKey: ["collection-batches"] });
    },
    onError: (err, vars) => {
      setFeedbackByOrder((prev) => ({
        ...prev,
        [vars.orderId]: {
          type: "error",
          message: err instanceof Error ? err.message : "PIN verification failed.",
        },
      }));
    },
  });

  return (
    <div className="min-h-screen bg-surface-muted/40 text-ink-primary">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-swiggy-orange">
              <PackageCheck className="h-4 w-4" />
              Authorised Campus Drop Point
            </span>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
              Collection Attendant PIN Handoff
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Verify each student's single-use pickup PIN before handing over their sealed
              package. Replays and wrong codes are blocked and audited.
            </p>
          </div>

          {isAttendant && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-white px-4 py-2 text-xs font-bold text-ink-secondary hover:bg-surface-muted"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Arrivals
            </button>
          )}
        </div>

        {!isAttendant ? (
          <div className="mt-6 rounded-3xl border border-border-subtle bg-white p-10 text-center shadow-xs">
            <UserCheck className="mx-auto h-10 w-10 text-swiggy-orange" />
            <h2 className="mt-3 text-lg font-extrabold text-ink-primary">
              Sign in as Gate 1 Collection Attendant
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              PIN redemption is restricted to authorised campus drop-point attendants.
            </p>
            <button
              type="button"
              disabled={isAuthenticating}
              onClick={() => void signInAsRole("collection_attendant")}
              className="mt-5 cursor-pointer rounded-xl bg-black px-6 py-3 text-sm font-bold text-white hover:bg-neutral-900"
            >
              {isAuthenticating ? "Signing in..." : "Sign in as Gate 1 Attendant"}
            </button>
          </div>
        ) : isLoading ? (
          <div className="mt-6 h-56 animate-pulse rounded-3xl bg-surface-muted" />
        ) : batches.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-border-subtle bg-white p-10 text-center shadow-xs">
            <KeyRound className="mx-auto h-10 w-10 text-ink-muted" />
            <p className="mt-3 text-base font-extrabold text-ink-primary">
              No dispatched batches yet
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              Once Ops dispatches a batch and simulates arrival at the drop point, orders
              appear here for PIN handoff.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {batches.map((batch) => {
              // Sort student orders with an issued PIN or Aarav's orders to the top for fast demoing
              const sortedOrders = [...batch.orders].sort((a, b) => {
                if (a.pin_issued !== b.pin_issued) return a.pin_issued ? -1 : 1;
                if (a.pin_redeemed !== b.pin_redeemed) return a.pin_redeemed ? 1 : -1;
                return b.package_label.localeCompare(a.package_label);
              });

              return (
                <section
                  key={batch.batch_id}
                  className="overflow-hidden rounded-3xl border border-border-subtle bg-white shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-surface-dark p-5 text-white">
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wider text-swiggy-orange">
                        {batch.drop_point_name}
                      </p>
                      <h2 className="mt-1 text-lg font-extrabold">
                        {batch.restaurant_name} — {batch.window_label}
                      </h2>
                    </div>

                    <span className="rounded-xl bg-status-green px-3.5 py-1.5 text-xs font-extrabold text-white">
                      {formatStatusLabel(batch.status)} ({batch.order_count} pkgs)
                    </span>
                  </div>

                  {batch.status !== "at_drop_point" && batch.status !== "completed" && (
                    <div className="flex items-center gap-2 border-b border-border-subtle bg-amber-50 px-5 py-3 text-xs font-semibold text-amber-900">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
                      Rider has not arrived at drop point yet. Use Ops Dashboard to simulate
                      arrival before redeeming PINs.
                    </div>
                  )}

                  <div className="divide-y divide-border-subtle">
                    {sortedOrders.map((order) => {
                      const enteredPin = pinInputs[order.order_id] ?? "";
                      const feedback = feedbackByOrder[order.order_id];
                      const isCollected = order.status === "collected";

                      return (
                        <div
                          key={order.order_id}
                          className={`p-5 ${
                            order.pin_issued && !isCollected ? "bg-swiggy-orange-soft/35" : ""
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-md bg-ink-primary px-2 py-0.5 font-mono text-xs font-extrabold text-white">
                                  {order.package_label}
                                </span>
                                <span className="font-mono text-xs font-bold text-ink-secondary">
                                  #{order.short_code}
                                </span>
                                {order.student_display_name && (
                                  <span className="text-sm font-extrabold text-ink-primary">
                                    {order.student_display_name}
                                  </span>
                                )}
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    isCollected
                                      ? "bg-status-green text-white"
                                      : order.pin_issued
                                        ? "bg-swiggy-orange text-white"
                                        : "bg-surface-muted text-ink-muted"
                                  }`}
                                >
                                  {isCollected
                                    ? "Collected"
                                    : order.pin_issued
                                      ? "PIN Ready"
                                      : formatStatusLabel(order.status)}
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs font-medium text-ink-muted">
                                {order.items_summary.join(", ")}
                              </p>
                            </div>

                            {/* PIN Verification Form (stays enabled on collected orders to demonstrate replay rejection!) */}
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!enteredPin.trim()) return;
                                redeemMutation.mutate({
                                  orderId: order.order_id,
                                  pin: enteredPin.trim(),
                                });
                              }}
                              className="flex items-center gap-2"
                            >
                              <input
                                type="text"
                                maxLength={12}
                                value={enteredPin}
                                onChange={(e) =>
                                  setPinInputs((prev) => ({
                                    ...prev,
                                    [order.order_id]: e.target.value.toUpperCase(),
                                  }))
                                }
                                placeholder="6-CHAR PIN"
                                className="w-36 rounded-xl border border-border-strong bg-white px-3 py-2 font-mono text-sm font-extrabold tracking-widest text-ink-primary placeholder:font-sans placeholder:text-xs placeholder:font-medium placeholder:tracking-normal focus:border-swiggy-orange focus:outline-none"
                              />
                              <button
                                type="submit"
                                disabled={
                                  redeemMutation.isPending || enteredPin.trim().length < 4
                                }
                                className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                  isCollected
                                    ? "bg-ink-secondary hover:bg-black"
                                    : "bg-status-green hover:bg-status-mint-ink"
                                }`}
                              >
                                {isCollected ? "Test Replay" : "Verify PIN"}
                              </button>
                            </form>
                          </div>

                          {feedback && (
                            <div
                              className={`mt-3 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold ${
                                feedback.type === "success"
                                  ? "bg-status-mint text-status-mint-ink"
                                  : "border border-red-200 bg-red-50 text-red-700"
                              }`}
                            >
                              {feedback.type === "success" ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0" />
                              ) : (
                                <AlertCircle className="h-4 w-4 shrink-0" />
                              )}
                              <span>{feedback.message}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}