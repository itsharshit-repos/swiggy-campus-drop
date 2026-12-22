import { useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";

import { ActiveDropsSection, type LiveDropCardItem } from "@/components/ActiveDropsSection";
import { CampusWindowsGrid } from "@/components/CampusWindowsGrid";
import { FoodCategoryCarousel } from "@/components/FoodCategoryCarousel";
import { Footer } from "@/components/Footer";
import { HeroSection } from "@/components/HeroSection";
import { WorkflowBanner } from "@/components/WorkflowBanner";
import {
  fetchBatchProgressByWindow,
  fetchCampuses,
  fetchHealth,
  fetchRestaurants,
  fetchWindows,
} from "@/lib/api";

export function LandingPage() {
  const [selectedCampusId, setSelectedCampusId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const { data: health, isLoading: healthLoading, isError: healthError } = useQuery({
    queryKey: ["health"],
    queryFn: fetchHealth,
  });

  const { data: campuses = [], isLoading: campusesLoading } = useQuery({
    queryKey: ["campuses"],
    queryFn: fetchCampuses,
  });

  const activeCampusId = selectedCampusId || campuses[0]?.id || "";
  const activeCampus = campuses.find((c) => c.id === activeCampusId);

  const { data: windows = [], isLoading: windowsLoading } = useQuery({
    queryKey: ["windows", activeCampusId],
    queryFn: () => fetchWindows(activeCampusId),
    enabled: Boolean(activeCampusId),
  });

  const { data: restaurants = [], isLoading: restaurantsLoading } = useQuery({
    queryKey: ["restaurants", activeCampusId],
    queryFn: () => fetchRestaurants(activeCampusId),
    enabled: Boolean(activeCampusId),
  });

  const batchQueries = useQueries({
    queries: windows.map((win) => ({
      queryKey: ["batch-by-window", win.id],
      queryFn: () => fetchBatchProgressByWindow(win.id),
      refetchInterval: 8000,
    })),
  });

  const liveDrops = useMemo<LiveDropCardItem[]>(() => {
    const restaurantById = new Map(restaurants.map((r) => [r.id, r]));
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const items: LiveDropCardItem[] = [];

    for (let index = 0; index < windows.length; index += 1) {
      const win = windows[index];
      const restaurant = restaurantById.get(win.restaurant_id);
      if (!restaurant) continue;

      const matchesCategory =
        !selectedCategory ||
        restaurant.cuisine.toLowerCase().includes(selectedCategory.toLowerCase());

      const matchesSearch =
        !normalizedQuery ||
        restaurant.name.toLowerCase().includes(normalizedQuery) ||
        restaurant.cuisine.toLowerCase().includes(normalizedQuery) ||
        win.label.toLowerCase().includes(normalizedQuery);

      if (matchesCategory && matchesSearch) {
        items.push({
          restaurant,
          window: win,
          progress: batchQueries[index]?.data,
        });
      }
    }

    return items;
  }, [windows, restaurants, batchQueries, searchQuery, selectedCategory]);

  const featured = liveDrops[0];

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-surface text-ink-primary">
      <HeroSection
        campuses={campuses}
        selectedCampusId={activeCampusId}
        onCampusChange={setSelectedCampusId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        health={health}
        healthLoading={healthLoading}
        healthError={healthError}
        featuredBatch={featured?.progress}
        featuredRestaurantId={featured?.restaurant.id}
        featuredWindowId={featured?.window.id}
        onSelectCardAction={scrollToSection}
      />

      <main>
        <FoodCategoryCarousel
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />

        <ActiveDropsSection
          drops={liveDrops}
          campusName={activeCampus?.name ?? ""}
          isLoading={campusesLoading || windowsLoading || restaurantsLoading}
          onResetFilters={() => {
            setSearchQuery("");
            setSelectedCategory(null);
          }}
        />

        <WorkflowBanner />

        <CampusWindowsGrid />
      </main>

      <Footer />
    </div>
  );
}