import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, CreditCard, Store, Utensils, ShieldAlert, Truck } from "lucide-react";
import { api } from "../api/client";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../context/SettingsContext";
import { useToast } from "../context/ToastContext";

function loadRazorpayScript() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load Razorpay Checkout."));
    document.body.appendChild(script);
  });
}

export function CheckoutPage() {
  const { items, orderType, setOrderType, loadCart } = useCart();
  const { user, addresses } = useAuth();
  const { settings } = useSettings();
  const { addToast } = useToast();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [tableNumber, setTableNumber] = useState("");
  const [pickupInstructions, setPickupInstructions] = useState("");
  const [preferredPickupTime, setPreferredPickupTime] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [paymentConfig, setPaymentConfig] = useState(null);
  const [serverPreview, setServerPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);

  const idempotencyKey = useMemo(
    () => `hbm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    []
  );

  useEffect(() => {
    if (user) {
      setCustomerName((v) => v || user.full_name || "");
      setCustomerPhone((v) => v || user.phone || "");
      const defaultAddress = addresses.find((a) => a.is_default) || addresses[0];
      if (defaultAddress) {
        setDeliveryAddress((v) => v || `${defaultAddress.street_address}${defaultAddress.city ? `, ${defaultAddress.city}` : ""}`);
        setLandmark((v) => v || defaultAddress.landmark || "");
      }
    }
  }, [user, addresses]);

  useEffect(() => {
    api.getPaymentConfig().then(setPaymentConfig).catch(() => {});
  }, []);

  useEffect(() => {
    if (orderType === "delivery" && paymentConfig?.enable_cod !== false) {
      setPaymentMethod("cod");
    } else if (orderType !== "delivery") {
      setPaymentMethod("pay_at_restaurant");
    }
  }, [orderType, paymentConfig]);

  useEffect(() => {
    if (items.length === 0) return;
    api
      .calculateCartPreview({
        order_type: orderType,
        items: items.map((i) => ({
          food_item_id: i.food_item_id,
          variant_id: i.variant_id,
          quantity: i.quantity,
        })),
      })
      .then((res) => setServerPreview(res.summary))
      .catch(() => {});
  }, [items, orderType]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (items.length === 0) return;
    setSubmitting(true);
    try {
      const res = await api.placeOrder({
        customer_name: customerName,
        customer_phone: customerPhone,
        order_type: orderType,
        table_number: orderType === "dine_in" ? tableNumber : "",
        delivery_address: orderType === "delivery" ? deliveryAddress : "",
        landmark: orderType === "delivery" ? landmark : "",
        delivery_instructions: orderType === "delivery" ? deliveryInstructions : "",
        pickup_instructions: orderType === "takeaway" ? pickupInstructions : "",
        preferred_pickup_time: orderType === "takeaway" ? preferredPickupTime : "",
        payment_method: paymentMethod,
        idempotency_key: idempotencyKey,
        items: items.map((i) => ({
          food_item_id: i.food_item_id,
          variant_id: i.variant_id,
          quantity: i.quantity,
        })),
      });
      if (res.razorpay) {
        await loadRazorpayScript();
        const checkout = new window.Razorpay({
          key: res.razorpay.key_id,
          amount: res.razorpay.amount,
          currency: res.razorpay.currency,
          name: res.razorpay.name,
          description: res.razorpay.description,
          order_id: res.razorpay.order_id,
          prefill: res.razorpay.prefill,
          theme: { color: "#F28C28" },
          handler: async (payment) => {
            try {
              const verified = await api.verifyRazorpayPayment({
                order_number: res.order.order_number,
                razorpay_order_id: payment.razorpay_order_id,
                razorpay_payment_id: payment.razorpay_payment_id,
                razorpay_signature: payment.razorpay_signature,
              });
              setPlacedOrder(verified.order);
              localStorage.removeItem("habibi_guest_cart");
              await loadCart();
              addToast("Payment verified and order confirmed!");
            } catch (err) {
              addToast(err.message || "Payment verification failed", "error");
              setPlacedOrder(res.order);
            }
          },
          modal: {
            ondismiss: () => addToast("Payment cancelled. Your order is pending payment.", "error"),
          },
        });
        checkout.open();
        return;
      }
      setPlacedOrder(res.order);
      localStorage.removeItem("habibi_guest_cart");
      await loadCart();
      addToast(`Order ${res.order.order_number} confirmed!`);
    } catch (err) {
      addToast(err.message || "Could not place order", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <div className="rounded-3xl bg-[#1A1A1A] border border-[#D99B35]/40 p-8 sm:p-10 space-y-6 shadow-card">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>
            <div>
              <span className="text-xs uppercase tracking-[0.2em] text-[#D99B35]">Order Confirmed</span>
              <h1 className="font-display text-3xl font-bold text-white">{placedOrder.order_number}</h1>
            </div>
          </div>

          {orderType === "delivery" && (
            <div className="space-y-4">
              {addresses.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {addresses.map((address) => (
                    <button
                      key={address.id}
                      type="button"
                      onClick={() => {
                        setDeliveryAddress(`${address.street_address}${address.city ? `, ${address.city}` : ""}`);
                        setLandmark(address.landmark || "");
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#D99B35]/40 text-xs text-[#D99B35]"
                    >
                      Use {address.label}
                    </button>
                  ))}
                </div>
              )}
              <div>
                <label className="block text-xs text-[#BDBDBD] mb-1.5">Delivery Address *</label>
                <textarea
                  required
                  rows={2}
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Landmark"
                  className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
                />
                <input
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="Delivery instructions"
                  className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 text-sm text-white"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm bg-[#111111] p-4 rounded-2xl border border-white/10">
            <div>
              <span className="text-xs text-[#BDBDBD] block">Status</span>
              <span className="font-semibold text-[#F28C28]">{placedOrder.status}</span>
            </div>
            <div>
              <span className="text-xs text-[#BDBDBD] block">Order Type</span>
              <span className="font-semibold text-white capitalize">{placedOrder.order_type.replace("_", " ")}</span>
            </div>
            <div>
              <span className="text-xs text-[#BDBDBD] block">Payment</span>
              <span className="font-semibold text-white uppercase">
                {placedOrder.payment_method} ({placedOrder.payment_status})
              </span>
            </div>
            {placedOrder.order_type === "dine_in" && (
              <div>
                <span className="text-xs text-[#BDBDBD] block">Table</span>
                <span className="font-semibold text-white">{placedOrder.table_number || "Assigned by staff"}</span>
              </div>
            )}
            {placedOrder.order_type === "takeaway" && (
              <div>
                <span className="text-xs text-[#BDBDBD] block">Estimated Ready</span>
                <span className="font-semibold text-white">
                  {placedOrder.estimated_ready_at
                    ? new Date(placedOrder.estimated_ready_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                    : `${settings?.pickup_prep_minutes || 20} minutes`}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <h3 className="font-semibold text-white text-sm">Order Summary</h3>
            {placedOrder.items.map((item) => (
              <div key={item.id} className="flex justify-between text-sm text-[#BDBDBD]">
                <span>
                  {item.quantity} x {item.dish_name} ({item.size_label})
                </span>
                <span className="text-white font-medium">₹{item.line_total.toFixed(2)}</span>
              </div>
            ))}
            <div className="gold-divider my-3" />
            <div className="flex justify-between text-sm text-[#BDBDBD]">
              <span>Subtotal</span>
              <span>₹{placedOrder.subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm text-[#BDBDBD]">
              <span>Taxes</span>
              <span>₹{placedOrder.tax_amount.toFixed(2)}</span>
            </div>
            {placedOrder.delivery_fee !== undefined && (
              <div className="flex justify-between text-sm text-[#BDBDBD]">
                <span>Delivery Fee</span>
                <span>{placedOrder.delivery_fee === 0 ? "Free" : `₹${placedOrder.delivery_fee.toFixed(2)}`}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold text-white pt-1">
              <span>Total Amount</span>
              <span className="text-[#F28C28]">₹{placedOrder.total_amount.toFixed(2)}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to={`/orders?track=${placedOrder.order_number}`}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm"
            >
              Track Order Live
            </Link>
            <Link
              to="/menu"
              className="px-6 py-3 rounded-xl bg-white/5 border border-white/15 text-white text-sm font-medium"
            >
              Order More
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl text-white">Your cart is empty</h1>
        <p className="text-sm text-[#BDBDBD]">Add dishes from our menu before proceeding to checkout.</p>
        <Link
          to="/menu"
          className="inline-block px-6 py-3 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm"
        >
          Browse Menu
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mb-8">Checkout</h1>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Order Type */}
          <div className="p-6 rounded-2xl bg-[#1A1A1A] border border-white/10 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">1. Select Order Type</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: "delivery", label: "Delivery", icon: Truck, enabled: settings?.enable_delivery },
                { id: "takeaway", label: "Takeaway", icon: Store, enabled: settings?.enable_takeaway },
                { id: "dine_in", label: "Dine-in", icon: Utensils, enabled: settings?.enable_dine_in },
              ]
                .filter((opt) => opt.enabled !== false)
                .map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOrderType(opt.id)}
                    className={`p-4 rounded-xl border flex items-center gap-3 text-left transition ${
                      orderType === opt.id
                        ? "bg-[#F28C28]/15 border-[#F28C28] text-white"
                        : "bg-[#111111] border-white/10 text-[#BDBDBD]"
                    }`}
                  >
                    <opt.icon className="w-5 h-5 text-[#F28C28]" />
                    <span className="font-semibold text-sm">{opt.label}</span>
                  </button>
                ))}
            </div>
          </div>

          {/* Customer & Order Details */}
          <div className="p-6 rounded-2xl bg-[#1A1A1A] border border-white/10 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">2. Customer &amp; Order Details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#BDBDBD] mb-1.5">Full Name *</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
                  placeholder="Enter your name"
                />
              </div>
              <div>
                <label className="block text-xs text-[#BDBDBD] mb-1.5">Phone Number *</label>
                <input
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
                  placeholder="10-digit mobile number"
                />
              </div>
            </div>

            {orderType === "dine_in" && (
              <div>
                <label className="block text-xs text-[#BDBDBD] mb-1.5">Table Number *</label>
                {settings?.available_tables?.length > 0 ? (
                  <select
                    required
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
                  >
                    <option value="">Select a table</option>
                    {settings.available_tables.map((table) => (
                      <option key={table} value={table}>{table}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    required
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
                    placeholder="Enter table number"
                  />
                )}
              </div>
            )}

            {orderType === "takeaway" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#BDBDBD] mb-1.5">Preferred Pickup Time</label>
                  <input
                    type="datetime-local"
                    value={preferredPickupTime}
                    onChange={(e) => setPreferredPickupTime(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#BDBDBD] mb-1.5">Pickup Instructions</label>
                  <input
                    value={pickupInstructions}
                    onChange={(e) => setPickupInstructions(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
                    placeholder="Call at pickup desk..."
                  />
                </div>
              </div>
            )}
          </div>

          {/* Payment Method */}
          <div className="p-6 rounded-2xl bg-[#1A1A1A] border border-white/10 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">3. Payment Method</h2>
            <div className="space-y-3">
              {orderType === "delivery" && paymentConfig?.enable_cod !== false && (
                <label className="flex items-center gap-3 p-4 rounded-xl bg-[#111111] border border-white/10 cursor-pointer">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "cod"}
                    onChange={() => setPaymentMethod("cod")}
                    className="accent-[#F28C28]"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-white">Cash on Delivery</span>
                    <span className="block text-xs text-[#BDBDBD]">Pay when your order arrives.</span>
                  </div>
                </label>
              )}
              {paymentConfig?.enable_pay_at_restaurant !== false && (
                <label className="flex items-center gap-3 p-4 rounded-xl bg-[#111111] border border-white/10 cursor-pointer">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "pay_at_restaurant"}
                    onChange={() => setPaymentMethod("pay_at_restaurant")}
                    className="accent-[#F28C28]"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-white">Pay at Restaurant</span>
                    <span className="block text-xs text-[#BDBDBD]">Settle directly at the counter for takeaway or dine-in.</span>
                  </div>
                </label>
              )}

              <label
                className={`flex items-start gap-3 p-4 rounded-xl bg-[#111111] border border-white/10 ${
                  paymentConfig?.enable_online_payment ? "cursor-pointer" : "opacity-60"
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  disabled={!paymentConfig?.enable_online_payment}
                  checked={paymentMethod === "online"}
                  onChange={() => setPaymentMethod("online")}
                  className="accent-[#F28C28] mt-1"
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#F28C28]" />
                    <span className="text-sm font-semibold text-white">
                      Online Payment ({paymentConfig?.payment_provider_name || "Gateway"})
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-semibold">
                      {paymentConfig?.payment_mode === "live" && paymentConfig?.live_credentials_configured
                        ? "LIVE"
                        : "TEST / CONFIGURABLE"}
                    </span>
                  </div>
                  <p className="text-xs text-[#BDBDBD] flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      {paymentConfig?.enable_online_payment
                        ? "Runs in Test Mode unless live API keys are set on the server."
                        : "Currently disabled. Administrators can enable Test Mode or configure live credentials."}
                    </span>
                  </p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Summary Card */}
        <div className="lg:col-span-1">
          <div className="sticky top-28 p-6 rounded-2xl bg-[#1A1A1A] border border-[#D99B35]/35 space-y-5 shadow-card">
            <h2 className="font-display text-xl font-semibold text-white">Order Summary</h2>
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.id} className="flex justify-between text-xs sm:text-sm gap-2">
                  <span className="text-[#BDBDBD]">
                    <strong className="text-white">{item.quantity}x</strong> {item.name} ({item.size_label})
                  </span>
                  <span className="text-white font-medium shrink-0">
                    ₹{(Number(item.unit_price) * Number(item.quantity)).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            {serverPreview && (
              <div className="space-y-2 text-sm pt-2 border-t border-white/10">
                <div className="flex justify-between text-[#BDBDBD]">
                  <span>Subtotal</span>
                  <span>₹{serverPreview.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#BDBDBD]">
                  <span>Taxes ({serverPreview.tax_rate_percent}%)</span>
                  <span>₹{serverPreview.tax_amount.toFixed(2)}</span>
                </div>
                {serverPreview.delivery_fee !== undefined && (
                  <div className="flex justify-between text-[#BDBDBD]">
                    <span>Delivery Fee</span>
                    <span>{serverPreview.delivery_fee === 0 ? "Free" : `₹${serverPreview.delivery_fee.toFixed(2)}`}</span>
                  </div>
                )}
                <div className="gold-divider my-2" />
                <div className="flex justify-between text-lg font-bold text-white">
                  <span>Payable Total</span>
                  <span className="text-[#F28C28]">₹{serverPreview.total.toFixed(2)}</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm shadow-glow hover:brightness-110 transition disabled:opacity-60"
            >
              {submitting ? "Placing Order..." : "Confirm & Place Order"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
