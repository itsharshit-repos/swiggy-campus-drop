import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  MapPin,
  Package,
  Search,
  ShieldAlert,
  ShieldCheck,
  Store,
} from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { DEMO_CAMPUSES } from "@/data/demoCatalog";
import type { HealthResponse } from "@/lib/api";

interface HeroSectionProps {
  selectedCampus: string;
  onCampusChange: (campus: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  health?: HealthResponse;
  healthLoading: boolean;
  healthError: boolean;
  onSelectCardAction: (sectionId: string) => void;
}

export function HeroSection({
  selectedCampus,
  onCampusChange,
  searchQuery,
  onSearchChange,
  health,
  healthLoading,
  healthError,
  onSelectCardAction,
}: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden bg-swiggy-orange pb-16 pt-5 text-white">
      {/* Top Integrated Navigation Bar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6">
        <BrandLogo variant="on-orange" />

        <nav className="hidden items-center gap-7 text-sm font-bold text-white md:flex">
          <a href="#active-drops" className="transition-opacity hover:opacity-85">
            Active Drops
          </a>
          <a href="#how-it-works" className="transition-opacity hover:opacity-85">
            How it Works
          </a>
          <a href="#campus-windows" className="transition-opacity hover:opacity-85">
            Drop Windows
          </a>

          <a
            href="#how-it-works"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/80 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-white/10"
          >
            Role Consoles
            <ArrowUpRight className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={() => onSelectCardAction("how-it-works")}
            className="cursor-pointer rounded-xl bg-black px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-neutral-900"
          >
            Demo Sign in
          </button>
        </nav>

        {/* Compact API Status Indicator for Mobile / Dev */}
        <div className="md:hidden">
          {health && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
              <CheckCircle2 className="h-3.5 w-3.5" />
              API Online
            </span>
          )}
        </div>
      </header>

      {/* Main Centered Headline + Search Controls */}
      <div className="mx-auto mt-12 max-w-4xl px-4 text-center sm:mt-16 sm:px-6">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-black/15 px-3.5 py-1 text-xs font-semibold text-white">
          {healthLoading && (
            <>
              <Clock className="h-3.5 w-3.5" />
              Connecting to Campus Drops API...
            </>
          )}
          {health && (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-status-mint" />
              API Online • {health.demo_mode ? "Synthetic Demo Mode" : "Live"} • Flat Rs. 8 Drop Fee
            </>
          )}
          {healthError && (
            <>
              <ShieldAlert className="h-3.5 w-3.5 text-amber-200" />
              API Offline (Start FastAPI on :8000) • Showing Demo Preview
            </>
          )}
        </div>

        <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
          Order individually. Deliver as
          <br className="hidden sm:inline" /> one campus batch.
        </h1>

        {/* Dual Swiggy-Style White Input Bar */}
        <div className="mx-auto mt-8 flex max-w-3xl flex-col gap-3 sm:flex-row">
          {/* Campus Location Selector */}
          <div className="relative flex flex-1 items-center rounded-2xl bg-white px-4 py-3.5 shadow-sm sm:max-w-xs">
            <MapPin className="mr-2.5 h-5 w-5 shrink-0 text-swiggy-orange" />
            <label htmlFor="campus-select" className="sr-only">
              Select Campus Drop Point
            </label>
            <select
              id="campus-select"
              value={selectedCampus}
              onChange={(e) => onCampusChange(e.target.value)}
              className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-sm font-semibold text-ink-secondary focus:outline-none"
            >
              {DEMO_CAMPUSES.map((campus) => (
                <option key={campus} value={campus}>
                  {campus}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 h-4 w-4 text-ink-secondary" />
          </div>

          {/* Search Bar */}
          <div className="relative flex flex-[1.5] items-center rounded-2xl bg-white px-4 py-3.5 shadow-sm">
            <label htmlFor="drop-search" className="sr-only">
              Search for restaurant, meal, or drop window
            </label>
            <input
              id="drop-search"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search for restaurant, dish or drop window"
              className="w-full bg-transparent pr-8 text-sm font-medium text-ink-primary placeholder:text-ink-muted focus:outline-none"
            />
            <Search className="pointer-events-none absolute right-4 h-5 w-5 text-ink-muted" />
          </div>
        </div>
      </div>

      {/* Three Swiggy-Style White Action Cards */}
      <div className="mx-auto mt-12 grid max-w-6xl gap-6 px-4 sm:grid-cols-3 sm:px-6">
        {/* Card 1 */}
        <button
          type="button"
          onClick={() => onSelectCardAction("active-drops")}
          className="group relative flex min-h-60 cursor-pointer flex-col justify-between overflow-hidden rounded-3xl bg-white p-6 text-left shadow-md transition-transform duration-200 hover:-translate-y-1"
        >
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink-secondary">
              CAMPUS DROPS
            </h2>
            <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-ink-muted">
              SCHEDULED BATCH MEALS
            </p>
            <span className="mt-3 inline-block rounded-full bg-linear-to-r from-swiggy-orange-soft to-transparent px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-swiggy-orange">
              FLAT RS. 8 DROP FEE
            </span>
          </div>

          <div className="mt-6 flex items-end justify-between">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-swiggy-orange text-white transition-transform group-hover:translate-x-1">
              <ArrowRight className="h-5 w-5" />
            </span>
            <div className="rounded-2xl bg-surface-muted p-3.5 text-swiggy-orange">
              <Package className="h-9 w-9 stroke-[1.75]" />
            </div>
          </div>
        </button>

        {/* Card 2 */}
        <button
          type="button"
          onClick={() => onSelectCardAction("active-drops")}
          className="group relative flex min-h-60 cursor-pointer flex-col justify-between overflow-hidden rounded-3xl bg-white p-6 text-left shadow-md transition-transform duration-200 hover:-translate-y-1"
        >
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink-secondary">
              9:30 PM BATCH
            </h2>
            <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-ink-muted">
              CAMPUS KITCHEN • CUTOFF 8:45 PM
            </p>
            <span className="mt-3 inline-block rounded-full bg-linear-to-r from-status-mint to-transparent px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-status-mint-ink">
              15 / 16 ORDERS • 1 LEFT
            </span>
          </div>

          <div className="mt-6 flex items-end justify-between">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-swiggy-orange text-white transition-transform group-hover:translate-x-1">
              <ArrowRight className="h-5 w-5" />
            </span>
            <div className="rounded-2xl bg-surface-muted p-3.5 text-status-green">
              <Clock className="h-9 w-9 stroke-[1.75]" />
            </div>
          </div>
        </button>

        {/* Card 3 */}
        <button
          type="button"
          onClick={() => onSelectCardAction("how-it-works")}
          className="group relative flex min-h-60 cursor-pointer flex-col justify-between overflow-hidden rounded-3xl bg-white p-6 text-left shadow-md transition-transform duration-200 hover:-translate-y-1"
        >
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink-secondary">
              OPS & PIN PICKUP
            </h2>
            <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-ink-muted">
              KITCHEN • OPS • ATTENDANT
            </p>
            <span className="mt-3 inline-block rounded-full bg-linear-to-r from-swiggy-orange-soft to-transparent px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-swiggy-orange">
              ONE-TIME CODE HANDOFF
            </span>
          </div>

          <div className="mt-6 flex items-end justify-between">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-swiggy-orange text-white transition-transform group-hover:translate-x-1">
              <ArrowRight className="h-5 w-5" />
            </span>
            <div className="flex items-center gap-2 rounded-2xl bg-surface-muted p-3.5 text-ink-secondary">
              <Store className="h-7 w-7 stroke-[1.75]" />
              <ShieldCheck className="h-7 w-7 stroke-[1.75] text-swiggy-orange" />
            </div>
          </div>
        </button>
      </div>
    </section>
  );
}