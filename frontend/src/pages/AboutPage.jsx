import { Link } from "react-router-dom";
import { Flame, HeartHandshake, Sparkles, Utensils } from "lucide-react";
import { useSettings } from "../context/SettingsContext";
import { Reveal } from "../components/Reveal";
import { getStaticUrl } from "../api/client";

export function AboutPage() {
  const { settings } = useSettings();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        <Reveal className="space-y-5">
          <span className="text-xs uppercase tracking-[0.25em] text-[#D99B35] font-semibold">
            Our Story &amp; Craft
          </span>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-white leading-tight">
            {settings?.about_title || "Hospitality Rooted in Arabian Tradition"}
          </h1>
          <p className="text-base text-[#BDBDBD] leading-relaxed">
            {settings?.about_story}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/menu"
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm"
            >
              Explore Our Menu
            </Link>
            <Link
              to="/reservations"
              className="px-6 py-3 rounded-xl bg-[#1A1A1A] border border-white/15 text-white font-medium text-sm hover:border-[#F28C28]"
            >
              Book a Table
            </Link>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="rounded-3xl overflow-hidden border border-white/10 shadow-card">
            <img
              src={getStaticUrl("/static/images/restaurant-interior.png")}
              alt="Habibi Arabian Mandi Dining Atmosphere"
              className="w-full h-96 object-cover"
            />
          </div>
        </Reveal>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Reveal>
          <div className="p-7 rounded-2xl bg-[#1A1A1A] border border-white/10 h-full space-y-3">
            <Sparkles className="w-7 h-7 text-[#F28C28]" />
            <h2 className="font-display text-2xl font-semibold text-white">The Arabian Experience</h2>
            <p className="text-sm text-[#BDBDBD] leading-relaxed">{settings?.about_atmosphere}</p>
          </div>
        </Reveal>
        <Reveal delay={0.08}>
          <div className="p-7 rounded-2xl bg-[#1A1A1A] border border-white/10 h-full space-y-3">
            <Flame className="w-7 h-7 text-[#F28C28]" />
            <h2 className="font-display text-2xl font-semibold text-white">Quality &amp; Preparation</h2>
            <p className="text-sm text-[#BDBDBD] leading-relaxed">{settings?.about_quality}</p>
          </div>
        </Reveal>
        <Reveal delay={0.16}>
          <div className="p-7 rounded-2xl bg-[#1A1A1A] border border-white/10 h-full space-y-3">
            <HeartHandshake className="w-7 h-7 text-[#F28C28]" />
            <h2 className="font-display text-2xl font-semibold text-white">Mission &amp; Hospitality</h2>
            <p className="text-sm text-[#BDBDBD] leading-relaxed">
              Every guest is welcomed with warmth and generous portions—from solo lunches to family platters crafted to bring people together around one table.
            </p>
          </div>
        </Reveal>
      </div>

      <Reveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="rounded-2xl overflow-hidden border border-white/10 h-72 relative">
            <img src={getStaticUrl("/static/images/hero-mandi.png")} alt="Mandi platter" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-6 flex items-center gap-2 text-white font-display text-xl">
              <Utensils className="w-5 h-5 text-[#F28C28]" />
              <span>Slow-Cooked Mandi &amp; Madfoon</span>
            </div>
          </div>
          <div className="rounded-2xl overflow-hidden border border-white/10 h-72 relative">
            <img src={getStaticUrl("/static/images/category-biryani.png")} alt="Biryani handi" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-6 flex items-center gap-2 text-white font-display text-xl">
              <Flame className="w-5 h-5 text-[#F28C28]" />
              <span>Royal Biryanis &amp; Charcoal Grills</span>
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
