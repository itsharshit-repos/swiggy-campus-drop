import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import type { DeliveryWindow, MenuItem, Restaurant } from "@/types/api";

export interface CartEntry {
  menuItem: MenuItem;
  quantity: number;
}

interface CartState {
  campusId: string | null;
  campusName: string;
  restaurant: Restaurant | null;
  window: DeliveryWindow | null;
  entries: CartEntry[];
  idempotencyKey: string;
}

interface CartContextValue {
  campusId: string | null;
  campusName: string;
  restaurant: Restaurant | null;
  window: DeliveryWindow | null;
  entries: CartEntry[];
  idempotencyKey: string;
  totalQuantity: number;
  itemTotalPaise: number;
  dropFeePaise: number;
  grandTotalPaise: number;
  totalWeightG: number;
  totalVolumeMl: number;
  addItem: (
    item: MenuItem,
    context: {
      campusId: string;
      campusName: string;
      restaurant: Restaurant;
      window: DeliveryWindow;
    }
  ) => void;
  decrementItem: (menuItemId: string) => void;
  getItemQuantity: (menuItemId: string) => number;
  clearCart: () => void;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `cd-${crypto.randomUUID()}`;
  }
  return `cd-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const INITIAL_STATE: CartState = {
  campusId: null,
  campusName: "",
  restaurant: null,
  window: null,
  entries: [],
  idempotencyKey: createIdempotencyKey(),
};

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CartState>(INITIAL_STATE);

  const addItem = useCallback(
    (
      item: MenuItem,
      context: {
        campusId: string;
        campusName: string;
        restaurant: Restaurant;
        window: DeliveryWindow;
      }
    ) => {
      setState((prev) => {
        const sameTarget =
          prev.restaurant?.id === context.restaurant.id &&
          prev.window?.id === context.window.id;

        const baseEntries = sameTarget ? prev.entries : [];
        const existingIndex = baseEntries.findIndex((e) => e.menuItem.id === item.id);

        let nextEntries: CartEntry[];
        if (existingIndex >= 0) {
          nextEntries = baseEntries.map((entry, idx) =>
            idx === existingIndex
              ? { ...entry, quantity: Math.min(entry.quantity + 1, 20) }
              : entry
          );
        } else {
          nextEntries = [...baseEntries, { menuItem: item, quantity: 1 }];
        }

        return {
          campusId: context.campusId,
          campusName: context.campusName,
          restaurant: context.restaurant,
          window: context.window,
          entries: nextEntries,
          idempotencyKey: sameTarget ? prev.idempotencyKey : createIdempotencyKey(),
        };
      });
    },
    []
  );

  const decrementItem = useCallback((menuItemId: string) => {
    setState((prev) => {
      const nextEntries = prev.entries
        .map((entry) =>
          entry.menuItem.id === menuItemId
            ? { ...entry, quantity: entry.quantity - 1 }
            : entry
        )
        .filter((entry) => entry.quantity > 0);

      if (nextEntries.length === 0) {
        return { ...INITIAL_STATE, idempotencyKey: createIdempotencyKey() };
      }
      return { ...prev, entries: nextEntries };
    });
  }, []);

  const getItemQuantity = useCallback(
    (menuItemId: string) => {
      return state.entries.find((e) => e.menuItem.id === menuItemId)?.quantity ?? 0;
    },
    [state.entries]
  );

  const clearCart = useCallback(() => {
    setState({ ...INITIAL_STATE, idempotencyKey: createIdempotencyKey() });
  }, []);

  const totals = useMemo(() => {
    let totalQuantity = 0;
    let itemTotalPaise = 0;
    let totalWeightG = 0;
    let totalVolumeMl = 0;

    for (const entry of state.entries) {
      totalQuantity += entry.quantity;
      itemTotalPaise += entry.menuItem.price_paise * entry.quantity;
      totalWeightG += entry.menuItem.package_weight_g * entry.quantity;
      totalVolumeMl += entry.menuItem.package_volume_ml * entry.quantity;
    }

    const dropFeePaise = state.entries.length > 0 ? (state.window?.drop_fee_paise ?? 800) : 0;

    return {
      totalQuantity,
      itemTotalPaise,
      dropFeePaise,
      grandTotalPaise: itemTotalPaise + dropFeePaise,
      totalWeightG,
      totalVolumeMl,
    };
  }, [state.entries, state.window]);

  const value = useMemo<CartContextValue>(
    () => ({
      ...state,
      ...totals,
      addItem,
      decrementItem,
      getItemQuantity,
      clearCart,
    }),
    [state, totals, addItem, decrementItem, getItemQuantity, clearCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used inside CartProvider.");
  }
  return context;
}