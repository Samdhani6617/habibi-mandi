import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Flame,
  Sparkles,
  Clock,
  MapPin,
  Phone,
  Star,
  ArrowRight,
  UtensilsCrossed,
  ShieldCheck,
  Users,
  CalendarDays,
} from "lucide-react";
import { api, getStaticUrl } from "../api/client";
import { useSettings } from "../context/SettingsContext";
import { Reveal, DishSkeletonGrid } from "../components/Reveal";
import { FoodCard } from "../components/FoodCard";
import { FoodDetailModal } from "../components/FoodDetailModal";

const GALLERY_ITEMS = [
  { src: getStaticUrl("/static/images/hero-mandi.png"), title: "Royal Arabian Mandi Thali" },
  { src: getStaticUrl("/static/images/category-biryani.png"), title: "Saffron Dum Biryani Handi" },
  { src: getStaticUrl("/static/images/category-starters.png"), title: "Char-Grilled Tandoori & Kebabs" },
  { src: getStaticUrl("/static/images/category-seafood.png"), title: "Coastal Spiced Fish & Prawns" },
  { src: getStaticUrl("/static/images/category-soups.png"), title: "Simmered Bone & Manchow Broths" },
  { src: getStaticUrl("/static/images/restaurant-interior.png"), title: "Lantern-Lit Majlis Dining" },
];

export function HomePage() {
  const { settings } = useSettings();
  const [categories, setCategories] = useState([]);
  const [popularDishes, setPopularDishes] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quickViewDish, setQuickViewDish] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getCategories(),
      api.getMenu({ popular: "true" }),
      api.getReviews(),
    ])
      .then(([catData, menuData, revData]) => {
        if (!active) return;
        setCategories(catData.categories || []);
        setPopularDishes((menuData.items || []).slice(0, 6));
        setReviews(revData.reviews || []);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="arabian-mesh">
      {/* 1. HERO SECTION */}
      <section className="relative min-h-[86vh] flex items-center overflow-hidden border-b border-white/10">
        <div className="absolute inset-0">
          <img
            src={getStaticUrl("/static/images/hero-mandi.png")}
            alt="Authentic Arabian Mandi platter at Habibi Arabian Mandi"
            className="w-full h-full object-cover object-center scale-105 opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#111111] via-[#111111]/85 to-[#111111]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-transparent to-[#111111]/60" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 w-full">
          <div className="max-w-2xl space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#1A1A1A]/90 border border-[#D99B35]/45 text-xs uppercase tracking-[0.22em] text-[#D99B35]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F28C28]" />
              <span>{settings?.restaurant_name || "HABIBI ARABIAN MANDI"}</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.08 }}
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.1] text-white"
            >
              {settings?.hero_title || "Experience the Authentic Taste of Arabian Mandi"}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.16 }}
              className="text-base sm:text-lg text-[#BDBDBD] leading-relaxed"
            >
              {settings?.hero_subtitle}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.24 }}
              className="flex flex-wrap gap-4 pt-2"
            >
              <Link
                to="/menu"
                className="px-7 py-4 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm sm:text-base shadow-glow hover:brightness-110 transition inline-flex items-center gap-2"
              >
                <span>Explore Menu</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/menu?category=mandi"
                className="px-7 py-4 rounded-xl bg-[#1A1A1A]/90 border border-[#F28C28]/50 text-white font-semibold text-sm sm:text-base hover:bg-[#F28C28]/15 transition inline-flex items-center gap-2"
              >
                <span>Order Now</span>
              </Link>
              <Link
                to="/reservations"
                className="px-6 py-4 rounded-xl bg-white/5 border border-white/15 text-[#BDBDBD] hover:text-white hover:border-white/30 font-medium text-sm sm:text-base transition inline-flex items-center gap-2"
              >
                <CalendarDays className="w-4 h-4 text-[#D99B35]" />
                <span>Reserve Table</span>
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. FOOD CATEGORY SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <Reveal className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-[#D99B35] font-semibold">
              Curated Kitchens
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2">
              Explore Our Categories
            </h2>
          </div>
          <Link
            to="/menu"
            className="text-sm font-semibold text-[#F28C28] hover:text-[#D99B35] inline-flex items-center gap-1.5"
          >
            <span>View Full Menu</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </Reveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat, idx) => (
            <Reveal key={cat.id} delay={idx * 0.05}>
              <Link
                to={`/menu?category=${cat.slug}`}
                className="group relative block h-56 rounded-2xl overflow-hidden border border-white/10 hover:border-[#F28C28]/60 bg-[#1A1A1A] shadow-card transition"
              >
                <img
                  src={getStaticUrl(cat.image_url) || getStaticUrl("/static/images/hero-mandi.png")}
                  alt={cat.name}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 opacity-75"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/50 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <h3 className="font-display text-2xl font-bold text-white group-hover:text-[#F28C28] transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-[#BDBDBD] mt-1 line-clamp-2">{cat.description}</p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 3. POPULAR DISHES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <Reveal className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-[#D99B35] font-semibold">
              Guest Favorites
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2">
              Popular Dishes
            </h2>
          </div>
          <Link
            to="/menu?popular=true"
            className="text-sm font-semibold text-[#F28C28] hover:text-[#D99B35] inline-flex items-center gap-1.5"
          >
            <span>See All Popular</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </Reveal>

        {loading ? (
          <DishSkeletonGrid count={6} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {popularDishes.map((dish, idx) => (
              <FoodCard key={dish.id} dish={dish} index={idx} onQuickView={setQuickViewDish} />
            ))}
          </div>
        )}
      </section>

      {/* 4. RESTAURANT SPECIALITIES & WHY CHOOSE HABIBI */}
      <section className="bg-[#151515] border-y border-white/10 py-20 my-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <Reveal className="text-center max-w-2xl mx-auto">
            <span className="text-xs uppercase tracking-[0.25em] text-[#D99B35] font-semibold">
              Craft &amp; Tradition
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2">
              Why Choose Habibi Arabian Mandi
            </h2>
            <p className="text-sm sm:text-base text-[#BDBDBD] mt-3">
              Every platter is prepared to celebrate shared hospitality—balancing fragrant Arabian spices, tender slow-cooked meats, and generous family portions.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Flame,
                title: "Authentic Slow-Cooked Mandi",
                desc: "Infused with delicate charcoal smoke, saffron, dried fruits, and whole Arabian spices.",
              },
              {
                icon: Users,
                title: "Single to Jumbo Packs",
                desc: "Thoughtfully portioned from solo bowls to Couple, Family, and celebratory Jumbo platters.",
              },
              {
                icon: UtensilsCrossed,
                title: "Multi-Cuisine Mastery",
                desc: "Beyond Mandi: Royal Biryanis, Tandoori Grills, Coastal Seafood, and hearty Soups.",
              },
              {
                icon: ShieldCheck,
                title: "Fresh & Hygienic Kitchen",
                desc: "Fresh daily produce, in-house roasted spice blends, and transparent order tracking.",
              },
            ].map((item, idx) => (
              <Reveal key={item.title} delay={idx * 0.06}>
                <div className="p-6 rounded-2xl bg-[#1A1A1A] border border-white/10 hover:border-[#D99B35]/45 transition h-full">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#F28C28]/20 to-[#D99B35]/10 border border-[#F28C28]/30 flex items-center justify-center mb-4">
                    <item.icon className="w-6 h-6 text-[#F28C28]" />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-white mb-2">{item.title}</h3>
                  <p className="text-sm text-[#BDBDBD] leading-relaxed">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 5. RESTAURANT GALLERY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <Reveal className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs uppercase tracking-[0.25em] text-[#D99B35] font-semibold">
            Visual Feast
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2">
            From Our Hearth &amp; Dining Hall
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {GALLERY_ITEMS.map((g, idx) => (
            <Reveal key={g.title} delay={idx * 0.05}>
              <div className="group relative h-64 rounded-2xl overflow-hidden border border-white/10 bg-[#1A1A1A]">
                <img
                  src={g.src}
                  alt={g.title}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <p className="absolute bottom-4 left-5 font-display text-lg font-semibold text-white">
                  {g.title}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 6. CUSTOMER TESTIMONIALS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <Reveal className="text-center max-w-xl mx-auto mb-10">
          <span className="text-xs uppercase tracking-[0.25em] text-[#D99B35] font-semibold">
            Diner Voices
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2">
            Guest Experiences
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {reviews.slice(0, 3).map((rev, idx) => (
            <Reveal key={rev.id} delay={idx * 0.06}>
              <div className="p-6 rounded-2xl bg-[#1A1A1A] border border-white/10 h-full flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-1 text-[#D99B35] mb-3">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-[#D99B35]" />
                    ))}
                  </div>
                  <p className="text-sm text-[#BDBDBD] italic leading-relaxed">"{rev.comment}"</p>
                </div>
                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">{rev.customer_name}</span>
                  {rev.dish_name && <span className="text-[#F28C28]">{rev.dish_name}</span>}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 7. OPENING HOURS, LOCATION & RESERVATION CALLOUT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <Reveal>
          <div className="rounded-3xl bg-gradient-to-br from-[#1A1A1A] to-[#121212] border border-[#D99B35]/30 p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-4">
              <span className="text-xs uppercase tracking-[0.25em] text-[#D99B35] font-semibold">
                Dine With Us
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                Reserve Your Arabian Majlis Table
              </h2>
              <p className="text-sm text-[#BDBDBD] leading-relaxed">
                Planning a family dinner, group feast, or weekend celebration? Book your table online or place an order for takeaway.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to="/reservations"
                  className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm shadow-glow hover:brightness-110 transition"
                >
                  Book a Table
                </Link>
                <Link
                  to="/contact"
                  className="px-6 py-3.5 rounded-xl bg-white/5 border border-white/15 text-white font-medium text-sm hover:border-[#F28C28] transition"
                >
                  Contact &amp; Directions
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-[#111111] border border-white/10 space-y-2">
                <Clock className="w-5 h-5 text-[#F28C28]" />
                <h4 className="font-semibold text-white text-sm">Opening Hours</h4>
                {(settings?.opening_hours || []).map((row, idx) => (
                  <p key={idx} className="text-xs text-[#BDBDBD]">
                    <span className="text-white">{row.day}:</span> {row.hours}
                  </p>
                ))}
              </div>
              <div className="p-5 rounded-2xl bg-[#111111] border border-white/10 space-y-2">
                <MapPin className="w-5 h-5 text-[#F28C28]" />
                <h4 className="font-semibold text-white text-sm">Location &amp; Contact</h4>
                <p className="text-xs text-[#BDBDBD]">{settings?.address}</p>
                <p className="text-xs text-[#D99B35] flex items-center gap-1.5 pt-1">
                  <Phone className="w-3.5 h-3.5" />
                  <span>{settings?.phone}</span>
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <FoodDetailModal dish={quickViewDish} onClose={() => setQuickViewDish(null)} />
    </div>
  );
}
