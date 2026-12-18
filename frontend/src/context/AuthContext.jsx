import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  api,
  clearStoredSession,
  getStoredToken,
  getStoredUser,
  setStoredSession,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const syncUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await api.me();
      setUser(profile);
      setStoredSession(token, profile);
    } catch {
      clearStoredSession();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncUser();
    const handleUnauthorized = () => {
      clearStoredSession();
      setUser(null);
    };
    window.addEventListener('fg:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('fg:unauthorized', handleUnauthorized);
  }, [syncUser]);

  const login = async (email, password) => {
    const res = await api.login(email, password);
    setStoredSession(res.access_token, res.user);
    setUser(res.user);
    return res.user;
  };

  const register = async (fullName, email, password) => {
    const res = await api.register(fullName, email, password);
    setStoredSession(res.access_token, res.user);
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      if (getStoredToken()) {
        await api.logout();
      }
    } catch {
      // Ignore network errors during logout cleanup
    } finally {
      clearStoredSession();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
