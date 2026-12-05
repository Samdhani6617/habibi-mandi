import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, Check, AlertCircle, Eye } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { getStaticUrl } from "../api/client";

export function FoodCard({ dish, onQuickView, index = 0 }) {
  const { addItem } = useCart();
  const { addToast } = useToast();
  const availableVariants = dish.variants?.filter((v) => v.is_available) || [];
  const defaultVariant = availableVariants[0] || dish.variants?.[0];
  const [selectedVariant, setSelectedVariant] = useState(defaultVariant);
  const [justAdded, setJustAdded] = useState(false);

  const handleAdd = async () => {
    if (!dish.is_available || !selectedVariant || !selectedVariant.is_available) return;
    try {
      await addItem(dish, selectedVariant, 1);
      setJustAdded(true);
      addToast(`${dish.name} (${selectedVariant.size_label}) added to cart`);
      setTimeout(() => setJustAdded(false), 1100);
    } catch (err) {
      addToast(err.message || "Could not add item", "error");
    }
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.04, 0.28) }}
      whileHover={{ y: -4 }}
      className="group rounded-2xl bg-[#1A1A1A] border border-white/10 hover:border-[#F28C28]/45 overflow-hidden flex flex-col shadow-card transition-colors"
    >
      <div className="relative h-48 overflow-hidden bg-[#121212]">
        <Link to={`/food/${dish.slug}`} className="block w-full h-full">
          <img
            src={getStaticUrl(dish.image_url) || getStaticUrl("/static/images/hero-mandi.png")}
            alt={dish.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>
        <div className="absolute inset-0 bg-gradient-to-t from-[#1A1A1A] via-transparent to-black/30 pointer-events-none" />

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md border ${
              dish.is_veg
                ? "bg-emerald-950/80 border-emerald-400/40 text-emerald-300"
                : "bg-red-950/80 border-red-400/40 text-red-200"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${dish.is_veg ? "bg-emerald-400" : "bg-red-400"}`} />
            {dish.is_veg ? "Veg" : "Non-Veg"}
          </span>
          {dish.is_popular && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F28C28]/90 text-[#111111]">
              Popular
            </span>
          )}
          {dish.needs_admin_verification && (
            <span
              title={dish.verification_note || "Flagged for admin menu verification"}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-medium bg-amber-950/85 border border-amber-400/40 text-amber-200"
            >
              <AlertCircle className="w-3 h-3" />
              Verify
            </span>
          )}
        </div>

        {onQuickView && (
          <button
            onClick={() => onQuickView(dish)}
            className="absolute top-3 right-3 w-8 h-8 rounded-xl bg-[#111111]/80 border border-white/15 flex items-center justify-center text-white opacity-90 hover:text-[#F28C28] hover:border-[#F28C28] transition"
            title="Quick View"
          >
            <Eye className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <Link to={`/food/${dish.slug}`}>
              <h3 className="font-display text-lg font-semibold text-white group-hover:text-[#F28C28] transition-colors leading-snug">
                {dish.name}
              </h3>
            </Link>
            <span className="text-lg font-bold text-[#F28C28] shrink-0">
              ₹{selectedVariant ? Number(selectedVariant.price).toFixed(0) : "--"}
            </span>
          </div>
          <p className="text-xs text-[#BDBDBD] mt-1.5 line-clamp-2 leading-relaxed">
            {dish.description}
          </p>
        </div>

        {/* Variant Selector */}
        <div className="space-y-3">
          {dish.variants && dish.variants.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {dish.variants.map((v) => {
                const active = selectedVariant?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={!v.is_available}
                    onClick={() => setSelectedVariant(v)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                      active
                        ? "bg-[#F28C28]/20 border-[#F28C28] text-[#F28C28]"
                        : "bg-[#111111] border-white/10 text-[#BDBDBD] hover:border-white/30"
                    } ${!v.is_available ? "opacity-40 line-through cursor-not-allowed" : ""}`}
                  >
                    {v.size_label} &bull; ₹{Number(v.price).toFixed(0)}
                  </button>
                );
              })}
            </div>
          )}

          <motion.button
            whileTap={{ scale: 0.97 }}
            disabled={!dish.is_available || !selectedVariant?.is_available}
            onClick={handleAdd}
            className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition ${
              !dish.is_available
                ? "bg-white/5 text-neutral-500 cursor-not-allowed border border-white/10"
                : justAdded
                ? "bg-emerald-500 text-[#111111]"
                : "bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] hover:brightness-110 shadow-glow"
            }`}
          >
            {!dish.is_available ? (
              <span>Currently Unavailable</span>
            ) : justAdded ? (
              <>
                <Check className="w-4 h-4" />
                <span>Added to Cart</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Add to Cart</span>
              </>
            )}
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
