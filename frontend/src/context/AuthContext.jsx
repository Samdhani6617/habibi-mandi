import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, getCustomerToken, setCustomerToken } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getCustomerToken();
    if (!token) {
      setUser(null);
      setAddresses([]);
      setLoading(false);
      return;
    }
    try {
      const data = await api.getMe();
      setUser(data.user);
      setAddresses(data.addresses || []);
    } catch {
      setCustomerToken("");
      setUser(null);
      setAddresses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const res = await api.login({ email, password });
    setCustomerToken(res.token);
    setUser(res.user);
    await refreshUser();
    return res.user;
  };

  const register = async (payload) => {
    const res = await api.register(payload);
    setCustomerToken(res.token);
    setUser(res.user);
    await refreshUser();
    return res.user;
  };

  const logout = () => {
    setCustomerToken("");
    setUser(null);
    setAddresses([]);
  };

  return (
    <AuthContext.Provider
      value={{ user, addresses, loading, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
