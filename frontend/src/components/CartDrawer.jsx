import { AnimatePresence, motion } from "framer-motion";
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { getStaticUrl } from "../api/client";

export function CartDrawer() {
  const { items, summary, drawerOpen, setDrawerOpen, updateItem, removeItem, clearCart } = useCart();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleCheckout = () => {
    setDrawerOpen(false);
    navigate("/checkout");
  };

  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="fixed top-0 right-0 bottom-0 z-[80] w-full max-w-md bg-[#141414] border-l border-white/10 flex flex-col shadow-2xl"
          >
            <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#F28C28]" />
                <h3 className="font-display text-xl font-bold text-white">Your Feast Cart</h3>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#BDBDBD] hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-16 h-16 rounded-2xl bg-[#1A1A1A] border border-white/10 flex items-center justify-center mb-4">
                    <ShoppingBag className="w-8 h-8 text-[#D99B35]" />
                  </div>
                  <p className="font-display text-lg text-white mb-1">Your cart is empty</p>
                  <p className="text-sm text-[#BDBDBD] mb-6 max-w-xs">
                    Explore our authentic Arabian Mandi, Biryani packs, starters, and seafood.
                  </p>
                  <button
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate("/menu");
                    }}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-semibold text-sm"
                  >
                    Browse Menu
                  </button>
                </div>
              ) : (
                items.map((item) => (
                  <motion.div
                    layout
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-[#1A1A1A] border border-white/10 flex gap-3.5 items-center"
                  >
                    <img
                      src={getStaticUrl(item.image_url) || getStaticUrl("/static/images/hero-mandi.png")}
                      alt={item.name}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-white/10"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-semibold text-white truncate">{item.name}</h4>
                      <p className="text-xs text-[#D99B35] mt-0.5">
                        {item.size_label} &bull; ₹{Number(item.unit_price).toFixed(2)}
                      </p>
                      {item.available_variants && item.available_variants.length > 1 && (
                        <select
                          aria-label={`Change pack size for ${item.name}`}
                          value={item.variant_id}
                          onChange={(e) => {
                            const nextV = item.available_variants.find(
                              (v) => v.id === Number(e.target.value)
                            );
                            if (nextV) {
                              updateItem(item, {
                                variant_id: nextV.id,
                                size_label: nextV.size_label,
                                unit_price: nextV.price,
                              });
                            }
                          }}
                          className="mt-1.5 px-2 py-1 rounded-lg bg-[#111111] border border-white/15 text-[11px] text-white outline-none focus:border-[#F28C28]"
                        >
                          {item.available_variants.map((v) => (
                            <option key={v.id} value={v.id} disabled={!v.is_available}>
                              {v.size_label} — ₹{Number(v.price).toFixed(0)}
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="flex items-center gap-2 mt-2.5">
                        <button
                          onClick={() => updateItem(item, { quantity: item.quantity - 1 })}
                          className="w-7 h-7 rounded-lg bg-[#111111] border border-white/15 flex items-center justify-center text-white hover:border-[#F28C28]"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-sm font-semibold w-6 text-center">{item.quantity}</span>
                        <button
                          onClick={() => updateItem(item, { quantity: item.quantity + 1 })}
                          className="w-7 h-7 rounded-lg bg-[#111111] border border-white/15 flex items-center justify-center text-white hover:border-[#F28C28]"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="text-right flex flex-col items-end gap-2">
                      <span className="text-sm font-bold text-white">
                        ₹{Number(item.line_total).toFixed(2)}
                      </span>
                      <button
                        onClick={() => removeItem(item)}
                        className="text-neutral-500 hover:text-red-400 transition"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <div className="p-6 border-t border-white/10 bg-[#111111] space-y-4">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#BDBDBD]">
                    <span>Subtotal</span>
                    <span>₹{summary.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#BDBDBD]">
                    <span>Taxes ({summary.tax_rate_percent}%)</span>
                    <span>₹{summary.tax_amount.toFixed(2)}</span>
                  </div>
                  {summary.delivery_fee !== undefined && (
                    <div className="flex justify-between text-[#BDBDBD]">
                      <span>Delivery Fee</span>
                      <span>{summary.delivery_fee === 0 ? "Free" : `₹${summary.delivery_fee.toFixed(2)}`}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-bold text-white">
                    <span>Estimated Total</span>
                    <span className="text-[#F28C28]">₹{summary.total.toFixed(2)}</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      await clearCart();
                      addToast("Cart cleared");
                    }}
                    className="px-3.5 py-3 rounded-xl border border-white/15 text-xs font-medium text-[#BDBDBD] hover:text-white hover:border-white/30 transition"
                  >
                    Clear
                  </button>
                  <button
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate("/menu");
                    }}
                    className="px-3.5 py-3 rounded-xl border border-[#D99B35]/35 text-xs font-medium text-[#D99B35] hover:bg-[#D99B35]/10 transition"
                  >
                    Continue
                  </button>
                  <button
                    onClick={handleCheckout}
                    className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-semibold text-sm flex items-center justify-center gap-2 shadow-glow hover:brightness-110 transition"
                  >
                    <span>Checkout</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
