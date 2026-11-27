import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Bot, Loader2, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { askMinePlusAssistant } from '../lib/api';
import type { Language } from '../types';

export type AssistantTargetTab =
  | 'overview'
  | 'orders'
  | 'menu'
  | 'qr'
  | 'tables'
  | 'settings'
  | 'billing';

export type AssistantTargetSettingsSec =
  | 'basics'
  | 'appearance'
  | 'about'
  | 'hours'
  | 'order_settings'
  | 'printers';

interface AssistantMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  isError?: boolean;
  actionLabel?: string;
  actionTab?: AssistantTargetTab;
  actionSettingsSec?: AssistantTargetSettingsSec;
}

interface MinePlusAssistantProps {
  lang: Language;
  surface?: 'landing' | 'dashboard';
  restaurantName?: string;
  onNavigate?: (tab: AssistantTargetTab, settingsSec?: AssistantTargetSettingsSec) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

function getTabLabel(
  tab: AssistantTargetTab,
  sec: AssistantTargetSettingsSec | undefined,
  isAr: boolean
): string {
  if (tab === 'settings') {
    if (sec === 'appearance') return isAr ? 'افتح الألوان والمظهر' : 'Open Appearance';
    if (sec === 'basics') return isAr ? 'افتح الأساسيات والعملة' : 'Open Basics';
    if (sec === 'about') return isAr ? 'افتح النبذة والموقع' : 'Open About & Map';
    if (sec === 'hours') return isAr ? 'افتح أوقات العمل' : 'Open Working Hours';
    if (sec === 'order_settings') return isAr ? 'افتح إعدادات الطلبات' : 'Open Order Settings';
    if (sec === 'printers') return isAr ? 'افتح إعدادات الطابعة' : 'Open Printers';
    return isAr ? 'افتح الإعدادات' : 'Open Settings';
  }
  switch (tab) {
    case 'menu':
      return isAr ? 'افتح العناصر والأقسام' : 'Open Dishes & Categories';
    case 'orders':
      return isAr ? 'افتح الطلبات والفواتير' : 'Open Orders & Receipts';
    case 'qr':
      return isAr ? 'افتح كود QR والرابط' : 'Open QR Studio';
    case 'tables':
      return isAr ? 'افتح الطاولات والحجوزات' : 'Open Tables';
    case 'billing':
      return isAr ? 'افتح الباقات والاشتراك' : 'Open Subscription Plans';
    case 'overview':
    default:
      return isAr ? 'افتح النظرة العامة' : 'Open Overview';
  }
}

export function openMinePlusAssistantDrawer(): void {
  window.dispatchEvent(new CustomEvent('menuplus-open-assistant'));
}

export function MinePlusAssistant({
  lang,
  surface = 'dashboard',
  restaurantName,
  onNavigate,
  onOpenAuth,
}: MinePlusAssistantProps) {
  const isAr = lang === 'ar';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const welcomeText = isAr
    ? `أهلاً بك في المساعد الذكي لمنصة Menu Plus${restaurantName ? ` (${restaurantName})` : ''}! اسألني عن أي شيء يخص منيو مطعمك: إضافة الأطباق، الصور المتحركة، السعرات، الألوان، الطاولات، استقبال الطلبات في لوحة التحكم، الفواتير، أو الباقات.`
    : `Welcome to the Menu Plus Smart Assistant${restaurantName ? ` (${restaurantName})` : ''}! Ask me anything about setting up your restaurant menu, dishes, colors, tables, dashboard orders, receipts, or plans.`;

  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: welcomeText,
    },
  ]);

  // Listen for global open requests (from header / help center buttons)
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener('menuplus-open-assistant', onOpen);
    return () => window.removeEventListener('menuplus-open-assistant', onOpen);
  }, []);

  // Keep welcome message updated if language toggles and user hasn't started chatting yet
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [{ id: 'welcome', role: 'assistant', text: welcomeText }];
      }
      return prev;
    });
  }, [welcomeText]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  const quickChips = useMemo(() => {
    if (surface === 'landing') {
      return isAr
        ? [
            'كيف أسجّل مطعمي مجاناً؟',
            'كيف تصلني طلبات الزبائن؟',
            'ما هي أسعار الباقات والمزايا؟',
            'هل يدعم باركود QR والطاولات؟',
          ]
        : [
            'How do I register my restaurant?',
            'How do customer orders arrive?',
            'What are the plans & pricing?',
            'Tell me about QR codes & tables',
          ];
    }
    return isAr
      ? [
          'كيف أضيف صنف وسعرات وصور متعددة؟',
          'كيف أغيّر ألوان المنيو والغلاف؟',
          'كيف تصل الطلبات للوحة التحكم؟',
          'كيف أربط الطابعة الحرارية؟',
          'كيف أحدد موقع المطعم ورقم المندوب؟',
          'تفاصيل الباقات وإزالة عبارة المنصة',
        ]
      : [
          'How to add dishes & calories?',
          'Customize menu colors & cover',
          'How do dashboard orders work?',
          'Connect 80mm thermal printer',
          'Set restaurant map & courier',
          'Subscription plans & billing',
        ];
  }, [isAr, surface]);

  const handleAsk = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || loading) return;

    const userMsg: AssistantMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: q,
    };

    const historySnapshot = messages
      .filter((m) => m.id !== 'welcome' && !m.isError)
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await askMinePlusAssistant({
        message: q,
        history: historySnapshot,
        lang,
        context: {
          surface,
          restaurantName,
        },
      });

      const tab = res.suggestedTab !== 'none' ? (res.suggestedTab as AssistantTargetTab) : undefined;
      const sec =
        res.suggestedSettingsSection !== 'none'
          ? (res.suggestedSettingsSection as AssistantTargetSettingsSec)
          : undefined;

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          actionTab: tab,
          actionSettingsSec: sec,
          actionLabel: tab ? getTabLabel(tab, sec, isAr) : undefined,
        },
      ]);
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر الاتصال بالمساعد الذكي، يرجى المحاولة مجدداً.'
          : 'Unable to reach Smart Assistant. Please try again.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: errMsg,
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="no-print">
      {/* Floating Prominent Launcher */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#12100E] text-[#F5EFE6] shadow-2xl border-2 border-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] transition-all text-xs font-extrabold whitespace-nowrap group"
        >
          <Sparkles className="w-4 h-4 text-[#D4AF6A] group-hover:text-[#090807] shrink-0" />
          <span>{isAr ? 'المساعد الذكي · Menu Plus' : 'Menu Plus AI Guide'}</span>
        </button>
      )}

      {/* Assistant Drawer/Card */}
      {open && (
        <div className="fixed bottom-5 right-5 z-50 w-[370px] max-w-[calc(100vw-2rem)] bg-[#12100E] border border-[#D4AF6A]/60 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
          <div className="bg-[#191612] text-[#F5EFE6] border-b border-[#2D261E] px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-[#D4AF6A]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#F5EFE6] truncate">
                  {isAr ? 'مساعد Menu Plus الذكي' : 'Menu Plus Smart Assistant'}
                </div>
                <div className="text-[10px] text-[#A89D8D] flex items-center gap-1 truncate">
                  <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>
                    {isAr
                      ? 'مجاني · إرشاد فوري لمنيو مطعمك'
                      : 'Free · Instant Restaurant Menu Guide'}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="p-1.5 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#2D261E]/60"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="p-3.5 space-y-3 overflow-y-auto flex-1 bg-[#090807] min-h-[260px]"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#D4AF6A] text-[#090807] font-semibold rounded-be-sm'
                      : m.isError
                      ? 'bg-red-950/60 border border-red-500/40 text-red-200 rounded-bs-sm'
                      : 'bg-[#12100E] border border-[#2D261E] text-[#E6DCCB] rounded-bs-sm'
                  }`}
                >
                  {m.text}
                </div>
                {m.role === 'assistant' && m.actionTab && onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(m.actionTab!, m.actionSettingsSec);
                      setOpen(false);
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 text-[#D4AF6A] text-[11px] font-bold hover:bg-[#D4AF6A] hover:text-[#090807] transition-colors"
                  >
                    <span>{m.actionLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bs-sm bg-[#12100E] border border-[#2D261E] px-3.5 py-2.5 text-xs text-[#D4AF6A]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{isAr ? 'جاري إعداد الرد...' : 'Thinking...'}</span>
                </div>
              </div>
            )}

            {surface === 'landing' && onOpenAuth && messages.length >= 2 && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenAuth('register');
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] text-[11px] font-bold transition-colors"
                >
                  {isAr ? 'سجّل مطعمك مجاناً الآن (7 أيام تجربة)' : 'Register Your Restaurant Free (7-Day Trial)'}
                </button>
              </div>
            )}
          </div>

          {/* Quick Topic Chips */}
          <div className="px-3 py-2 bg-[#12100E] border-t border-[#2D261E] flex items-center gap-1.5 overflow-x-auto">
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={loading}
                onClick={() => handleAsk(chip)}
                className="px-2.5 py-1 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A]/60 text-[#E6DCCB] hover:text-[#D4AF6A] text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(input);
            }}
            className="p-2.5 bg-[#12100E] border-t border-[#2D261E] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              disabled={loading}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isAr ? 'اسأل أي سؤال حول مطعمك والمنيو...' : 'Ask anything about your restaurant menu...'
              }
              className="flex-1 bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2 rounded-xl bg-[#D4AF6A] text-[#090807] hover:bg-[#E2C285] shrink-0 disabled:opacity-50"
              aria-label="Send"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
