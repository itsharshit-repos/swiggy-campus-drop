import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { CAMPUS_WINDOWS } from "@/data/demoCatalog";

export function CampusWindowsGrid() {
  const [expanded, setExpanded] = useState(false);

  const visibleWindows = expanded ? CAMPUS_WINDOWS : CAMPUS_WINDOWS.slice(0, 7);

  return (
    <section id="campus-windows" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h2 className="text-2xl font-extrabold tracking-tight text-ink-primary">
        Campuses & scheduled drop windows
      </h2>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {visibleWindows.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-center rounded-xl border border-border-strong bg-white px-4 py-3.5 text-center text-sm font-semibold text-ink-secondary transition-colors hover:border-ink-secondary"
          >
            {item.label}
          </div>
        ))}

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-white px-4 py-3.5 text-sm font-bold text-swiggy-orange transition-colors hover:bg-swiggy-orange-soft/50"
        >
          {expanded ? (
            <>
              Show Less
              <ChevronUp className="h-4 w-4" />
            </>
          ) : (
            <>
              Show More
              <ChevronDown className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </section>
  );
}