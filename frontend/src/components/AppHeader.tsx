import { Link, useLocation, useNavigate } from "react-router-dom";
import { ShoppingBag, UserCheck } from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import type { DemoRole } from "@/types/api";

const ROLE_OPTIONS: Array<{ role: DemoRole; label: string; route: string }> = [
  { role: "student", label: "Student (Aarav)", route: "/" },
  { role: "restaurant_staff", label: "Restaurant Console", route: "/restaurant-console" },
  { role: "campus_ops", label: "Ops Dashboard", route: "/ops" },
  { role: "collection_attendant", label: "Attendant PIN", route: "/collection" },
];

export function AppHeader() {
  const { profile, signInAsRole, isAuthenticating } = useAuth();
  const { totalQuantity } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const handleRoleChange = async (nextRole: DemoRole) => {
    await signInAsRole(nextRole);
    const target = ROLE_OPTIONS.find((item) => item.role === nextRole);
    if (target) {
      navigate(target.route);
    }
  };

  return (
    <header className="border-b border-border-subtle bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-6">
          <Link to="/" className="focus:outline-none">
            <BrandLogo variant="on-light" />
          </Link>

          <nav className="hidden items-center gap-5 text-sm font-bold text-ink-secondary md:flex">
            <Link
              to="/"
              className={`transition-colors hover:text-swiggy-orange ${
                location.pathname === "/" ? "text-swiggy-orange" : ""
              }`}
            >
              Discover
            </Link>
            <Link
              to="/orders"
              className={`transition-colors hover:text-swiggy-orange ${
                location.pathname.startsWith("/orders") ? "text-swiggy-orange" : ""
              }`}
            >
              My Orders
            </Link>
            <Link
              to="/restaurant-console"
              className={`transition-colors hover:text-swiggy-orange ${
                location.pathname === "/restaurant-console" ? "text-swiggy-orange" : ""
              }`}
            >
              Kitchen
            </Link>
            <Link
              to="/ops"
              className={`transition-colors hover:text-swiggy-orange ${
                location.pathname === "/ops" ? "text-swiggy-orange" : ""
              }`}
            >
              Ops
            </Link>
            <Link
              to="/collection"
              className={`transition-colors hover:text-swiggy-orange ${
                location.pathname === "/collection" ? "text-swiggy-orange" : ""
              }`}
            >
              Collection
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {/* Verified Demo Role Switcher */}
          <div className="inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-ink-secondary">
            <UserCheck className="h-4 w-4 text-swiggy-orange" />
            <label htmlFor="demo-role-select" className="sr-only">
              Switch Demo Role
            </label>
            <select
              id="demo-role-select"
              disabled={isAuthenticating}
              value={profile?.role ?? ""}
              onChange={(e) => {
                if (e.target.value) {
                  void handleRoleChange(e.target.value as DemoRole);
                }
              }}
              className="cursor-pointer bg-transparent font-bold text-ink-primary focus:outline-none"
            >
              <option value="" disabled>
                {isAuthenticating ? "Signing in..." : "Select Demo Role"}
              </option>
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.role} value={opt.role}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <Link
            to="/cart"
            className="inline-flex items-center gap-2 rounded-xl bg-swiggy-orange px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-swiggy-orange-dark"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Cart</span>
            {totalQuantity > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-extrabold text-swiggy-orange">
                {totalQuantity}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}