import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api } from "../api/client";

const SettingsContext = createContext(null);

const FALLBACK_SETTINGS = {
  restaurant_name: "HABIBI ARABIAN MANDI",
  tagline: "Authentic Arabian Mandi & Multi-Cuisine Dining",
  logo_url: "",
  hero_title: "Experience the Authentic Taste of Arabian Mandi",
  hero_subtitle:
    "Slow-cooked over gentle embers, layered with saffron-kissed basmati rice, roasted nuts, and warm Arabian hospitality.",
  address: "Configurable in Admin Dashboard",
  phone: "Configurable in Admin Dashboard",
  whatsapp: "Configurable in Admin Dashboard",
  email: "Configurable in Admin Dashboard",
  opening_hours: [
    { day: "Monday - Thursday", hours: "12:00 PM - 11:00 PM" },
    { day: "Friday - Sunday", hours: "12:00 PM - 11:30 PM" },
  ],
  social_links: {},
  tax_rate_percent: 5,
  delivery_fee: 40,
  free_delivery_above: 799,
  enable_delivery: true,
  enable_takeaway: true,
  enable_dine_in: true,
  enable_cod: true,
  enable_pay_at_restaurant: true,
  enable_online_payment: false,
  payment_mode: "test",
  available_tables: ["T1", "T2", "T3", "T4", "T5", "T6"],
  pickup_prep_minutes: 20,
};

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(FALLBACK_SETTINGS);
  const [loading, setLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    try {
      const data = await api.getSettings();
      if (data && data.restaurant_name) {
        setSettings((prev) => ({ ...prev, ...data }));
      }
    } catch {
      // Keep fallback settings if backend is starting
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  return (
    <SettingsContext.Provider value={{ settings, loading, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
