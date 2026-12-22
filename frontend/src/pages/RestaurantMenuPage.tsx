import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Clock, Minus, Plus, ShoppingBag, Star } from "lucide-react";

import { AppHeader } from "@/components/AppHeader";
import { BatchProgressCard } from "@/components/BatchProgressCard";
import { Footer } from "@/components/Footer";
import { useCart } from "@/context/CartContext";
import {
  fetchBatchProgressByWindow,
  fetchCampuses,
  fetchRestaurantMenu,
  fetchRestaurants,
  fetchWindows,
} from "@/lib/api";
import { formatPaise } from "@/lib/format";

export function RestaurantMenuPage() {
  const { id: restaurantId = "" } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [vegOnly, setVegOnly] = useState(false);
  const navigate = useNavigate();

  const {
    addItem,
    decrementItem,
    getItemQuantity,
    totalQuantity,
    itemTotalPaise,
    restaurant: cartRestaurant,
  } = useCart();

  const { data: campuses = [] } = useQuery({
    queryKey: ["campuses"],
    queryFn: fetchCampuses,
  });
  const campus = campuses[0];

  const { data: restaurants = [], isLoading: restaurantsLoading } = useQuery({
    queryKey: ["restaurants", campus?.id],
    queryFn: () => fetchRestaurants(campus!.id),
    enabled: Boolean(campus?.id),
  });
  const restaurant = restaurants.find((r) => r.id === restaurantId);

  const { data: allWindows = [] } = useQuery({
    queryKey: ["windows", campus?.id],
    queryFn: () => fetchWindows(campus!.id),
    enabled: Boolean(campus?.id),
  });

  const restaurantWindows = useMemo(
    () => allWindows.filter((w) => w.restaurant_id === restaurantId),
    [allWindows, restaurantId]
  );

  const requestedWindowId = searchParams.get("window");
  const activeWindow =
    restaurantWindows.find((w) => w.id === requestedWindowId) ?? restaurantWindows[0];

  const { data: menuItems = [], isLoading: menuLoading } = useQuery({
    queryKey: ["menu", restaurantId],
    queryFn: () => fetchRestaurantMenu(restaurantId),
    enabled: Boolean(restaurantId),
  });

  const { data: batchProgress } = useQuery({
    queryKey: ["batch-by-window", activeWindow?.id],
    queryFn: () => fetchBatchProgressByWindow(activeWindow!.id),
    enabled: Boolean(activeWindow?.id),
    refetchInterval: 5000,
  });

  const visibleMenu = useMemo(
    () => (vegOnly ? menuItems.filter((item) => item.is_veg) : menuItems),
    [menuItems, vegOnly]
  );

  const isLoading = restaurantsLoading || menuLoading;

  return (
    <div className="min-h-screen bg-surface-muted/40 text-ink-primary">
      <AppHeader />

      <main className="mx-auto max-w-4xl px-4 pb-28 pt-6 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Campus Drops
        </Link>

        {isLoading ? (
          <div className="mt-6 space-y-4">
            <div className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
            <div className="h-44 animate-pulse rounded-2xl bg-surface-muted" />
          </div>
        ) : !restaurant ? (
          <div className="mt-6 rounded-2xl border border-border-subtle bg-white p-8 text-center">
            <p className="text-base font-bold">Restaurant not found.</p>
            <Link
              to="/"
              className="mt-4 inline-block rounded-xl bg-swiggy-orange px-5 py-2.5 text-sm font-bold text-white"
            >
              Return Home
            </Link>
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            {/* Swiggy-Style Restaurant Summary Card */}
            <section className="rounded-3xl border border-border-subtle bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
                    {restaurant.name}
                  </h1>
                  <p className="mt-1 text-sm font-medium text-ink-muted">
                    {restaurant.cuisine}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-ink-secondary">
                    {campus?.name} • Scheduled Campus Pickup
                  </p>
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle px-3 py-2 text-sm font-extrabold text-status-green">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-status-green">
                    <Star className="h-3 w-3 fill-white text-white" />
                  </span>
                  {restaurant.rating.toFixed(1)}
                </div>
              </div>

              {/* Delivery Window Selector Pills */}
              {restaurantWindows.length > 0 && (
                <div className="mt-5 border-t border-border-subtle pt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Select Scheduled Collection Window
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2.5">
                    {restaurantWindows.map((win) => {
                      const selected = win.id === activeWindow?.id;
                      return (
                        <button
                          key={win.id}
                          type="button"
                          onClick={() => setSearchParams({ window: win.id })}
                          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                            selected
                              ? "border-swiggy-orange bg-swiggy-orange-soft text-swiggy-orange"
                              : "border-border-strong bg-white text-ink-secondary hover:border-ink-secondary"
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          <span>{win.label}</span>
                          <span className="text-[11px] font-semibold opacity-80">
                            <Clock className="h-3.5 w-3.5" />
                            <span>{win.label}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Live Aggregate Batch Progress */}
            {batchProgress && (
              <BatchProgressCard
                progress={batchProgress}
                windowLabel={activeWindow?.label}
              />
            )}

            {/* Menu List */}
            <section className="rounded-3xl border border-border-subtle bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
                <div>
                  <h2 className="text-xl font-extrabold text-ink-primary">
                    Menu ({visibleMenu.length})
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Individual packaging • Flat{" "}
                    {formatPaise(activeWindow?.drop_fee_paise ?? 800)} drop fee
                  </p>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-strong px-3 py-1.5 text-xs font-bold text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={vegOnly}
                    onChange={(e) => setVegOnly(e.target.checked)}
                    className="h-4 w-4 accent-status-green"
                  />
                  Veg Only
                </label>
              </div>

              <div className="divide-y divide-border-subtle">
                {visibleMenu.map((item) => {
                  const qty =
                    cartRestaurant?.id === restaurant.id ? getItemQuantity(item.id) : 0;

                  return (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-4 py-5"
                    >
                      <div className="min-w-0 flex-1">
                        {/* Indian Standard Veg / Non-Veg Square Mark */}
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex h-4 w-4 items-center justify-center rounded-xs border ${
                              item.is_veg
                                ? "border-status-green"
                                : "border-red-600"
                            }`}
                            aria-label={item.is_veg ? "Vegetarian" : "Non-vegetarian"}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${
                                item.is_veg ? "bg-status-green" : "bg-red-600"
                              }`}
                            />
                          </span>
                          <span className="text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                            {item.category}
                          </span>
                        </div>

                        <h3 className="mt-1.5 text-base font-extrabold text-ink-primary">
                          {item.name}
                        </h3>
                        <p className="mt-0.5 text-sm font-bold text-ink-secondary">
                          {formatPaise(item.price_paise)}
                        </p>
                        {item.description && (
                          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                            {item.description}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] font-medium text-ink-muted">
                          Pack size: {item.package_weight_g}g • {item.package_volume_ml}ml
                        </p>
                      </div>

                      {/* Swiggy-Style White/Green ADD Counter Button */}
                      <div className="shrink-0 pt-2">
                        {qty === 0 ? (
                          <button
                            type="button"
                            disabled={!activeWindow || !campus}
                            onClick={() => {
                              if (!activeWindow || !campus) return;
                              addItem(item, {
                                campusId: campus.id,
                                campusName: campus.name,
                                restaurant,
                                window: activeWindow,
                              });
                            }}
                            className="w-28 cursor-pointer rounded-xl border border-border-strong bg-white py-2 text-sm font-extrabold text-status-green shadow-xs transition-colors hover:bg-status-mint/40 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            ADD
                          </button>
                        ) : (
                          <div className="inline-flex w-28 items-center justify-between rounded-xl border border-status-green bg-white px-2 py-1.5 text-sm font-extrabold text-status-green shadow-xs">
                            <button
                              type="button"
                              aria-label={`Remove one ${item.name}`}
                              onClick={() => decrementItem(item.id)}
                              className="cursor-pointer rounded-md p-1 hover:bg-status-mint/50"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span>{qty}</span>
                            <button
                              type="button"
                              aria-label={`Add one more ${item.name}`}
                              onClick={() => {
                                if (!activeWindow || !campus) return;
                                addItem(item, {
                                  campusId: campus.id,
                                  campusName: campus.name,
                                  restaurant,
                                  window: activeWindow,
                                });
                              }}
                              className="cursor-pointer rounded-md p-1 hover:bg-status-mint/50"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Sticky Swiggy-Style Bottom View Cart Bar */}
      {totalQuantity > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-40 mx-auto max-w-4xl px-4 sm:px-6">
          <button
            type="button"
            onClick={() => navigate("/cart")}
            className="flex w-full cursor-pointer items-center justify-between rounded-2xl bg-status-green px-5 py-4 text-white shadow-xl transition-colors hover:bg-status-mint-ink"
          >
            <div className="flex items-center gap-3 text-left">
              <ShoppingBag className="h-5 w-5" />
              <div>
                <p className="text-sm font-extrabold">
                  {totalQuantity} {totalQuantity === 1 ? "item" : "items"} |{" "}
                  {formatPaise(itemTotalPaise)}
                </p>
                <p className="text-xs opacity-90">
                  Plus flat {formatPaise(activeWindow?.drop_fee_paise ?? 800)} Campus Drop fee
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold">
              View Cart
              <ArrowRight className="h-4 w-4" />
            </span>
          </button>
        </div>
      )}

      <Footer />
    </div>
  );
}