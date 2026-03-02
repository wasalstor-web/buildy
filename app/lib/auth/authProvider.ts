/**
 * 🔄 Auth Provider - مزود المصادقة للتطبيق
 * يتحقق من حالة المستخدم ويحدّث المخزن المركزي
 */

import { useEffect, useState } from 'react';
import { getSupabase, getUserRole, isSupabaseConfigured } from '~/lib/supabase/client';
import { setUser, clearUser, userSession } from '~/lib/stores/userStore';
import { useStore } from '@nanostores/react';
import { isAdminEmail } from '~/lib/constants';

// تهيئة المستخدم عند بدء التطبيق
export async function initializeAuth() {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    // إذا لم يكن Supabase مُعداً، لا نرمي خطأ — نترك المستخدم غير مسجل
    if (!isSupabaseConfigured()) {
      clearUser();
      return;
    }

    // التحقق من Supabase
    const supabase = getSupabase();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      clearUser();
      return;
    }

    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      clearUser();
      return;
    }

    // التحقق من الدور في قاعدة البيانات أولاً
    let role = await getUserRole();

    // إذا لم يوجد دور، تحقق من قائمة المشرفين
    if (!role || role === 'client') {
      const email = authUser.email?.toLowerCase() || '';

      if (isAdminEmail(email)) {
        role = 'admin';

        // حاول إضافة الدور للقاعدة
        await ensureUserRole(authUser.id, 'admin');
      }
    }

    setUser({
      id: authUser.id,
      email: authUser.email || '',
      name: authUser.user_metadata?.name || authUser.user_metadata?.full_name || authUser.user_metadata?.user_name,
      avatar: authUser.user_metadata?.avatar_url,
      role: role || 'client',
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const isConfigError =
      msg.includes('Supabase غير مُعد') ||
      msg.includes('Invalid supabaseUrl') ||
      msg.includes('VITE_SUPABASE_URL غير صالح');
    if (!isConfigError) {
      console.error('Auth initialization error:', error);
    }
    clearUser();
  }
}

// التأكد من وجود دور للمستخدم في قاعدة البيانات
async function ensureUserRole(userId: string, role: 'admin' | 'developer' | 'client') {
  try {
    const supabase = getSupabase();

    // التحقق إذا الدور موجود
    const { data: existing } = await supabase.from('user_roles').select('*').eq('user_id', userId).single();

    if (!existing) {
      // إضافة الدور
      await supabase.from('user_roles').insert({
        user_id: userId,
        role,
      });
      console.log('✅ User role added:', role);
    } else if (existing.role !== role && role === 'admin') {
      // ترقية للمشرف
      await supabase.from('user_roles').update({ role }).eq('user_id', userId);
      console.log('✅ User upgraded to admin');
    }
  } catch (error) {
    console.error('Error ensuring user role:', error);
  }
}

// Hook لاستخدام حالة المصادقة
export function useAuthState() {
  const session = useStore(userSession);

  useEffect(() => {
    if (session.loading) {
      initializeAuth();
    }
  }, []);

  return {
    ...session,
    isAdmin: session.user?.role === 'admin',
    isDeveloper: session.user?.role === 'admin' || session.user?.role === 'developer',
    isClient: session.user?.role === 'client',
  };
}

// تسجيل الخروج
export async function signOutUser() {
  try {
    if (!isSupabaseConfigured()) {
      clearUser();
      window.location.href = '/login';
      return;
    }

    const supabase = getSupabase();
    await supabase.auth.signOut();
    clearUser();

    // توجيه لصفحة الدخول
    window.location.href = '/login';
  } catch (error) {
    console.error('Sign out error:', error);
    clearUser();
    window.location.href = '/login';
  }
}
