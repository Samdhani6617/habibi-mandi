import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ShoppingBag, User, Menu, X, ShieldCheck, PackageSearch } from "lucide-react";
import { ArabianLogo } from "./ArabianLogo";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

const NAV_LINKS = [
  { label: "Home", to: "/" },
  { label: "Menu", to: "/menu" },
  { label: "Reservations", to: "/reservations" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

export function Navbar() {
  const { itemCount, setDrawerOpen } = useCart();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#111111]/88 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        <Link to="/" className="shrink-0" onClick={() => setMobileOpen(false)}>
          <ArabianLogo />
        </Link>

        {/* Desktop Links */}
        <nav className="hidden lg:flex items-center gap-7">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `text-sm font-medium tracking-wide transition-colors relative py-1 ${
                  isActive ? "text-[#F28C28]" : "text-[#BDBDBD] hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#F28C28] to-[#D99B35] rounded-full"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <Link
            to="/orders"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#BDBDBD] hover:text-white hover:bg-white/5 border border-white/10 transition"
            title="Track Orders"
          >
            <PackageSearch className="w-4 h-4 text-[#D99B35]" />
            <span>Orders</span>
          </Link>

          {user ? (
            <Link
              to="/profile"
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#1A1A1A] border border-white/10 hover:border-[#F28C28]/50 text-white transition"
            >
              <User className="w-4 h-4 text-[#F28C28]" />
              <span className="max-w-[110px] truncate">{user.full_name.split(" ")[0]}</span>
            </Link>
          ) : (
            <Link
              to="/auth"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1A1A1A] border border-[#D99B35]/40 text-white hover:border-[#F28C28] transition"
            >
              <User className="w-4 h-4 text-[#F28C28]" />
              <span>Login / Register</span>
            </Link>
          )}

          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => setDrawerOpen(true)}
            aria-label="Open shopping cart"
            className="relative inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-semibold text-sm shadow-glow hover:brightness-110 transition"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Cart</span>
            <AnimatePresence mode="popLayout">
              <motion.span
                key={itemCount}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#111111] text-[#F28C28] text-xs font-bold"
              >
                {itemCount}
              </motion.span>
            </AnimatePresence>
          </motion.button>

          <Link
            to="/admin"
            className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#1A1A1A] border border-white/10 text-[#BDBDBD] hover:text-[#F28C28] hover:border-[#F28C28]/40 transition"
            title="Admin Dashboard"
          >
            <ShieldCheck className="w-4 h-4" />
          </Link>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#1A1A1A] border border-white/10 text-white"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="lg:hidden overflow-hidden border-t border-white/10 bg-[#141414]"
          >
            <div className="px-4 py-4 space-y-1.5">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `block px-4 py-3 rounded-xl text-sm font-medium ${
                      isActive
                        ? "bg-[#F28C28]/15 text-[#F28C28] border border-[#F28C28]/30"
                        : "text-[#BDBDBD] hover:bg-white/5 hover:text-white"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <Link
                to="/orders"
                onClick={() => setMobileOpen(false)}
                className="block px-4 py-3 rounded-xl text-sm font-medium text-[#BDBDBD] hover:bg-white/5 hover:text-white"
              >
                Track Orders
              </Link>
              <Link
                to={user ? "/profile" : "/auth"}
                onClick={() => setMobileOpen(false)}
                className="block px-4 py-3 rounded-xl text-sm font-medium text-[#D99B35] hover:bg-white/5"
              >
                {user ? `Account (${user.full_name})` : "Customer Login / Register"}
              </Link>
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="block px-4 py-3 rounded-xl text-sm font-medium text-[#BDBDBD] hover:bg-white/5"
              >
                Admin Dashboard
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
