import { Navigate, Route, Routes } from "react-router-dom";

import { PrototypeBanner } from "@/components/PrototypeBanner";
import { CartCheckoutPage } from "@/pages/CartCheckoutPage";
import { CollectionConsolePage } from "@/pages/CollectionConsolePage";
import { LandingPage } from "@/pages/LandingPage";
import { OpsDashboardPage } from "@/pages/OpsDashboardPage";
import { OrdersListPage } from "@/pages/OrdersListPage";
import { OrderTrackingPage } from "@/pages/OrderTrackingPage";
import { RestaurantConsolePage } from "@/pages/RestaurantConsolePage";
import { RestaurantMenuPage } from "@/pages/RestaurantMenuPage";

export default function App() {
  return (
    <>
      <PrototypeBanner />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/discover" element={<LandingPage />} />
        <Route path="/restaurant/:id" element={<RestaurantMenuPage />} />
        <Route path="/cart" element={<CartCheckoutPage />} />
        <Route path="/checkout" element={<CartCheckoutPage />} />
        <Route path="/orders" element={<OrdersListPage />} />
        <Route path="/orders/:id" element={<OrderTrackingPage />} />
        <Route path="/restaurant-console" element={<RestaurantConsolePage />} />
        <Route path="/ops" element={<OpsDashboardPage />} />
        <Route path="/collection" element={<CollectionConsolePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}