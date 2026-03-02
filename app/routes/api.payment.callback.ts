/**
 * MyFatoorah Payment Callback
 * معالجة رد الدفع من ماي فاتورة
 */
import { redirect, type LoaderFunctionArgs } from '@remix-run/cloudflare';
import { MyFatoorahClient } from '~/lib/payments/myfatoorah';
import { createScopedLogger } from '~/utils/logger';

const logger = createScopedLogger('api.payment.callback');

function getMyFatoorahConfig(env: Record<string, string>) {
  const apiKey = env.MYFATOORAH_API_KEY || process.env.MYFATOORAH_API_KEY;

  if (!apiKey) {
    throw new Error('MYFATOORAH_API_KEY غير مُعد');
  }

  return {
    apiKey,
    baseUrl: env.MYFATOORAH_BASE_URL || process.env.MYFATOORAH_BASE_URL || 'https://api-sa.myfatoorah.com',
    countryCode: 'SAU' as const,
  };
}

export async function loader({ request, context }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const paymentId = url.searchParams.get('paymentId');

  if (!paymentId) {
    return redirect('/checkout?error=no_payment_id');
  }

  try {
    const env = (context as any).cloudflare?.env || {};
    const client = new MyFatoorahClient(getMyFatoorahConfig(env));
    const status = await client.getPaymentStatus(paymentId, 'PaymentId');

    if (!status.IsSuccess) {
      logger.error('Payment status check failed:', status.Message);
      return redirect('/checkout?error=status_check_failed');
    }

    const invoiceStatus = status.Data.InvoiceStatus;

    if (invoiceStatus === 'Paid') {
      // الدفع ناجح - حفظ الاشتراك
      const userDefinedField = status.Data.UserDefinedField;
      let planId = 'pro';
      let userId = '';

      try {
        const parsed = JSON.parse(userDefinedField || '{}');
        planId = parsed.planId || 'pro';
        userId = parsed.userId || '';
      } catch (e) {
        logger.error('Failed to parse userDefinedField:', e);
      }

      // حفظ الاشتراك عبر API
      if (userId) {
        try {
          const origin = url.origin;
          await fetch(`${origin}/api/subscription`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'create',
              userId,
              planId,
              invoiceId: String(status.Data.InvoiceId),
              paymentRef: paymentId,
            }),
          });
        } catch (e) {
          logger.error('Failed to save subscription:', e);
        }
      }

      return redirect(`/checkout/success?plan=${planId}&invoiceId=${status.Data.InvoiceId}`);
    } else if (invoiceStatus === 'Pending') {
      return redirect('/checkout?status=pending');
    } else {
      return redirect(`/checkout?error=payment_${invoiceStatus.toLowerCase()}`);
    }
  } catch (error) {
    logger.error('Payment callback error:', error);
    return redirect('/checkout?error=callback_failed');
  }
}
