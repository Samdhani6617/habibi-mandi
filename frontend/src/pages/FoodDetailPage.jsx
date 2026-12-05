import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Plus, Minus, ShoppingBag, Clock, AlertCircle } from "lucide-react";
import { api, getStaticUrl } from "../api/client";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";

export function FoodDetailPage() {
  const { idOrSlug } = useParams();
  const [dish, setDish] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const { addItem, setDrawerOpen } = useCart();
  const { addToast } = useToast();

  useEffect(() => {
    setLoading(true);
    api
      .getFoodDetail(idOrSlug)
      .then((data) => {
        setDish(data.item);
        const firstAvail = data.item?.variants?.find((v) => v.is_available) || data.item?.variants?.[0];
        setSelectedVariant(firstAvail || null);
      })
      .catch(() => setDish(null))
      .finally(() => setLoading(false));
  }, [idOrSlug]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 animate-pulse">
        <div className="h-80 rounded-3xl bg-white/5" />
      </div>
    );
  }

  if (!dish) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl text-white">Dish not found</h1>
        <Link to="/menu" className="inline-block px-5 py-3 rounded-xl bg-[#F28C28] text-[#111111] font-semibold">
          Back to Menu
        </Link>
      </div>
    );
  }

  const handleAdd = async () => {
    if (!selectedVariant) return;
    try {
      await addItem(dish, selectedVariant, qty);
      addToast(`Added ${qty} x ${dish.name} (${selectedVariant.size_label})`);
      setDrawerOpen(true);
    } catch (err) {
      addToast(err.message || "Could not add to cart", "error");
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <Link
        to="/menu"
        className="inline-flex items-center gap-2 text-sm text-[#BDBDBD] hover:text-[#F28C28] transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Menu</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 rounded-3xl bg-[#1A1A1A] border border-white/10 p-6 sm:p-8 shadow-card">
        <div className="relative h-80 lg:h-full min-h-[320px] rounded-2xl overflow-hidden border border-white/10">
          <img
            src={getStaticUrl(dish.image_url) || getStaticUrl("/static/images/hero-mandi.png")}
            alt={dish.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs uppercase tracking-[0.22em] text-[#D99B35] font-semibold">
                {dish.category_name}
              </span>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  dish.is_available ? "bg-emerald-950/70 text-emerald-300" : "bg-red-950/70 text-red-300"
                }`}
              >
                {dish.is_available ? "Available" : "Out of Stock"}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">{dish.name}</h1>

            <div className="flex items-center gap-4">
              <span className="text-3xl font-bold text-[#F28C28]">
                ₹{selectedVariant ? Number(selectedVariant.price).toFixed(2) : "--"}
              </span>
              <span className="text-xs text-[#BDBDBD] flex items-center gap-1">
                <Clock className="w-4 h-4 text-[#D99B35]" /> Prep ~{dish.prep_time_mins} mins
              </span>
            </div>

            <p className="text-sm text-[#BDBDBD] leading-relaxed">{dish.description}</p>

            {dish.needs_admin_verification && dish.verification_note && (
              <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-400/30 text-xs text-amber-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{dish.verification_note}</span>
              </div>
            )}

            <div>
              <p className="text-xs uppercase tracking-wider text-[#BDBDBD] mb-2.5">
                Choose Portion / Pack Size
              </p>
              <div className="grid grid-cols-2 gap-2.5">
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
                      <span className="block text-base font-bold text-[#F28C28]">
                        ₹{Number(v.price).toFixed(2)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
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
              className="flex-1 min-w-[200px] py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm flex items-center justify-center gap-2 shadow-glow hover:brightness-110 transition disabled:opacity-50"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                Add to Cart &bull; ₹
                {selectedVariant ? (Number(selectedVariant.price) * qty).toFixed(2) : "0.00"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
