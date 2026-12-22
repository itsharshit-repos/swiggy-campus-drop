export interface FoodCategory {
  id: string;
  name: string;
  imageUrl: string;
}

export interface DropRestaurant {
  id: string;
  name: string;
  cuisine: string;
  avgMealPriceRupees: number;
  dropPoint: string;
  windowLabel: string;
  cutoffLabel: string;
  rating: number;
  currentOrders: number;
  thresholdOrders: number;
  dropFeeRupees: number;
  imageUrl: string;
  tags: string[];
}

export interface CampusWindowOption {
  id: string;
  campusName: string;
  label: string;
  active: boolean;
}

export const DEMO_CAMPUSES = [
  "North Campus — Main Hostel Gate",
  "North Campus — Academic Block B",
  "South Campus — Girls Hostel Lawn",
];

export const FOOD_CATEGORIES: FoodCategory[] = [
  {
    id: "north-indian",
    name: "North Indian",
    imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=320&q=80",
  },
  {
    id: "biryani",
    name: "Biryani",
    imageUrl: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=320&q=80",
  },
  {
    id: "chinese",
    name: "Chinese",
    imageUrl: "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=320&q=80",
  },
  {
    id: "burgers",
    name: "Burgers",
    imageUrl: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=320&q=80",
  },
  {
    id: "pizzas",
    name: "Pizzas",
    imageUrl: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=320&q=80",
  },
  {
    id: "rolls",
    name: "Rolls & Wraps",
    imageUrl: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=320&q=80",
  },
  {
    id: "paratha",
    name: "Paratha",
    imageUrl: "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=320&q=80",
  },
  {
    id: "pasta",
    name: "Pasta",
    imageUrl: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=320&q=80",
  },
  {
    id: "desserts",
    name: "Desserts",
    imageUrl: "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=320&q=80",
  },
  {
    id: "dosa",
    name: "South Indian",
    imageUrl: "https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=320&q=80",
  },
  {
    id: "noodles",
    name: "Noodles",
    imageUrl: "https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=320&q=80",
  },
  {
    id: "snacks",
    name: "Late Snacks",
    imageUrl: "https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=320&q=80",
  },
];

export const ACTIVE_DROP_RESTAURANTS: DropRestaurant[] = [
  {
    id: "campus-kitchen",
    name: "Campus Kitchen",
    cuisine: "North Indian • Thalis • Biryani",
    avgMealPriceRupees: 175,
    dropPoint: "North Campus Main Gate",
    windowLabel: "9:30 PM Drop",
    cutoffLabel: "8:45 PM cutoff",
    rating: 4.5,
    currentOrders: 15,
    thresholdOrders: 16,
    dropFeeRupees: 8,
    imageUrl: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80",
    tags: ["North Indian", "Biryani", "Paratha"],
  },
  {
    id: "wok-express-demo",
    name: "Hostel Wok & Bowls",
    cuisine: "Chinese • Noodles • Fried Rice",
    avgMealPriceRupees: 160,
    dropPoint: "North Campus Main Gate",
    windowLabel: "9:30 PM Drop",
    cutoffLabel: "8:45 PM cutoff",
    rating: 4.3,
    currentOrders: 16,
    thresholdOrders: 16,
    dropFeeRupees: 8,
    imageUrl: "https://images.unsplash.com/photo-1552611052-33e04de081de?auto=format&fit=crop&w=800&q=80",
    tags: ["Chinese", "Noodles"],
  },
  {
    id: "roll-station-demo",
    name: "Kathi & Burger Co.",
    cuisine: "Rolls & Wraps • Burgers • Fries",
    avgMealPriceRupees: 145,
    dropPoint: "Academic Block B Point",
    windowLabel: "11:00 PM Drop",
    cutoffLabel: "10:15 PM cutoff",
    rating: 4.2,
    currentOrders: 11,
    thresholdOrders: 16,
    dropFeeRupees: 8,
    imageUrl: "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80",
    tags: ["Burgers", "Rolls & Wraps", "Late Snacks"],
  },
  {
    id: "crust-canteen-demo",
    name: "Night Crust Pizzeria",
    cuisine: "Pizzas • Pasta • Desserts",
    avgMealPriceRupees: 199,
    dropPoint: "North Campus Main Gate",
    windowLabel: "11:00 PM Drop",
    cutoffLabel: "10:15 PM cutoff",
    rating: 4.4,
    currentOrders: 9,
    thresholdOrders: 16,
    dropFeeRupees: 8,
    imageUrl: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80",
    tags: ["Pizzas", "Pasta", "Desserts"],
  },
];

export const CAMPUS_WINDOWS: CampusWindowOption[] = [
  { id: "nc-930", campusName: "North Campus", label: "North Campus — 9:30 PM Drop", active: true },
  { id: "nc-1100", campusName: "North Campus", label: "North Campus — 11:00 PM Drop", active: true },
  { id: "nc-130", campusName: "North Campus", label: "North Campus — 1:30 PM Lunch", active: true },
  { id: "nc-530", campusName: "North Campus", label: "North Campus — 5:30 PM Snacks", active: true },
  { id: "sc-930", campusName: "South Hostel", label: "South Hostel — 9:30 PM Drop", active: true },
  { id: "sc-1100", campusName: "South Hostel", label: "South Hostel — 11:00 PM Drop", active: true },
  { id: "ab-130", campusName: "Academic Block B", label: "Academic Block B — 1:30 PM", active: true },
  { id: "ab-930", campusName: "Academic Block B", label: "Academic Block B — 9:30 PM", active: true },
  { id: "lh-930", campusName: "Library Plaza", label: "Library Plaza — 9:30 PM Drop", active: false },
  { id: "sp-930", campusName: "Sports Complex", label: "Sports Complex — 8:30 PM Drop", active: false },
  { id: "pg-1100", campusName: "PG Annex Gate", label: "PG Annex Gate — 11:00 PM Drop", active: false },
];