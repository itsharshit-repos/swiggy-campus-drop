import { CheckCircle2, Clock, Package, ShieldCheck } from "lucide-react";

import { formatStatusLabel } from "@/lib/format";
import type { BatchProgress } from "@/types/api";

interface BatchProgressCardProps {
  progress: BatchProgress;
  windowLabel?: string;
}

export function BatchProgressCard({ progress, windowLabel }: BatchProgressCardProps) {
  const fillPercent = Math.min(
    Math.round((progress.order_count / Math.max(progress.min_orders, 1)) * 100),
    100
  );
  const weightPercent = Math.min(
    Math.round((progress.total_weight_g / Math.max(progress.max_weight_g, 1)) * 100),
    100
  );

  return (
    <div className="rounded-2xl border border-border-subtle bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-swiggy-orange-soft px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-swiggy-orange">
            <Package className="h-3.5 w-3.5" />
            {windowLabel ?? "Scheduled Campus Batch"}
          </span>
          <h3 className="mt-2.5 text-lg font-extrabold text-ink-primary">
            {progress.order_count} / {progress.min_orders} orders in batch
          </h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            Aggregate count only — other students' identities and items are never shared.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
            progress.threshold_met
              ? "bg-status-green text-white"
              : "bg-status-mint text-status-mint-ink"
          }`}
        >
          {progress.threshold_met ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <Clock className="h-3.5 w-3.5" />
          )}
          {formatStatusLabel(progress.status)}
        </span>
      </div>

      {/* Order Threshold Progress Bar */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
          <span>
            {progress.threshold_met
              ? "Minimum threshold reached — batch unlocked for kitchen prep"
              : `${progress.orders_remaining} more ${
                  progress.orders_remaining === 1 ? "order" : "orders"
                } needed to unlock dispatch`}
          </span>
          <span>{fillPercent}%</span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-status-green transition-all duration-300"
            style={{ width: `${fillPercent}%` }}
          />
        </div>
      </div>

      {/* Capacity & Dispatch Gate Footer */}
      <div className="mt-4 grid gap-3 border-t border-border-subtle pt-4 text-xs sm:grid-cols-2">
        <div className="rounded-xl bg-surface-muted/70 px-3.5 py-2.5">
          <span className="font-semibold text-ink-muted">Rider Carrier Capacity</span>
          <p className="mt-0.5 font-bold text-ink-primary">
            {(progress.total_weight_g / 1000).toFixed(2)} kg /{" "}
            {(progress.max_weight_g / 1000).toFixed(1)} kg ({weightPercent}%)
          </p>
        </div>
        <div className="rounded-xl bg-surface-muted/70 px-3.5 py-2.5">
          <span className="font-semibold text-ink-muted">Dispatch Gate</span>
          <p className="mt-0.5 flex items-center gap-1.5 font-bold text-ink-primary">
            <ShieldCheck
              className={`h-4 w-4 ${
                progress.dispatchable ? "text-status-green" : "text-swiggy-orange"
              }`}
            />
            {progress.dispatchable
              ? "All checks passed — ready for rider"
              : progress.blocking_reasons[0] ?? "Waiting for gate checks"}
          </p>
        </div>
      </div>
    </div>
  );
}