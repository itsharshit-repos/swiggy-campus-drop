import { useState } from "react";
import { CheckCircle2, Clock, Star, Utensils } from "lucide-react";

import type { DropRestaurant } from "@/data/demoCatalog";

interface ActiveDropsSectionProps {
  restaurants: DropRestaurant[];
  selectedCampus: string;
  onResetFilters: () => void;
}

export function ActiveDropsSection({
  restaurants,
  selectedCampus,
  onResetFilters,
}: ActiveDropsSectionProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);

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
            Showing scheduled batches for{" "}
            <span className="font-semibold text-ink-secondary">{selectedCampus}</span>
          </p>
        </div>

        <span className="rounded-full bg-surface-muted px-3.5 py-1.5 text-xs font-bold text-ink-secondary">
          {restaurants.length} {restaurants.length === 1 ? "kitchen" : "kitchens"} open
        </span>
      </div>

      {restaurants.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-border-subtle bg-surface-muted/50 p-10 text-center">
          <p className="text-base font-bold text-ink-primary">
            No matching drops found for this filter.
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Try clearing your search or category selection to view all open batches.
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
          {restaurants.map((restaurant) => {
            const thresholdMet = restaurant.currentOrders >= restaurant.thresholdOrders;
            const remaining = Math.max(restaurant.thresholdOrders - restaurant.currentOrders, 0);
            const isSelected = selectedRestaurantId === restaurant.id;
            const imageFailed = Boolean(failedImages[restaurant.id]);

            return (
              <article
                key={restaurant.id}
                onClick={() =>
                  setSelectedRestaurantId(isSelected ? null : restaurant.id)
                }
                className={`group cursor-pointer overflow-hidden rounded-2xl border bg-white transition-all duration-200 hover:shadow-lg ${
                  isSelected
                    ? "border-swiggy-orange ring-2 ring-swiggy-orange/20"
                    : "border-border-subtle shadow-xs"
                }`}
              >
                {/* Photo Header with Bottom Dark Scrim */}
                <div className="relative h-48 w-full overflow-hidden bg-surface-muted">
                  {!imageFailed ? (
                    <img
                      src={restaurant.imageUrl}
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

                {/* Card Body */}
                <div className="space-y-3 p-4">
                  <div className="space-y-1 text-xs text-ink-muted">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{restaurant.cuisine}</span>
                      <span className="shrink-0 font-semibold text-ink-secondary">
                        Rs. {restaurant.avgMealPriceRupees} avg meal
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{restaurant.dropPoint}</span>
                      <span className="shrink-0 font-semibold text-ink-secondary">
                        {restaurant.windowLabel}
                      </span>
                    </div>
                  </div>

                  {/* Primary Green Status Strip */}
                  <div className="flex items-center justify-between rounded-lg bg-status-green px-3 py-2 text-xs font-bold text-white">
                    <span className="inline-flex items-center gap-1.5">
                      {thresholdMet ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                      )}
                      {thresholdMet
                        ? `${restaurant.currentOrders}/${restaurant.thresholdOrders} orders • Batch unlocked`
                        : `${restaurant.currentOrders}/${restaurant.thresholdOrders} orders • ${remaining} to unlock`}
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold opacity-95">
                      {restaurant.cutoffLabel}
                    </span>
                  </div>

                  {/* Soft Mint Fee Strip */}
                  <div className="rounded-lg bg-status-mint px-3 py-2 text-xs font-semibold text-status-mint-ink">
                    Flat Rs. {restaurant.dropFeeRupees} Campus Drop fee • Independent checkout
                  </div>

                  {/* Subtle Footer Note */}
                  <div className="flex items-center justify-between pt-0.5 text-xs">
                    <span className="font-semibold text-accent-indigo">
                      One-time PIN collection at drop point
                    </span>
                    {isSelected && (
                      <span className="font-bold text-swiggy-orange">Menu in M2</span>
                    )}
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