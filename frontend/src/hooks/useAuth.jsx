import { createContext, useContext, useEffect, useState } from 'react';
import * as authApi from '../api/auth.js';
import { setAccessToken, setSessionExpiredHandler } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));
    // try to resume a session from the refresh cookie
    authApi
      .refresh()
      .then((data) => {
        setAccessToken(data.access_token);
        setUser(data.user);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleAuth = (data) => {
    setAccessToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const value = {
    user,
    loading,
    login: async (email, password) => handleAuth(await authApi.login(email, password)),
    register: async (email, password, name) => handleAuth(await authApi.register(email, password, name)),
    logout: async () => {
      try { await authApi.logout(); } catch { /* already logged out */ }
      setAccessToken(null);
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
