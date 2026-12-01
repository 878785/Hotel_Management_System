import { createContext, useContext, useState, useEffect } from 'react';
import { getUser, setAuth, clearAuth, api } from '../api.js';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getUser());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // validate token on load
    const token = localStorage.getItem('token');
    if (token) {
      api.get('/auth/me')
        .then((d) => { setUser(d.user); localStorage.setItem('user', JSON.stringify(d.user)); })
        .catch(() => { clearAuth(); setUser(null); });
    }
  }, []);

  const login = async (identifier, password) => {
    setLoading(true);
    try {
      const d = await api.post('/auth/login', { identifier, password });
      setAuth(d.token, d.user);
      setUser(d.user);
      return d.user;
    } finally { setLoading(false); }
  };

  const register = async (payload) => {
    setLoading(true);
    try {
      const d = await api.post('/auth/register', payload);
      setAuth(d.token, d.user);
      setUser(d.user);
      return d.user;
    } finally { setLoading(false); }
  };

  const logout = () => { clearAuth(); setUser(null); };

  const updateUser = (u) => {
    setUser(u);
    localStorage.setItem('user', JSON.stringify(u));
  };

  return (
    <AuthCtx.Provider value={{ user, loading, login, register, logout, updateUser }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
