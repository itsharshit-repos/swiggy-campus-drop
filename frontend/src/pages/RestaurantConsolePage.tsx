import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ChefHat,
  Clock,
  Package,
  RefreshCw,
  UserCheck,
} from "lucide-react";

import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/context/AuthContext";
import { fetchRestaurantBatches, updateRestaurantBatchStatus } from "@/lib/api";
import { formatPaise, formatStatusLabel } from "@/lib/format";

export function RestaurantConsolePage() {
  const { token, profile, signInAsRole, isAuthenticating } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const isRestaurantUser = Boolean(
    token && (profile?.role === "restaurant_staff" || profile?.role === "platform_admin")
  );

  const {
    data: batches = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["restaurant-batches", profile?.user_id],
    queryFn: () => fetchRestaurantBatches(token!),
    enabled: isRestaurantUser,
    refetchInterval: 5000,
  });

  const statusMutation = useMutation({
    mutationFn: (vars: { batchId: string; status: "preparing" | "ready" | "delayed" }) =>
      updateRestaurantBatchStatus(token!, vars.batchId, vars.status),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ["restaurant-batches"] });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : "Failed to update batch status.");
    },
  });

  return (
    <div className="min-h-screen bg-surface-muted/40 text-ink-primary">
      <AppHeader />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-swiggy-orange">
              <ChefHat className="h-4 w-4" />
              Restaurant Partner Console
            </span>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
              Consolidated Kitchen Prep Manifest
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Cook items in one consolidated run while packing and labelling each student's
              order separately.
            </p>
          </div>

          {isRestaurantUser && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-white px-4 py-2 text-xs font-bold text-ink-secondary hover:bg-surface-muted"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Queue
            </button>
          )}
        </div>

        {!isRestaurantUser ? (
          <div className="mt-6 rounded-3xl border border-border-subtle bg-white p-10 text-center shadow-xs">
            <UserCheck className="mx-auto h-10 w-10 text-swiggy-orange" />
            <h2 className="mt-3 text-lg font-extrabold text-ink-primary">
              Sign in as Restaurant Staff (Campus Kitchen)
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Server-side RBAC restricts this console to assigned restaurant operators only.
            </p>
            <button
              type="button"
              disabled={isAuthenticating}
              onClick={() => void signInAsRole("restaurant_staff")}
              className="mt-5 cursor-pointer rounded-xl bg-black px-6 py-3 text-sm font-bold text-white hover:bg-neutral-900"
            >
              {isAuthenticating ? "Signing in..." : "Sign in as Campus Kitchen Manager"}
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {actionError && (
              <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {actionError}
              </div>
            )}

            {isLoading ? (
              <div className="h-64 animate-pulse rounded-3xl bg-surface-muted" />
            ) : batches.length === 0 ? (
              <div className="rounded-3xl border border-border-subtle bg-white p-10 text-center">
                <p className="text-base font-bold">No batches assigned to your kitchen yet.</p>
              </div>
            ) : (
              batches.map((batch) => (
                <section
                  key={batch.batch_id}
                  className="overflow-hidden rounded-3xl border border-border-subtle bg-white shadow-xs"
                >
                  {/* Batch Header & Kitchen Action Buttons */}
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-subtle p-6">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-swiggy-orange-soft px-3 py-1 text-xs font-extrabold text-swiggy-orange">
                          {batch.window_label}
                        </span>
                        <span className="rounded-full bg-status-mint px-3 py-1 text-xs font-extrabold text-status-mint-ink">
                          {formatStatusLabel(batch.status)}
                        </span>
                      </div>
                      <h2 className="mt-2.5 text-xl font-extrabold text-ink-primary">
                        {batch.restaurant_name} — {batch.order_count} / {batch.min_orders}{" "}
                        Orders
                      </h2>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Drop Point: {batch.drop_point_name} • Total Weight:{" "}
                        {(batch.total_weight_g / 1000).toFixed(2)} kg • Batch{" "}
                        <span className="font-mono">{batch.batch_id.slice(0, 8)}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {batch.status === "forming" && (
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-surface-muted px-4 py-2.5 text-xs font-bold text-ink-muted">
                          <Clock className="h-4 w-4" />
                          Waiting for {Math.max(batch.min_orders - batch.order_count, 0)} more
                          order(s) to reach threshold
                        </span>
                      )}

                      {batch.status === "threshold_met" && (
                        <button
                          type="button"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({
                              batchId: batch.batch_id,
                              status: "preparing",
                            })
                          }
                          className="cursor-pointer rounded-xl bg-swiggy-orange px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-swiggy-orange-dark disabled:opacity-60"
                        >
                          Start Kitchen Prep
                        </button>
                      )}

                      {(batch.status === "preparing" || batch.status === "delayed") && (
                        <>
                          <button
                            type="button"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({
                                batchId: batch.batch_id,
                                status: "ready",
                              })
                            }
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-status-green px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-status-mint-ink disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Mark Batch Ready for Rider
                          </button>

                          {batch.status === "preparing" && (
                            <button
                              type="button"
                              disabled={statusMutation.isPending}
                              onClick={() =>
                                statusMutation.mutate({
                                  batchId: batch.batch_id,
                                  status: "delayed",
                                })
                              }
                              className="cursor-pointer rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-800 hover:bg-amber-100"
                            >
                              Flag Kitchen Delay
                            </button>
                          )}
                        </>
                      )}

                      {batch.status === "ready" && (
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-status-mint px-4 py-2.5 text-xs font-extrabold text-status-mint-ink">
                          <CheckCircle2 className="h-4 w-4" />
                          Ready — Awaiting Ops Rider Dispatch
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Consolidated Prep Summary */}
                  <div className="border-b border-border-subtle bg-surface-muted/40 p-6">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
                      Consolidated Cooking Totals
                    </h3>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {batch.prep_totals.map((item) => (
                        <div
                          key={item.item_name}
                          className="flex items-center justify-between rounded-xl border border-border-subtle bg-white px-4 py-3"
                        >
                          <span className="text-xs font-bold text-ink-primary">
                            {item.item_name}
                          </span>
                          <span className="ml-2 rounded-lg bg-swiggy-orange-soft px-2.5 py-1 text-sm font-extrabold text-swiggy-orange">
                            x{item.total_quantity}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Individual Sealed Package Manifest */}
                  <div className="p-6">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
                      Individual Package Labels ({batch.orders.length} Separate Sealed Bags)
                    </h3>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-border-subtle text-ink-muted">
                            <th className="pb-2.5 pr-4 font-bold">Label</th>
                            <th className="pb-2.5 pr-4 font-bold">Order Code</th>
                            <th className="pb-2.5 pr-4 font-bold">Items to Pack</th>
                            <th className="pb-2.5 pr-4 font-bold">Value</th>
                            <th className="pb-2.5 font-bold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {batch.orders.map((order) => (
                            <tr key={order.order_id} className="hover:bg-surface-muted/40">
                              <td className="py-3 pr-4">
                                <span className="inline-flex items-center gap-1 rounded-md bg-ink-primary px-2 py-0.5 font-mono text-[11px] font-extrabold text-white">
                                  <Package className="h-3 w-3 text-swiggy-orange" />
                                  {order.package_label}
                                </span>
                              </td>
                              <td className="py-3 pr-4 font-mono font-bold text-ink-secondary">
                                #{order.short_code}
                              </td>
                              <td className="py-3 pr-4 font-semibold text-ink-primary">
                                {order.items_summary.join(", ")}
                              </td>
                              <td className="py-3 pr-4 font-semibold text-ink-secondary">
                                {formatPaise(order.item_total_paise)}
                              </td>
                              <td className="py-3">
                                <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-bold text-ink-secondary">
                                  {formatStatusLabel(order.status)}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              ))
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}