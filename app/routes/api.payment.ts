/**
 * MyFatoorah Payment API Endpoint
 * نقطة API للدفع عبر ماي فاتورة
 */
import { json, type ActionFunctionArgs, type LoaderFunctionArgs } from '@remix-run/cloudflare';
import { MyFatoorahClient, type PaymentRequest } from '~/lib/payments/myfatoorah';
import { PLANS } from '~/lib/constants';
import { createScopedLogger } from '~/utils/logger';

const logger = createScopedLogger('api.payment');

// GET /api/payment — يُرجع معلومات الـ endpoint فقط
export async function loader(_: LoaderFunctionArgs) {
  return json({
    endpoint: '/api/payment',
    method: 'POST',
    actions: ['create', 'status'],
    description: 'MyFatoorah payment gateway',
  });
}

// تكوين MyFatoorah - يقرأ من متغيرات البيئة فقط
function getMyFatoorahConfig(env: Record<string, string>) {
  const apiKey = env.MYFATOORAH_API_KEY || process.env.MYFATOORAH_API_KEY;

  if (!apiKey) {
    throw new Error('MYFATOORAH_API_KEY غير مُعد في متغيرات البيئة');
  }

  return {
    apiKey,
    baseUrl: env.MYFATOORAH_BASE_URL || process.env.MYFATOORAH_BASE_URL || 'https://api-sa.myfatoorah.com',
    countryCode: 'SAU' as const,
  };
}

export async function action({ request, context }: ActionFunctionArgs) {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const body = await request.json();
    const { action: paymentAction, planId, userId, userEmail, userName, discount = 0 } = body as any;

    const env = (context as any).cloudflare?.env || {};
    const client = new MyFatoorahClient(getMyFatoorahConfig(env));

    // === إنشاء دفعة جديدة ===
    if (paymentAction === 'create') {
      const plan = PLANS[planId as keyof typeof PLANS];
      if (!plan || planId === 'free') {
        return json({ error: 'Invalid plan' }, { status: 400 });
      }

      const finalPrice = plan.price - (plan.price * discount) / 100;
      const origin = request.headers.get('origin') || 'https://mubasit.app';

      const paymentRequest: PaymentRequest = {
        invoiceValue: finalPrice,
        currency: 'SAR',
        customerName: userName || 'عميل مبسط',
        customerEmail: userEmail,
        callbackUrl: `${origin}/api/payment/callback`,
        errorUrl: `${origin}/checkout?error=payment_failed`,
        language: 'ar',
        customerReference: userId,
        userDefinedField: JSON.stringify({ planId, userId, discount }),
        invoiceItems: [
          {
            itemName: plan.name,
            quantity: 1,
            unitPrice: finalPrice,
          },
        ],
      };

      // الحصول على طرق الدفع المتاحة
      const initResponse = await client.initiatePayment(finalPrice, 'SAR');

      if (!initResponse.IsSuccess) {
        logger.error('InitiatePayment failed:', initResponse.Message);
        return json({ error: initResponse.Message }, { status: 400 });
      }

      // اختيار أول طريقة دفع متاحة (عادة مدى)
      const paymentMethodId = initResponse.Data.PaymentMethods[0]?.PaymentMethodId || 2;

      // تنفيذ الدفع
      const executeResponse = await client.executePayment(paymentRequest, paymentMethodId);

      if (!executeResponse.IsSuccess) {
        logger.error('ExecutePayment failed:', executeResponse.Message);
        return json({ error: executeResponse.Message }, { status: 400 });
      }

      return json({
        success: true,
        paymentUrl: executeResponse.Data.PaymentURL,
        invoiceId: executeResponse.Data.InvoiceId,
      });
    }

    // === التحقق من حالة الدفع ===
    if (paymentAction === 'status') {
      const { paymentId } = body;
      const status = await client.getPaymentStatus(paymentId, 'PaymentId');

      return json({
        success: true,
        status: status.Data.InvoiceStatus,
        data: status.Data,
      });
    }

    return json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    logger.error('Payment API error:', error);
    return json({ error: error instanceof Error ? error.message : 'Payment failed' }, { status: 500 });
  }
}
