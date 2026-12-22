import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, MapPin, ShieldAlert } from "lucide-react";

import { PrototypeBanner } from "@/components/PrototypeBanner";
import { fetchHealth } from "@/lib/api";

export default function App() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["health"],
    queryFn: fetchHealth,
  });

  return (
    <div className="min-h-screen bg-surface-subtle text-ink-primary">
      <PrototypeBanner />

      <header className="border-b border-border-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-orange text-sm font-bold text-white">
              CD
            </span>
            <div>
              <h1 className="text-lg font-bold leading-tight">Campus Drops</h1>
              <p className="text-xs text-ink-muted">Pool the logistics, not the people.</p>
            </div>
          </div>

          <div className="text-xs font-medium">
            {isLoading && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-subtle px-3 py-1 text-ink-muted">
                <Clock className="h-3.5 w-3.5" />
                Checking API...
              </span>
            )}
            {data && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                API Online ({data.demo_mode ? "Demo Mode" : "Live"})
              </span>
            )}
            {isError && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-red-700 ring-1 ring-red-200">
                <ShieldAlert className="h-3.5 w-3.5" />
                API Offline (Start FastAPI on :8000)
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <section className="rounded-2xl border border-border-subtle bg-surface p-8 shadow-xs">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-brand-orange-dark">
            <MapPin className="h-3.5 w-3.5" />
            Scheduled Campus Pickup
          </div>

          <h2 className="mt-4 text-3xl font-bold tracking-tight">
            Order individually. Deliver as one campus batch.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">
            Select your campus, restaurant, and delivery window. Each student pays independently—no
            shared carts or friend coordination required. Once the batch meets its minimum threshold
            and capacity checks, the order dispatches to your authorized campus collection point.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border-subtle bg-surface-subtle p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Demo Campus
              </p>
              <p className="mt-1 text-base font-bold">North Campus</p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-surface-subtle p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Next Collection
              </p>
              <p className="mt-1 text-base font-bold">9:30 PM (Cutoff 8:45 PM)</p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-surface-subtle p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Campus Drop Fee
              </p>
              <p className="mt-1 text-base font-bold">Rs. 8 (Simulated)</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}