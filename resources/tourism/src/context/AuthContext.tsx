import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { csrfToken, isTourismRoute, tourismFetch, tourismUrl } from '../utils/tourismUrl';

type AdminUser = { name: string; email: string; role: 'superadmin' | 'editor' };

type AuthContextValue = {
  adminUser: AdminUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isEditorMode: boolean;
  setIsEditorMode: (enabled: boolean) => void;
  isLoginModalOpen: boolean;
  setIsLoginModalOpen: (open: boolean) => void;
  isCurrentRouteAdmin: boolean;
  navigateToAdmin: () => void;
  navigateToPublic: () => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [adminUser, setAdmin] = useState<AdminUser | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [isEditorMode, setIsEditorMode] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    tourismFetch(tourismUrl('api/auth/me'), { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (!controller.signal.aborted) setAdmin(data?.admin ?? null); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const navigateToAdmin = () => window.location.assign(tourismUrl('admin'));
  const navigateToPublic = () => window.location.assign(tourismUrl());
  const logout = () => {
    const form = document.createElement('form');
    form.method = 'post';
    form.action = document.querySelector<HTMLMetaElement>('meta[name="municipal-logout"]')?.content ?? '/logout';
    const token = document.createElement('input');
    token.type = 'hidden';
    token.name = '_token';
    token.value = csrfToken();
    form.append(token);
    document.body.append(form);
    form.submit();
  };

  return (
    <AuthContext.Provider value={{
      adminUser, isAuthenticated: !!adminUser, isLoading, isEditorMode, setIsEditorMode,
      isLoginModalOpen, setIsLoginModalOpen, isCurrentRouteAdmin: isTourismRoute('admin'),
      navigateToAdmin, navigateToPublic, logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('AuthProvider requerido');
  return auth;
}
