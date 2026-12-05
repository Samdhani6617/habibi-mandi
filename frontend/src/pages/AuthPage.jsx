import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export function AuthPage() {
  const [mode, setMode] = useState("login"); // login | register | forgot | reset
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [devNote, setDevNote] = useState("");
  const [loading, setLoading] = useState(false);

  const { login, register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
        addToast("Welcome back!");
        navigate("/menu");
      } else if (mode === "register") {
        await register({ full_name: fullName, email, phone, password });
        addToast("Account created successfully!");
        navigate("/menu");
      } else if (mode === "forgot") {
        const res = await api.forgotPassword({ email });
        addToast(res.message);
        if (res.dev_reset_token) {
          setResetToken(res.dev_reset_token);
          setDevNote(`Development Reset Token: ${res.dev_reset_token}`);
          setMode("reset");
        }
      } else if (mode === "reset") {
        const res = await api.resetPassword({ token: resetToken, new_password: password });
        addToast(res.message);
        setMode("login");
        setPassword("");
      }
    } catch (err) {
      addToast(err.message || "Authentication failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="rounded-3xl bg-[#1A1A1A] border border-white/10 p-7 sm:p-8 space-y-6 shadow-card">
        <div className="text-center space-y-1">
          <span className="text-xs uppercase tracking-[0.22em] text-[#D99B35] font-semibold">
            Customer Account
          </span>
          <h1 className="font-display text-3xl font-bold text-white">
            {mode === "login" && "Welcome Back"}
            {mode === "register" && "Create Account"}
            {mode === "forgot" && "Forgot Password"}
            {mode === "reset" && "Reset Password"}
          </h1>
        </div>

        {(mode === "login" || mode === "register") && (
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#111111] border border-white/10">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                mode === "login" ? "bg-[#F28C28] text-[#111111]" : "text-[#BDBDBD]"
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                mode === "register" ? "bg-[#F28C28] text-[#111111]" : "text-[#BDBDBD]"
              }`}
            >
              Register
            </button>
          </div>
        )}

        {devNote && (
          <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-400/30 text-xs text-amber-200 break-all">
            {devNote}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label className="block text-xs text-[#BDBDBD] mb-1">Full Name *</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#BDBDBD] mb-1">Phone Number *</label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
                />
              </div>
            </>
          )}

          {mode !== "reset" && (
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
          )}

          {mode === "reset" && (
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">Reset Token *</label>
              <input
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
          )}

          {mode !== "forgot" && (
            <div>
              <label className="block text-xs text-[#BDBDBD] mb-1">
                {mode === "reset" ? "New Password (min 8 chars) *" : "Password *"}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 focus:border-[#F28C28] outline-none text-sm text-white"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#D99B35] text-[#111111] font-bold text-sm shadow-glow"
          >
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Sign In"
              : mode === "register"
              ? "Create Account"
              : mode === "forgot"
              ? "Send Reset Link"
              : "Update Password"}
          </button>
        </form>

        <div className="text-center text-xs text-[#BDBDBD] space-x-3">
          {mode === "login" && (
            <button onClick={() => setMode("forgot")} className="text-[#D99B35] hover:underline">
              Forgot your password?
            </button>
          )}
          {(mode === "forgot" || mode === "reset") && (
            <button onClick={() => setMode("login")} className="text-[#D99B35] hover:underline">
              Back to Login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
