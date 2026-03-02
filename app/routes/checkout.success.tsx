/**
 * صفحة نجاح الدفع
 * Payment Success Page
 */
import { motion } from 'framer-motion';
import type { MetaFunction } from '@remix-run/cloudflare';
import { Link, useSearchParams } from '@remix-run/react';
import { CheckCircle, ArrowRight, Sparkles, Download, Mail } from 'lucide-react';

export const meta: MetaFunction = () => {
  return [{ title: 'تم الدفع بنجاح - مبسط إديتر' }, { name: 'description', content: 'تم تفعيل اشتراكك بنجاح' }];
};

const plans = {
  pro: {
    name: 'الباقة الاحترافية',
    price: 99,
    features: ['مشاريع غير محدودة', '100GB تخزين سحابي', 'دعم AI متقدم', 'نطاقات مخصصة'],
  },
  enterprise: {
    name: 'باقة الشركات',
    price: 299,
    features: ['كل مميزات Pro', 'تخزين غير محدود', 'فريق عمل غير محدود', 'مدير حساب مخصص'],
  },
};

export default function CheckoutSuccessPage() {
  const [searchParams] = useSearchParams();
  const planId = searchParams.get('plan') || 'pro';
  const invoiceId = searchParams.get('invoiceId');
  const plan = plans[planId as keyof typeof plans] || plans.pro;

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-6" dir="rtl">
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg w-full">
        {/* Success Icon */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
          className="w-24 h-24 mx-auto mb-8 bg-gradient-to-br from-green-500/20 to-emerald-500/20 rounded-full flex items-center justify-center"
        >
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.4, type: 'spring' }}>
            <CheckCircle className="w-12 h-12 text-green-400" />
          </motion.div>
        </motion.div>

        {/* Title */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-center mb-8"
        >
          <h1 className="text-4xl font-bold text-white mb-4">تم الدفع بنجاح! 🎉</h1>
          <p className="text-gray-400 text-lg">تم تفعيل اشتراكك في {plan.name}. يمكنك الآن الاستمتاع بجميع المميزات.</p>
        </motion.div>

        {/* Invoice Details */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-6 mb-8"
        >
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            تفاصيل الاشتراك
          </h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between py-2 border-b border-white/10">
              <span className="text-gray-400">الباقة</span>
              <span className="text-white font-semibold">{plan.name}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-white/10">
              <span className="text-gray-400">المبلغ</span>
              <span className="text-white font-semibold">{plan.price} ر.س/شهرياً</span>
            </div>
            {invoiceId && (
              <div className="flex items-center justify-between py-2 border-b border-white/10">
                <span className="text-gray-400">رقم الفاتورة</span>
                <span className="text-white font-mono text-sm">#{invoiceId}</span>
              </div>
            )}
            <div className="flex items-center justify-between py-2">
              <span className="text-gray-400">الحالة</span>
              <span className="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-sm font-medium">مفعّل</span>
            </div>
          </div>
        </motion.div>

        {/* Features */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="bg-gradient-to-br from-purple-500/10 to-blue-500/10 rounded-2xl border border-purple-500/20 p-6 mb-8"
        >
          <h3 className="text-white font-semibold mb-4">المميزات المتاحة لك الآن:</h3>
          <ul className="space-y-3">
            {plan.features.map((feature, index) => (
              <li key={index} className="flex items-center gap-3 text-gray-300">
                <CheckCircle className="w-5 h-5 text-green-400 shrink-0" />
                {feature}
              </li>
            ))}
          </ul>
        </motion.div>

        {/* Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="flex flex-col sm:flex-row gap-4"
        >
          <Link
            to="/dashboard"
            className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl font-semibold hover:opacity-90 transition-opacity"
          >
            <span>الذهاب للوحة التحكم</span>
            <ArrowRight className="w-5 h-5 rotate-180" />
          </Link>

          <button
            onClick={() => window.print()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-4 bg-white/5 border border-white/10 text-white rounded-xl font-semibold hover:bg-white/10 transition-colors"
          >
            <Download className="w-5 h-5" />
            <span>تحميل الفاتورة</span>
          </button>
        </motion.div>

        {/* Email Notice */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="text-center text-gray-500 text-sm mt-6 flex items-center justify-center gap-2"
        >
          <Mail className="w-4 h-4" />
          سيتم إرسال نسخة من الفاتورة إلى بريدك الإلكتروني
        </motion.p>
      </motion.div>
    </div>
  );
}
