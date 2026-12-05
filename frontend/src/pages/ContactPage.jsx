import { useState } from "react";
import { MapPin, Phone, Mail, Clock, MessageCircle, Send } from "lucide-react";
import { api } from "../api/client";
import { useSettings } from "../context/SettingsContext";
import { useToast } from "../context/ToastContext";

export function ContactPage() {
  const { settings } = useSettings();
  const { addToast } = useToast();
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await api.postContact(form);
      addToast(res.message);
      setForm({ name: "", email: "", phone: "", subject: "", message: "" });
    } catch (err) {
      addToast(err.message || "Could not send message", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div>
        <span className="text-xs uppercase tracking-[0.25em] text-[#D99B35] font-semibold">
          Reach Habibi Arabian Mandi
        </span>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-white mt-2">
          Contact &amp; Location
        </h1>
        <p className="text-sm text-[#BDBDBD] mt-2">
          All restaurant contact details, WhatsApp, and map links are dynamically managed from the Admin Dashboard.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-2 space-y-5">
          <div className="p-6 rounded-2xl bg-[#1A1A1A] border border-white/10 space-y-4">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#F28C28] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-white">Restaurant Address</h3>
                <p className="text-xs text-[#BDBDBD] mt-1">{settings?.address}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#F28C28] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-white">Phone</h3>
                <p className="text-xs text-[#BDBDBD] mt-1">{settings?.phone}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MessageCircle className="w-5 h-5 text-[#F28C28] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-white">WhatsApp</h3>
                <p className="text-xs text-[#BDBDBD] mt-1">{settings?.whatsapp}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#F28C28] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-white">Email</h3>
                <p className="text-xs text-[#BDBDBD] mt-1">{settings?.email}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 pt-2 border-t border-white/10">
              <Clock className="w-5 h-5 text-[#D99B35] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-white">Opening Hours</h3>
                {(settings?.opening_hours || []).map((row, idx) => (
                  <p key={idx} className="text-xs text-[#BDBDBD] mt-1">
                    {row.day}: <span className="text-white">{row.hours}</span>
                  </p>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden border border-white/10 bg-[#1A1A1A] h-56 flex items-center justify-center">
            {settings?.maps_embed_url ? (
              <iframe
                src={settings.maps_embed_url}
                title="Habibi Arabian Mandi Map"
                className="w-full h-full border-0"
                loading="lazy"
              />
            ) : (
              <div className="p-6 text-center space-y-2">
                <MapPin className="w-8 h-8 text-[#D99B35] mx-auto" />
                <p className="text-xs text-[#BDBDBD]">
                  Google Maps embed URL can be configured in Admin Settings.
                </p>
              </div>
            )}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-3 p-6 sm:p-8 rounded-3xl bg-[#1A1A1A] border border-white/10 space-y-4 shadow-card"
        >
          <h2 className="font-display text-2xl font-bold text-white">Send Us a Message</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1.5">Your Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1.5">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1.5">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1.5">Subject</label>
              <input
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="Catering, Bulk Order, Feedback..."
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#BDBDBD] mb-1.5">Message *</label>
            <textarea
              rows={5}
              required
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
            />
          </div>

          <button
            type="submit"
            disabled={sending}
            className="px-7 py-3.5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm inline-flex items-center gap-2 shadow-glow"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? "Sending..." : "Send Message"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
