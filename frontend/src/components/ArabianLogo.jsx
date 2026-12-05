import { useSettings } from "../context/SettingsContext";

export function ArabianLogo({ compact = false }) {
  const { settings } = useSettings();
  const name = settings?.restaurant_name || "HABIBI ARABIAN MANDI";

  if (settings?.logo_url) {
    return (
      <div className="flex items-center gap-3">
        <img
          src={settings.logo_url}
          alt={name}
          className="h-10 w-10 rounded-xl object-cover border border-[#D99B35]/40"
        />
        <div className="leading-tight">
          <span className="block font-display text-lg md:text-xl font-bold tracking-wide text-white">
            {name}
          </span>
          {!compact && (
            <span className="block text-[10px] uppercase tracking-[0.22em] text-[#D99B35]">
              Authentic Arabian Dining
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 group">
      <div className="relative h-10 w-10 rounded-xl bg-gradient-to-br from-[#F28C28] to-[#B85D19] flex items-center justify-center shadow-glow border border-[#D99B35]/60">
        <svg viewBox="0 0 32 32" className="w-6 h-6 text-[#111111]" fill="currentColor" aria-hidden="true">
          <path d="M16 3l3.2 4.4 5.3-1.2-1.2 5.3L27.7 15l-4.4 3.2 1.2 5.3-5.3-1.2L16 26.7l-3.2-4.4-5.3 1.2 1.2-5.3L4.3 15l4.4-3.2-1.2-5.3 5.3 1.2L16 3zm0 6.2a5.8 5.8 0 100 11.6 5.8 5.8 0 000-11.6z" />
        </svg>
      </div>
      <div className="leading-tight">
        <span className="block font-display text-base sm:text-lg font-bold tracking-wider text-white group-hover:text-[#F28C28] transition-colors">
          {name}
        </span>
        {!compact && (
          <span className="block text-[10px] uppercase tracking-[0.22em] text-[#D99B35]">
            Mandi &bull; Biryani &bull; Grills
          </span>
        )}
      </div>
    </div>
  );
}
