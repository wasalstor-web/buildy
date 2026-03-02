-- =============================================
-- إصلاح التكرار اللانهائي في سياسات user_roles
-- نفّذ هذا الملف في Supabase SQL Editor إذا ظهر خطأ:
-- "infinite recursion detected in policy for relation user_roles"
-- =============================================

-- دالة تتحقق من كون المستخدم مشرفاً (تعمل دون تفعيل RLS على نفس الجدول)
CREATE OR REPLACE FUNCTION public.current_user_is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin');
$$;

-- إزالة السياسة القديمة وإعادة إنشائها بدون استعلام متداخل
DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;
CREATE POLICY "Admins can manage all roles" ON public.user_roles
  FOR ALL USING (public.current_user_is_admin());

DROP POLICY IF EXISTS "Admins can view all projects" ON public.projects;
CREATE POLICY "Admins can view all projects" ON public.projects
  FOR SELECT USING (public.current_user_is_admin());

DROP POLICY IF EXISTS "Admins can manage all requests" ON public.deploy_requests;
CREATE POLICY "Admins can manage all requests" ON public.deploy_requests
  FOR ALL USING (public.current_user_is_admin());

-- ✅ تم الإصلاح
