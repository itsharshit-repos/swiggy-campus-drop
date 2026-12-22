import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Clock, Star, Utensils } from "lucide-react";

import { formatPaise, formatShortTime } from "@/lib/format";
import type { BatchProgress, DeliveryWindow, Restaurant } from "@/types/api";

export interface LiveDropCardItem {
  restaurant: Restaurant;
  window: DeliveryWindow;
  progress?: BatchProgress;
}

interface ActiveDropsSectionProps {
  drops: LiveDropCardItem[];
  campusName: string;
  isLoading: boolean;
  onResetFilters: () => void;
}

export function ActiveDropsSection({
  drops,
  campusName,
  isLoading,
  onResetFilters,
}: ActiveDropsSectionProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const navigate = useNavigate();

  return (
    <section
      id="active-drops"
      className="mx-auto max-w-6xl border-t border-border-subtle px-4 py-12 sm:px-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink-primary">
            Discover active Campus Drops
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Live scheduled windows for{" "}
            <span className="font-semibold text-ink-secondary">
              {campusName || "North Campus (Demo)"}
            </span>
          </p>
        </div>

        <span className="rounded-full bg-surface-muted px-3.5 py-1.5 text-xs font-bold text-ink-secondary">
          {drops.length} {drops.length === 1 ? "active window" : "active windows"}
        </span>
      </div>

      {isLoading ? (
        <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-80 animate-pulse rounded-2xl border border-border-subtle bg-surface-muted/70"
            />
          ))}
        </div>
      ) : drops.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-border-subtle bg-surface-muted/50 p-10 text-center">
          <p className="text-base font-bold text-ink-primary">
            No matching drops found for this filter.
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Try clearing your search or category selection to view open campus windows.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 cursor-pointer rounded-xl bg-swiggy-orange px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-swiggy-orange-dark"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {drops.map(({ restaurant, window: dropWindow, progress }) => {
            const currentOrders = progress?.order_count ?? 0;
            const thresholdOrders = progress?.min_orders ?? dropWindow.min_orders;
            const thresholdMet = progress?.threshold_met ?? false;
            const remaining = Math.max(thresholdOrders - currentOrders, 0);
            const imageFailed = Boolean(failedImages[restaurant.id]);

            return (
              <article
                key={`${restaurant.id}-${dropWindow.id}`}
                onClick={() =>
                  navigate(`/restaurant/${restaurant.id}?window=${dropWindow.id}`)
                }
                className="group cursor-pointer overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="relative h-48 w-full overflow-hidden bg-surface-muted">
                  {restaurant.image_url && !imageFailed ? (
                    <img
                      src={restaurant.image_url}
                      alt={restaurant.name}
                      loading="lazy"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [restaurant.id]: true }))
                      }
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-ink-muted">
                      <Utensils className="h-10 w-10" />
                    </div>
                  )}

                  <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/25 to-transparent" />

                  <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2">
                    <h3 className="truncate text-lg font-extrabold text-white">
                      {restaurant.name}
                    </h3>
                    <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-white">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-status-green">
                        <Star className="h-3 w-3 fill-white text-white" />
                      </span>
                      {restaurant.rating.toFixed(1)}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 p-4">
                  <div className="space-y-1 text-xs text-ink-muted">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{restaurant.cuisine}</span>
                      <span className="shrink-0 font-semibold text-ink-secondary">
                        Cutoff {formatShortTime(dropWindow.cutoff_at)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{dropWindow.label}</span>
                      <span className="shrink-0 font-semibold text-ink-secondary">
                        {dropWindow.service_date}
                      </span>
                    </div>
                  </div>

                  {/* Primary Green Batch Progress Strip */}
                  <div className="flex items-center justify-between rounded-lg bg-status-green px-3 py-2 text-xs font-bold text-white">
                    <span className="inline-flex items-center gap-1.5">
                      {thresholdMet ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                      )}
                      {thresholdMet
                        ? `${currentOrders}/${thresholdOrders} orders • Batch unlocked`
                        : `${currentOrders}/${thresholdOrders} orders • ${remaining} to unlock`}
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold opacity-95">
                      Live
                    </span>
                  </div>

                  {/* Soft Mint Fee Strip */}
                  <div className="rounded-lg bg-status-mint px-3 py-2 text-xs font-semibold text-status-mint-ink">
                    Flat {formatPaise(dropWindow.drop_fee_paise)} Campus Drop fee • Individual
                    checkout
                  </div>

                  <div className="flex items-center justify-between pt-0.5 text-xs">
                    <span className="font-semibold text-accent-indigo">
                      One-time PIN collection at drop point
                    </span>
                    <span className="inline-flex items-center gap-1 font-extrabold text-swiggy-orange">
                      View Menu
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}