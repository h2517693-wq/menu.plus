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
      'توفّر منصة Menu Plus (عبر موقعها الرسمي https://menuplus.online، ومقرها الرئيسي دبي، الإمارات العربية المتحدة) نظاماً سحابياً لإدارة قوائم الطعام الرقمية (QR Menus)، واستقبال طلبات الزبائن المباشرة، وحجوزات الطاولات، وربط الطابعات الحرارية للمطاعم والمقاهي والأنشطة التجارية.',
      'توضح سياسة الخصوصية هذه أنواع البيانات التي نجمعها، بما في ذلك بيانات حسابات Google عند تسجيل الدخول، وكيفية استخدامها وحمايتها ومشاركتها وحقوقك الكاملة في الوصول إليها أو حذفها.',
    ],
    bodyEn: [
      'Menu Plus ("we", "our", or "us"), operated at https://menuplus.online (headquartered in Dubai, United Arab Emirates), provides a cloud software platform for restaurants, cafes, and hospitality businesses to publish digital QR menus, manage direct guest orders, handle table reservations, and print receipts via thermal POS printers.',
      'This Privacy Policy describes how we collect, use, store, share, and protect personal information and Google user data when you visit https://menuplus.online, create a merchant or supervisor account, or place an order through a merchant menu.',
    ],
  },
  {
    id: 'data-collected',
    titleAr: '2. البيانات التي نجمعها وبيانات Google OAuth',
    titleEn: '2. Information We Collect & Google User Data Accessed',
    bodyAr: [
      'بيانات تسجيل الدخول عبر Google (OAuth Scopes): عند اختيار «المتابعة عبر Google»، تطلب Menu Plus فقط الصلاحيات الأساسية غير الحساسة (openid و email و profile) للحصول على اسمك الكامل، وبريدك الإلكتروني المؤكد، وصورة الملف الشخصي، ومعرّف الحساب الفريد. لا تطلب المنصة ولا تصل مطلقاً إلى رسائل Gmail أو ملفات Google Drive أو جهات الاتصال أو التقويم أو الصور.',
      'بيانات الحساب والنشاط التجاري: عند التسجيل بالبريد الإلكتروني أو إكمال الحساب، نجمع الاسم الكامل، البريد الإلكتروني، كلمة المرور (تُحفظ مشفرة فقط)، نوع النشاط التجاري (مطعم، كافيه، إلخ)، اسم النشاط، ورقم الهاتف مع كود الدولة.',
      'بيانات المنيو والتشغيل: أسماء الأقسام والأطباق، الأسعار، الوصف، الصور المرفوعة، إعدادات الطابعات الحرارية، وبيانات المشرفين (الاسم، البريد، الهاتف، والصلاحيات المحددة من المالك).',
      'بيانات طلبات الضيوف والتوصيل: عند إرسال عميل لطلب من القائمة الرقمية، نجمع اسم العميل، رقم الهاتف، تفاصيل الطلب، رقم الطاولة أو عنوان التوصيل وإحداثيات الخريطة (GPS) عند اختيار التوصيل فقط.',
      'البيانات التقنية والأمنية: عنوان IP وسجلات التحقق من الجلسات والدفع لمنع الاحتيال وحماية الحسابات.',
    ],
    bodyEn: [
      'Google Account Data (OAuth 2.0 Scopes): When you choose "Continue with Google", Menu Plus requests only basic identity scopes: "openid", "email", and "profile". Specifically, we access only your Google unique user ID, full display name, verified email address, and profile avatar URL to authenticate your account. Menu Plus NEVER requests, accesses, reads, or stores Gmail messages, Google Drive files, Google Contacts, Google Calendar events, Google Sheets, or any restricted/sensitive Google Workspace scopes.',
      'Merchant Account & Onboarding Data: Full name, business email address, hashed password (for email accounts), business activity category (e.g., restaurant, cafe, bakery), restaurant/store name, and phone number with country dial code.',
      'Menu & Operational Content: Menu categories, dishes, descriptions, prices, uploaded dish/logo images, table layouts, supervisor accounts created by the owner, and local thermal printer configurations.',
      'Customer Order & Delivery Information: When an end-customer places an order or table reservation on a merchant page, we collect the customer name, phone number, selected items, table number or delivery street address, building details, and map pin coordinates (latitude/longitude) strictly to fulfill that order.',
      'Security & Diagnostic Metadata: HTTP request metadata, rate-limiting counters, and payment transaction reference IDs solely for service reliability and fraud prevention.',
    ],
  },
  {
    id: 'how-we-use',
    titleAr: '3. كيفية استخدام البيانات والمعلومات المستلمة من Google',
    titleEn: '3. How We Use Collected Information (Including Google User Data)',
    bodyAr: [
      'إنشاء حسابك والمصادقة الآمنة لتسجيل الدخول إلى لوحة تحكم مطعمك على menuplus.online.',
      'ربط دعوات المشرفين المصرح لهم من قبل المالك وتشغيل إدارة القائمة، الطلبات، الحجوزات، وطباعة الفواتير.',
      'إيصال طلبات التوصيل والاستلام إلى المطعم المختار وتمكين العميل من متابعة حالة طلبه وموقع المندوب.',
      'معالجة اشتراكات الباقات المدفوعة والتحقق الخادمي من عمليات الدفع عبر PayPal.',
      'لا نستخدم بيانات مستخدمي Google نهائياً للإعلانات الموجهة، ولا لبيع البيانات، ولا لتدريب نماذج الذكاء الاصطناعي.',
    ],
    bodyEn: [
      'Authentication & Workspace Provisioning: Using your verified email and name from Google or email signup to create, identify, and secure your Menu Plus merchant or supervisor account.',
      'Core Service Delivery: Hosting your digital QR menu, routing customer dine-in/pickup/delivery orders to your dashboard, managing table reservations, and dispatching receipts to your configured printers.',
      'Order Fulfillment & Live Tracking: Sharing customer order details and delivery coordinates solely with the specific restaurant and delivery driver handling that order.',
      'Billing & Subscription Verification: Verifying PayPal subscription captures server-side and maintaining billing receipts.',
      'Strict Prohibition on Secondary Use: We NEVER use Google user data for targeted advertising, user profiling for ad brokers, or training generalized artificial intelligence or machine learning models.',
    ],
  },
  {
    id: 'limited-use',
    titleAr: '4. الامتثال لسياسة Google API Services User Data (Limited Use)',
    titleEn: '4. Google API Services User Data Policy & Limited Use Compliance',
    bodyAr: [
      'يلتزم استخدام ونقل منصة Menu Plus لأي معلومات يتم تلقيها من Google APIs بشكل كامل بسياسة بيانات مستخدمي خدمات Google API (Google API Services User Data Policy)، بما في ذلك متطلبات الاستخدام المحدود (Limited Use requirements).',
      'لا ننقل بيانات مستخدمي Google إلى أي طرف ثالث إلا عندما يكون ذلك ضرورياً لتوفير ميزة يطلبها المستخدم (مثل المصادقة السحابية عبر Firebase)، أو للامتثال للقوانين السارية، أو لحماية أمن المنصة، ولا نبيع هذه البيانات مطلقاً.',
    ],
    bodyEn: [
      'Menu Plus’s use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.',
      'We do not transfer or disclose Google user data to third parties except as strictly necessary to provide and secure the authentication feature requested by the user, comply with applicable law, or protect against security abuse. Human reading of Google user data is strictly prohibited except with your explicit consent for support debugging or for security/legal compliance.',
    ],
  },
  {
    id: 'sharing-processors',
    titleAr: '5. مشاركة البيانات ومزودو الخدمة المعتمدون',
    titleEn: '5. Data Sharing & Third-Party Service Processors',
    bodyAr: [
      'لا تبيع منصة Menu Plus أو تؤجّر البيانات الشخصية لأصحاب المطاعم أو عملائهم تحت أي ظرف.',
      'تتم معالجة البيانات فقط عبر مزودي بنية تحتية موثوقين بالقدر اللازم لتشغيل الخدمة: Google Firebase Authentication (للمصادقة)، PayPal (لمعالجة مدفوعات الاشتراكات دون أي حفظ لأرقام البطاقات البنكية أو CVV على خوادمنا)، وخدمات الخرائط (Google Maps API أو OpenStreetMap لتحديد موقع التوصيل).',
      'كل حساب مطعم معزول تقنياً عن بقية الحسابات؛ فلا يمكن لأي مطعم آخر الاطلاع على بيانات عملائك أو طلباتك أو مبيعاتك.',
    ],
    bodyEn: [
      'Menu Plus does NOT sell, rent, or trade your personal information or customer records to marketers, data brokers, or third parties.',
      'We share data only with essential infrastructure processors strictly required to deliver the platform: (a) Google Identity / Firebase Authentication for secure sign-in; (b) PayPal for subscription billing (Menu Plus never receives, reads, or stores credit/debit card numbers or CVV codes); and (c) Mapping providers (OpenStreetMap / Google Maps API) strictly to resolve delivery addresses and GPS pins.',
      'Tenant Isolation: Every merchant workspace is strictly isolated; other restaurants on Menu Plus cannot view your menu analytics, customer records, or order history.',
    ],
  },
  {
    id: 'security-retention',
    titleAr: '6. أمن البيانات ومدة الاحتفاظ بها',
    titleEn: '6. Data Storage, Security Measures & Retention',
    bodyAr: [
      'يتم تشفير كافة الاتصالات بين متصفحك وخوادمنا عبر بروتوكول HTTPS/TLS.',
      'تُحفظ كلمات المرور بتجزئة أحادية الاتجاه عبر خوارزمية scrypt مع ملح تشفيري فريد (Salt)، وتُوثّق جلسات الدخول بتوقيع رقمي HMAC-SHA256.',
      'نحتفظ ببيانات حسابك ومطعمك طوال فترة نشاط الحساب لتشغيل الخدمة، وتُحذف كافة البيانات الشخصية وسجلات المطعم نهائياً خلال 7 أيام عمل عند تقديم طلب حذف موثق.',
    ],
    bodyEn: [
      'Encryption & Access Controls: All network traffic is encrypted in transit via HTTPS/TLS. Passwords are protected using salted scrypt cryptographic hashing, and authenticated sessions rely on server-signed HMAC-SHA256 tokens with strict owner/supervisor role checks.',
      'Retention Period: We retain your account and merchant workspace data only for as long as your account remains active or as necessary to fulfill legal/accounting obligations. Upon verified account deletion request, personal profile data and merchant records are permanently erased from active storage within 7 business days.',
    ],
  },
  {
    id: 'rights-deletion',
    titleAr: '7. حقوقك وإلغاء صلاحية Google وطلب حذف البيانات',
    titleEn: '7. Your Privacy Rights, Revoking Google Access & Data Deletion',
    bodyAr: [
      'يحق لك في أي وقت طلب الاطلاع على بياناتك، تصحيحها، الحصول على نسخة منها، أو حذف حسابك ومطعمك بالكامل.',
      'يمكنك إلغاء صلاحية دخول Menu Plus إلى حسابك في Google في أي وقت عبر صفحة أذونات حساب Google: https://myaccount.google.com/permissions.',
      `لطلب حذف جميع بياناتك نهائياً أو للدعم الرسمي، تواصل معنا عبر قنواتنا الرسمية المعتمدة: قناة واتساب (${OFFICIAL_WHATSAPP_CHANNEL}) أو حساب إنستغرام الرسمي (${OFFICIAL_INSTAGRAM_URL})، وسيتم تنفيذ الحذف وتأكيده خلال مدة أقصاها 7 أيام عمل.`,
    ],
    bodyEn: [
      'Access, Correction & Deletion Rights: You have the right to access, export, update, or permanently delete your personal data and restaurant workspace at any time.',
      'Revoking Google OAuth Access: You can revoke Menu Plus’s access to your Google account at any time by visiting your Google Account Permissions page at https://myaccount.google.com/permissions.',
      `Submitting a Deletion Request: To permanently delete your account, Google profile link, and all associated restaurant records, contact us through our official WhatsApp Channel (${OFFICIAL_WHATSAPP_CHANNEL}) or official Instagram (${OFFICIAL_INSTAGRAM_URL}) with your registered account email. All verified requests are completed within 7 business days.`,
    ],
  },
  {
    id: 'cookies-children',
    titleAr: '8. ملفات الارتباط، خصوصية الأطفال، والتواصل',
    titleEn: '8. Browser Storage, Children’s Privacy & Contact Details',
    bodyAr: [
      'التخزين المحلي (Local Storage): نستخدم تخزين المتصفح لوظائف تشغيلية بحتة مثل حفظ لغة الواجهة (العربية/الإنجليزية) وأرقام طلبات الضيف لتتبع التوصيل، دون أي ملفات تتبع إعلانية.',
      'خصوصية الأطفال: منصة Menu Plus مخصصة لأصحاب الأنشطة التجارية والبالغين ولا تستهدف الأطفال دون سن 16 عاماً.',
      `التواصل الرسمي للخصوصية والدعم: عبر قناة واتساب الرسمية (${OFFICIAL_WHATSAPP_CHANNEL}) أو إنستغرام (${OFFICIAL_INSTAGRAM_URL}) — الموقع الرسمي: https://menuplus.online.`,
    ],
    bodyEn: [
      'Cookies & Local Storage: Menu Plus uses minimal local browser storage solely for essential functionality (remembering your Arabic/English language preference and letting guests track their recent order status). We do not run third-party advertising trackers.',
      'Children’s Privacy: Menu Plus is a business-to-business hospitality service not directed to individuals under 16 years of age, and we do not knowingly collect data from children.',
      `Updates & Official Contact: We may update this Privacy Policy periodically and reflect the latest revision date above. For privacy inquiries or support, reach us exclusively via our official WhatsApp Channel (${OFFICIAL_WHATSAPP_CHANNEL}), official Instagram (${OFFICIAL_INSTAGRAM_URL}), or https://menuplus.online.`,
    ],
  },
];

export const TERMS_OF_SERVICE_SECTIONS: LegalSectionItem[] = [
  {
    id: 'acceptance',
    titleAr: '1. القبول ووصف الخدمة',
    titleEn: '1. Acceptance & Description of Service',
    bodyAr: [
      'باستخدامك لمنصة Menu Plus على النطاق https://menuplus.online فإنك توافق على الالتزام بهذه الشروط والأحكام. توفّر المنصة أدوات إنشاء وإدارة القوائم الرقمية (QR)، استقبال الطلبات المباشرة، حجوزات الطاولات، وإدارة الطابعات الحرارية وفريق العمل.',
    ],
    bodyEn: [
      'By accessing or using Menu Plus at https://menuplus.online, you agree to be bound by these Terms of Service. Menu Plus provides cloud digital QR menu hosting, direct order management (dine-in, pickup, delivery), table reservations, thermal POS printer integration, and role-based team supervision.',
    ],
  },
  {
    id: 'accounts',
    titleAr: '2. الحسابات والمشرفون وحوكمة الطلبات',
    titleEn: '2. Merchant Accounts, Supervisors & Order Governance',
    bodyAr: [
      'يلتزم صاحب الحساب بتقديم بيانات دقيقة (الاسم، البريد الإلكتروني، نوع النشاط، ورقم الهاتف) والحفاظ على سرية بيانات الدخول.',
      'صلاحية دعوة أو إزالة المشرفين (حتى 3 مشرفين مع المالك) وتحديد أو تغيير كود إلغاء الطلبات محصورة بمالك المطعم الأصلي فقط.',
      'يتحمل التاجر كامل المسؤولية القانونية والتجارية والضريبية عن محتوى قائمته ودقة الأسعار ومسببات الحساسية وتنفيذ طلبات عملائه.',
    ],
    bodyEn: [
      'Account holders must provide accurate registration details and safeguard their credentials. Adding or removing up to 3 supervisors and modifying the restaurant Order Cancellation PIN are strictly reserved for the primary Restaurant Owner.',
      'Merchants are solely responsible for menu accuracy, pricing, taxes, allergen disclosures, food safety, and fulfilling customer orders placed through their digital menu.',
    ],
  },
  {
    id: 'billing',
    titleAr: '3. التجربة المجانية والاشتراكات والدفع عبر PayPal',
    titleEn: '3. Free Trial, Subscription Plans & PayPal Billing',
    bodyAr: [
      'يُمنح كل حساب مطعم جديد فترة تجريبية مجانية لمدة 7 أيام (تشمل حتى 15 صنفاً)، وبعدها تسري حدود الباقة المختارة: الأساسية ($9.99/شهر)، الاحترافية ($14.99/شهر)، والأعمال ($19.99/شهر)، مع خطط سنوية مخفضة.',
      'تتم جميع المدفوعات إلكترونياً عبر بوابة PayPal (حساب PayPal أو البطاقات البنكية) دون تخزين بيانات البطاقات على خوادم Menu Plus، ويُفعّل الاشتراك فور التحقق الخادمي من الدفع.',
    ],
    bodyEn: [
      'Each new merchant receives a 7-day free trial (up to 15 menu items). Paid plans — Starter ($9.99/mo), Pro ($14.99/mo), and Enterprise ($19.99/mo), plus discounted annual billing — unlock tier quotas and remove Menu Plus branding from the customer menu footer.',
      'All payments are processed securely through PayPal (PayPal accounts or Visa/Mastercard). Menu Plus never stores payment card numbers and activates subscriptions automatically after server-side PayPal capture verification.',
    ],
  },
  {
    id: 'liability',
    titleAr: '4. الاستخدام المقبول وحدود المسؤولية والتواصل',
    titleEn: '4. Acceptable Use, Disclaimers & Contact',
    bodyAr: [
      'يُحظر استخدام المنصة لأي محتوى غير قانوني أو محاولة فحص أو اختراق الخوادم أو تعطيل الخدمة. تُقدّم الخدمة «كما هي» ولا تتحمل المنصة مسؤولية انقطاع الإنترنت المحلي أو أعطال الطابعات المادية داخل المطعم.',
      `للاستفسارات القانونية أو الدعم الفني الرسمي، تواصل معنا عبر قناة واتساب (${OFFICIAL_WHATSAPP_CHANNEL}) أو حساب إنستغرام (${OFFICIAL_INSTAGRAM_URL}) — الموقع الرسمي: https://menuplus.online.`,
    ],
    bodyEn: [
      'You agree not to misuse the platform, upload unlawful material, or attempt unauthorized security probing. The service is provided "as is" and "as available"; Menu Plus is not liable for local restaurant internet outages or physical POS hardware failures.',
      `For legal notices or technical support, reach us via our official WhatsApp Channel (${OFFICIAL_WHATSAPP_CHANNEL}), official Instagram (${OFFICIAL_INSTAGRAM_URL}), or https://menuplus.online.`,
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
    ? 'Official Menu Plus Privacy Policy detailing Google OAuth user data access (openid, email, profile), Limited Use compliance, data protection, retention, and deletion rights at menuplus.online.'
    : 'Official Menu Plus Terms of Service for digital QR menus, direct orders, table reservations, thermal printing, and PayPal subscriptions at menuplus.online.';
  const canonicalUrl = isPrivacy ? 'https://menuplus.online/privacy' : 'https://menuplus.online/terms';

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
          <a href="https://menuplus.online" style="color:#D4AF6A;font-weight:800;font-size:20px;text-decoration:none;">Menu Plus</a>
          <nav style="display:flex;gap:14px;font-size:13px;">
            <a href="https://menuplus.online" style="color:#E6DCCB;text-decoration:underline;">Home</a>
            <a href="https://menuplus.online/privacy" style="color:#D4AF6A;text-decoration:underline;">Privacy Policy</a>
            <a href="https://menuplus.online/terms" style="color:#D4AF6A;text-decoration:underline;">Terms of Service</a>
          </nav>
        </div>
        <h1 style="margin:0 0 8px 0;font-size:26px;font-weight:800;color:#F5EFE6;">${
          isPrivacy ? 'Menu Plus Privacy Policy' : 'Menu Plus Terms of Service'
        }</h1>
        <p style="margin:0;font-size:13px;color:#A89D8D;">
          Official Website: https://menuplus.online &middot; Headquarters: Dubai, UAE &middot; Official Channels:
          <a href="${OFFICIAL_WHATSAPP_CHANNEL}" style="color:#D4AF6A;">WhatsApp Channel</a> &middot;
          <a href="${OFFICIAL_INSTAGRAM_URL}" style="color:#D4AF6A;">Instagram</a> &middot;
          Effective Date: November 30, 2026
        </p>
      </header>
      ${sectionsHtml}
      <footer style="text-align:center;font-size:12px;color:#A89D8D;padding:20px 0;">
        &copy; 2026 Menu Plus (menuplus.online) &middot;
        <a href="https://menuplus.online/privacy" style="color:#D4AF6A;">Privacy Policy</a> &middot;
        <a href="https://menuplus.online/terms" style="color:#D4AF6A;">Terms of Service</a> &middot;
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
