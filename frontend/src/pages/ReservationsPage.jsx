import { useEffect, useState } from "react";
import { CalendarDays, Clock, Users, CheckCircle2, Search } from "lucide-react";
import { api, getStaticUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export function ReservationsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const today = new Date().toISOString().split("T")[0];
  const [form, setForm] = useState({
    customer_name: "",
    customer_phone: "",
    reservation_date: today,
    reservation_time: "19:30",
    guests_count: 4,
    special_requests: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const [myReservations, setMyReservations] = useState([]);
  const [lookupCode, setLookupCode] = useState("");
  const [lookupPhone, setLookupPhone] = useState("");
  const [lookupResult, setLookupResult] = useState(null);

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        ...f,
        customer_name: f.customer_name || user.full_name,
        customer_phone: f.customer_phone || user.phone,
      }));
      api.getMyReservations().then((d) => setMyReservations(d.reservations || [])).catch(() => {});
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.createReservation({
        ...form,
        guests_count: Number(form.guests_count),
      });
      setConfirmed(res.reservation);
      addToast(res.message);
      if (user) {
        api.getMyReservations().then((d) => setMyReservations(d.reservations || [])).catch(() => {});
      }
    } catch (err) {
      addToast(err.message || "Could not submit reservation", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e) => {
    e.preventDefault();
    try {
      const res = await api.lookupReservation(lookupCode, lookupPhone);
      setLookupResult(res.reservation);
    } catch (err) {
      addToast(err.message || "Reservation not found", "error");
      setLookupResult(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="max-w-2xl">
        <span className="text-xs uppercase tracking-[0.25em] text-[#D99B35] font-semibold">
          Majlis &amp; Family Seating
        </span>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-white mt-2">
          Reserve a Table
        </h1>
        <p className="text-sm text-[#BDBDBD] mt-2">
          Book your dining table ahead of time for family feasts, celebrations, or weekend evenings.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-3 p-6 sm:p-8 rounded-3xl bg-[#1A1A1A] border border-white/10 space-y-5 shadow-card"
        >
          {confirmed && (
            <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-400/40 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold text-white">
                  Request Received &bull; {confirmed.reservation_code}
                </p>
                <p className="text-emerald-200 text-xs mt-1">
                  {confirmed.guests_count} guests on {confirmed.reservation_date} at{" "}
                  {confirmed.reservation_time} (Status: {confirmed.status})
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1.5">Full Name *</label>
              <input
                required
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
                placeholder="Your name"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1.5">Phone Number *</label>
              <input
                required
                value={form.customer_phone}
                onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
                placeholder="Mobile number"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1.5 flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-[#F28C28]" /> Date *
              </label>
              <input
                type="date"
                min={today}
                required
                value={form.reservation_date}
                onChange={(e) => setForm({ ...form, reservation_date: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#F28C28]" /> Time *
              </label>
              <input
                type="time"
                required
                value={form.reservation_time}
                onChange={(e) => setForm({ ...form, reservation_time: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1.5 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#F28C28]" /> Guests *
              </label>
              <input
                type="number"
                min={1}
                max={50}
                required
                value={form.guests_count}
                onChange={(e) => setForm({ ...form, guests_count: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#BDBDBD] mb-1.5">Special Requests</label>
            <textarea
              rows={3}
              value={form.special_requests}
              onChange={(e) => setForm({ ...form, special_requests: e.target.value })}
              placeholder="Majlis floor seating, high chair, birthday table..."
              className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm shadow-glow hover:brightness-110 transition"
          >
            {submitting ? "Submitting Request..." : "Request Table Reservation"}
          </button>
        </form>

        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-[#1A1A1A]">
            <img
              src={getStaticUrl("/static/images/restaurant-interior.png")}
              alt="Habibi Arabian Mandi Dining Hall"
              className="w-full h-48 object-cover"
            />
            <div className="p-5 space-y-2">
              <h3 className="font-display text-lg font-semibold text-white">Check Reservation Status</h3>
              <form onSubmit={handleLookup} className="space-y-2.5 pt-1">
                <input
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="Reservation Code (e.g. RES-A1B2C3)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-xs text-white outline-none focus:border-[#F28C28]"
                />
                <input
                  value={lookupPhone}
                  onChange={(e) => setLookupPhone(e.target.value)}
                  placeholder="Phone Number"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-xs text-white outline-none focus:border-[#F28C28]"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-white/5 border border-white/15 hover:border-[#F28C28] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  <Search className="w-3.5 h-3.5" /> Lookup Booking
                </button>
              </form>

              {lookupResult && (
                <div className="mt-3 p-3 rounded-xl bg-[#111111] border border-[#D99B35]/35 text-xs space-y-1">
                  <p className="font-bold text-[#F28C28]">
                    {lookupResult.reservation_code} &bull; {lookupResult.status}
                  </p>
                  <p className="text-[#BDBDBD]">
                    {lookupResult.reservation_date} at {lookupResult.reservation_time} ({lookupResult.guests_count} guests)
                  </p>
                  {lookupResult.admin_notes && (
                    <p className="text-amber-200">Note: {lookupResult.admin_notes}</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {user && myReservations.length > 0 && (
            <div className="p-5 rounded-2xl bg-[#1A1A1A] border border-white/10 space-y-3">
              <h3 className="font-display text-lg font-semibold text-white">My Reservations</h3>
              {myReservations.map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-[#111111] border border-white/10 text-xs space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span className="text-white">{r.reservation_code}</span>
                    <span className="text-[#F28C28]">{r.status}</span>
                  </div>
                  <p className="text-[#BDBDBD]">
                    {r.reservation_date} at {r.reservation_time} &bull; {r.guests_count} guests
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
