/*
 * Hook للمصادقة - يستخدم في مكونات React
 * P0 FIX: Demo Mode removed for production security
 */
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from '@remix-run/react';
import { getSupabase, getUserRole, isSupabaseConfigured, type UserRole } from '~/lib/supabase/client';
import { getDashboardRoute } from './guard';
import { isAdminEmail } from '~/lib/constants';

const AUTH_SESSION_TIMEOUT_MS = 10_000; // مهلة لجلب الجلسة والمستخدم فقط (الدور يُجلب لاحقاً)

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  avatar?: string;
  role: UserRole;
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadUser = useCallback(async () => {
    try {
      if (typeof window === 'undefined') {
        setLoading(false);
        return;
      }

      if (!isSupabaseConfigured()) {
        setUser(null);
        setLoading(false);
        return;
      }

      const supabase = getSupabase();

      const sessionPromise = supabase.auth.getSession();
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Auth load timeout')), AUTH_SESSION_TIMEOUT_MS),
      );
      const { data: sessionData } = await Promise.race([sessionPromise, timeoutPromise]);
      const session = sessionData?.session;

      if (!session) {
        setUser(null);
        setLoading(false);
        return;
      }

      const { data: userData } = await supabase.auth.getUser();
      const authUser = userData?.user;

      if (!authUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      // عرض المستخدم فوراً بدور "عميل" ثم جلب الدور الحقيقي في الخلفية (لتجنب انتهاء المهلة)
      setUser({
        id: authUser.id,
        email: authUser.email || '',
        name: authUser.user_metadata?.name || authUser.user_metadata?.full_name || authUser.user_metadata?.user_name,
        avatar: authUser.user_metadata?.avatar_url,
        role: 'client',
      });
      setLoading(false);

      // جلب الدور الحقيقي في الخلفية وتحديث المستخدم
      (async () => {
        let role: UserRole | null = null;
        try {
          role = await getUserRole();
        } catch (e) {
          console.warn('getUserRole failed, using client:', e);
          role = 'client';
        }
        const email = authUser.email?.toLowerCase() || '';
        if (!role || role === 'client') {
          if (isAdminEmail(email)) {
            role = 'admin';
            try {
              await supabase
                .from('user_roles')
                .upsert({ user_id: authUser.id, role: 'admin' }, { onConflict: 'user_id' });
            } catch (e) {
              console.error('Failed to save admin role:', e);
            }
          }
        }
        setUser((prev) => (prev ? { ...prev, role: role || 'client' } : null));
      })();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg !== 'Auth load timeout') {
        console.error('Auth load error:', err);
      }
      setError(msg === 'Auth load timeout' ? 'انتهت مهلة التحميل. تحقق من الاتصال.' : 'فشل في تحميل بيانات المستخدم');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();

    if (typeof window !== 'undefined' && isSupabaseConfigured()) {
      try {
        const supabase = getSupabase();
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange(async (event, session) => {
          if (event === 'SIGNED_IN' && session) {
            await loadUser();
          } else if (event === 'SIGNED_OUT') {
            setUser(null);
          }
        });

        return () => {
          subscription.unsubscribe();
        };
      } catch (_) {
        // Supabase not ready, no subscription
      }
    }
  }, [loadUser]);

  const signOut = async () => {
    try {
      const supabase = getSupabase();
      await supabase.auth.signOut();
      setUser(null);
      navigate('/login');
    } catch (err) {
      console.error('Sign out error:', err);

      // Still navigate to login on error
      navigate('/login');
    }
  };

  const goToDashboard = () => {
    navigate('/dashboard');
  };

  return {
    user,
    loading,
    error,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'admin',
    isDeveloper: user?.role === 'developer' || user?.role === 'admin',
    isClient: user?.role === 'client',
    isDemoMode: false, // P0 FIX: Demo mode disabled
    signOut,
    goToDashboard,
    reload: loadUser,
  };
}

export function useRequireAuth(requiredRole?: UserRole) {
  const auth = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!auth.loading) {
      if (!auth.isAuthenticated) {
        navigate('/login', { state: auth.error ? { error: auth.error } : undefined });
        return;
      }

      if (requiredRole && auth.user?.role !== requiredRole && auth.user?.role !== 'admin') {
        navigate('/dashboard');
      }
    }
  }, [auth.loading, auth.isAuthenticated, auth.user, auth.error, requiredRole, navigate]);

  return {
    user: auth.user,
    loading: auth.loading,
    isAuthenticated: auth.isAuthenticated,
    isAdmin: auth.isAdmin,
    isDeveloper: auth.isDeveloper,
    isClient: auth.isClient,
    isDemoMode: false, // P0 FIX: Demo mode disabled
    signOut: auth.signOut,
    error: auth.error,
  };
}
