const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export function getStaticUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith("/static/")) {
    const base = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "").replace(/\/api$/, "");
    return base ? `${base}${path}` : path;
  }
  return path;
}

export function getCustomerToken() {
  return localStorage.getItem("habibi_customer_token") || "";
}

export function setCustomerToken(token) {
  if (token) localStorage.setItem("habibi_customer_token", token);
  else localStorage.removeItem("habibi_customer_token");
}

export function getAdminToken() {
  return localStorage.getItem("habibi_admin_token") || "";
}

export function setAdminToken(token) {
  if (token) localStorage.setItem("habibi_admin_token", token);
  else localStorage.removeItem("habibi_admin_token");
}

async function request(path, { method = "GET", body, token, isFormData = false } = {}) {
  const headers = {};
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  // Public
  getSettings: () => request("/settings"),
  getCategories: () => request("/categories"),
  getMenu: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request(`/menu${suffix}`);
  },
  getFoodDetail: (idOrSlug) => request(`/food/${idOrSlug}`),
  getReviews: () => request("/reviews"),
  postReview: (body) => request("/reviews", { method: "POST", body }),
  postContact: (body) => request("/contact", { method: "POST", body }),

  // Customer Auth
  register: (body) => request("/auth/register", { method: "POST", body }),
  login: (body) => request("/auth/login", { method: "POST", body }),
  forgotPassword: (body) => request("/auth/forgot-password", { method: "POST", body }),
  resetPassword: (body) => request("/auth/reset-password", { method: "POST", body }),
  getMe: () => request("/auth/me", { token: getCustomerToken() }),
  updateMe: (body) => request("/auth/me", { method: "PATCH", body, token: getCustomerToken() }),
  addAddress: (body) => request("/auth/addresses", { method: "POST", body, token: getCustomerToken() }),
  deleteAddress: (id) => request(`/auth/addresses/${id}`, { method: "DELETE", token: getCustomerToken() }),

  // Cart
  getCart: (orderType = "delivery") => request(`/cart?order_type=${orderType}`, { token: getCustomerToken() }),
  addCartItem: (body) => request("/cart/items", { method: "POST", body, token: getCustomerToken() }),
  updateCartItem: (id, body) => request(`/cart/items/${id}`, { method: "PATCH", body, token: getCustomerToken() }),
  removeCartItem: (id) => request(`/cart/items/${id}`, { method: "DELETE", token: getCustomerToken() }),
  clearCart: () => request("/cart", { method: "DELETE", token: getCustomerToken() }),
  calculateCartPreview: (body) => request("/cart/calculate", { method: "POST", body }),

  // Orders & Payments
  getPaymentConfig: () => request("/payments/config"),
  placeOrder: (body) => request("/orders", { method: "POST", body, token: getCustomerToken() || undefined }),
  verifyRazorpayPayment: (body) => request("/payments/razorpay/verify", { method: "POST", body }),
  getMyOrders: (page = 1) => request(`/orders?page=${page}`, { token: getCustomerToken() }),
  trackOrder: (orderNumber, phone = "") =>
    request(`/orders/track/${encodeURIComponent(orderNumber)}${phone ? `?phone=${encodeURIComponent(phone)}` : ""}`, {
      token: getCustomerToken() || undefined,
    }),
  cancelMyOrder: (orderNumber) =>
    request(`/orders/${encodeURIComponent(orderNumber)}/cancel`, { method: "POST", token: getCustomerToken() }),

  // Reservations
  createReservation: (body) =>
    request("/reservations", { method: "POST", body, token: getCustomerToken() || undefined }),
  getMyReservations: () => request("/reservations", { token: getCustomerToken() }),
  lookupReservation: (code, phone) =>
    request(`/reservations/lookup?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(phone)}`),

  // Admin
  adminLogin: (body) => request("/admin/login", { method: "POST", body }),
  adminMe: () => request("/admin/me", { token: getAdminToken() }),
  adminDashboard: () => request("/admin/dashboard", { token: getAdminToken() }),
  adminCategories: () => request("/admin/categories", { token: getAdminToken() }),
  adminCreateCategory: (body) => request("/admin/categories", { method: "POST", body, token: getAdminToken() }),
  adminUpdateCategory: (id, body) => request(`/admin/categories/${id}`, { method: "PATCH", body, token: getAdminToken() }),
  adminFoodList: () => request("/admin/food", { token: getAdminToken() }),
  adminCreateFood: (body) => request("/admin/food", { method: "POST", body, token: getAdminToken() }),
  adminUpdateFood: (id, body) => request(`/admin/food/${id}`, { method: "PATCH", body, token: getAdminToken() }),
  adminDeleteFood: (id) => request(`/admin/food/${id}`, { method: "DELETE", token: getAdminToken() }),
  adminUploadImage: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return request("/admin/upload", { method: "POST", body: fd, token: getAdminToken(), isFormData: true });
  },
  adminOrders: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    return request(`/admin/orders?${qs.toString()}`, { token: getAdminToken() });
  },
  adminUpdateOrderStatus: (id, body) =>
    request(`/admin/orders/${id}/status`, { method: "PATCH", body, token: getAdminToken() }),
  adminReservations: (status = "") =>
    request(`/admin/reservations${status ? `?status=${encodeURIComponent(status)}` : ""}`, { token: getAdminToken() }),
  adminUpdateReservation: (id, body) =>
    request(`/admin/reservations/${id}`, { method: "PATCH", body, token: getAdminToken() }),
  adminGetSettings: () => request("/admin/settings", { token: getAdminToken() }),
  adminUpdateSettings: (body) =>
    request("/admin/settings", { method: "PATCH", body, token: getAdminToken() }),
  adminMessages: () => request("/admin/messages", { token: getAdminToken() }),
  adminUpdateMessage: (id, body) =>
    request(`/admin/messages/${id}`, { method: "PATCH", body, token: getAdminToken() }),
};
