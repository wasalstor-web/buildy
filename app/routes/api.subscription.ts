/**
 * Subscription Management API
 * إدارة الاشتراكات
 */
import { json, type ActionFunctionArgs } from '@remix-run/cloudflare';
import { PLANS } from '~/lib/constants';
import { createScopedLogger } from '~/utils/logger';

const logger = createScopedLogger('api.subscription');

// Supabase Server Client
async function getSupabaseAdmin(env: Record<string, string>) {
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(env.VITE_SUPABASE_URL || env.SUPABASE_URL || '', env.SUPABASE_SERVICE_ROLE_KEY || '');
}

export async function action({ request, context }: ActionFunctionArgs) {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const body = await request.json();
    const { action: subAction, userId, planId, invoiceId, paymentRef } = body as any;

    const supabase = await getSupabaseAdmin((context as any).cloudflare?.env || {});

    // === إنشاء اشتراك جديد ===
    if (subAction === 'create') {
      const plan = PLANS[planId as keyof typeof PLANS];
      if (!plan) {
        return json({ error: 'Invalid plan' }, { status: 400 });
      }

      // حساب تاريخ انتهاء الاشتراك (شهر من الآن)
      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth() + 1);

      // إنشاء الاشتراك
      const { data: subscription, error: subError } = await supabase
        .from('subscriptions')
        .insert({
          user_id: userId,
          plan: planId,
          status: 'active',
          price_sar: plan.price,
          expires_at: expiresAt.toISOString(),
        })
        .select()
        .single();

      if (subError) {
        logger.error('Error creating subscription:', subError);
        return json({ error: 'Failed to create subscription' }, { status: 500 });
      }

      // إنشاء سجل الدفع
      const { error: payError } = await supabase.from('payments').insert({
        user_id: userId,
        subscription_id: subscription.id,
        amount_sar: plan.price,
        gateway: 'myfatoorah',
        gateway_ref: paymentRef,
        invoice_id: invoiceId,
        status: 'completed',
      });

      if (payError) {
        logger.error('Error creating payment record:', payError);
      }

      // إنشاء الفاتورة
      const invoiceNumber = `INV-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
      const { error: invError } = await supabase.from('invoices').insert({
        user_id: userId,
        subscription_id: subscription.id,
        invoice_number: invoiceNumber,
        amount_sar: plan.price,
        tax_sar: plan.price * 0.15,
        total_sar: plan.price * 1.15,
        status: 'paid',
        paid_at: new Date().toISOString(),
      });

      if (invError) {
        logger.error('Error creating invoice:', invError);
      }

      return json({
        success: true,
        subscription,
        invoiceNumber,
      });
    }

    // === الحصول على اشتراك المستخدم ===
    if (subAction === 'get') {
      const { data: subscription, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') {
        logger.error('Error fetching subscription:', error);
        return json({ error: 'Failed to fetch subscription' }, { status: 500 });
      }

      return json({
        success: true,
        subscription: subscription || { plan: 'free', status: 'active' },
        plan: subscription ? PLANS[subscription.plan as keyof typeof PLANS] : PLANS.free,
      });
    }

    // === إلغاء الاشتراك ===
    if (subAction === 'cancel') {
      const { error } = await supabase
        .from('subscriptions')
        .update({
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .eq('status', 'active');

      if (error) {
        logger.error('Error cancelling subscription:', error);
        return json({ error: 'Failed to cancel subscription' }, { status: 500 });
      }

      return json({ success: true });
    }

    return json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    logger.error('Subscription API error:', error);
    return json({ error: error instanceof Error ? error.message : 'Operation failed' }, { status: 500 });
  }
}

// GET: الحصول على اشتراك المستخدم الحالي
export async function loader({ request, context }: ActionFunctionArgs) {
  const url = new URL(request.url);
  const userId = url.searchParams.get('userId');

  if (!userId) {
    return json({ error: 'User ID required' }, { status: 400 });
  }

  try {
    const supabase = await getSupabaseAdmin((context as any).cloudflare?.env || {});

    const { data: subscription, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (error && error.code !== 'PGRST116') {
      logger.error('Error fetching subscription:', error);
      return json({ subscription: null, plan: 'free' });
    }

    const planId = (subscription?.plan || 'free') as keyof typeof PLANS;

    return json({
      subscription: subscription || null,
      plan: planId,
      limits: PLANS[planId] || PLANS.free,
    });
  } catch (error) {
    logger.error('Subscription loader error:', error);
    return json({ subscription: null, plan: 'free' });
  }
}
