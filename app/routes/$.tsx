/**
 * مسار جامع (splat) للطلبات غير المطابقة.
 * يعيد 204 لطلب Chrome DevTools (/.well-known/...) حتى لا يظهر خطأ في السجلات.
 */
import { type LoaderFunctionArgs } from '@remix-run/cloudflare';
import { Link } from '@remix-run/react';

const CHROME_DEVTOOLS_PATH = '/.well-known/appspecific/com.chrome.devtools.json';

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  if (url.pathname === CHROME_DEVTOOLS_PATH) {
    return new Response(null, { status: 204 });
  }
  return {};
}

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bolt-elements-background-depth-1 p-6 text-bolt-elements-textPrimary" dir="rtl">
      <h1 className="text-2xl font-semibold">الصفحة غير موجودة</h1>
      <p className="text-bolt-elements-textSecondary">لم يتم العثور على الرابط المطلوب.</p>
      <Link
        to="/"
        className="rounded-lg bg-bolt-elements-button-primary-background px-4 py-2 text-bolt-elements-button-primary-text hover:opacity-90"
      >
        العودة للرئيسية
      </Link>
    </div>
  );
}
