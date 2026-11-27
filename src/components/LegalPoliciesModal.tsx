import { useState } from 'react';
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

  if (!open) return null;
  const isAr = lang === 'ar';

  const tabs: { id: 'terms' | 'privacy' | 'payment'; ar: string; en: string; icon: typeof FileCheck2 }[] = [
    { id: 'terms', ar: 'الشروط والأحكام', en: 'Terms & Conditions', icon: FileCheck2 },
    { id: 'privacy', ar: 'سياسة الخصوصية', en: 'Privacy Policy', icon: Lock },
    { id: 'payment', ar: 'سياسة الدفع والاشتراك', en: 'Payment Policy', icon: CreditCard },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto no-print">
      <div className="w-full max-w-2xl bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 sm:p-8 my-8 relative text-[#F5EFE6] space-y-5 shadow-2xl">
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
                ? 'منصة Menu Plus لإدارة القوائم الرقمية والطلبات للمطاعم والمقاهي'
                : 'Menu Plus SaaS Platform Legal & Billing Disclosures'}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[#090807] border border-[#29231B]">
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
                    ? 'توفّر منصة Menu Plus أدوات رقمية لإنشاء قوائم الطعام (QR)، إدارة الطاولات والحجوزات، واستقبال طلبات العملاء وإصدار الفواتير الحرارية.'
                    : 'Menu Plus provides SaaS tools for digital QR menus, table reservations, order management, and thermal receipts.'}
                </li>
                <li>
                  {isAr
                    ? 'يتحمّل صاحب المطعم كامل المسؤولية عن صحة الأسعار، العملات المختارة، أوصاف الأطباق، السعرات الحرارية المعلنة، وجودة التحضير والتوصيل للعملاء.'
                    : 'Restaurant owners are solely responsible for menu prices, currencies, dish descriptions, nutritional/calorie figures, and fulfillment.'}
                </li>
                <li>
                  {isAr
                    ? 'يُمنح كل حساب مطعم جديد فترة تجربة مجانية لمدة 7 أيام بكامل الصلاحيات. عند انتهاء التجربة دون اشتراك، تتوقف التعديلات والطلبات مؤقتاً مع إبقاء 4 أصناف ظاهرة.'
                    : 'New restaurants receive a 7-day full-access free trial. After expiration without subscription, editing and ordering pause with 4 public items visible.'}
                </li>
                <li>
                  {isAr
                    ? 'يجب أن تكون أرقام الهاتف والواتساب المسجلة صحيحة لتسهيل استلام الطلبات وإشعارات الحجز.'
                    : 'Registered phone and WhatsApp numbers must be accurate to receive customer orders and reservation alerts.'}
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
                    ? 'نجمع فقط البيانات اللازمة لتشغيل حساب المطعم والطلبات (الاسم، البريد الإلكتروني، رقم الهاتف/الواتساب، وبيانات المنيو والطلبات).'
                    : 'We collect only operational data required for accounts and orders (name, email, phone/WhatsApp, menu items, and orders).'}
                </li>
                <li>
                  {isAr
                    ? 'لا تبيع المنصة أو تشارك بيانات أصحاب المطاعم أو زبائنهم مع أي أطراف تسويقية خارجية.'
                    : 'Menu Plus never sells or shares restaurant or customer data with third-party advertisers.'}
                </li>
                <li>
                  {isAr
                    ? 'تُحمى كلمات المرور بتشفير أحادي الاتجاه (scrypt) على الخادم، وتُدار صلاحيات لوحة المنصة عبر رمز دخول مشفر خاص بمالك المنصة فقط.'
                    : 'Passwords are protected with server-side salted scrypt hashing and platform admin tools are isolated behind server verification.'}
                </li>
                <li>
                  {isAr
                    ? 'بيانات الطلبات التي يرسلها الزبون (الاسم، الهاتف، وعنوان التوصيل) تُستخدم حصراً لتنفيذ الطلب وإرسال الإيصال والتواصل عبر واتساب المطعم.'
                    : 'Customer order info (name, phone, delivery details) is strictly used to fulfill the order and notify the restaurant.'}
                </li>
                <li>
                  {isAr
                    ? 'يستخدم نموذج التوصيل خرائط Google التفاعلية عند اختيارك تحديد العنوان، ويخضع استخدام الخريطة لشروط خدمة Google Maps وسياسة خصوصية Google.'
                    : 'Delivery address selection integrates Google Maps features subject to the Google Maps End User Terms of Service and Google Privacy Policy.'}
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
                    ? 'تتم جميع عمليات الدفع الإلكتروني بأمان تام عبر بوابة PayPal الرسمية، سواء بحساب PayPal أو مباشرة بالبطاقة البنكية (Visa / Mastercard) دون الحاجة لحساب PayPal.'
                    : 'All subscription payments are securely processed through PayPal using either a PayPal account or Visa/Mastercard guest checkout.'}
                </li>
                <li>
                  {isAr
                    ? 'لا تقوم منصة Menu Plus بتخزين أو الاطلاع على أرقام البطاقات البنكية أو رموز الأمان (CVV) في خوادمها مطلقاً.'
                    : 'Menu Plus never stores or accesses credit/debit card numbers or CVV codes on its servers.'}
                </li>
                <li>
                  {isAr
                    ? 'يُفعّل الاشتراك وتُزال عبارة «طُوّر بواسطة Menu Plus» فور تأكيد الدفع من PayPal، مع تسجيل رقم العملية المرجعي في سجل الفواتير.'
                    : 'Subscriptions activate immediately upon verified PayPal capture, removing Menu Plus branding and issuing a billing reference.'}
                </li>
                <li>
                  {isAr
                    ? 'في حال تعذّر التفعيل التلقائي بعد إتمام الدفع عبر نافذة PayPal الخارجية، يمكن الضغط على «تحقق وتفعيل الاشتراك الآن» لإتمام المطابقة من الخادم فوراً.'
                    : 'If returning from the hosted PayPal window, click "Verify & Activate Plan" to finalize capture directly on the server.'}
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
