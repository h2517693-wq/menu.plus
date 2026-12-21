import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, Lock, Printer } from 'lucide-react';
import type { Language, Restaurant } from '../types';
import { getBusinessLocale } from '../lib/businessLabels';

interface QrStudioPanelProps {
  restaurant: Restaurant;
  lang: Language;
  isExpired?: boolean;
  onOpenBilling?: () => void;
  onOpenPublicMenu: (slug: string) => void;
}

export function QrStudioPanel({
  restaurant,
  lang,
  isExpired = false,
  onOpenBilling,
  onOpenPublicMenu,
}: QrStudioPanelProps) {
  const [tableNumber, setTableNumber] = useState('01');
  const [cardTheme, setCardTheme] = useState<'obsidian' | 'ivory'>('obsidian');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const menuUrl = `${window.location.origin}/${encodeURIComponent(restaurant.slug)}${
    tableNumber.trim() ? `?table=${encodeURIComponent(tableNumber.trim())}` : ''
  }`;

  useEffect(() => {
    let cancelled = false;
    const fg = cardTheme === 'obsidian' ? '#D4AF6A' : '#0B4F3C';
    const bg = cardTheme === 'obsidian' ? '#12100E' : '#FFFFFF';

    QRCode.toDataURL(
      menuUrl,
      {
        width: 480,
        margin: 2,
        color: { dark: fg, light: bg },
        errorCorrectionLevel: 'H',
      },
      (err, url) => {
        if (!err && !cancelled) {
          setQrDataUrl(url);
        }
      }
    );

    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, menuUrl, {
        width: 240,
        margin: 2,
        color: { dark: fg, light: bg },
        errorCorrectionLevel: 'H',
      });
    }

    return () => {
      cancelled = true;
    };
  }, [menuUrl, cardTheme]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(menuUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${restaurant.slug}-qr-table-${tableNumber || 'main'}.png`;
    link.click();
  };

  const isAr = lang === 'ar';
  const biz = getBusinessLocale(restaurant.businessType);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-6 space-y-5 bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 no-print">
        <div>
          <h2 className="text-xl font-bold text-[#F5EFE6]">
            {isAr ? `استوديو كود QR ورابط ${biz.menuNounAr}` : `QR & Direct ${biz.menuNounEn} Link Studio`}
          </h2>
          <p className="mt-1 text-xs text-[#A89D8D]">
            {isAr
              ? `صمّم باركود ${biz.menuNounAr} الرقمي الخاص بـ${biz.entitySingularAr} وشاركه أو اطبعه بدقة عالية.`
              : `Generate high-contrast scannable QR codes tailored for your ${biz.entitySingularEn.toLowerCase()}.`}
          </p>
        </div>

        {isExpired && (
          <div className="p-4 rounded-xl bg-amber-950/50 border border-amber-500/40 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'اشتراكك منتهي — تصدير وطباعة بطاقات الـ QR متوقف مؤقتاً لحين التجديد'
                  : 'Subscription expired — QR export & printing are paused until renewal'}
              </span>
            </div>
            <p className="text-[11px] text-amber-100/80 leading-relaxed">
              {isAr
                ? `تصاميمك ورابط ${biz.entitySingularAr} محفوظة كما هي ولن تُحذف، وسيعود الاستوديو والصفحة الكاملة للعمل تلقائياً فور تجديد اشتراكك.`
                : `Your ${biz.entitySingularEn.toLowerCase()} link and QR setup remain preserved. Renew to unlock PNG downloads, card printing, and your full page.`}
            </p>
            {onOpenBilling && (
              <button
                type="button"
                onClick={onOpenBilling}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
              >
                <span>{isAr ? 'تجديد الاشتراك الآن' : 'Renew Subscription'}</span>
              </button>
            )}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
              {isAr ? 'رقم الطاولة (اختياري)' : 'Table Number (Optional)'}
            </label>
            <input
              type="text"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value.slice(0, 12))}
              placeholder={isAr ? 'مثال: 05 أو VIP' : 'e.g. 05 or VIP'}
              className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-4 py-2.5 text-sm text-[#F5EFE6] font-mono-tabular focus:outline-none focus:border-[#D4AF6A]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
              {isAr ? 'تصميم بطاقة الطباعة' : 'Print Card Style'}
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCardTheme('ivory')}
                className={`py-2.5 px-4 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                  cardTheme === 'ivory'
                    ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                    : 'bg-[#191612] border-[#2D261E] text-[#A89D8D] hover:text-[#F5EFE6]'
                }`}
              >
                {isAr ? 'أبيض وزمردي للطباعة' : 'Classic Print'}
              </button>
              <button
                type="button"
                onClick={() => setCardTheme('obsidian')}
                className={`py-2.5 px-4 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                  cardTheme === 'obsidian'
                    ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                    : 'bg-[#191612] border-[#2D261E] text-[#A89D8D] hover:text-[#F5EFE6]'
                }`}
              >
                {isAr ? 'أسود ملكي وذهبي' : 'Obsidian & Gold'}
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
              {isAr ? `الرابط المباشر لـ${biz.menuNounAr}` : `Direct ${biz.menuNounEn} Link`}
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={menuUrl}
                dir="ltr"
                className="flex-1 bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#E6DCCB] font-mono-tabular"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#2D261E] bg-[#191612] text-xs font-semibold text-[#F5EFE6] hover:border-[#D4AF6A] transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-4 h-4 text-[#D4AF6A]" /> : <Copy className="w-4 h-4 text-[#D4AF6A]" />}
                <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={isExpired}
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            <span>{isAr ? 'تحميل الباركود PNG' : 'Download PNG'}</span>
          </button>
          <button
            type="button"
            disabled={isExpired}
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#2D261E] bg-[#191612] text-[#F5EFE6] text-xs font-semibold hover:border-[#D4AF6A] transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Printer className="w-4 h-4 text-[#D4AF6A]" />
            <span>{isAr ? 'طباعة البطاقة' : biz.showBookingsTab ? 'Print Table Card' : 'Print QR Card'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenPublicMenu(restaurant.slug)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[#D4AF6A] text-xs font-bold hover:underline whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4" />
            <span>{isAr ? `فتح ${biz.menuNounAr} العام` : `Open Live ${biz.menuNounEn}`}</span>
          </button>
        </div>
      </div>

      <div className="lg:col-span-6 flex justify-center">
        <div
          className={`w-full max-w-sm rounded-2xl p-8 text-center border shadow-sm transition-colors ${
            cardTheme === 'obsidian'
              ? 'bg-[#12100E] border-[#D4AF6A]/45 text-[#F5EFE6]'
              : 'bg-white border-[#E6E8EC] text-[#111827]'
          }`}
        >
          <div className="flex flex-col items-center">
            <img
              src={restaurant.logoUrl || '/assets/aistudio/1795612252867_04bc7e00.jpg'}
              alt={restaurant.name}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl object-cover border border-[#D4AF6A]/40 mb-3"
            />
            <h3 className="text-xl font-bold">{isAr ? restaurant.name : restaurant.nameEn}</h3>
            <p
              className={`text-xs mt-1 ${
                cardTheme === 'obsidian' ? 'text-[#A89D8D]' : 'text-[#6B7280]'
              }`}
            >
              {isAr ? 'امسح الرمز لعرض قائمة الطعام' : 'Scan to explore our digital menu'}
            </p>
          </div>

          <div className="my-5 flex justify-center">
            <div
              className={`p-3 rounded-xl border ${
                cardTheme === 'obsidian' ? 'border-[#D4AF6A]/30 bg-[#12100E]' : 'border-[#E6E8EC] bg-white'
              }`}
            >
              <canvas ref={canvasRef} className="block rounded-lg" />
            </div>
          </div>

          <div
            className={`mb-4 rounded-xl px-3 py-2.5 border text-center space-y-1 ${
              cardTheme === 'obsidian'
                ? 'bg-[#191612] border-[#D4AF6A]/25'
                : 'bg-[#F8FAFC] border-[#E6E8EC]'
            }`}
          >
            <div
              className={`text-[10px] font-semibold ${
                cardTheme === 'obsidian' ? 'text-[#A89D8D]' : 'text-[#6B7280]'
              }`}
            >
              {isAr ? `الرابط المباشر لصفحة ${biz.entitySingularAr}:` : `Direct Live ${biz.entitySingularEn} URL:`}
            </div>
            <div
              dir="ltr"
              className={`text-[11px] font-mono-tabular break-all select-all leading-relaxed ${
                cardTheme === 'obsidian' ? 'text-[#D4AF6A]' : 'text-[#0B4F3C] font-semibold'
              }`}
            >
              {menuUrl}
            </div>
          </div>

          <div
            className={`pt-4 border-t text-xs flex items-center justify-between font-mono-tabular ${
              cardTheme === 'obsidian'
                ? 'border-[#29231B] text-[#D4AF6A]'
                : 'border-[#E6E8EC] text-[#0B4F3C] font-semibold'
            }`}
          >
            <span>{tableNumber ? `${isAr ? 'طاولة' : 'TABLE'} ${tableNumber}` : 'MENU PLUS'}</span>
            <span>Menu Plus</span>
          </div>

          <div className="mt-4 flex items-center justify-center gap-2 no-print">
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                cardTheme === 'obsidian'
                  ? 'border-[#D4AF6A]/40 text-[#D4AF6A] hover:bg-[#D4AF6A]/10'
                  : 'border-[#E6E8EC] text-[#0B4F3C] hover:bg-[#EEF5F2]'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isAr ? 'تم نسخ الرابط' : 'Link Copied') : isAr ? 'نسخ الرابط' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPublicMenu(restaurant.slug)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                cardTheme === 'obsidian'
                  ? 'bg-[#D4AF6A] text-[#12100E] hover:bg-[#E2C285]'
                  : 'bg-[#0B4F3C] text-white hover:bg-[#083D2E]'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isAr ? 'معاينة' : 'Open'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
