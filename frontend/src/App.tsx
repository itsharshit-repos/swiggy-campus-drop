import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { ActiveDropsSection } from "@/components/ActiveDropsSection";
import { CampusWindowsGrid } from "@/components/CampusWindowsGrid";
import { FoodCategoryCarousel } from "@/components/FoodCategoryCarousel";
import { Footer } from "@/components/Footer";
import { HeroSection } from "@/components/HeroSection";
import { PrototypeBanner } from "@/components/PrototypeBanner";
import { WorkflowBanner } from "@/components/WorkflowBanner";
import { ACTIVE_DROP_RESTAURANTS, DEMO_CAMPUSES } from "@/data/demoCatalog";
import { fetchHealth } from "@/lib/api";

export default function App() {
  const [selectedCampus, setSelectedCampus] = useState<string>(DEMO_CAMPUSES[0]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const { data: health, isLoading: healthLoading, isError: healthError } = useQuery({
    queryKey: ["health"],
    queryFn: fetchHealth,
  });

  const filteredRestaurants = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return ACTIVE_DROP_RESTAURANTS.filter((restaurant) => {
      const matchesCategory =
        !selectedCategory || restaurant.tags.includes(selectedCategory);

      const matchesSearch =
        !normalizedQuery ||
        restaurant.name.toLowerCase().includes(normalizedQuery) ||
        restaurant.cuisine.toLowerCase().includes(normalizedQuery) ||
        restaurant.windowLabel.toLowerCase().includes(normalizedQuery) ||
        restaurant.dropPoint.toLowerCase().includes(normalizedQuery);

      return matchesCategory && matchesSearch;
    });
  }, [searchQuery, selectedCategory]);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    element?.scrollIntoView({ behavior: "smooth" });
  };

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedCategory(null);
  };

  return (
    <div className="min-h-screen bg-surface text-ink-primary">
      <PrototypeBanner />

      <HeroSection
        selectedCampus={selectedCampus}
        onCampusChange={setSelectedCampus}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        health={health}
        healthLoading={healthLoading}
        healthError={healthError}
        onSelectCardAction={scrollToSection}
      />

      <main>
        <FoodCategoryCarousel
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />

        <ActiveDropsSection
          restaurants={filteredRestaurants}
          selectedCampus={selectedCampus}
          onResetFilters={resetFilters}
        />

        <WorkflowBanner />

        <CampusWindowsGrid />
      </main>

      <Footer />
    </div>
  );
}