export interface LegalSectionItem {
  id: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string[];
  bodyEn: string[];
}

export const OFFICIAL_WHATSAPP_CHANNEL =
  'https://whatsapp.com/channel/0029VbE9SQk2UPBMTe418F46';
export const OFFICIAL_INSTAGRAM_URL =
  'https://www.instagram.com/menp.lus?fqnt=Ym5obTdzN214cDU0&utm_source=qr';

export const PRIVACY_POLICY_SECTIONS: LegalSectionItem[] = [
  {
    id: 'identity',
    titleAr: '1. من نحن ونطاق هذه السياسة',
    titleEn: '1. Who We Are & Scope of This Privacy Policy',
    bodyAr: [
      'توفّر منصة Menu Plus (عبر موقعها الرسمي https://menulp.online، ومقرها الرئيسي دبي، الإمارات العربية المتحدة) نظاماً سحابياً لإدارة قوائم الطعام الرقمية (QR Menus)، واستقبال طلبات الزبائن المباشرة، وحجوزات الطاولات، وربط الطابعات الحرارية وأنظمة نقاط البيع (POS Integration Hub) للمطاعم والمقاهي والأنشطة التجارية.',
      'توضح سياسة الخصوصية هذه أنواع البيانات التي نجمعها، بما في ذلك بيانات حسابات Google عند تسجيل الدخول، وبيانات التحقق التجاري (KYC)، وبيانات المزامنة عبر بوابة POS، وكيفية استخدامها وحمايتها وحقوقك الكاملة في الوصول إليها أو حذفها.',
    ],
    bodyEn: [
      'Menu Plus ("we", "our", or "us"), operated at https://menulp.online (headquartered in Dubai, United Arab Emirates), provides a cloud software platform for restaurants, cafes, and hospitality businesses to publish digital QR menus, manage direct guest orders, handle table reservations, integrate thermal printers, and connect external Point-of-Sale (POS) systems.',
      'This Privacy Policy explains how we collect, process, store, and safeguard merchant account records, Google OAuth user data, business verification (KYC) details, customer order records, and POS synchronization logs when using https://menulp.online.',
    ],
  },
  {
    id: 'data-collected',
    titleAr: '2. البيانات التي نجمعها وبيانات Google OAuth',
    titleEn: '2. Information We Collect & Google User Data Accessed',
    bodyAr: [
      'بيانات تسجيل الدخول عبر Google (OAuth Scopes): عند اختيار «المتابعة عبر Google»، تطلب Menu Plus فقط الصلاحيات الأساسية غير الحساسة (openid و email و profile) للحصول على اسمك الكامل، وبريدك الإلكتروني المؤكد، وصورة الملف الشخصي، ومعرّف الحساب الفريد. لا تطلب المنصة ولا تصل مطلقاً إلى رسائل Gmail أو ملفات Google Drive أو جهات الاتصال أو التقويم.',
      'بيانات الحساب والتحقق من الهوية والنشاط التجاري (KYC): الاسم الكامل، البريد الإلكتروني، كلمة المرور المشفرة، الاسم القانوني للمطعم، رقم السجل التجاري أو الرخصة، الرقم الضريبي (TRN/VAT)، الدولة والعنوان التجاري، ورقم الهاتف وواتساب مع كود الدولة.',
      'بيانات المنيو والتشغيل: الأقسام، الأصناف، الأسعار، السعرات، الصور، إعدادات الطابعات الحرارية، وبيانات المشرفين المصرح لهم من المالك.',
      'بيانات طلبات الضيوف والتوصيل والفواتير: اسم العميل، رقم الهاتف، تفاصيل الطلب، رقم الطاولة أو عنوان التوصيل وإحداثيات GPS عند اختيار التوصيل فقط، بالإضافة إلى رقم الفاتورة وحالة الدفع.',
      'بيانات ربط أنظمة POS: مفاتيح التكامل المعزولة لكل مطعم (API Key و Secret Key)، روابط الـ Webhook الخارجية التي يحددها المطعم، وسجلات حالة المزامنة وإعادة المحاولة.',
    ],
    bodyEn: [
      'Google Account Data (OAuth 2.0 Scopes): When you choose "Continue with Google", Menu Plus requests only basic identity scopes: "openid", "email", and "profile". We NEVER request or read Gmail messages, Google Drive files, Google Contacts, Google Calendar events, or Sheets.',
      'Merchant Account & KYC Verification Data: Full name, business email, salted hashed password, business type, legal entity name, commercial license/registration number, tax registration number (VAT/TRN), business address, and verified contact phone/WhatsApp.',
      'Menu & Operational Content: Menu categories, dishes, pricing, stock availability, uploaded assets, thermal printer preferences, and owner-authorized supervisor permissions.',
      'Customer Order, Invoice & Delivery Data: Guest name, phone number, items ordered, generated invoice reference, payment method/status, and delivery address/GPS coordinates used solely for order fulfillment and live courier tracking.',
      'POS Integration Hub Data: Per-restaurant API credentials (API Key / Secret Key), merchant-configured outbound Webhook URLs, Windows Local Bridge polling acknowledgments, and diagnostic sync/retry logs.',
    ],
  },
  {
    id: 'pos-privacy',
    titleAr: '3. خصوصية وأمن ربط أنظمة نقاط البيع (POS Integration Hub)',
    titleEn: '3. POS Integration Hub Privacy, Credentials & Logs',
    bodyAr: [
      'مفاتيح الربط (API Key و Secret Key) خاصة ومعزولة لكل مطعم على حدة؛ لا يمكن لأي مطعم أو نظام خارجي الوصول لبيانات مطعم آخر، وتُوقّع كافة إشعارات الـ Webhook الصادرة بتوقيع رقمي HMAC-SHA256.',
      'عند استخدام أداة الجسر المحلي على Windows، تقتصر الاتصالات على سحب طلبات وفواتير مطعمك المصادق عليها فقط وتأكيد استلامها عبر HTTPS دون قراءة أي ملفات شخصية من جهاز الكاشير.',
      'تُخفى المفاتيح السرية تلقائياً في الصفحات العامة ولا تُعرض المعاينة في قوائم الزبائن أو سجلات Cloud العامة مطلقاً، وتحتفظ المنصة بسجلات المزامنة (Logs) لأغراض المتابعة وإعادة المحاولة فقط.',
    ],
    bodyEn: [
      'Strict Tenant Isolation & Cryptographic Signing: Every restaurant receives dedicated API & Secret credentials scoped strictly to that restaurant ID. Outbound webhooks carry HMAC-SHA256 signatures (X-MenuPlus-Signature) and block private/loopback SSRF targets.',
      'Windows Local Bridge & File Sync: When using the optional Windows Bridge script or structured CSV/JSON export/import, only authenticated menu, order, cancellation, and invoice payloads belonging to your restaurant are exchanged over HTTPS.',
      'Credential Concealment: API secrets, outbound POS URLs, and KYC profiles are completely stripped from public customer menus and public cloud indexes.',
    ],
  },
  {
    id: 'how-we-use',
    titleAr: '4. كيفية استخدام البيانات وامتثال Google Limited Use',
    titleEn: '4. How We Use Information & Google Limited Use Compliance',
    bodyAr: [
      'نستخدم البيانات لتشغيل المصادقة ولوحة التحكم، وتوصيل الطلبات للوحة المطعم ونظام الـ POS المرتبط، والتحقق من اشتراكات PayPal، ومراجعة توثيق الأنشطة التجارية (KYC) لمنع الاحتيال.',
      'تلتزم منصة Menu Plus التزاماً كاملاً بسياسة Google API Services User Data Policy ومتطلبات الاستخدام المحدود (Limited Use)؛ ولا نبيع بيانات المستخدمين ولا نستخدمها للإعلانات أو تدريب نماذج الذكاء الاصطناعي.',
    ],
    bodyEn: [
      'We process data strictly to authenticate users, host menus, route orders to merchant dashboards and configured POS systems, verify PayPal billing, and perform anti-fraud KYC checks.',
      'Menu Plus complies fully with the Google API Services User Data Policy, including Limited Use requirements. We NEVER sell personal data or Google user data, and never use it for targeted advertising or AI model training.',
    ],
  },
  {
    id: 'sharing-processors',
    titleAr: '5. مشاركة البيانات ومزودو الخدمة المعتمدون',
    titleEn: '5. Data Sharing & Third-Party Service Processors',
    bodyAr: [
      'لا تبيع منصة Menu Plus أو تؤجّر البيانات الشخصية لأصحاب المطاعم أو عملائهم تحت أي ظرف.',
      'نشارك الحد الأدنى الضروري فقط مع: (أ) Google Firebase Authentication/Firestore للمصادقة والحفظ السحابي المعزول؛ (ب) PayPal لمعالجة مدفوعات الاشتراكات دون حفظ أرقام البطاقات أو CVV؛ (ج) خرائط OpenStreetMap / Google Maps لتحديد موقع التوصيل؛ و(د) نظام الـ POS الذي يفعّله المالك بنفسه.',
    ],
    bodyEn: [
      'Menu Plus does NOT sell or rent user or guest data under any circumstances.',
      'Data is shared only with essential service providers required to operate the service: (a) Google Firebase Authentication & isolated Firestore backups; (b) PayPal for verified subscription billing (no card/CVV numbers are ever stored on Menu Plus servers); (c) OpenStreetMap / Google Maps solely for delivery drop-off coordinates; and (d) the external POS endpoint explicitly enabled by the restaurant owner.',
    ],
  },
  {
    id: 'security-retention',
    titleAr: '6. أمن البيانات، ملفات الارتباط، ومدة الاحتفاظ',
    titleEn: '6. Security Controls, Cookies/LocalStorage & Retention',
    bodyAr: [
      'تُشفّر جميع الاتصالات عبر HTTPS/TLS، وتُجزّأ كلمات المرور عبر scrypt، وتُحمى جلسات الدخول بتوقيع رقمي HMAC-SHA256.',
      'ملفات الارتباط والتخزين المحلي (Cookies & LocalStorage): نستخدم تخزين المتصفح لوظائف تشغيلية أساسية فقط مثل حفظ الجلسة، اختيار اللغة (AR/EN)، وأرقام تتبع طلبات الضيف دون أي متتبعات إعلانية.',
      'نحتفظ بالبيانات طوال فترة نشاط الحساب، وتُحذف البيانات الشخصية نهائياً خلال 7 أيام عمل من استلام طلب حذف موثق. المنصة غير موجهة لمن هم دون 16 عاماً.',
    ],
    bodyEn: [
      'Security: All traffic uses HTTPS/TLS, passwords are protected via salted scrypt hashing, and sessions use server-signed HMAC-SHA256 tokens.',
      'Cookies & Local Storage: We use browser local storage strictly for essential preferences (Arabic/English language selection, active session continuity, and customer order tracking IDs) with zero third-party ad tracking.',
      'Retention & Children’s Privacy: Account and merchant data is retained while your workspace is active and permanently erased within 7 business days upon verified deletion request. Menu Plus is a B2B service not directed at individuals under 16.',
    ],
  },
  {
    id: 'rights-deletion',
    titleAr: '7. حقوقك وإلغاء صلاحية Google وطلب حذف البيانات',
    titleEn: '7. Privacy Rights, Revoking Google Access & Contact',
    bodyAr: [
      'يحق لك في أي وقت الاطلاع على بياناتك وتصحيحها وتصديرها (عبر CSV/JSON) أو طلب حذف حسابك نهائياً، وكذلك إلغاء صلاحية Google عبر: https://myaccount.google.com/permissions.',
      `للدعم الرسمي وطلبات الخصوصية وحذف البيانات، تواصل معنا عبر قنواتنا الرسمية: قناة واتساب (${OFFICIAL_WHATSAPP_CHANNEL}) أو حساب إنستغرام الرسمي (${OFFICIAL_INSTAGRAM_URL}) أو موقعنا الرسمي https://menulp.online.`,
    ],
    bodyEn: [
      'You may access, update, export (via CSV/JSON), or request permanent deletion of your data at any time, and revoke Google access via https://myaccount.google.com/permissions.',
      `For official privacy inquiries or account deletion requests, contact us via our official WhatsApp Channel (${OFFICIAL_WHATSAPP_CHANNEL}), official Instagram (${OFFICIAL_INSTAGRAM_URL}), or https://menulp.online.`,
    ],
  },
];

export const TERMS_OF_SERVICE_SECTIONS: LegalSectionItem[] = [
  {
    id: 'acceptance',
    titleAr: '1. القبول ووصف الخدمة',
    titleEn: '1. Acceptance & Description of Service',
    bodyAr: [
      'باستخدامك لمنصة Menu Plus على النطاق https://menulp.online فإنك توافق على الالتزام بهذه الشروط والأحكام. توفّر المنصة أدوات القوائم الرقمية (QR)، استقبال الطلبات المباشرة، حجوزات الطاولات، الطابعات الحرارية، ومركز الربط المفتوح مع أنظمة نقاط البيع (POS Integration Hub).',
    ],
    bodyEn: [
      'By accessing or using Menu Plus at https://menulp.online, you agree to these Terms of Service. Menu Plus provides digital QR menus, direct order management (dine-in, pickup, delivery), table reservations, thermal POS printing, and an open POS Integration Hub.',
    ],
  },
  {
    id: 'merchant-kyc',
    titleAr: '2. الحسابات والتحقق من الهوية والنشاط التجاري (KYC)',
    titleEn: '2. Merchant Accounts & Identity/Business Verification (KYC)',
    bodyAr: [
      'يلتزم التاجر بتقديم بيانات صحيحة عن النشاط التجاري (الاسم القانوني، السجل التجاري أو الرخصة، الرقم الضريبي إن وجد، العنوان، وبيانات المالك) ضمن قسم التوثيق التجاري في لوحة التحكم.',
      'تحتفظ المنصة بحق تعليق أو تقييد أي حساب يقدّم بيانات مضللة أو يستخدم المنصة في أنشطة مخالفة للقانون، وتنحصر صلاحية إدارة المشرفين وكود إلغاء الطلبات وتوليد مفاتيح الـ POS بمالك الحساب المصرح له فقط.',
    ],
    bodyEn: [
      'Merchants must provide accurate identity and commercial details (legal business name, registration/license number, tax ID where applicable, address, and owner contact) under Dashboard Verification (KYC).',
      'Menu Plus reserves the right to pause or restrict accounts submitting fraudulent credentials or unlawful content. Supervisor management, Order Cancellation PIN control, and POS secret key regeneration are strictly reserved for the verified Restaurant Owner.',
    ],
  },
  {
    id: 'pos-merchant-responsibility',
    titleAr: '3. مسؤولية التاجر، الأسعار، الضرائب، وقفل الطلبات المكتملة',
    titleEn: '3. Merchant Responsibilities, Taxes, Invoices & POS Sync',
    bodyAr: [
      'يتحمل مالك المطعم كامل المسؤولية القانونية والتجارية والمحاسبية عن دقة الأسعار، العملة، نسب الضرائب (مثل VAT)، مكونات الأطباق ومسببات الحساسية، وصحة الفواتير الصادرة للعملاء أو المزامنة مع نظام الكاشير.',
      'حوكمة الطلبات ومنع التلاعب: عند انتقال حالة أي طلب إلى «مكتمل» أو «ملغى»، يُقفل الطلب نهائياً على الخادم والمنصة ولا يُسمح بتغيير حالته أو التلاعب به من لوحة التحكم أو عبر الـ POS.',
      'تُعد المنصة أداة ربط تقنية للـ POS (API / Webhook / الجسر المحلي / ملفات CSV و JSON)، ولا تتحمل مسؤولية أعطال الأجهزة المحلية أو انقطاع شبكة المطعم أو الأخطاء البرمجية في نظام الـ POS الخارجي التابع للتاجر.',
    ],
    bodyEn: [
      'Merchants bear sole responsibility for menu accuracy, item pricing, currencies, tax/VAT calculations, allergen notices, order fulfillment, and statutory compliance of generated receipts and synced POS invoices.',
      'Order Immutability Governance: Once an order reaches "Completed" or "Cancelled", it is permanently locked on the server and cannot be modified or reversed via dashboard or inbound POS APIs.',
      'POS Connectivity Disclaimer: Menu Plus provides standard APIs, signed webhooks, a local bridge helper, and CSV/JSON import/export, and is not liable for merchant LAN outages, Windows hardware failures, or bugs inside third-party POS software.',
    ],
  },
  {
    id: 'billing',
    titleAr: '4. الفترة التجريبية المجانية، الاشتراكات، PayPal، وسياسة الإلغاء والاسترجاع',
    titleEn: '4. Free Trial, PayPal Subscriptions, Renewals & Refunds',
    bodyAr: [
      'يُمنح كل حساب مطعم جديد فترة تجريبية مجانية لمدة 7 أيام (حتى 15 صنفاً و 5 أقسام تبقى محفوظة بدون حذف)، وبمجرد الدفع الإلكتروني تتفعل الباقة المختارة تلقائياً: الأساسية ($9.99/شهر أو $99.99/سنة: 30 صنفاً و 7 أقسام)، الاحترافية ($14.99/شهر أو $149.99/سنة: 75 صنفاً و 9 أقسام)، وباقة الأعمال ($19.99/شهر أو $199.99/سنة: أقسام وأصناف وطاولات بلا حدود) لمدة 30 يوماً (شهري) أو 365 يوماً (سنوي).',
      'تتم المدفوعات بأمان عبر PayPal (حساب PayPal أو Visa/Mastercard) مع التحقق الخادمي والـ Webhook الفوري دون تخزين أرقام البطاقات على خوادمنا، ويمكن تطبيق أكواد الخصم المعتمدة قبل الدفع فقط.',
      'الإلغاء والاسترجاع: يتمتع التاجر بفترة تجربة مجانية 7 أيام لتقييم كافة الوظائف الأساسية قبل الاشتراك؛ ولا تُجدد الباقة تلقائياً إلا بموافقة المستخدم/تجديده، وفي حال وجود خطأ تقني مثبت أو تكرار خصم يتم فحص طلبات الاسترجاع خلال 7 أيام من تاريخ العملية عبر الدعم الرسمي.',
    ],
    bodyEn: [
      'Each new merchant receives a 7-day free trial (up to 15 dishes & 5 categories preserved permanently). Upon verified PayPal payment, the selected tier activates immediately: Starter ($9.99/mo or $99.99/yr: 30 dishes, 7 categories), Pro ($14.99/mo or $149.99/yr: 75 dishes, 9 categories), or Enterprise ($19.99/mo or $199.99/yr: unlimited dishes, categories & tables) for 30 days (monthly) or 365 days (annual).',
      'Payments are processed securely via PayPal with server-side Capture and Webhook verification (no card numbers or CVV codes are stored on Menu Plus servers). Valid platform promo codes must be applied prior to checkout.',
      'Cancellations & Refunds: Merchants receive a full 7-day free evaluation period prior to purchasing a paid cycle. In case of duplicate charges or verified billing errors reported within 7 days via official support, refunds are reviewed and processed back to the original PayPal payment method.',
    ],
  },
  {
    id: 'liability',
    titleAr: '5. الاستخدام المقبول والتواصل القانوني الرسمي',
    titleEn: '5. Acceptable Use, Liability Limits & Official Contact',
    bodyAr: [
      'يُحظر محاولة اختراق الخوادم أو استخدام عناوين Webhook داخلية (SSRF) أو إساءة استخدام مفاتيح الـ API. تُقدّم الخدمة «كما هي» ضمن الحدود القانونية المعمول بها في دولة الإمارات العربية المتحدة.',
      `للاستفسارات القانونية أو الدعم الفني الرسمي، تواصل معنا عبر قناة واتساب (${OFFICIAL_WHATSAPP_CHANNEL}) أو حساب إنستغرام (${OFFICIAL_INSTAGRAM_URL}) — الموقع الرسمي: https://menulp.online.`,
    ],
    bodyEn: [
      'Unauthorized probing, SSRF webhook abuse, or malicious API scraping is strictly prohibited and results in immediate suspension. The service is provided "as is" to the extent permitted under UAE law.',
      `For legal notices, compliance inquiries, or technical support, contact us via our official WhatsApp Channel (${OFFICIAL_WHATSAPP_CHANNEL}), official Instagram (${OFFICIAL_INSTAGRAM_URL}), or https://menulp.online.`,
    ],
  },
];

export function renderStaticLegalHtmlPage(
  indexHtmlTemplate: string,
  pageType: 'privacy' | 'terms'
): string {
  const isPrivacy = pageType === 'privacy';
  const sections = isPrivacy ? PRIVACY_POLICY_SECTIONS : TERMS_OF_SERVICE_SECTIONS;

  const title = isPrivacy
    ? 'Privacy Policy — Menu Plus | سياسة الخصوصية'
    : 'Terms of Service — Menu Plus | الشروط والأحكام';
  const description = isPrivacy
    ? 'Official Menu Plus Privacy Policy detailing Google OAuth user data access, POS Integration Hub security, KYC verification, retention, and deletion rights at menulp.online.'
    : 'Official Menu Plus Terms of Service for digital QR menus, direct orders, POS Integration Hub, KYC verification, and PayPal subscriptions at menulp.online.';
  const canonicalUrl = isPrivacy ? 'https://menulp.online/privacy' : 'https://menulp.online/terms';

  const sectionsHtml = sections
    .map(
      (sec) => `
      <section style="background:#12100E;border:1px solid #29231B;border-radius:14px;padding:20px;margin-bottom:16px;">
        <h2 style="color:#D4AF6A;font-size:18px;font-weight:700;margin:0 0 10px 0;">${sec.titleEn}</h2>
        ${sec.bodyEn
          .map(
            (p) =>
              `<p style="color:#E6DCCB;font-size:14px;line-height:1.7;margin:0 0 10px 0;">${p}</p>`
          )
          .join('')}
        <hr style="border:0;border-top:1px solid #29231B;margin:12px 0;" />
        <div dir="rtl" lang="ar" style="text-align:right;">
          <h3 style="color:#D4AF6A;font-size:16px;font-weight:700;margin:0 0 8px 0;">${sec.titleAr}</h3>
          ${sec.bodyAr
            .map(
              (p) =>
                `<p style="color:#D6CCB9;font-size:14px;line-height:1.75;margin:0 0 8px 0;">${p}</p>`
            )
            .join('')}
        </div>
      </section>`
    )
    .join('');

  const ssrBody = `
  <div style="min-height:100vh;background:#090807;color:#F5EFE6;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px 16px;">
    <main style="max-width:860px;margin:0 auto;">
      <header style="background:#12100E;border:1px solid #2D261E;border-radius:16px;padding:24px;margin-bottom:20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:12px;">
          <a href="https://menulp.online" style="color:#D4AF6A;font-weight:800;font-size:20px;text-decoration:none;">Menu Plus</a>
          <nav style="display:flex;gap:14px;font-size:13px;">
            <a href="https://menulp.online" style="color:#E6DCCB;text-decoration:underline;">Home</a>
            <a href="https://menulp.online/privacy" style="color:#D4AF6A;text-decoration:underline;">Privacy Policy</a>
            <a href="https://menulp.online/terms" style="color:#D4AF6A;text-decoration:underline;">Terms of Service</a>
          </nav>
        </div>
        <h1 style="margin:0 0 8px 0;font-size:26px;font-weight:800;color:#F5EFE6;">${
          isPrivacy ? 'Menu Plus Privacy Policy' : 'Menu Plus Terms of Service'
        }</h1>
        <p style="margin:0;font-size:13px;color:#A89D8D;">
          Official Website: https://menulp.online &middot; Headquarters: Dubai, United Arab Emirates &middot; Official Channels:
          <a href="${OFFICIAL_WHATSAPP_CHANNEL}" style="color:#D4AF6A;">WhatsApp Channel</a> &middot;
          <a href="${OFFICIAL_INSTAGRAM_URL}" style="color:#D4AF6A;">Instagram</a> &middot;
          Effective Date: December 3, 2026
        </p>
      </header>
      ${sectionsHtml}
      <footer style="text-align:center;font-size:12px;color:#A89D8D;padding:20px 0;">
        All Rights Reserved &copy; 2026 Menu Plus (menulp.online) &middot; دبي، الإمارات العربية المتحدة &middot;
        <a href="https://menulp.online/privacy" style="color:#D4AF6A;">Privacy Policy</a> &middot;
        <a href="https://menulp.online/terms" style="color:#D4AF6A;">Terms of Service</a> &middot;
        <a href="${OFFICIAL_WHATSAPP_CHANNEL}" style="color:#D4AF6A;">WhatsApp</a> &middot;
        <a href="${OFFICIAL_INSTAGRAM_URL}" style="color:#D4AF6A;">Instagram</a>
      </footer>
    </main>
  </div>`;

  let html = indexHtmlTemplate;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
  html = html.replace(
    /<meta name="description" content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${description}" />`
  );
  html = html.replace(
    '</head>',
    `<link rel="canonical" href="${canonicalUrl}" />\n</head>`
  );
  html = html.replace('<div id="root"></div>', `<div id="root">${ssrBody}</div>`);
  return html;
}
