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
                ? 'منصة Menu Plus — المقر الرئيسي: دبي، الإمارات العربية المتحدة · محدثة لعام 2026'
                : 'Menu Plus SaaS Platform — HQ: Dubai, UAE · Updated 2026'}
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
                    ? 'تقدّم منصة Menu Plus (ومقرها الرئيسي دبي، الإمارات العربية المتحدة) نظاماً سحابياً متكاملاً لإنشاء القوائم الرقمية (QR)، وإدارة الطلبات المباشرة في لوحة التحكم، وحجوزات الطاولات المؤقتة، والربط مع الطابعات الحرارية عبر IP وجسر الطباعة المحلي.'
                    : 'Menu Plus (headquartered in Dubai, UAE) provides a cloud hospitality platform for digital QR menus, direct dashboard order routing, timed table reservations, and LAN IP / Local Print Bridge thermal POS integration.'}
                </li>
                <li>
                  {isAr
                    ? 'تصل طلبات الزبائن (طاولة، استلام، أو توصيل) مباشرة إلى لوحة تحكم المطعم وفواتيره الحرارية دون اعتماد على واتساب؛ ويبقى رقم الهاتف وواتساب المطعم اختياريين للتواصل المباشر مع الضيف عند رغبته.'
                    : 'All customer orders (dine-in, pickup, and delivery) arrive directly in your restaurant dashboard and thermal printers; WhatsApp and phone numbers are optional direct contact channels.'}
                </li>
                <li>
                  {isAr
                    ? 'يتحمّل مالك المطعم كامل المسؤولية عن دقة الأسعار، العملة، السعرات الحرارية، مسببات الحساسية، ومواعيد حجز الطاولات (من الساعة إلى الساعة) وتحديث إتاحتها عند المغادرة المبكرة.'
                    : 'Restaurant owners are solely responsible for menu prices, currencies, calorie disclosures, allergens, and managing timed table reservation windows and early releases.'}
                </li>
                <li>
                  {isAr
                    ? 'صلاحية دعوة أو إزالة المشرفين محصورة بالمالك الأصلي للحساب فقط، ويُشترط إدخال رمز إلغاء الطلبات المعتمد لإلغاء أي طلب لضمان الحوكمة ومنع التلاعب.'
                    : 'Only the primary restaurant owner may invite or remove supervisors, and cancelling any order enforces the platform Order Cancellation PIN.'}
                </li>
                <li>
                  {isAr
                    ? 'يُمنح كل حساب مطعم جديد تجربة مجانية 7 أيام (حتى 15 صنفاً مع قفل الطابعات حتى الاشتراك)، وعند الاشتراك تسري حدود الباقة المختارة (30 صنفاً وطابعة واحدة للأساسية، 75 صنفاً للاحترافية، وغير محدود لباقة الأعمال).'
                    : 'Every new account includes a 7-day free trial (15 dishes max, printers locked until subscribing); upon subscribing, tier quotas apply (30 dishes + 1 printer on Starter, 75 dishes on Pro, unlimited on Enterprise).'}
                </li>
              </ul>
            </>
          )}

          {activeTab === 'privacy' && (
            <>
              <h3 className="text-base font-bold text-[#D4AF6A]">
                {isAr ? 'ثانياً: سياسة الخصوصية وحماية البيانات' : '2. Privacy & Data Protection Policy'}
              </h3>
              <ul className="space-y-2.5 list-disc list-inside text-[#D6CCB9]">
                <li>
                  {isAr
                    ? 'نجمع فقط البيانات التشغيلية الضرورية لتشغيل حساب مطعمك وطلبات ضيوفك (الاسم، البريد الإلكتروني، رقم الهاتف، تفاصيل المنيو، الطلبات، وإحداثيات التوصيل).'
                    : 'We collect only operational data strictly needed to run your restaurant and orders (name, email, phone, menu catalog, orders, and delivery coordinates).'}
                </li>
                <li>
                  {isAr
                    ? 'لا تبيع منصة Menu Plus بيانات أصحاب المطاعم أو عملائهم ولا تشاركها مع أي جهات إعلانية، وتبقى بيانات كل مطعم معزولة بالكامل عن بقية الحسابات.'
                    : 'Menu Plus never sells or shares restaurant or guest data with advertisers; every restaurant workspace is strictly isolated.'}
                </li>
                <li>
                  {isAr
                    ? 'تُحمى كلمات المرور بتشفير أحادي الاتجاه (scrypt) على الخادم، كما يعمل المساعد الذكي ضمن نطاق إرشاد مطعمك فقط دون أي وصول لبيانات المطاعم الأخرى أو المفاتيح السرية.'
                    : 'Passwords use salted server-side scrypt hashing, and the Smart Assistant operates strictly within your own restaurant guidance scope.'}
                </li>
                <li>
                  {isAr
                    ? 'عند اختيار العميل التوصيل، تُستخدم خرائط التحديد التفاعلية (Leaflet / OpenStreetMap أو Google Maps عند تفعيلها) وخدمات تحديد الموقع فقط لإيصال الطلب بدقة وعرض مسار المندوب للعميل.'
                    : 'Delivery map pinning (via interactive Leaflet / OpenStreetMap or optional Google Maps) and geolocation are used solely for accurate drop-off and live courier tracking.'}
                </li>
                <li>
                  {isAr
                    ? 'أداة جسر الطباعة المحلية (Windows .bat / Mac & Linux .sh) تعمل محلياً على شبكة مطعمك الداخلية فقط لتمرير أوامر الطابعة ولا ترفع أي بيانات شخصية لأطراف خارجية.'
                    : 'The optional Local Print Bridge runs strictly inside your cashier network to forward ESC/POS print bytes without transmitting external telemetry.'}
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
                    ? 'تتم جميع مدفوعات الاشتراكات إلكترونياً بأمان تام عبر بوابة PayPal الرسمية (بحساب PayPal أو مباشرة بالبطاقة البنكية Visa / Mastercard دون الحاجة لحساب).'
                    : 'All subscription payments are processed securely via official PayPal checkout (PayPal balance or Visa/Mastercard guest checkout).'}
                </li>
                <li>
                  {isAr
                    ? 'لا تقوم منصة Menu Plus بتخزين أو قراءة أرقام البطاقات البنكية أو رموز الأمان (CVV) على خوادمها مطلقاً، وتُوثّق كل عملية دفع عبر مطابقة خادم PayPal (Capture Verification) قبل التفعيل.'
                    : 'Menu Plus never stores card numbers or CVV codes, and performs server-side PayPal capture verification before activating any plan.'}
                </li>
                <li>
                  {isAr
                    ? 'باقات الاشتراك واضحة ومفصولة الصلاحيات: الأساسية ($9.99/شهر أو $99.99/سنة)، الاحترافية ($14.99/شهر أو $149.99/سنة)، والأعمال ($19.99/شهر أو $199.99/سنة)؛ ويزال شعار «طُوّر بواسطة Menu Plus» تلقائياً عند التفعيل.'
                    : 'Transparent tier entitlements: Starter ($9.99/mo), Pro ($14.99/mo), and Enterprise ($19.99/mo). Paid subscriptions automatically remove Menu Plus footer branding.'}
                </li>
                <li>
                  {isAr
                    ? 'عند العودة من نافذة PayPal الخارجية يمكنك استخدام زر «تحقق وتفعيل الاشتراك الآن» لإتمام المطابقة الفورية من الخادم واستلام رقم العملية المرجعي في سجل الفواتير.'
                    : 'When returning from hosted PayPal checkout, click "Verify & Activate Plan" for immediate server verification and billing receipt logging.'}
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
