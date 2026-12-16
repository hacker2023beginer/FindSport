import React, { createContext, useCallback, useContext, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, ApiError, getStoredLang } from '@/lib/api';
import { changeAppLanguage } from '@/i18n';
import type { CurrentUserResponse, Language } from '@/types/api';

interface AuthContextValue {
  user: CurrentUserResponse | null;
  isLoading: boolean;
  lang: Language;
  setLang: (lang: Language) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  unreadNotifications: number;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [lang, setLangState] = React.useState<Language>(getStoredLang());

  const { data: user = null, isLoading } = useQuery<CurrentUserResponse | null>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        return await api.get<CurrentUserResponse>('/api/v1/auth/me');
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          return null;
        }
        throw err;
      }
    },
    staleTime: 60_000,
    retry: false,
  });

  const { data: unreadData } = useQuery<{ count: number }>({
    queryKey: ['notifications', 'unread'],
    queryFn: () => api.get<{ count: number }>('/api/v1/account/notifications/unread-count'),
    enabled: !!user,
    staleTime: 30_000,
  });

  // Real-time SSE notification stream for authenticated users
  useEffect(() => {
    if (!user) return;
    const source = new EventSource('/api/v1/account/notifications/stream', { withCredentials: true });
    source.addEventListener('notification', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as { title?: string; body?: string };
        if (payload.title) {
          toast.info(payload.title, { description: payload.body });
        }
      } catch {
        // ignore malformed event
      }
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });
    source.onerror = () => {
      // Browser auto-reconnects; close if unmounted
    };
    return () => {
      source.close();
    };
  }, [user, queryClient]);

  const setLang = useCallback(
    (next: Language) => {
      setLangState(next);
      changeAppLanguage(next);
      void queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] !== 'auth',
      });
    },
    [queryClient],
  );

  const refreshUser = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
  }, [queryClient]);

  const logout = useCallback(async () => {
    try {
      await api.post('/api/v1/auth/logout');
    } catch {
      // ignore session already expired
    }
    queryClient.setQueryData(['auth', 'me'], null);
    queryClient.removeQueries({ queryKey: ['notifications'] });
    queryClient.removeQueries({ queryKey: ['account'] });
    queryClient.removeQueries({ queryKey: ['provider'] });
    queryClient.removeQueries({ queryKey: ['moderation'] });
    queryClient.removeQueries({ queryKey: ['admin'] });
  }, [queryClient]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        lang,
        setLang,
        refreshUser,
        logout,
        unreadNotifications: unreadData?.count ?? 0,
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
