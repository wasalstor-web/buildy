import type { ActionFunctionArgs } from '@remix-run/cloudflare';
import { json } from '@remix-run/cloudflare';

interface CloudflareEnv {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}

interface CreateUserResponse {
  id?: string;
  error_code?: string;
  msg?: string;
}

interface LoginResponse {
  user?: { id: string; email: string };
  access_token?: string;
  refresh_token?: string;
}

function isValidSupabaseUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length < 10) return false;
  if (/your_|_here|example\.com|placeholder/i.test(trimmed)) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function action({ request, context }: ActionFunctionArgs) {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  const cfEnv = (context.cloudflare?.env || {}) as CloudflareEnv;

  const getEnv = (key: string): string | undefined => {
    return cfEnv[key as keyof CloudflareEnv] || (typeof process !== 'undefined' ? process.env[key] : undefined);
  };

  const SUPABASE_URL = getEnv('SUPABASE_URL') || getEnv('VITE_SUPABASE_URL');
  const SUPABASE_ANON_KEY = getEnv('SUPABASE_ANON_KEY') || getEnv('VITE_SUPABASE_ANON_KEY');
  const SUPABASE_SERVICE_ROLE = getEnv('SUPABASE_SERVICE_ROLE') || getEnv('SUPABASE_SERVICE_ROLE_KEY');

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return json(
      {
        error:
          'Supabase غير مُعد. أضف في .env.local: VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY (من Supabase → Settings → API). ثم أعد تشغيل السيرفر (pnpm run dev).',
      },
      { status: 503 },
    );
  }

  if (!SUPABASE_SERVICE_ROLE) {
    return json(
      {
        error:
          'مفتاح المشرف غير موجود. لأجل التسجيل من هذه الصفحة أضف SUPABASE_SERVICE_ROLE في .env.local (من Supabase → Settings → API → service_role). ثم أعد تشغيل السيرفر. أو سجّل من صفحة تسجيل الدخول بعد إنشاء حساب من Supabase.',
      },
      { status: 503 },
    );
  }

  if (!isValidSupabaseUrl(SUPABASE_URL)) {
    return json(
      {
        error:
          'VITE_SUPABASE_URL غير صالح. يجب أن يكون عنواناً يبدأ بـ https:// (مثل https://xxxx.supabase.co). تحقق من .env.local وأعد تشغيل السيرفر.',
      },
      { status: 503 },
    );
  }

  let body: { email?: string; password?: string; name?: string };

  try {
    const text = await request.text();
    body = JSON.parse(text);
  } catch {
    return json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { email, password, name } = body;

  if (!email || !password) {
    return json({ error: 'Email and password required' }, { status: 400 });
  }

  try {
    const createRes = await fetch(SUPABASE_URL + '/auth/v1/admin/users', {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: 'Bearer ' + SUPABASE_SERVICE_ROLE,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: { name: name || email.split('@')[0] },
      }),
    });

    const createData = (await createRes.json()) as CreateUserResponse;

    if (!createRes.ok) {
      if (createData.error_code === 'email_exists') {
        return json({ error: 'Email already registered' }, { status: 400 });
      }

      return json({ error: createData.msg || 'Failed to create account' }, { status: 400 });
    }

    const userId = createData.id;

    await fetch(SUPABASE_URL + '/rest/v1/user_roles', {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: 'Bearer ' + SUPABASE_SERVICE_ROLE,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ user_id: userId, role: 'client' }),
    }).catch(() => {});

    const loginRes = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!loginRes.ok) {
      return json({ success: true, message: 'Account created!', user: { id: userId, email } });
    }

    const loginData = (await loginRes.json()) as LoginResponse;

    return json({
      success: true,
      message: 'Account created and logged in!',
      user: loginData.user,
      session: {
        access_token: loginData.access_token,
        refresh_token: loginData.refresh_token,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown';
    return json({ error: 'Error: ' + message }, { status: 500 });
  }
}
