import { useEffect, useState, useCallback } from "react";
import {
  ShieldCheck,
  LayoutDashboard,
  UtensilsCrossed,
  ShoppingBag,
  CalendarDays,
  Settings,
  LogOut,
  Plus,
  Trash2,
  Edit3,
  Upload,
  AlertCircle,
  CheckCircle2,
  Mail,
} from "lucide-react";
import { api, getAdminToken, setAdminToken, getStaticUrl } from "../api/client";
import { useToast } from "../context/ToastContext";
import { useSettings } from "../context/SettingsContext";

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "menu", label: "Menu & Verification", icon: UtensilsCrossed },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "reservations", label: "Reservations", icon: CalendarDays },
  { id: "messages", label: "Messages", icon: Mail },
  { id: "settings", label: "Settings", icon: Settings },
];

export function AdminDashboardPage() {
  const { addToast } = useToast();
  const { refreshSettings } = useSettings();
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);
  const [loginForm, setLoginForm] = useState({ identifier: "", password: "" });
  const [tab, setTab] = useState("overview");

  // Data state
  const [dashboard, setDashboard] = useState(null);
  const [categories, setCategories] = useState([]);
  const [foodList, setFoodList] = useState([]);
  const [onlyVerify, setOnlyVerify] = useState(false);
  const [orders, setOrders] = useState([]);
  const [orderStatuses, setOrderStatuses] = useState([]);
  const [orderFilterStatus, setOrderFilterStatus] = useState("All");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderDateFrom, setOrderDateFrom] = useState("");
  const [orderDateTo, setOrderDateTo] = useState("");
  const [reservations, setReservations] = useState([]);
  const [editingReservation, setEditingReservation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [adminSettings, setAdminSettings] = useState(null);

  // Dish editor modal state
  const [editingDish, setEditingDish] = useState(null);
  const [newCategoryName, setNewCategoryName] = useState("");

  const loadAllAdminData = useCallback(async () => {
    try {
      const [d, c, f, o, r, s, m] = await Promise.all([
        api.adminDashboard(),
        api.adminCategories(),
        api.adminFoodList(),
        api.adminOrders({
          status: orderFilterStatus,
          search: orderSearch,
          date_from: orderDateFrom,
          date_to: orderDateTo,
        }),
        api.adminReservations(),
        api.adminGetSettings(),
        api.adminMessages(),
      ]);
      setDashboard(d);
      setCategories(c.categories || []);
      setFoodList(f.items || []);
      setOrders(o.orders || []);
      setOrderStatuses(o.statuses || []);
      setReservations(r.reservations || []);
      setAdminSettings(s.settings || {});
      setMessages(m.messages || []);
    } catch (err) {
      addToast(err.message || "Failed to load admin data", "error");
    }
  }, [orderFilterStatus, orderSearch, orderDateFrom, orderDateTo, addToast]);

  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      setChecking(false);
      return;
    }
    api
      .adminMe()
      .then((res) => {
        setAdmin(res.admin);
        loadAllAdminData();
      })
      .catch(() => {
        setAdminToken("");
        setAdmin(null);
      })
      .finally(() => setChecking(false));
  }, [loadAllAdminData]);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await api.adminLogin(loginForm);
      setAdminToken(res.token);
      setAdmin(res.admin);
      addToast(`Signed in as ${res.admin.username}`);
      loadAllAdminData();
    } catch (err) {
      addToast(err.message || "Invalid admin credentials", "error");
    }
  };

  const handleAdminLogout = () => {
    setAdminToken("");
    setAdmin(null);
    addToast("Admin signed out");
  };

  const startNewDish = () => {
    setEditingDish({
      id: null,
      category_id: categories[0]?.id || 1,
      name: "",
      description: "",
      image_url: "/static/images/hero-mandi.png",
      is_veg: false,
      is_available: true,
      is_popular: false,
      is_special: false,
      needs_admin_verification: false,
      verification_note: "",
      variants: [{ size_label: "Single", price: 249, is_available: true }],
    });
  };

  const handleImageUpload = async (file, onDone) => {
    if (!file) return;
    try {
      const res = await api.adminUploadImage(file);
      onDone(res.url);
      addToast("Image uploaded");
    } catch (err) {
      addToast(err.message || "Upload failed", "error");
    }
  };

  const handleSaveDish = async (e) => {
    e.preventDefault();
    try {
      if (editingDish.id) {
        await api.adminUpdateFood(editingDish.id, editingDish);
        addToast("Dish updated");
      } else {
        await api.adminCreateFood(editingDish);
        addToast("Dish created");
      }
      setEditingDish(null);
      loadAllAdminData();
    } catch (err) {
      addToast(err.message || "Save failed", "error");
    }
  };

  const handleDeleteDish = async (id) => {
    try {
      await api.adminDeleteFood(id);
      addToast("Dish deleted");
      loadAllAdminData();
    } catch (err) {
      addToast(err.message || "Delete failed", "error");
    }
  };

  const handleToggleVerify = async (dish) => {
    try {
      await api.adminUpdateFood(dish.id, {
        needs_admin_verification: !dish.needs_admin_verification,
      });
      addToast(dish.needs_admin_verification ? "Marked as verified" : "Flagged for verification");
      loadAllAdminData();
    } catch (err) {
      addToast(err.message, "error");
    }
  };

  const handleToggleAvailable = async (dish) => {
    try {
      await api.adminUpdateFood(dish.id, { is_available: !dish.is_available });
      loadAllAdminData();
    } catch (err) {
      addToast(err.message, "error");
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await api.adminCreateCategory({ name: newCategoryName.trim() });
      setNewCategoryName("");
      addToast("Category added");
      loadAllAdminData();
    } catch (err) {
      addToast(err.message, "error");
    }
  };

  const handleOrderStatus = async (orderId, status) => {
    try {
      await api.adminUpdateOrderStatus(orderId, { status });
      addToast(`Order status -> ${status}`);
      loadAllAdminData();
    } catch (err) {
      addToast(err.message, "error");
    }
  };

  const handleReservationUpdate = async (resId, status) => {
    try {
      await api.adminUpdateReservation(resId, { status });
      addToast(`Reservation ${status}`);
      loadAllAdminData();
    } catch (err) {
      addToast(err.message, "error");
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.adminUpdateSettings(adminSettings);
      await refreshSettings();
      addToast("Restaurant settings saved");
    } catch (err) {
      addToast(err.message || "Failed to save settings", "error");
    }
  };

  if (checking) {
    return <div className="max-w-4xl mx-auto px-4 py-24 text-center text-[#BDBDBD]">Checking admin session...</div>;
  }

  if (!admin) {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <div className="rounded-3xl bg-[#1A1A1A] border border-[#D99B35]/35 p-8 space-y-6 shadow-card">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#F28C28]/15 border border-[#F28C28]/40 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6 text-[#F28C28]" />
            </div>
            <h1 className="font-display text-2xl font-bold text-white">Admin Portal Login</h1>
            <p className="text-xs text-[#BDBDBD]">
              Protected restaurant management console. Customer credentials cannot access this area.
            </p>
          </div>
          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Admin Username or Email</label>
              <input
                required
                value={loginForm.identifier}
                onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Password</label>
              <input
                type="password"
                required
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm shadow-glow"
            >
              Sign In to Admin Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  const displayedFood = onlyVerify ? foodList.filter((f) => f.needs_admin_verification) : foodList;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <span className="text-xs uppercase tracking-[0.22em] text-[#D99B35] font-semibold">
            {admin.role} &bull; {admin.username}
          </span>
          <h1 className="font-display text-3xl font-bold text-white mt-1">
            Habibi Admin Dashboard
          </h1>
        </div>
        <button
          onClick={handleAdminLogout}
          className="px-4 py-2.5 rounded-xl bg-red-950/50 border border-red-500/35 text-xs font-semibold text-red-200 inline-flex items-center gap-2"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap inline-flex items-center gap-2 border transition ${
              tab === t.id
                ? "bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] border-transparent"
                : "bg-[#1A1A1A] border-white/10 text-[#BDBDBD] hover:text-white"
            }`}
          >
            <t.icon className="w-4 h-4" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === "overview" && dashboard && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Orders", value: dashboard.kpis.total_orders },
              { label: "Today's Orders", value: dashboard.kpis.today_orders },
              { label: "Pending Orders", value: dashboard.kpis.pending_orders },
              { label: "Total Sales", value: `₹${dashboard.kpis.total_sales.toFixed(2)}` },
              { label: "Completed Orders", value: dashboard.kpis.completed_orders },
              { label: "Pending Reservations", value: dashboard.kpis.pending_reservations },
              { label: "Menu Items to Verify", value: dashboard.kpis.unverified_menu_count },
              { label: "Unread Messages", value: dashboard.kpis.unread_messages },
            ].map((kpi) => (
              <div key={kpi.label} className="p-5 rounded-2xl bg-[#1A1A1A] border border-white/10">
                <span className="text-xs text-[#BDBDBD]">{kpi.label}</span>
                <p className="font-display text-2xl font-bold text-[#F28C28] mt-1">{kpi.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-[#1A1A1A] border border-white/10 space-y-4">
              <h2 className="font-display text-xl font-semibold text-white">Popular Dishes</h2>
              {dashboard.popular_dishes.map((pd, i) => (
                <div key={i} className="flex justify-between text-sm border-b border-white/5 pb-2">
                  <span className="text-white">{pd.dish_name}</span>
                  <span className="text-[#D99B35]">
                    {pd.qty_sold} sold &bull; ₹{pd.revenue.toFixed(0)}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-6 rounded-2xl bg-[#1A1A1A] border border-white/10 space-y-4">
              <h2 className="font-display text-xl font-semibold text-white">Recent Orders</h2>
              {dashboard.recent_orders.length === 0 ? (
                <p className="text-sm text-[#BDBDBD]">No orders placed yet.</p>
              ) : (
                dashboard.recent_orders.map((ord) => (
                  <div key={ord.id} className="flex justify-between items-center text-sm border-b border-white/5 pb-2">
                    <div>
                      <span className="font-semibold text-white">{ord.order_number}</span>
                      <span className="block text-xs text-[#BDBDBD]">{ord.customer_name}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[#F28C28] font-bold">₹{ord.total_amount.toFixed(2)}</span>
                      <span className="block text-[11px] text-[#BDBDBD]">{ord.status}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MENU MANAGEMENT */}
      {tab === "menu" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={startNewDish}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add New Dish
              </button>
              <button
                onClick={() => setOnlyVerify((v) => !v)}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 ${
                  onlyVerify
                    ? "bg-amber-500/20 border-amber-400 text-amber-200"
                    : "bg-[#1A1A1A] border-white/10 text-[#BDBDBD]"
                }`}
              >
                <AlertCircle className="w-4 h-4" />
                {onlyVerify ? "Showing Flagged Only" : "Filter Flagged Items"}
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="flex gap-2">
              <input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="New category name..."
                className="px-3 py-2 rounded-xl bg-[#1A1A1A] border border-white/15 text-xs text-white"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-white/10 text-xs font-semibold text-white"
              >
                + Category
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayedFood.map((dish) => (
              <div
                key={dish.id}
                className="p-4 rounded-2xl bg-[#1A1A1A] border border-white/10 flex gap-4 items-start"
              >
                <img
                  src={getStaticUrl(dish.image_url) || getStaticUrl("/static/images/hero-mandi.png")}
                  alt={dish.name}
                  className="w-20 h-20 rounded-xl object-cover shrink-0 border border-white/10"
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-white text-sm">{dish.name}</h3>
                      <span className="text-[11px] text-[#D99B35]">{dish.category_name}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setEditingDish(JSON.parse(JSON.stringify(dish)))}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#BDBDBD] hover:text-white"
                        title="Edit Dish"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteDish(dish.id)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-red-950 text-[#BDBDBD] hover:text-red-400"
                        title="Delete Dish"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#BDBDBD]">
                    {dish.variants.map((v) => `${v.size_label}: ₹${v.price}`).join(" | ")}
                  </p>

                  {dish.needs_admin_verification && (
                    <p className="text-[11px] text-amber-300 bg-amber-950/50 border border-amber-400/25 rounded-lg p-2">
                      {dish.verification_note || "Needs admin verification"}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => handleToggleAvailable(dish)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        dish.is_available
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-red-500/20 text-red-300"
                      }`}
                    >
                      {dish.is_available ? "Enabled" : "Disabled"}
                    </button>
                    <button
                      onClick={() => handleToggleVerify(dish)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 ${
                        dish.needs_admin_verification
                          ? "bg-amber-500/20 text-amber-200"
                          : "bg-white/5 text-[#BDBDBD]"
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {dish.needs_admin_verification ? "Mark Verified" : "Verified"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ORDERS MANAGEMENT */}
      {tab === "orders" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={orderFilterStatus}
              onChange={(e) => setOrderFilterStatus(e.target.value)}
              className="px-4 py-2.5 rounded-xl bg-[#1A1A1A] border border-white/15 text-xs text-white"
            >
              <option value="All">All Statuses</option>
              {orderStatuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Search order #, name, phone..."
              className="px-4 py-2.5 rounded-xl bg-[#1A1A1A] border border-white/15 text-xs text-white"
            />
            <input
              type="date"
              value={orderDateFrom}
              onChange={(e) => setOrderDateFrom(e.target.value)}
              title="From date"
              className="px-3 py-2.5 rounded-xl bg-[#1A1A1A] border border-white/15 text-xs text-white"
            />
            <input
              type="date"
              value={orderDateTo}
              onChange={(e) => setOrderDateTo(e.target.value)}
              title="To date"
              className="px-3 py-2.5 rounded-xl bg-[#1A1A1A] border border-white/15 text-xs text-white"
            />
          </div>

          {orders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#1A1A1A] border border-white/10 text-center text-sm text-[#BDBDBD]">
              No orders found for this filter.
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-5 rounded-2xl bg-[#1A1A1A] border border-white/10 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-white">{ord.order_number}</span>
                      <span className="text-xs text-[#BDBDBD] ml-3">
                        {ord.customer_name} &bull; {ord.customer_phone}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-[#F28C28]">₹{ord.total_amount.toFixed(2)}</span>
                      <select
                        value={ord.status}
                        onChange={(e) => handleOrderStatus(ord.id, e.target.value)}
                        className="px-3 py-1.5 rounded-lg bg-[#111111] border border-white/15 text-xs text-white"
                      >
                        {orderStatuses.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <p className="text-xs text-[#BDBDBD]">
                    {ord.items.map((i) => `${i.quantity}x ${i.dish_name} (${i.size_label})`).join(", ")}
                  </p>
                  {ord.table_number && (
                    <p className="text-xs text-neutral-400">Table: {ord.table_number}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* RESERVATIONS MANAGEMENT */}
      {tab === "reservations" && (
        <div className="space-y-4">
          {reservations.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#1A1A1A] border border-white/10 text-center text-sm text-[#BDBDBD]">
              No reservation requests yet.
            </div>
          ) : (
            reservations.map((r) => (
              <div
                key={r.id}
                className="p-5 rounded-2xl bg-[#1A1A1A] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="font-semibold text-white text-sm">
                    {r.reservation_code} &bull; {r.customer_name} ({r.customer_phone})
                  </p>
                  <p className="text-xs text-[#D99B35]">
                    {r.reservation_date} at {r.reservation_time} &bull; {r.guests_count} guests
                  </p>
                  {r.special_requests && (
                    <p className="text-xs text-[#BDBDBD]">Request: {r.special_requests}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-white/5 text-xs font-semibold text-white">
                    {r.status}
                  </span>
                  <button
                    onClick={() => handleReservationUpdate(r.id, "Approved")}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-semibold"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => setEditingReservation({ ...r })}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-200 text-xs font-semibold"
                  >
                    Modify
                  </button>
                  <button
                    onClick={() => handleReservationUpdate(r.id, "Rejected")}
                    className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-300 text-xs font-semibold"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}

          {editingReservation && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.adminUpdateReservation(editingReservation.id, {
                    status: "Modified",
                    reservation_date: editingReservation.reservation_date,
                    reservation_time: editingReservation.reservation_time,
                    guests_count: Number(editingReservation.guests_count),
                    admin_notes: editingReservation.admin_notes || "",
                  });
                  addToast("Reservation modified");
                  setEditingReservation(null);
                  loadAllAdminData();
                } catch (err) {
                  addToast(err.message || "Update failed", "error");
                }
              }}
              className="p-5 rounded-2xl bg-[#141414] border border-[#F28C28]/45 space-y-4"
            >
              <h3 className="font-display text-lg font-bold text-white">
                Modify Reservation {editingReservation.reservation_code}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="date"
                  value={editingReservation.reservation_date}
                  onChange={(e) =>
                    setEditingReservation({ ...editingReservation, reservation_date: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl bg-[#111111] border border-white/15 text-xs text-white"
                />
                <input
                  type="time"
                  value={editingReservation.reservation_time}
                  onChange={(e) =>
                    setEditingReservation({ ...editingReservation, reservation_time: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl bg-[#111111] border border-white/15 text-xs text-white"
                />
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={editingReservation.guests_count}
                  onChange={(e) =>
                    setEditingReservation({ ...editingReservation, guests_count: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl bg-[#111111] border border-white/15 text-xs text-white"
                />
              </div>
              <input
                value={editingReservation.admin_notes || ""}
                onChange={(e) =>
                  setEditingReservation({ ...editingReservation, admin_notes: e.target.value })
                }
                placeholder="Admin notes (e.g., Table #4 assigned)"
                className="w-full px-3 py-2 rounded-xl bg-[#111111] border border-white/15 text-xs text-white"
              />
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setEditingReservation(null)}
                  className="px-4 py-2 rounded-xl border border-white/15 text-xs text-[#BDBDBD]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#F28C28] text-[#111111] font-bold text-xs"
                >
                  Save Modification
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* MESSAGES */}
      {tab === "messages" && (
        <div className="space-y-4">
          {messages.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#1A1A1A] border border-white/10 text-center text-sm text-[#BDBDBD]">
              No contact messages yet.
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="p-5 rounded-2xl bg-[#1A1A1A] border border-white/10 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-white">
                    {m.name} ({m.email})
                  </span>
                  <span className="text-xs text-[#D99B35]">{m.subject}</span>
                </div>
                <p className="text-xs text-[#BDBDBD]">{m.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* RESTAURANT SETTINGS */}
      {tab === "settings" && adminSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="p-6 sm:p-8 rounded-3xl bg-[#1A1A1A] border border-white/10 space-y-6"
        >
          <h2 className="font-display text-2xl font-bold text-white">Restaurant &amp; Payment Settings</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Restaurant Name</label>
              <input
                value={adminSettings.restaurant_name || ""}
                onChange={(e) => setAdminSettings({ ...adminSettings, restaurant_name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Logo Image URL (or Upload)</label>
              <div className="flex gap-2">
                <input
                  value={adminSettings.logo_url || ""}
                  onChange={(e) => setAdminSettings({ ...adminSettings, logo_url: e.target.value })}
                  placeholder="/static/uploads/..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
                />
                <label className="px-3 py-2.5 rounded-xl bg-white/10 text-xs font-semibold cursor-pointer inline-flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageUpload(e.target.files?.[0], (url) =>
                        setAdminSettings({ ...adminSettings, logo_url: url })
                      )
                    }
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Address</label>
              <input
                value={adminSettings.address || ""}
                onChange={(e) => setAdminSettings({ ...adminSettings, address: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Phone</label>
              <input
                value={adminSettings.phone || ""}
                onChange={(e) => setAdminSettings({ ...adminSettings, phone: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">WhatsApp</label>
              <input
                value={adminSettings.whatsapp || ""}
                onChange={(e) => setAdminSettings({ ...adminSettings, whatsapp: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Email</label>
              <input
                value={adminSettings.email || ""}
                onChange={(e) => setAdminSettings({ ...adminSettings, email: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Tax Rate (%)</label>
              <input
                type="number"
                step="0.5"
                value={adminSettings.tax_rate_percent ?? 5}
                onChange={(e) => setAdminSettings({ ...adminSettings, tax_rate_percent: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Takeaway Prep Time (minutes)</label>
              <input
                type="number"
                value={adminSettings.pickup_prep_minutes ?? 20}
                onChange={(e) => setAdminSettings({ ...adminSettings, pickup_prep_minutes: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Available Tables (comma separated)</label>
              <input
                value={(adminSettings.available_tables || []).join(", ")}
                onChange={(e) =>
                  setAdminSettings({
                    ...adminSettings,
                    available_tables: e.target.value.split(",").map((t) => t.trim()).filter(Boolean),
                  })
                }
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Delivery Fee (₹)</label>
              <input
                type="number"
                value={adminSettings.delivery_fee ?? 40}
                onChange={(e) => setAdminSettings({ ...adminSettings, delivery_fee: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Free Delivery Above (₹)</label>
              <input
                type="number"
                value={adminSettings.free_delivery_above ?? 799}
                onChange={(e) => setAdminSettings({ ...adminSettings, free_delivery_above: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#BDBDBD] mb-1">About Us Title</label>
            <input
              value={adminSettings.about_title || ""}
              onChange={(e) => setAdminSettings({ ...adminSettings, about_title: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white mb-3"
            />
            <label className="block text-xs text-[#BDBDBD] mb-1">About Us Story</label>
            <textarea
              rows={3}
              value={adminSettings.about_story || ""}
              onChange={(e) => setAdminSettings({ ...adminSettings, about_story: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">About Atmosphere</label>
              <textarea
                rows={2}
                value={adminSettings.about_atmosphere || ""}
                onChange={(e) => setAdminSettings({ ...adminSettings, about_atmosphere: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Food Quality &amp; Preparation</label>
              <textarea
                rows={2}
                value={adminSettings.about_quality || ""}
                onChange={(e) => setAdminSettings({ ...adminSettings, about_quality: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Google Maps Embed URL</label>
              <input
                value={adminSettings.maps_embed_url || ""}
                onChange={(e) => setAdminSettings({ ...adminSettings, maps_embed_url: e.target.value })}
                placeholder="https://www.google.com/maps/embed?..."
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Instagram URL</label>
              <input
                value={adminSettings.social_links?.instagram || ""}
                onChange={(e) =>
                  setAdminSettings({
                    ...adminSettings,
                    social_links: { ...(adminSettings.social_links || {}), instagram: e.target.value },
                  })
                }
                placeholder="https://instagram.com/..."
                className="w-full px-4 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            {[
              ["enable_delivery", "Enable Delivery"],
              ["enable_takeaway", "Enable Takeaway"],
              ["enable_dine_in", "Enable Dine-in"],
              ["enable_cod", "Enable Cash on Delivery"],
              ["enable_pay_at_restaurant", "Enable Pay at Restaurant"],
              ["enable_online_payment", "Enable Online Payment (Test Mode)"],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 p-3 rounded-xl bg-[#111111] border border-white/10">
                <input
                  type="checkbox"
                  checked={!!adminSettings[key]}
                  onChange={(e) => setAdminSettings({ ...adminSettings, [key]: e.target.checked })}
                  className="accent-[#F28C28]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <button
            type="submit"
            className="px-7 py-3.5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm shadow-glow"
          >
            Save Restaurant Settings
          </button>
        </form>
      )}

      {/* DISH CREATE / EDIT MODAL */}
      {editingDish && (
        <div className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDish}
            className="w-full max-w-2xl rounded-3xl bg-[#1A1A1A] border border-white/15 p-6 sm:p-8 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <h2 className="font-display text-2xl font-bold text-white">
              {editingDish.id ? "Edit Dish" : "Add New Dish"}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#BDBDBD] mb-1">Dish Name *</label>
                <input
                  required
                  value={editingDish.name}
                  onChange={(e) => setEditingDish({ ...editingDish, name: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#BDBDBD] mb-1">Category *</label>
                <select
                  value={editingDish.category_id}
                  onChange={(e) => setEditingDish({ ...editingDish, category_id: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Description</label>
              <textarea
                rows={2}
                value={editingDish.description}
                onChange={(e) => setEditingDish({ ...editingDish, description: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Food Image URL / Upload</label>
              <div className="flex gap-2">
                <input
                  value={editingDish.image_url}
                  onChange={(e) => setEditingDish({ ...editingDish, image_url: e.target.value })}
                  className="flex-1 px-3 py-2.5 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
                />
                <label className="px-3 py-2.5 rounded-xl bg-white/10 text-xs font-semibold cursor-pointer inline-flex items-center gap-1">
                  <Upload className="w-4 h-4" /> Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageUpload(e.target.files?.[0], (url) =>
                        setEditingDish({ ...editingDish, image_url: url })
                      )
                    }
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs uppercase tracking-wider text-[#D99B35] font-semibold">
                  Portion / Pack Sizes &amp; Prices
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setEditingDish({
                      ...editingDish,
                      variants: [...editingDish.variants, { size_label: "Family Pack", price: 599, is_available: true }],
                    })
                  }
                  className="text-xs text-[#F28C28] font-semibold"
                >
                  + Add Pack Size
                </button>
              </div>
              {editingDish.variants.map((v, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <input
                    required
                    value={v.size_label}
                    onChange={(e) => {
                      const next = [...editingDish.variants];
                      next[idx].size_label = e.target.value;
                      setEditingDish({ ...editingDish, variants: next });
                    }}
                    placeholder="Single / Family Pack / Jumbo"
                    className="flex-1 px-3 py-2 rounded-xl bg-[#111111] border border-white/15 text-xs text-white"
                  />
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={v.price}
                    onChange={(e) => {
                      const next = [...editingDish.variants];
                      next[idx].price = e.target.value;
                      setEditingDish({ ...editingDish, variants: next });
                    }}
                    className="w-28 px-3 py-2 rounded-xl bg-[#111111] border border-white/15 text-xs text-white"
                  />
                  {editingDish.variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingDish({
                          ...editingDish,
                          variants: editingDish.variants.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-red-400 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              {[
                ["is_veg", "Vegetarian"],
                ["is_available", "Available"],
                ["is_popular", "Popular"],
                ["is_special", "Special Dish"],
                ["needs_admin_verification", "Needs Verification"],
              ].map(([k, label]) => (
                <label key={k} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={!!editingDish[k]}
                    onChange={(e) => setEditingDish({ ...editingDish, [k]: e.target.checked })}
                    className="accent-[#F28C28]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingDish(null)}
                className="px-4 py-2.5 rounded-xl border border-white/15 text-xs text-[#BDBDBD]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-xs"
              >
                Save Dish
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
