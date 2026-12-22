import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Package, UserCheck } from "lucide-react";

import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/context/AuthContext";
import { fetchMyOrders } from "@/lib/api";
import { formatDateTime, formatPaise, formatStatusLabel } from "@/lib/format";

export function OrdersListPage() {
  const { token, profile, signInAsRole, isAuthenticating } = useAuth();
  const isStudent = Boolean(token && profile?.role === "student");

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["my-orders", profile?.user_id],
    queryFn: () => fetchMyOrders(token!),
    enabled: isStudent,
    refetchInterval: 6000,
  });

  return (
    <div className="min-h-screen bg-surface-muted/40 text-ink-primary">
      <AppHeader />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink-primary">
              My Campus Drop Orders
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Track your individual order status, batch threshold progress, and one-time pickup
              PIN.
            </p>
          </div>
          <Link
            to="/"
            className="rounded-xl bg-swiggy-orange px-4 py-2.5 text-xs font-extrabold text-white hover:bg-swiggy-orange-dark"
          >
            Place New Order
          </Link>
        </div>

        {!isStudent ? (
          <div className="mt-6 rounded-3xl border border-border-subtle bg-white p-10 text-center shadow-xs">
            <UserCheck className="mx-auto h-10 w-10 text-swiggy-orange" />
            <h2 className="mt-3 text-lg font-extrabold text-ink-primary">
              Sign in as Demo Student (Aarav)
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Orders are protected by server-side authentication and ownership checks (BOLA).
            </p>
            <button
              type="button"
              disabled={isAuthenticating}
              onClick={() => void signInAsRole("student")}
              className="mt-5 cursor-pointer rounded-xl bg-black px-6 py-3 text-sm font-bold text-white hover:bg-neutral-900"
            >
              {isAuthenticating ? "Signing in..." : "Sign in as Aarav (Student)"}
            </button>
          </div>
        ) : isLoading ? (
          <div className="mt-6 space-y-4">
            <div className="h-28 animate-pulse rounded-2xl bg-surface-muted" />
            <div className="h-28 animate-pulse rounded-2xl bg-surface-muted" />
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-border-subtle bg-white p-10 text-center shadow-xs">
            <Package className="mx-auto h-10 w-10 text-ink-muted" />
            <p className="mt-3 text-base font-extrabold text-ink-primary">No orders placed yet</p>
            <p className="mt-1 text-sm text-ink-muted">
              Order from Campus Kitchen to push the 9:30 PM batch from 15/16 to 16/16.
            </p>
            <Link
              to="/"
              className="mt-5 inline-block rounded-xl bg-swiggy-orange px-5 py-2.5 text-sm font-bold text-white"
            >
              Browse Campus Drops
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {orders.map((order) => (
              <Link
                key={order.id}
                to={`/orders/${order.id}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-white p-5 shadow-xs transition-all hover:border-swiggy-orange hover:shadow-md"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-extrabold text-ink-secondary">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span className="rounded-full bg-status-mint px-2.5 py-0.5 text-xs font-bold text-status-mint-ink">
                      {formatStatusLabel(order.status)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-ink-primary">
                    {order.items
                      .map((item) => `${item.item_name_snapshot} x${item.quantity}`)
                      .join(", ")}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Placed {formatDateTime(order.created_at)} • Total{" "}
                    {formatPaise(order.total_paise)}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-swiggy-orange">
                  Track Order
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}