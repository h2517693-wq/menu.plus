import { useEffect, useState } from 'react';
import { CreditCard, FileCheck2, Lock, ShieldCheck, X } from 'lucide-react';
import type { Language } from '../types';

interface LegalPoliciesModalProps {
  open: boolean;
  lang: Language;
  initialTab?: 'terms' | 'privacy' | 'payment';
  onClose: () => void;
}

export function LegalPoliciesModal({
  open,
  lang,
  initialTab = 'terms',
  onClose,
}: LegalPoliciesModalProps) {
  const [activeTab, setActiveTab] = useState<'terms' | 'privacy' | 'payment'>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;
  const isAr = lang === 'ar';

  const tabs: { id: 'terms' | 'privacy' | 'payment'; ar: string; en: string; icon: typeof FileCheck2 }[] = [
    { id: 'terms', ar: 'الشروط والأحكام', en: 'Terms & Conditions', icon: FileCheck2 },
    { id: 'privacy', ar: 'سياسة الخصوصية', en: 'Privacy Policy', icon: Lock },
    { id: 'payment', ar: 'سياسة الدفع والاشتراك', en: 'Payment Policy', icon: CreditCard },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/75 p-3 sm:p-4 overflow-y-auto overflow-x-hidden no-print">
      <div className="w-full max-w-2xl bg-[#12100E] border border-[#2D261E] rounded-2xl p-4 sm:p-8 my-auto relative text-[#F5EFE6] space-y-5 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? 'إغلاق' : 'Close'}
          className="absolute top-4 left-4 p-2 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612]"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 text-[#D4AF6A] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#F5EFE6]">
              {isAr ? 'الشروط والأحكام · الخصوصية والدفع' : 'Terms, Privacy & Payment Policy'}
            </h2>
            <p className="text-xs text-[#A89D8D] mt-0.5">
              {isAr
                ? 'منصة Menu Plus — المقر الرئيسي: دبي، الإمارات العربية المتحدة · جميع الحقوق محفوظة © 2026'
                : 'Menu Plus SaaS Platform — HQ: Dubai, United Arab Emirates · All Rights Reserved © 2026'}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2 p-1 rounded-xl bg-[#090807] border border-[#29231B]">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#D4AF6A] text-[#090807]'
                    : 'text-[#A89D8D] hover:text-[#F5EFE6]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? t.ar : t.en}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="p-5 rounded-xl bg-[#090807] border border-[#29231B] space-y-4 text-xs sm:text-sm leading-relaxed text-[#E6DCCB] max-h-[55vh] overflow-y-auto">
          {activeTab === 'terms' && (
            <>
              <h3 className="text-base font-bold text-[#D4AF6A]">
                {isAr ? 'أولاً: الشروط والأحكام العامة لاستخدام منصة Menu Plus' : '1. Terms & Conditions of Use'}
              </h3>
              <ul className="space-y-2.5 list-disc list-inside text-[#D6CCB9]">
                <li>
                  {isAr
                    ? 'تقدّم منصة Menu Plus (https://menulp.online — ومقرها الرئيسي دبي، الإمارات العربية المتحدة) نظاماً سحابياً متكاملاً للقوائم الرقمية (QR)، والطلبات المباشرة، وحجوزات الطاولات، والطابعات الحرارية، ومركز الربط المفتوح مع أنظمة نقاط البيع (POS).'
                    : 'Menu Plus (https://menulp.online — HQ Dubai, UAE) provides a cloud hospitality platform for digital QR menus, direct dashboard order routing, timed reservations, thermal POS printing, and an open POS Integration Hub.'}
                </li>
                <li>
                  {isAr
                    ? 'يتحمّل مالك المطعم كامل المسؤولية القانونية والضريبية عن دقة الأسعار والعملة والضرائب والفواتير ومسببات الحساسية والبيانات التجارية المقدمة في قسم التوثيق (KYC).'
                    : 'Restaurant owners are solely responsible for menu pricing, currencies, tax/VAT calculations, invoices, allergen notices, and accurate business verification (KYC) records.'}
                </li>
                <li>
                  {isAr
                    ? 'بمجرد اكتمال الطلب («مكتمل») أو إلغائه («ملغى»)، يُقفل الطلب نهائياً على الخادم ولا يمكن تعديله من لوحة التحكم أو عبر الـ POS لمنع التلاعب، كما تنحصر صلاحية المشرفين وكود الإلغاء بالمالك فقط.'
                    : 'Completed and Cancelled orders are permanently locked server-side to preserve audit integrity. Supervisor control and Order Cancellation PINs are strictly reserved for the Restaurant Owner.'}
                </li>
                <li>
                  {isAr
                    ? 'يُمنح كل حساب مطعم جديد تجربة مجانية 7 أيام (حتى 15 صنفاً و 5 أقسام)، وعند الاشتراك تتفعل مزايا الباقة المختارة (الأساسية 30/7، الاحترافية 75/9، وباقة الأعمال بلا حدود خاصة السنوية) فوراً لمدة 30 يوماً (شهري) أو 365 يوماً (سنوي).'
                    : 'Every new account includes a 7-day free trial (up to 15 dishes & 5 categories); paid plans (Starter 30/7, Pro 75/9, Enterprise unlimited especially Annual) activate immediately upon payment for 30 days (monthly) or 365 days (annual).'}
                </li>
              </ul>
            </>
          )}

          {activeTab === 'privacy' && (
            <>
              <h3 className="text-base font-bold text-[#D4AF6A]">
                {isAr ? 'ثانياً: سياسة الخصوصية وحماية البيانات وأنظمة POS' : '2. Privacy, Data Protection & POS Security'}
              </h3>
              <ul className="space-y-2.5 list-disc list-inside text-[#D6CCB9]">
                <li>
                  {isAr
                    ? 'نجمع فقط البيانات التشغيلية الضرورية (الحساب، التوثيق التجاري KYC، المنيو، الطلبات، وإحداثيات التوصيل) ولا نبيع أو نؤجّر أي بيانات لأطراف إعلانية مطلقاً.'
                    : 'We collect only essential operational data (account, KYC details, menu catalog, orders, and delivery coordinates) and never sell or share data with advertisers.'}
                </li>
                <li>
                  {isAr
                    ? 'كل مطعم معزول تقنياً: مفاتيح ربط أنظمة الـ POS (API Key / Secret Key) وتوقيع HMAC-SHA256 خاصة بكل مطعم، وتُحذف كافة المفاتيح السرية من صفحات المنيو العامة.'
                    : 'Strict tenant isolation: POS API & Secret keys and HMAC-SHA256 webhooks are scoped strictly per restaurant and stripped from all public menu endpoints.'}
                </li>
                <li>
                  {isAr
                    ? 'تُحمى كلمات المرور بتشفير scrypt على الخادم وتُستخدم خرائط التوصيل (OpenStreetMap / Google Maps) لتحديد موقع التوصيل وتتبعه فقط.'
                    : 'Passwords use salted scrypt hashing, and map pinning is used strictly for delivery fulfillment and live order tracking.'}
                </li>
                <li>
                  {isAr
                    ? 'أدوات الجسر المحلي على Windows تعمل محلياً لتمرير الطباعة أو مزامنة طلبات مطعمك المصادق عليها عبر HTTPS دون أي تتبع إعلاني.'
                    : 'Optional Windows print and POS bridge scripts communicate strictly over HTTPS for your authenticated restaurant orders without external tracking.'}
                </li>
              </ul>
            </>
          )}

          {activeTab === 'payment' && (
            <>
              <h3 className="text-base font-bold text-[#D4AF6A]">
                {isAr ? 'ثالثاً: سياسة الدفع والاشتراكات عبر PayPal والبطاقات البنكية' : '3. Payment & Subscription Policy'}
              </h3>
              <ul className="space-y-2.5 list-disc list-inside text-[#D6CCB9]">
                <li>
                  {isAr
                    ? 'تتم جميع مدفوعات الاشتراكات إلكترونياً عبر بوابة PayPal الرسمية (بحساب PayPal أو البطاقة البنكية Visa / Mastercard) مع التحقق الخادمي والـ Webhook الفوري.'
                    : 'All subscription payments are processed securely via PayPal (PayPal account or Visa/Mastercard) with server-side capture and webhook verification.'}
                </li>
                <li>
                  {isAr
                    ? 'لا تقوم منصة Menu Plus بتخزين أرقام البطاقات البنكية أو رموز الأمان (CVV) على خوادمها مطلقاً، وتتفعل الباقة وتُحسب أيامها وساعاتها المتبقية تلقائياً فور نجاح الدفع.'
                    : 'Menu Plus never stores card numbers or CVV codes, and activates plan entitlements and countdown timers automatically upon verified payment.'}
                </li>
                <li>
                  {isAr
                    ? 'باقات الاشتراك: الأساسية ($9.99/شهر أو $99.99/سنة)، الاحترافية ($14.99/شهر أو $149.99/سنة)، والأعمال ($19.99/شهر أو $199.99/سنة)؛ ويمكن تطبيق أكواد الخصم قبل الدفع فقط.'
                    : 'Tiers: Starter ($9.99/mo or $99.99/yr), Pro ($14.99/mo or $149.99/yr), and Enterprise ($19.99/mo or $199.99/yr); promo codes apply prior to checkout.'}
                </li>
                <li>
                  {isAr
                    ? 'تتوفر فترة تجربة مجانية 7 أيام للتقييم المسبق، وفي حال وجود خطأ تقني أو خصم مكرر تتم معالجة طلبات الاسترجاع خلال 7 أيام عبر الدعم الرسمي.'
                    : 'A 7-day free trial precedes paid plans; verified duplicate charges or technical billing errors reported within 7 days are refunded via PayPal.'}
                </li>
              </ul>
            </>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285]"
          >
            {isAr ? 'فهمت · إغلاق' : 'Understood · Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
