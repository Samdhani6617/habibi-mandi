import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapPin, Trash2, LogOut, Plus, PackageSearch } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export function ProfilePage() {
  const { user, addresses, logout, refreshUser } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [addrForm, setAddrForm] = useState({
    label: "Home",
    street_address: "",
    landmark: "",
    city: "",
    postal_code: "",
    is_default: true,
  });

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || "");
      setPhone(user.phone || "");
    }
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl text-white">Sign in to view your profile</h1>
        <Link
          to="/auth"
          className="inline-block px-6 py-3 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm"
        >
          Login / Register
        </Link>
      </div>
    );
  }

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      await api.updateMe({ full_name: fullName, phone });
      await refreshUser();
      addToast("Profile updated");
    } catch (err) {
      addToast(err.message || "Update failed", "error");
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      await api.addAddress({
        ...addrForm,
        recipient_name: user.full_name,
        phone: user.phone,
      });
      await refreshUser();
      setAddrForm({ label: "Home", street_address: "", landmark: "", city: "", postal_code: "", is_default: false });
      addToast("Address saved");
    } catch (err) {
      addToast(err.message || "Could not save address", "error");
    }
  };

  const handleDeleteAddress = async (id) => {
    try {
      await api.deleteAddress(id);
      await refreshUser();
      addToast("Address deleted");
    } catch (err) {
      addToast(err.message || "Could not delete address", "error");
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.22em] text-[#D99B35] font-semibold">
            Customer Profile
          </span>
          <h1 className="font-display text-3xl font-bold text-white mt-1">{user.full_name}</h1>
          <p className="text-sm text-[#BDBDBD]">{user.email}</p>
        </div>

        <div className="flex gap-3">
          <Link
            to="/orders"
            className="px-4 py-2.5 rounded-xl bg-[#1A1A1A] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-2 hover:border-[#F28C28]"
          >
            <PackageSearch className="w-4 h-4 text-[#F28C28]" /> Order History
          </Link>
          <button
            onClick={() => {
              logout();
              navigate("/");
              addToast("Logged out");
            }}
            className="px-4 py-2.5 rounded-xl bg-red-950/50 border border-red-500/35 text-xs font-semibold text-red-200 inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <form
          onSubmit={handleUpdateProfile}
          className="p-6 rounded-2xl bg-[#1A1A1A] border border-white/10 space-y-4"
        >
          <h2 className="font-display text-xl font-semibold text-white">Account Information</h2>
          <div>
            <label className="block text-xs text-[#BDBDBD] mb-1">Full Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 text-sm text-white outline-none focus:border-[#F28C28]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#BDBDBD] mb-1">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 text-sm text-white outline-none focus:border-[#F28C28]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm"
          >
            Save Changes
          </button>
        </form>

        <div className="p-6 rounded-2xl bg-[#1A1A1A] border border-white/10 space-y-4">
          <h2 className="font-display text-xl font-semibold text-white">Dining Preferences</h2>
          <p className="text-sm text-[#BDBDBD]">
            Choose Dine-in or Takeaway during checkout.
          </p>
          <div className="flex flex-wrap gap-3">
            <a href="/menu" className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] text-xs font-bold">
              Browse Menu
            </a>
            <a href="/reservations" className="px-4 py-2.5 rounded-xl border border-white/15 text-white text-xs font-semibold">
              Reserve a Table
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
