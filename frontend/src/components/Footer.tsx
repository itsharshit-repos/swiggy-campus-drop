import { BrandLogo } from "@/components/BrandLogo";

export function Footer() {
  return (
    <footer className="mt-8 bg-surface-muted py-14 text-ink-secondary">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <BrandLogo variant="on-light" />
          <p className="mt-3 text-sm text-ink-muted">
            Swiggy Thought 2.0 Concept Prototype
          </p>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-ink-muted">
            Built with synthetic demo data. Not an official Swiggy service; no real payments,
            live food orders, or rider dispatches are executed.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-extrabold text-ink-primary">Product</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-ink-muted">
            <li>
              <a href="#active-drops" className="hover:text-ink-primary">
                Active Drops
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="hover:text-ink-primary">
                Batch Engine Rules
              </a>
            </li>
            <li>
              <a href="#campus-windows" className="hover:text-ink-primary">
                Campus Windows
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="hover:text-ink-primary">
                Unit Economics Model
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-extrabold text-ink-primary">Role Consoles</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-ink-muted">
            <li>Student Ordering</li>
            <li>Restaurant Manifest</li>
            <li>Operations Dispatch Gate</li>
            <li>Collection Attendant PIN</li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-extrabold text-ink-primary">Engineering</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-ink-muted">
            <li>FastAPI + Pydantic v2</li>
            <li>Supabase Postgres + RLS</li>
            <li>Row-Locked Batching</li>
            <li>Hashed One-Time PINs</li>
          </ul>
        </div>
      </div>
    </footer>
  );
}