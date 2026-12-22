import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Utensils } from "lucide-react";

import { FOOD_CATEGORIES } from "@/data/demoCatalog";

interface FoodCategoryCarouselProps {
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
}

export function FoodCategoryCarousel({
  selectedCategory,
  onSelectCategory,
}: FoodCategoryCarouselProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const scrollByAmount = (direction: "left" | "right") => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const offset = direction === "left" ? -420 : 420;
    container.scrollBy({ left: offset, behavior: "smooth" });
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink-primary">
            Order our best campus food options
          </h2>
          {selectedCategory && (
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className="mt-1 cursor-pointer text-xs font-bold text-swiggy-orange hover:underline"
            >
              Filtering by {selectedCategory} — Clear filter
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Scroll categories left"
            onClick={() => scrollByAmount("left")}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface-muted text-ink-secondary transition-colors hover:bg-border-subtle"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Scroll categories right"
            onClick={() => scrollByAmount("right")}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface-muted text-ink-secondary transition-colors hover:bg-border-subtle"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        className="no-scrollbar mt-7 flex gap-6 overflow-x-auto pb-2"
      >
        {FOOD_CATEGORIES.map((category) => {
          const isActive = selectedCategory === category.name;
          const imageFailed = Boolean(failedImages[category.id]);

          return (
            <button
              key={category.id}
              type="button"
              onClick={() => onSelectCategory(isActive ? null : category.name)}
              className="group flex w-28 shrink-0 cursor-pointer flex-col items-center text-center"
            >
              <div
                className={`relative h-24 w-24 overflow-hidden rounded-full border-2 bg-surface-muted shadow-xs transition-all duration-200 group-hover:scale-105 ${
                  isActive
                    ? "border-swiggy-orange ring-2 ring-swiggy-orange/25"
                    : "border-border-subtle"
                }`}
              >
                {!imageFailed ? (
                  <img
                    src={category.imageUrl}
                    alt={category.name}
                    loading="lazy"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [category.id]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-ink-muted">
                    <Utensils className="h-7 w-7" />
                  </div>
                )}
              </div>
              <span
                className={`mt-3 text-sm font-semibold ${
                  isActive ? "text-swiggy-orange" : "text-ink-secondary"
                }`}
              >
                {category.name}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}