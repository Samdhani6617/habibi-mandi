import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Plus, Minus, ShoppingBag, Clock, AlertCircle } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { getStaticUrl } from "../api/client";

export function FoodDetailModal({ dish, onClose }) {
  const { addItem, setDrawerOpen } = useCart();
  const { addToast } = useToast();
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (dish) {
      setSelectedVariant(dish.variants?.find((v) => v.is_available) || dish.variants?.[0] || null);
      setQty(1);
    }
  }, [dish]);

  const handleAdd = async () => {
    if (!dish || !selectedVariant) return;
    try {
      await addItem(dish, selectedVariant, qty);
      addToast(`Added ${qty} x ${dish.name} (${selectedVariant.size_label})`);
      onClose();
      setDrawerOpen(true);
    } catch (err) {
      addToast(err.message || "Could not add dish", "error");
    }
  };

  return (
    <AnimatePresence>
      {dish && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-sm"
          />
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              className="pointer-events-auto w-full max-w-2xl rounded-3xl bg-[#1A1A1A] border border-white/15 overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="relative h-64">
                <img
                  src={getStaticUrl(dish.image_url) || getStaticUrl("/static/images/hero-mandi.png")}
                  alt={dish.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1A1A1A] via-transparent to-black/35" />
                <button
                  onClick={onClose}
                  className="absolute top-4 right-4 w-10 h-10 rounded-xl bg-black/60 border border-white/15 text-white flex items-center justify-center hover:bg-black"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs uppercase tracking-[0.2em] text-[#D99B35]">
                      {dish.category_name}
                    </span>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                      {dish.name}
                    </h2>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-bold text-[#F28C28]">
                      ₹{selectedVariant ? Number(selectedVariant.price).toFixed(2) : "--"}
                    </span>
                    <span className="block text-xs text-[#BDBDBD] mt-0.5 flex items-center justify-end gap-1">
                      <Clock className="w-3.5 h-3.5" /> ~{dish.prep_time_mins || 20} mins
                    </span>
                  </div>
                </div>

                <p className="text-sm text-[#BDBDBD] leading-relaxed">{dish.description}</p>

                {dish.needs_admin_verification && dish.verification_note && (
                  <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-400/30 text-xs text-amber-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{dish.verification_note}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#BDBDBD] mb-2">
                    Select Pack / Portion Size
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {dish.variants?.map((v) => {
                      const active = selectedVariant?.id === v.id;
                      return (
                        <button
                          key={v.id}
                          disabled={!v.is_available}
                          onClick={() => setSelectedVariant(v)}
                          className={`p-3 rounded-xl border text-left transition ${
                            active
                              ? "bg-[#F28C28]/15 border-[#F28C28] text-white"
                              : "bg-[#111111] border-white/10 text-[#BDBDBD] hover:border-white/30"
                          }`}
                        >
                          <span className="block text-xs font-medium">{v.size_label}</span>
                          <span className="block text-sm font-bold text-[#F28C28] mt-0.5">
                            ₹{Number(v.price).toFixed(0)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <div className="flex items-center gap-3 bg-[#111111] border border-white/15 rounded-xl px-3 py-2">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-8 text-center font-semibold">{qty}</span>
                    <button
                      onClick={() => setQty((q) => Math.min(50, q + 1))}
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    disabled={!dish.is_available || !selectedVariant?.is_available}
                    onClick={handleAdd}
                    className="flex-1 min-w-[200px] py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm flex items-center justify-center gap-2 shadow-glow hover:brightness-110 transition"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      Add to Cart &bull; ₹
                      {selectedVariant ? (Number(selectedVariant.price) * qty).toFixed(2) : "0.00"}
                    </span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
