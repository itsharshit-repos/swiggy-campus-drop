import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  ShieldCheck,
  Truck,
  UserCheck,
} from "lucide-react";

import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { UnitEconomicsCard } from "@/components/UnitEconomicsCard";
import { useAuth } from "@/context/AuthContext";
import {
  dispatchOpsBatch,
  fetchOpsBatches,
  fetchOpsMetrics,
  overrideOpsBatch,
  simulateRiderStep,
} from "@/lib/api";
import { formatDateTime, formatStatusLabel } from "@/lib/format";

export function OpsDashboardPage() {
  const { token, profile, signInAsRole, isAuthenticating } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  const [overrideReasonByBatch, setOverrideReasonByBatch] = useState<Record<string, string>>(
    {}
  );
  const queryClient = useQueryClient();

  const isOpsUser = Boolean(
    token && (profile?.role === "campus_ops" || profile?.role === "platform_admin")
  );

  const {
    data: batches = [],
    isLoading: batchesLoading,
    refetch: refetchBatches,
  } = useQuery({
    queryKey: ["ops-batches", profile?.user_id],
    queryFn: () => fetchOpsBatches(token!),
    enabled: isOpsUser,
    refetchInterval: 5000,
  });

  const { data: metrics, refetch: refetchMetrics } = useQuery({
    queryKey: ["ops-metrics", profile?.user_id],
    queryFn: () => fetchOpsMetrics(token!),
    enabled: isOpsUser,
    refetchInterval: 5000,
  });

  const invalidateOps = async () => {
    setActionError(null);
    await queryClient.invalidateQueries({ queryKey: ["ops-batches"] });
    await queryClient.invalidateQueries({ queryKey: ["ops-metrics"] });
  };

  const dispatchMutation = useMutation({
    mutationFn: (batchId: string) => dispatchOpsBatch(token!, batchId),
    onSuccess: invalidateOps,
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : "Dispatch failed.");
    },
  });

  const riderMutation = useMutation({
    mutationFn: (vars: { batchId: string; action: "pickup" | "arrive" }) =>
      simulateRiderStep(token!, vars.batchId, vars.action),
    onSuccess: invalidateOps,
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : "Rider simulation failed.");
    },
  });

  const overrideMutation = useMutation({
    mutationFn: (vars: {
      batchId: string;
      status: "paused" | "underfilled" | "failed" | "forming" | "threshold_met";
      reason: string;
    }) => overrideOpsBatch(token!, vars.batchId, vars.status, vars.reason),
    onSuccess: invalidateOps,
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : "Override failed.");
    },
  });

  const isMutating =
    dispatchMutation.isPending || riderMutation.isPending || overrideMutation.isPending;

  return (
    <div className="min-h-screen bg-surface-muted/40 text-ink-primary">
      <AppHeader />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-swiggy-orange">
              <BarChart3 className="h-4 w-4" />
              Campus Operations Control Tower
            </span>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
              Dispatch Gate, Rider Simulator & Metrics
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Inspect live batch eligibility, enforce deterministic dispatch rules, simulate
              rider transit, and review audited events.
            </p>
          </div>

          {isOpsUser && (
            <button
              type="button"
              onClick={() => {
                void refetchBatches();
                void refetchMetrics();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-white px-4 py-2 text-xs font-bold text-ink-secondary hover:bg-surface-muted"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Live Data
            </button>
          )}
        </div>

        {!isOpsUser ? (
          <div className="rounded-3xl border border-border-subtle bg-white p-10 text-center shadow-xs">
            <UserCheck className="mx-auto h-10 w-10 text-swiggy-orange" />
            <h2 className="mt-3 text-lg font-extrabold text-ink-primary">
              Sign in as Campus Operations Lead
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Dispatch controls, exception overrides, and audit metrics require campus_ops
              privileges.
            </p>
            <button
              type="button"
              disabled={isAuthenticating}
              onClick={() => void signInAsRole("campus_ops")}
              className="mt-5 cursor-pointer rounded-xl bg-black px-6 py-3 text-sm font-bold text-white hover:bg-neutral-900"
            >
              {isAuthenticating ? "Signing in..." : "Sign in as North Campus Ops Lead"}
            </button>
          </div>
        ) : (
          <>
            {/* Live Operational KPI Strip */}
            {metrics && (
              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-border-subtle bg-white p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Batch Fill Rate
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-ink-primary">
                    {metrics.batch_fill_rate_pct}%
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {metrics.dispatched_batches} dispatched / {metrics.total_batches} opened
                  </p>
                </div>

                <div className="rounded-2xl border border-border-subtle bg-white p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Average Batch Size
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-swiggy-orange">
                    {metrics.average_batch_size}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {metrics.total_orders} total orders tracked
                  </p>
                </div>

                <div className="rounded-2xl border border-border-subtle bg-white p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Pickup Completion
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-status-green">
                    {metrics.collection_completion_pct}%
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {metrics.collected_orders} / {metrics.total_orders} verified via PIN
                  </p>
                </div>

                <div className="rounded-2xl border border-border-subtle bg-white p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Completed Batches
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-ink-primary">
                    {metrics.completed_batches}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    100% deterministic audit trail
                  </p>
                </div>
              </section>
            )}

            {actionError && (
              <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {actionError}
              </div>
            )}

            {/* Active Batch Queue & Dispatch Gate */}
            <section className="space-y-5">
              <h2 className="text-lg font-extrabold text-ink-primary">
                Live Batch Queue & Dispatch Controls
              </h2>

              {batchesLoading ? (
                <div className="h-56 animate-pulse rounded-3xl bg-surface-muted" />
              ) : batches.length === 0 ? (
                <div className="rounded-3xl border border-border-subtle bg-white p-8 text-center text-sm text-ink-muted">
                  No batches found for this campus.
                </div>
              ) : (
                batches.map((batch) => {
                  const reasonText = overrideReasonByBatch[batch.batch_id] ?? "";
                  return (
                    <article
                      key={batch.batch_id}
                      className="rounded-3xl border border-border-subtle bg-white p-6 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-swiggy-orange-soft px-3 py-1 text-xs font-extrabold text-swiggy-orange">
                              {batch.restaurant_name}
                            </span>
                            <span className="rounded-full bg-status-mint px-3 py-1 text-xs font-extrabold text-status-mint-ink">
                              {formatStatusLabel(batch.status)}
                            </span>
                            <span className="font-mono text-xs text-ink-muted">
                              #{batch.batch_id.slice(0, 8)}
                            </span>
                          </div>

                          <h3 className="mt-2.5 text-xl font-extrabold text-ink-primary">
                            {batch.window_label} — {batch.order_count} / {batch.min_orders}{" "}
                            Orders
                          </h3>
                          <p className="mt-1 text-xs text-ink-muted">
                            Drop Point: {batch.drop_point_name} • Weight:{" "}
                            {(batch.total_weight_g / 1000).toFixed(2)}/
                            {(batch.max_weight_g / 1000).toFixed(1)} kg • Volume:{" "}
                            {batch.total_volume_ml}/{batch.max_volume_ml} ml
                          </p>
                        </div>

                        {/* Primary Dispatch / Rider Simulation Controls */}
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            disabled={isMutating || !batch.dispatchable}
                            onClick={() => dispatchMutation.mutate(batch.batch_id)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-swiggy-orange px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-swiggy-orange-dark disabled:cursor-not-allowed disabled:bg-border-strong disabled:text-ink-muted"
                          >
                            <ShieldCheck className="h-4 w-4" />
                            Dispatch Simulated Rider
                          </button>

                          {batch.status === "assigned" && (
                            <button
                              type="button"
                              disabled={isMutating}
                              onClick={() =>
                                riderMutation.mutate({
                                  batchId: batch.batch_id,
                                  action: "pickup",
                                })
                              }
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-black px-5 py-2.5 text-sm font-extrabold text-white hover:bg-neutral-900"
                            >
                              <Truck className="h-4 w-4 text-swiggy-orange" />
                              Simulate Rider Pickup
                            </button>
                          )}

                          {batch.status === "picked_up" && (
                            <button
                              type="button"
                              disabled={isMutating}
                              onClick={() =>
                                riderMutation.mutate({
                                  batchId: batch.batch_id,
                                  action: "arrive",
                                })
                              }
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-status-green px-5 py-2.5 text-sm font-extrabold text-white hover:bg-status-mint-ink"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Simulate Arrival at Drop Point
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Deterministic Dispatch Gate Explanation */}
                      <div className="mt-5 rounded-2xl border border-border-subtle bg-surface-muted/50 p-4">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
                          Dispatch Gate Diagnostics
                        </p>
                        {batch.dispatchable ? (
                          <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-status-mint-ink">
                            <CheckCircle2 className="h-4 w-4 text-status-green" />
                            All 5 checks passed (threshold met, kitchen ready, capacity OK,
                            authorised drop point, open window).
                          </p>
                        ) : batch.status === "assigned" ||
                          batch.status === "picked_up" ||
                          batch.status === "at_drop_point" ||
                          batch.status === "completed" ? (
                          <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-status-mint-ink">
                            <Truck className="h-4 w-4 text-status-green" />
                            Batch already dispatched ({formatStatusLabel(batch.status)}).
                          </p>
                        ) : (
                          <ul className="mt-2 space-y-1.5 text-xs font-semibold text-amber-800">
                            {batch.blocking_reasons.map((reason) => (
                              <li key={reason} className="flex items-start gap-1.5">
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                                <span>{reason}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Audited Exception Override Bar */}
                      {batch.status !== "completed" && batch.status !== "failed" && (
                        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-border-subtle pt-4">
                          <input
                            type="text"
                            value={reasonText}
                            onChange={(e) =>
                              setOverrideReasonByBatch((prev) => ({
                                ...prev,
                                [batch.batch_id]: e.target.value,
                              }))
                            }
                            placeholder="Audit reason required for manual pause/resume (min 5 chars)"
                            className="min-w-64 flex-1 rounded-xl border border-border-strong px-3.5 py-2 text-xs font-medium text-ink-primary focus:border-swiggy-orange focus:outline-none"
                          />
                          {batch.status !== "paused" ? (
                            <button
                              type="button"
                              disabled={isMutating || reasonText.trim().length < 5}
                              onClick={() =>
                                overrideMutation.mutate({
                                  batchId: batch.batch_id,
                                  status: "paused",
                                  reason: reasonText.trim(),
                                })
                              }
                              className="cursor-pointer rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-extrabold text-amber-900 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Pause Batch
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isMutating || reasonText.trim().length < 5}
                              onClick={() =>
                                overrideMutation.mutate({
                                  batchId: batch.batch_id,
                                  status: batch.threshold_met ? "threshold_met" : "forming",
                                  reason: reasonText.trim(),
                                })
                              }
                              className="cursor-pointer rounded-xl bg-status-green px-4 py-2 text-xs font-extrabold text-white hover:bg-status-mint-ink disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Resume Batch
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </section>

            {/* Editable Unit Economics Simulator */}
            <UnitEconomicsCard />

            {/* Append-Only Security & Ops Audit Log */}
            {metrics && (
              <section className="rounded-3xl border border-border-subtle bg-white p-6 shadow-xs">
                <div className="flex items-center gap-2">
                  <ClipboardList className="h-5 w-5 text-swiggy-orange" />
                  <h2 className="text-lg font-extrabold text-ink-primary">
                    Recent Append-Only Audit Trail
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Redacted operational and PIN verification events (raw PINs and tokens are
                  never logged).
                </p>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border-subtle text-ink-muted">
                        <th className="pb-2.5 pr-4 font-bold">Timestamp</th>
                        <th className="pb-2.5 pr-4 font-bold">Entity</th>
                        <th className="pb-2.5 pr-4 font-bold">Action</th>
                        <th className="pb-2.5 font-bold">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {metrics.recent_audit_events.map((evt) => (
                        <tr key={evt.id}>
                          <td className="whitespace-nowrap py-2.5 pr-4 text-ink-muted">
                            {formatDateTime(evt.created_at)}
                          </td>
                          <td className="whitespace-nowrap py-2.5 pr-4 font-mono font-semibold text-ink-secondary">
                            {evt.entity_type}:{evt.entity_id.slice(0, 6)}
                          </td>
                          <td className="whitespace-nowrap py-2.5 pr-4 font-bold text-ink-primary">
                            {evt.action}
                          </td>
                          <td className="py-2.5 text-ink-secondary">{evt.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}