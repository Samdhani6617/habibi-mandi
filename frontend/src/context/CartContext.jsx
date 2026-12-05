import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, getCustomerToken } from "../api/client";
import { useAuth } from "./AuthContext";
import { useSettings } from "./SettingsContext";

const CartContext = createContext(null);
const GUEST_CART_KEY = "habibi_guest_cart";

function computeLocalSummary(items, orderType, settings) {
  const subtotal = items.reduce((acc, i) => acc + Number(i.unit_price) * Number(i.quantity), 0);
  const taxRate = Number(settings?.tax_rate_percent ?? 5);
  const taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100;
  let deliveryFee = 0;
  if (orderType === "delivery" && subtotal > 0) {
    const freeAbove = Number(settings?.free_delivery_above ?? 799);
    if (freeAbove <= 0 || subtotal < freeAbove) {
      deliveryFee = Number(settings?.delivery_fee ?? 40);
    }
  }
  const total = Math.round((subtotal + taxAmount + deliveryFee) * 100) / 100;
  return {
    subtotal: Math.round(subtotal * 100) / 100,
    tax_rate_percent: taxRate,
    tax_amount: taxAmount,
    delivery_fee: deliveryFee,
    free_delivery_above: Number(settings?.free_delivery_above ?? 799),
    total,
  };
}

export function CartProvider({ children }) {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [items, setItems] = useState([]);
  const [orderType, setOrderType] = useState("delivery");
  const [summary, setSummary] = useState({
    subtotal: 0,
    tax_rate_percent: 5,
    tax_amount: 0,
    delivery_fee: 0,
    free_delivery_above: 799,
    total: 0,
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadCart = useCallback(async () => {
    if (user && getCustomerToken()) {
      try {
        // Sync any guest items into persisted DB cart on login
        const rawGuest = localStorage.getItem(GUEST_CART_KEY);
        if (rawGuest) {
          const guestItems = JSON.parse(rawGuest);
          if (Array.isArray(guestItems) && guestItems.length > 0) {
            for (const gi of guestItems) {
              try {
                await api.addCartItem({
                  food_item_id: gi.food_item_id,
                  variant_id: gi.variant_id,
                  quantity: gi.quantity,
                });
              } catch {
                // Skip unavailable item
              }
            }
          }
          localStorage.removeItem(GUEST_CART_KEY);
        }

        const data = await api.getCart(orderType);
        setItems(data.items || []);
        setSummary(data.summary);
        return;
      } catch {
        // Fallback to local if token failed
      }
    }

    try {
      const saved = JSON.parse(localStorage.getItem(GUEST_CART_KEY) || "[]");
      setItems(saved);
      setSummary(computeLocalSummary(saved, orderType, settings));
    } catch {
      setItems([]);
    }
  }, [user, orderType, settings]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const persistGuest = (nextItems) => {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(nextItems));
    setItems(nextItems);
    setSummary(computeLocalSummary(nextItems, orderType, settings));
  };

  const addItem = async (food, variant, quantity = 1) => {
    if (user && getCustomerToken()) {
      const data = await api.addCartItem({
        food_item_id: food.id,
        variant_id: variant.id,
        quantity,
      });
      setItems(data.items || []);
      setSummary(data.summary);
      return;
    }

    const idx = items.findIndex(
      (i) => i.food_item_id === food.id && i.variant_id === variant.id
    );
    const next = [...items];
    if (idx >= 0) {
      next[idx] = {
        ...next[idx],
        quantity: Math.min(50, next[idx].quantity + quantity),
        line_total: Number(variant.price) * Math.min(50, next[idx].quantity + quantity),
      };
    } else {
      next.push({
        id: `${food.id}-${variant.id}`,
        food_item_id: food.id,
        variant_id: variant.id,
        name: food.name,
        slug: food.slug,
        image_url: food.image_url,
        is_veg: food.is_veg,
        is_available: true,
        size_label: variant.size_label,
        unit_price: Number(variant.price),
        quantity,
        line_total: Number(variant.price) * quantity,
        available_variants: food.variants || [],
      });
    }
    persistGuest(next);
  };

  const updateItem = async (item, updates) => {
    if (user && getCustomerToken()) {
      const data = await api.updateCartItem(item.id, updates);
      setItems(data.items || []);
      setSummary(data.summary);
      return;
    }

    let next = items.map((i) => {
      if (i.id !== item.id) return i;
      const qty = updates.quantity !== undefined ? updates.quantity : i.quantity;
      const vId = updates.variant_id !== undefined ? updates.variant_id : i.variant_id;
      const vLabel = updates.size_label !== undefined ? updates.size_label : i.size_label;
      const uPrice = updates.unit_price !== undefined ? updates.unit_price : i.unit_price;
      return {
        ...i,
        id: `${i.food_item_id}-${vId}`,
        variant_id: vId,
        size_label: vLabel,
        unit_price: uPrice,
        quantity: qty,
        line_total: Number(uPrice) * qty,
      };
    });
    next = next.filter((i) => i.quantity > 0);
    persistGuest(next);
  };

  const removeItem = async (item) => {
    if (user && getCustomerToken()) {
      const data = await api.removeCartItem(item.id);
      setItems(data.items || []);
      setSummary(data.summary);
      return;
    }
    persistGuest(items.filter((i) => i.id !== item.id));
  };

  const clearCart = async () => {
    if (user && getCustomerToken()) {
      const data = await api.clearCart();
      setItems(data.items || []);
      setSummary(data.summary);
      return;
    }
    persistGuest([]);
  };

  const itemCount = items.reduce((acc, i) => acc + Number(i.quantity), 0);

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        summary,
        orderType,
        setOrderType,
        drawerOpen,
        setDrawerOpen,
        addItem,
        updateItem,
        removeItem,
        clearCart,
        loadCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
