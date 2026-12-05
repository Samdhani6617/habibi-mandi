import { Link } from "react-router-dom";
import { MapPin, Phone, Clock, Mail, Instagram, Facebook, Youtube } from "lucide-react";
import { ArabianLogo } from "./ArabianLogo";
import { useSettings } from "../context/SettingsContext";

export function Footer() {
  const { settings } = useSettings();
  const socials = settings?.social_links || {};

  return (
    <footer className="bg-[#0C0C0C] border-t border-white/10 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <ArabianLogo />
          <p className="text-sm text-[#BDBDBD] leading-relaxed">
            {settings?.tagline || "Authentic Arabian Mandi & Multi-Cuisine Dining."}
          </p>
          <div className="flex items-center gap-3 pt-1">
            {socials.instagram ? (
              <a
                href={socials.instagram}
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-xl bg-[#1A1A1A] border border-white/10 flex items-center justify-center text-[#BDBDBD] hover:text-[#F28C28] hover:border-[#F28C28]/40 transition"
                aria-label="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>
            ) : null}
            {socials.facebook ? (
              <a
                href={socials.facebook}
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-xl bg-[#1A1A1A] border border-white/10 flex items-center justify-center text-[#BDBDBD] hover:text-[#F28C28] hover:border-[#F28C28]/40 transition"
                aria-label="Facebook"
              >
                <Facebook className="w-4 h-4" />
              </a>
            ) : null}
            {socials.youtube ? (
              <a
                href={socials.youtube}
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-xl bg-[#1A1A1A] border border-white/10 flex items-center justify-center text-[#BDBDBD] hover:text-[#F28C28] hover:border-[#F28C28]/40 transition"
                aria-label="YouTube"
              >
                <Youtube className="w-4 h-4" />
              </a>
            ) : null}
            {!socials.instagram && !socials.facebook && !socials.youtube && (
              <span className="text-xs text-neutral-500">Social links configurable in Admin Settings</span>
            )}
          </div>
        </div>

        <div>
          <h4 className="font-display text-lg font-semibold text-white mb-4">Quick Links</h4>
          <ul className="space-y-2.5 text-sm text-[#BDBDBD]">
            <li><Link to="/menu" className="hover:text-[#F28C28] transition">Explore Menu</Link></li>
            <li><Link to="/reservations" className="hover:text-[#F28C28] transition">Book a Table</Link></li>
            <li><Link to="/orders" className="hover:text-[#F28C28] transition">Track Your Order</Link></li>
            <li><Link to="/about" className="hover:text-[#F28C28] transition">About Habibi</Link></li>
            <li><Link to="/contact" className="hover:text-[#F28C28] transition">Contact &amp; Location</Link></li>
            <li><Link to="/admin" className="hover:text-[#D99B35] transition">Admin Portal</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display text-lg font-semibold text-white mb-4">Opening Hours</h4>
          <ul className="space-y-2.5 text-sm text-[#BDBDBD]">
            {(settings?.opening_hours || []).map((row, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-[#D99B35] mt-0.5 shrink-0" />
                <div>
                  <span className="block text-white font-medium">{row.day}</span>
                  <span className="text-xs text-[#BDBDBD]">{row.hours}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-display text-lg font-semibold text-white mb-4">Visit &amp; Reach Us</h4>
          <ul className="space-y-3 text-sm text-[#BDBDBD]">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#F28C28] mt-1 shrink-0" />
              <span>{settings?.address}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 text-[#F28C28] mt-1 shrink-0" />
              <span>{settings?.phone}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-[#F28C28] mt-1 shrink-0" />
              <span>{settings?.email}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-5 px-4 text-center text-xs text-neutral-500">
        &copy; {new Date().getFullYear()} {settings?.restaurant_name || "HABIBI ARABIAN MANDI"}. All rights reserved.
      </div>
    </footer>
  );
}
