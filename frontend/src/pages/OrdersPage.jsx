import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, PackageCheck, RefreshCw } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const STATUS_STEPS = [
  "Order Placed",
  "Confirmed",
  "Preparing",
  "Ready",
  "Completed",
];

export function OrdersPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [searchParams] = useSearchParams();

  const [myOrders, setMyOrders] = useState([]);
  const [trackCode, setTrackCode] = useState(searchParams.get("track") || "");
  const [trackPhone, setTrackPhone] = useState("");
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadMyOrders = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await api.getMyOrders();
      setMyOrders(data.orders || []);
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMyOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    const initial = searchParams.get("track");
    if (initial && user) {
      api.trackOrder(initial).then((d) => setTrackedOrder(d.order)).catch(() => {});
    }
  }, [searchParams, user]);

  const handleTrack = async (e) => {
    e.preventDefault();
    if (!trackCode.trim()) return;
    try {
      const data = await api.trackOrder(trackCode.trim(), trackPhone.trim());
      setTrackedOrder(data.order);
    } catch (err) {
      addToast(err.message || "Could not locate order", "error");
      setTrackedOrder(null);
    }
  };

  const handleCancel = async (orderNumber) => {
    try {
      await api.cancelMyOrder(orderNumber);
      addToast(`Order ${orderNumber} cancelled.`);
      loadMyOrders();
      if (trackedOrder?.order_number === orderNumber) {
        const refreshed = await api.trackOrder(orderNumber, trackPhone);
        setTrackedOrder(refreshed.order);
      }
    } catch (err) {
      addToast(err.message || "Cannot cancel order", "error");
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div>
        <span className="text-xs uppercase tracking-[0.25em] text-[#D99B35] font-semibold">
          Live Kitchen Status
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2">
          Track Your Orders
        </h1>
      </div>

      {/* Track by Order Number */}
      <form
        onSubmit={handleTrack}
        className="p-6 rounded-2xl bg-[#1A1A1A] border border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
      >
        <div>
          <label className="block text-xs text-[#BDBDBD] mb-1.5">Order Number</label>
          <input
            value={trackCode}
            onChange={(e) => setTrackCode(e.target.value)}
            placeholder="e.g. HBM-20261205-A1B2C3"
            className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 text-sm text-white outline-none focus:border-[#F28C28]"
          />
        </div>
        <div>
          <label className="block text-xs text-[#BDBDBD] mb-1.5">
            Phone Number {user ? "(optional if signed in)" : "*"}
          </label>
          <input
            value={trackPhone}
            onChange={(e) => setTrackPhone(e.target.value)}
            placeholder="Phone used at checkout"
            className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 text-sm text-white outline-none focus:border-[#F28C28]"
          />
        </div>
        <button
          type="submit"
          className="py-3 px-5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm flex items-center justify-center gap-2"
        >
          <Search className="w-4 h-4" />
          <span>Track Status</span>
        </button>
      </form>

      {trackedOrder && (
        <div className="p-6 rounded-2xl bg-[#1A1A1A] border border-[#F28C28]/45 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <PackageCheck className="w-5 h-5 text-[#F28C28]" />
              <h2 className="font-display text-xl font-bold text-white">{trackedOrder.order_number}</h2>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#F28C28]/20 text-[#F28C28]">
              {trackedOrder.status}
            </span>
          </div>

          {trackedOrder.status !== "Cancelled" ? (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2">
              {STATUS_STEPS.map((step) => {
                const currentIdx = STATUS_STEPS.indexOf(trackedOrder.status);
                const stepIdx = STATUS_STEPS.indexOf(step);
                const done = stepIdx <= currentIdx;
                return (
                  <div
                    key={step}
                    className={`p-2.5 rounded-xl border text-center text-[11px] font-medium ${
                      done
                        ? "bg-[#F28C28]/15 border-[#F28C28] text-white"
                        : "bg-[#111111] border-white/10 text-neutral-500"
                    }`}
                  >
                    {step}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-red-400">This order has been cancelled.</p>
          )}

          <div className="text-sm text-[#BDBDBD] space-y-1">
            {trackedOrder.items.map((i) => (
              <div key={i.id} className="flex justify-between">
                <span>
                  {i.quantity}x {i.dish_name} ({i.size_label})
                </span>
                <span className="text-white">₹{i.line_total.toFixed(2)}</span>
              </div>
            ))}
            <div className="flex justify-between font-bold text-white pt-2 border-t border-white/10">
              <span>Total</span>
              <span className="text-[#F28C28]">₹{trackedOrder.total_amount.toFixed(2)}</span>
            </div>
          </div>
        </div>
      )}

      {user && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white">Your Order History</h2>
            <button
              onClick={loadMyOrders}
              className="inline-flex items-center gap-1.5 text-xs text-[#D99B35] hover:text-[#F28C28]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {loading ? (
            <p className="text-sm text-[#BDBDBD]">Loading orders...</p>
          ) : myOrders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#1A1A1A] border border-white/10 text-center text-sm text-[#BDBDBD]">
              You haven&apos;t placed any orders yet.
            </div>
          ) : (
            <div className="space-y-4">
              {myOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-5 rounded-2xl bg-[#1A1A1A] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-white">{ord.order_number}</span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F28C28]/15 text-[#F28C28]">
                        {ord.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#BDBDBD]">
                      {ord.items.map((i) => `${i.quantity}x ${i.dish_name}`).join(", ")}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {new Date(ord.created_at).toLocaleString()} &bull; {ord.order_type.replace("_", " ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-bold text-[#F28C28]">₹{ord.total_amount.toFixed(2)}</span>
                    {["Order Placed", "Confirmed"].includes(ord.status) && (
                      <button
                        onClick={() => handleCancel(ord.order_number)}
                        className="px-3 py-1.5 rounded-lg border border-red-500/40 text-xs text-red-300 hover:bg-red-500/10"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      onClick={() => setTrackedOrder(ord)}
                      className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs text-white hover:border-[#F28C28]"
                    >
                      Details
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
