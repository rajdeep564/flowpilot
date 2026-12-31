import { useEffect, useState } from 'react';
import { refreshSession, setAccessToken, setSessionExpiredHandler } from '@/services/api';
import * as authService from '@/services/auth.service';
import { AuthContext } from './auth.context';

const MAX_ATTEMPTS = 20;
const RETRY_DELAY_MS = 3000;

// Only a 401 means logged out. For anything else the server may be starting up,
// so keep trying for about a minute.
async function restoreSession(attempt = 1) {
  try {
    return await refreshSession();
  } catch (error) {
    if (error.response?.status === 401 || attempt === MAX_ATTEMPTS) return null;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return restoreSession(attempt + 1);
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // On page load, the refresh cookie logs the user back in.
  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));
    restoreSession().then(setUser).finally(() => setIsLoading(false));
  }, []);

  const startSession = (session) => {
    setAccessToken(session.accessToken);
    setUser(session.user);
  };

  const login = async (values) => startSession(await authService.login(values));
  const signup = async (values) => startSession(await authService.signup(values));
  const logout = async () => {
    await authService.logout();
    setAccessToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
