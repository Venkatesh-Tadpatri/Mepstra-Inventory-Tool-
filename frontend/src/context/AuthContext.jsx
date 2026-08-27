import { createContext, useContext, useEffect, useState } from "react";
import { login as loginRequest } from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("mepstra_user");
    if (stored) {
      setUser(JSON.parse(stored));
    }
    setLoading(false);
  }, []);

  async function login(email, password) {
    const data = await loginRequest(email, password);
    const userInfo = { name: data.name, email: data.email, role: data.role };
    localStorage.setItem("mepstra_token", data.access_token);
    // also set legacy `token` key so other pages or older code pick it up
    localStorage.setItem("token", data.access_token);
    localStorage.setItem("mepstra_user", JSON.stringify(userInfo));
    setUser(userInfo);
    return userInfo;
  }

  function logout() {
    localStorage.removeItem("mepstra_token");
    localStorage.removeItem("mepstra_user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
