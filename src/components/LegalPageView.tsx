import { ArrowLeft, ArrowRight, ExternalLink, FileCheck2, Globe, Instagram, Lock, MessageCircle, ShieldCheck } from 'lucide-react';
import {
  OFFICIAL_INSTAGRAM_URL,
  OFFICIAL_WHATSAPP_CHANNEL,
  PRIVACY_POLICY_SECTIONS,
  TERMS_OF_SERVICE_SECTIONS,
} from '../lib/legalContent';
import type { Language } from '../types';

interface LegalPageViewProps {
  page: 'terms' | 'privacy';
  lang: Language;
  whatsappChannelUrl?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  onToggleLang: () => void;
  onNavigate: (target: 'landing' | 'terms' | 'privacy') => void;
}

export function LegalPageView({
  page,
  lang,
  whatsappChannelUrl = OFFICIAL_WHATSAPP_CHANNEL,
  instagramUrl = OFFICIAL_INSTAGRAM_URL,
  facebookUrl = '',
  tiktokUrl = '',
  onToggleLang,
  onNavigate,
}: LegalPageViewProps) {
  const isAr = lang === 'ar';
  const isPrivacy = page === 'privacy';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const sections = isPrivacy ? PRIVACY_POLICY_SECTIONS : TERMS_OF_SERVICE_SECTIONS;

  return (
    <div className="min-h-screen bg-[#090807] text-[#F5EFE6] overflow-x-hidden flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-[#29231B] bg-[#090807]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('landing');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#12100E] border border-[#29231B] hover:border-[#D4AF6A] text-xs font-semibold text-[#E6DCCB] transition-colors shrink-0"
            >
              <BackIcon className="w-3.5 h-3.5 text-[#D4AF6A]" />
              <span>{isAr ? 'الرئيسية' : 'Home'}</span>
            </a>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('landing');
              }}
              className="hidden sm:inline-block text-lg font-bold tracking-tight text-[#D4AF6A] font-display-serif shrink-0"
            >
              Menu Plus
            </a>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('privacy');
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                isPrivacy
                  ? 'bg-[#D4AF6A] text-[#090807]'
                  : 'bg-[#12100E] border border-[#29231B] text-[#A89D8D] hover:text-[#F5EFE6]'
              }`}
            >
              {isAr ? 'الخصوصية' : 'Privacy'}
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('terms');
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                !isPrivacy
                  ? 'bg-[#D4AF6A] text-[#090807]'
                  : 'bg-[#12100E] border border-[#29231B] text-[#A89D8D] hover:text-[#F5EFE6]'
              }`}
            >
              {isAr ? 'الشروط' : 'Terms'}
            </a>
            <button
              type="button"
              onClick={onToggleLang}
              className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-[#12100E] border border-[#29231B] hover:border-[#D4AF6A] text-xs font-semibold text-[#D4AF6A] inline-flex items-center gap-1"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isAr ? 'EN' : 'AR'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Legal Document (Full Bilingual AR + EN always present for users & Google verification) */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        <div className="p-6 sm:p-8 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 text-[#D4AF6A] text-xs font-bold">
            {isPrivacy ? <Lock className="w-3.5 h-3.5" /> : <FileCheck2 className="w-3.5 h-3.5" />}
            <span>
              {isPrivacy
                ? 'Privacy Policy & Data Protection · سياسة الخصوصية وحماية البيانات'
                : 'Terms of Service · الشروط والأحكام'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F5EFE6]">
            {isPrivacy
              ? isAr
                ? 'سياسة الخصوصية لمنصة Menu Plus (Privacy Policy)'
                : 'Menu Plus Privacy Policy'
              : isAr
              ? 'الشروط والأحكام لمنصة Menu Plus (Terms of Service)'
              : 'Menu Plus Terms of Service'}
          </h1>

          <p className="text-xs sm:text-sm text-[#A89D8D] leading-relaxed">
            {isAr
              ? 'النطاق الرسمي: https://menulp.online · المقر الرئيسي: دبي، الإمارات العربية المتحدة · آخر تحديث: 3 ديسمبر 2026'
              : 'Official Domain: https://menulp.online · Headquarters: Dubai, United Arab Emirates · Effective Date: December 3, 2026'}
          </p>
        </div>

        <div className="space-y-5 text-sm leading-relaxed text-[#E6DCCB]">
          {sections.map((sec) => (
            <section
              key={sec.id}
              className="p-5 sm:p-6 rounded-2xl bg-[#12100E] border border-[#29231B] space-y-4"
            >
              {isAr ? (
                <>
                  <div className="space-y-2">
                    <h2 className="text-base sm:text-lg font-bold text-[#D4AF6A]">{sec.titleAr}</h2>
                    <ul className="space-y-2 list-disc list-inside text-[#D6CCB9]">
                      {sec.bodyAr.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>

                  <div dir="ltr" className="pt-3 border-t border-[#29231B] space-y-2 text-left">
                    <h3 className="text-sm sm:text-base font-bold text-[#E6DCCB]">{sec.titleEn}</h3>
                    <ul className="space-y-1.5 list-disc list-inside text-xs sm:text-sm text-[#B8AE9E]">
                      {sec.bodyEn.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <h2 className="text-base sm:text-lg font-bold text-[#D4AF6A]">{sec.titleEn}</h2>
                    <ul className="space-y-2 list-disc list-inside text-[#D6CCB9]">
                      {sec.bodyEn.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>

                  <div dir="rtl" className="pt-3 border-t border-[#29231B] space-y-2 text-right">
                    <h3 className="text-sm sm:text-base font-bold text-[#E6DCCB]">{sec.titleAr}</h3>
                    <ul className="space-y-1.5 list-disc list-inside text-xs sm:text-sm text-[#B8AE9E]">
                      {sec.bodyAr.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </section>
          ))}

          <section className="p-6 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/40 space-y-3">
            <div className="flex items-center gap-2 text-base font-bold text-[#D4AF6A]">
              {isPrivacy ? <MessageCircle className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
              <span>
                {isAr
                  ? 'قنوات التواصل الرسمية والدعم · Official Support Channels'
                  : 'Official Support & Data Deletion Channels'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#D6CCB9]">
              {isAr
                ? 'التواصل الرسمي والدعم وحذف البيانات يتم حصراً عبر قناة واتساب الرسمية وحساب إنستغرام الرسمي للمنصة:'
                : 'Official support and data deletion requests are handled exclusively via our official WhatsApp Channel and Instagram:'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={whatsappChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{isAr ? 'قناة واتساب الرسمية' : 'Official WhatsApp Channel'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              {instagramUrl?.trim() && (
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#F5EFE6] text-xs font-bold transition-colors"
                >
                  <Instagram className="w-4 h-4 text-[#D4AF6A]" />
                  <span>{isAr ? 'حساب إنستغرام الرسمي' : 'Official Instagram'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {facebookUrl?.trim() && (
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#F5EFE6] text-xs font-bold transition-colors"
                >
                  <span>Facebook</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {tiktokUrl?.trim() && (
                <a
                  href={tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#F5EFE6] text-xs font-bold transition-colors"
                >
                  <span>TikTok</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <a
                href="https://menulp.online"
                className="font-mono-tabular text-xs text-[#A89D8D] hover:text-[#D4AF6A] underline px-2"
                dir="ltr"
              >
                https://menulp.online
              </a>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#29231B] bg-[#090807] py-5 px-4 text-center text-xs text-[#A89D8D]">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-4">
          <span className="font-display-serif text-sm font-bold text-[#D4AF6A]">Menu Plus</span>
          <span>
            {isAr
              ? `جميع الحقوق محفوظة © ${new Date().getFullYear()} menulp.online · دبي، الإمارات العربية المتحدة`
              : `All Rights Reserved © ${new Date().getFullYear()} menulp.online · Dubai, United Arab Emirates`}
          </span>
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('privacy');
            }}
            className="hover:text-[#D4AF6A] underline"
          >
            {isAr ? 'سياسة الخصوصية · Privacy Policy' : 'Privacy Policy'}
          </a>
          <a
            href="/terms"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('terms');
            }}
            className="hover:text-[#D4AF6A] underline"
          >
            {isAr ? 'الشروط والأحكام · Terms of Service' : 'Terms of Service'}
          </a>
        </div>
      </footer>
    </div>
  );
}
