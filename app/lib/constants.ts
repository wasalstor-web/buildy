/**
 * ثوابت مشتركة للتطبيق
 * Shared application constants
 */

// قائمة المشرفين - مكان واحد فقط
export const ADMIN_EMAILS: readonly string[] = [
  'wasal.stor@gmail.com',
  'admin@mubasit.local',
  'wasalstor-web@users.noreply.github.com',
] as const;

// الباقات والأسعار
export const PLANS = {
  free: {
    price: 0,
    name: 'الباقة المجانية',
    nameEn: 'Free Plan',
    projectsLimit: 3,
    storageGb: 1,
  },
  pro: {
    price: 99,
    name: 'الباقة الاحترافية',
    nameEn: 'Pro Plan',
    projectsLimit: -1,
    storageGb: 100,
  },
  enterprise: {
    price: 299,
    name: 'باقة الشركات',
    nameEn: 'Enterprise Plan',
    projectsLimit: -1,
    storageGb: -1,
  },
} as const;

export type PlanId = keyof typeof PLANS;

// النطاقات المسموح بها لل proxy
export const ALLOWED_PROXY_DOMAINS = [
  'github.com',
  'api.github.com',
  'raw.githubusercontent.com',
  'gitlab.com',
  'bitbucket.org',
] as const;

export function isAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.some((admin) => admin.toLowerCase() === email.toLowerCase());
}
