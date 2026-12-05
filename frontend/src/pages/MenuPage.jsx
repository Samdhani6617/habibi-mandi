import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search, SlidersHorizontal, ShoppingBag, Sparkles, AlertCircle } from "lucide-react";
import { api } from "../api/client";
import { FoodCard } from "../components/FoodCard";
import { FoodDetailModal } from "../components/FoodDetailModal";
import { DishSkeletonGrid } from "../components/Reveal";
import { useCart } from "../context/CartContext";

export function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quickViewDish, setQuickViewDish] = useState(null);

  const activeCategory = searchParams.get("category") || "all";
  const popularOnly = searchParams.get("popular") === "true";
  const vegOnly = searchParams.get("veg") || "";
  const sortBy = searchParams.get("sort") || "default";
  const [searchText, setSearchText] = useState(searchParams.get("search") || "");

  const { itemCount, summary, setDrawerOpen } = useCart();

  useEffect(() => {
    api.getCategories().then((d) => setCategories(d.categories || [])).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getMenu({
        category: activeCategory !== "all" ? activeCategory : "",
        search: searchParams.get("search") || "",
        sort: sortBy,
        popular: popularOnly ? "true" : "",
        veg: vegOnly,
      })
      .then((data) => {
        if (active) setItems(data.items || []);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [activeCategory, popularOnly, vegOnly, sortBy, searchParams]);

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === "all" || value === "default") {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      updateFilter("search", searchText.trim());
    }, 280);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const hasVerificationItems = items.some((i) => i.needs_admin_verification);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 pb-28">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.25em] text-[#D99B35] font-semibold">
            Authentic Kitchens
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-white mt-2">
            Our Restaurant Menu
          </h1>
          <p className="text-sm text-[#BDBDBD] mt-2 max-w-xl">
            Select your preferred pack size — Single, Couple Pack, Family Pack, or Jumbo — directly on any dish card.
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#BDBDBD] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search Mandi, Biryani, Prawns..."
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#1A1A1A] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white placeholder:text-neutral-500"
          />
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-2">
        <button
          onClick={() => updateFilter("category", "all")}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap border transition ${
            activeCategory === "all"
              ? "bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] border-transparent shadow-glow"
              : "bg-[#1A1A1A] border-white/10 text-[#BDBDBD] hover:text-white"
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => updateFilter("category", cat.slug)}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap border transition ${
              activeCategory === cat.slug
                ? "bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] border-transparent shadow-glow"
                : "bg-[#1A1A1A] border-white/10 text-[#BDBDBD] hover:text-white"
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Secondary Filters & Sort */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1A1A1A] border border-white/10 rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => updateFilter("popular", popularOnly ? "" : "true")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
              popularOnly
                ? "bg-[#F28C28]/20 border-[#F28C28] text-[#F28C28]"
                : "bg-[#111111] border-white/10 text-[#BDBDBD]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Popular Only
          </button>

          <button
            onClick={() => updateFilter("veg", vegOnly === "true" ? "" : "true")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
              vegOnly === "true"
                ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                : "bg-[#111111] border-white/10 text-[#BDBDBD]"
            }`}
          >
            Veg Only
          </button>

          <button
            onClick={() => updateFilter("veg", vegOnly === "false" ? "" : "false")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
              vegOnly === "false"
                ? "bg-red-500/20 border-red-400 text-red-200"
                : "bg-[#111111] border-white/10 text-[#BDBDBD]"
            }`}
          >
            Non-Veg Only
          </button>
        </div>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#D99B35]" />
          <select
            value={sortBy}
            onChange={(e) => updateFilter("sort", e.target.value)}
            className="bg-[#111111] border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-[#F28C28]"
          >
            <option value="default">Sort: Featured</option>
            <option value="popular">Sort: Popularity</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name">Name: A to Z</option>
          </select>
        </div>
      </div>

      {hasVerificationItems && (
        <div className="p-3.5 rounded-xl bg-amber-950/35 border border-amber-400/25 text-xs text-amber-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>
              Items marked <strong>Verify</strong> come from alternate menu sheets or print entries flagged for admin confirmation.
            </span>
          </div>
          <Link to="/admin" className="text-[#F28C28] underline shrink-0">
            Admin Review
          </Link>
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <DishSkeletonGrid count={9} />
      ) : items.length === 0 ? (
        <div className="text-center py-20 rounded-2xl bg-[#1A1A1A] border border-white/10">
          <p className="font-display text-2xl text-white mb-2">No dishes matched your filter</p>
          <p className="text-sm text-[#BDBDBD] mb-5">Try clearing your search or switching category.</p>
          <button
            onClick={() => {
              setSearchText("");
              setSearchParams({});
            }}
            className="px-5 py-2.5 rounded-xl bg-[#F28C28] text-[#111111] font-semibold text-sm"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((dish, idx) => (
            <FoodCard key={dish.id} dish={dish} index={idx} onQuickView={setQuickViewDish} />
          ))}
        </div>
      )}

      {/* Sticky Mobile Cart Bar */}
      {itemCount > 0 && (
        <div className="fixed bottom-4 left-4 right-4 md:hidden z-40">
          <button
            onClick={() => setDrawerOpen(true)}
            className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm shadow-glow flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              {itemCount} {itemCount === 1 ? "item" : "items"} in cart
            </span>
            <span>₹{summary.total.toFixed(2)} &bull; View Cart</span>
          </button>
        </div>
      )}

      <FoodDetailModal dish={quickViewDish} onClose={() => setQuickViewDish(null)} />
    </div>
  );
}
