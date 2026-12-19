import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Cable,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Monitor,
  PlayCircle,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Upload,
  Webhook,
  X,
} from 'lucide-react';
import {
  downloadPosBridgeScript,
  downloadPosExport,
  fetchPosOverview,
  importPosData,
  pushPosMenu,
  regeneratePosKeys,
  retryPosSyncLog,
  testPosWebhook,
  updatePosConfig,
  type PosOverviewResponse,
} from '../lib/api';
import type {
  Language,
  PosConnectionMode,
  PosSyncLog,
  PosSyncToggles,
  Restaurant,
} from '../types';

interface PosIntegrationTabProps {
  token: string;
  restaurant: Restaurant;
  lang: Language;
  isOwner: boolean;
  isExpired?: boolean;
  onOpenBilling: () => void;
  onOpenKitchenDepartments?: () => void;
  onRefresh?: () => Promise<void>;
}

const DEFAULT_TOGGLES: PosSyncToggles = {
  syncMenu: true,
  syncNewOrders: true,
  syncOrderStatusAndCancel: true,
  syncInvoicesAndPayments: true,
};

export function PosIntegrationTab({
  token,
  restaurant,
  lang,
  isOwner,
  isExpired = false,
  onOpenBilling,
  onOpenKitchenDepartments,
  onRefresh,
}: PosIntegrationTabProps) {
  const isAr = lang === 'ar';

  const [overview, setOverview] = useState<PosOverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [notice, setNotice] = useState<string>('');

  const [posEnabled, setPosEnabled] = useState<boolean>(false);
  const [mode, setMode] = useState<PosConnectionMode>('webhook_api');
  const [webhookUrl, setWebhookUrl] = useState<string>('');
  const [syncToggles, setSyncToggles] = useState<PosSyncToggles>(DEFAULT_TOGGLES);

  const [showSecret, setShowSecret] = useState<boolean>(false);
  const [confirmRegen, setConfirmRegen] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string>('');

  const [testingPing, setTestingPing] = useState<boolean>(false);
  const [pushingMenu, setPushingMenu] = useState<boolean>(false);
  const [retryingLogId, setRetryingLogId] = useState<string | null>(null);
  const [logFilter, setLogFilter] = useState<'all' | 'failed' | 'pending' | 'success'>('all');

  const [showVideoModal, setShowVideoModal] = useState<boolean>(false);
  const [videoTime, setVideoTime] = useState<number>(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);

  const [importType, setImportType] = useState<'menu' | 'orders'>('menu');
  const [importText, setImportText] = useState<string>('');
  const [importing, setImporting] = useState<boolean>(false);
  const [downloadingKey, setDownloadingKey] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const posTutorialChapters = [
    {
      start: 0,
      end: 35,
      title: '01 · Intro & Architecture',
      enSub: 'Connect any restaurant POS (Cloud, Windows LAN, or Legacy CSV/JSON) to Menu Plus with full multi-tenant isolation.',
    },
    {
      start: 35,
      end: 75,
      title: '02 · API Key, Secret & Webhook',
      enSub: 'Enable POS Sync in your dashboard, copy your restaurant API Key & Secret, and paste your POS Webhook URL for instant HMAC-signed updates.',
    },
    {
      start: 75,
      end: 118,
      title: '03 · Windows Local Bridge (.bat)',
      enSub: 'Download MenuPlus-POS-Bridge.bat for your cashier PC. Incoming orders save to %USERPROFILE%\\Downloads\\MenuPlus-POS-Inbox and print directly to LAN IP:9100 printers.',
    },
    {
      start: 118,
      end: 152,
      title: '04 · Two-Way Sync & Logs',
      enSub: 'Drop local POS orders/edits/cancellations into MenuPlus-POS-Outbox. Both directions appear live in the dashboard and sync logs with automatic retry.',
    },
    {
      start: 152,
      end: 999,
      title: '05 · CSV/JSON & Static IP Tip',
      enSub: 'For legacy POS systems, use CSV/JSON import & export. Tip: Reserve Static IPs (DHCP Reservation) on your router for every thermal printer.',
    },
  ];
  const activeTutorialChapter =
    posTutorialChapters.find((c) => videoTime >= c.start && videoTime < c.end) ||
    posTutorialChapters[0];

  const loadPos = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPosOverview(token, restaurant.id);
      setOverview(data);
      setPosEnabled(Boolean(data.posConfig.posEnabled));
      setMode(data.posConfig.mode || 'webhook_api');
      setWebhookUrl(data.posConfig.webhookUrl || '');
      setSyncToggles({
        ...DEFAULT_TOGGLES,
        ...(data.posConfig.syncToggles || {}),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر تحميل إعدادات ربط أنظمة POS.'
          : 'Failed to load POS integration hub.'
      );
    } finally {
      setLoading(false);
    }
  }, [token, restaurant.id, isAr]);

  useEffect(() => {
    void loadPos();
  }, [
    loadPos,
    restaurant.subscriptionStatus,
    restaurant.planId,
    restaurant.subscriptionExpiresAt,
    isExpired,
  ]);

  const copyValue = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(key);
      setTimeout(() => setCopiedField(''), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveConfig = async (override?: {
    posEnabled?: boolean;
    mode?: PosConnectionMode;
    syncToggles?: PosSyncToggles;
  }) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const nextEnabled = override?.posEnabled ?? posEnabled;
      const nextMode = override?.mode ?? mode;
      const nextToggles = override?.syncToggles ?? syncToggles;
      const res = await updatePosConfig(token, {
        restaurantId: restaurant.id,
        posEnabled: nextEnabled,
        mode: nextMode,
        webhookUrl: webhookUrl.trim(),
        syncToggles: nextToggles,
      });
      setOverview((prev) => (prev ? { ...prev, posConfig: res.posConfig } : prev));
      setPosEnabled(Boolean(res.posConfig.posEnabled));
      setMode(res.posConfig.mode);
      setWebhookUrl(res.posConfig.webhookUrl || '');
      setSyncToggles(res.posConfig.syncToggles || DEFAULT_TOGGLES);
      setNotice(
        isAr
          ? 'تم حفظ إعدادات ربط نظام نقاط البيع (POS) بنجاح.'
          : 'POS integration configuration saved.'
      );
      if (onRefresh) await onRefresh().catch(() => undefined);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر حفظ إعدادات الـ POS.'
          : 'Failed to save POS settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateKeys = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await regeneratePosKeys(token, restaurant.id);
      setOverview((prev) => (prev ? { ...prev, posConfig: res.posConfig } : prev));
      setConfirmRegen(false);
      setShowSecret(true);
      setNotice(
        isAr
          ? 'تم توليد API Key و Secret Key جديدين وإبطال المفاتيح القديمة.'
          : 'Generated new API & Secret keys; previous keys revoked.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate keys.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestWebhook = async () => {
    setTestingPing(true);
    setError('');
    setNotice('');
    try {
      const res = await testPosWebhook(token, restaurant.id, webhookUrl.trim());
      await loadPos();
      if (res.ok) {
        setNotice(
          isAr
            ? 'تم إرسال إشعار الاختبار (ping) واستجاب نظام الـ POS بنجاح!'
            : 'Test ping delivered and acknowledged by your POS!'
        );
      } else {
        setError(
          res.log.errorMessage ||
            (isAr
              ? 'فشل اختبار Webhook — تحقق من الرابط في سجل المزامنة بالأسفل.'
              : 'Webhook test failed — inspect sync logs below.')
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send test webhook.');
    } finally {
      setTestingPing(false);
    }
  };

  const handlePushMenu = async () => {
    setPushingMenu(true);
    setError('');
    setNotice('');
    try {
      const res = await pushPosMenu(token, restaurant.id);
      await loadPos();
      setNotice(
        isAr
          ? `تم تجهيز ومزامنة ${res.count} صنفاً مع نظام الـ POS بنجاح.`
          : `Synced ${res.count} menu items with POS.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Menu push failed.');
    } finally {
      setPushingMenu(false);
    }
  };

  const handleRetryLog = async (logItem: PosSyncLog) => {
    setRetryingLogId(logItem.id);
    setError('');
    setNotice('');
    try {
      const res = await retryPosSyncLog(token, logItem.id);
      await loadPos();
      if (res.ok) {
        setNotice(
          isAr ? 'تمت إعادة الإرسال بنجاح لنظام الـ POS.' : 'Log event re-delivered successfully.'
        );
      } else {
        setError(
          res.log.errorMessage ||
            (isAr ? 'لا تزال إعادة الإرسال تفشل من جهة الخادم المستقبِل.' : 'Retry delivery failed.')
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retry failed.');
    } finally {
      setRetryingLogId(null);
    }
  };

  const handleDownloadExport = async (
    type: 'menu' | 'orders' | 'invoices' | 'cancellations',
    format: 'csv' | 'json'
  ) => {
    const key = `${type}-${format}`;
    setDownloadingKey(key);
    setError('');
    try {
      await downloadPosExport(token, restaurant.id, type, format);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export download failed.');
    } finally {
      setDownloadingKey('');
    }
  };

  const handleDownloadBridge = async () => {
    setDownloadingKey('bridge');
    setError('');
    try {
      await downloadPosBridgeScript(token, restaurant.id);
      setNotice(
        isAr
          ? 'تم تنزيل أداة الجسر المحلي (MenuPlus-POS-Bridge.bat) الخاصة بمطعمك.'
          : 'Downloaded MenuPlus-POS-Bridge.bat for your cashier PC.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bridge download failed.');
    } finally {
      setDownloadingKey('');
    }
  };

  const handleImportSubmit = async () => {
    const raw = importText.trim();
    if (!raw) {
      setError(
        isAr
          ? 'يرجى لصق محتوى CSV/JSON أو اختيار ملف للاستيراد أولاً.'
          : 'Please paste CSV/JSON text or select a file to import.'
      );
      return;
    }
    setImporting(true);
    setError('');
    setNotice('');
    try {
      let payload: {
        restaurantId: string;
        type: 'menu' | 'orders';
        csvText?: string;
        items?: Array<Record<string, unknown>>;
      } = { restaurantId: restaurant.id, type: importType };

      if (raw.startsWith('[') || raw.startsWith('{')) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          payload.items = parsed as Array<Record<string, unknown>>;
        } else if (parsed && Array.isArray(parsed.items)) {
          payload.items = parsed.items as Array<Record<string, unknown>>;
        } else if (parsed && Array.isArray(parsed.orders)) {
          payload.items = parsed.orders as Array<Record<string, unknown>>;
        } else {
          payload.csvText = raw;
        }
      } else {
        payload.csvText = raw;
      }

      const res = await importPosData(token, payload);
      setImportText('');
      if (onRefresh) await onRefresh().catch(() => undefined);
      await loadPos();
      setNotice(
        isAr
          ? `تم استيراد وتحديث ${res.updatedCount} سجل بنجاح${
              res.skippedLocked > 0
                ? ` (وتخطي ${res.skippedLocked} طلب مقفل مكتمل/ملغى)`
                : ''
            }.`
          : `Imported & updated ${res.updatedCount} records${
              res.skippedLocked > 0 ? ` (${res.skippedLocked} locked orders skipped)` : ''
            }.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const filteredLogs = useMemo(() => {
    const list = overview?.logs || [];
    if (logFilter === 'all') return list;
    return list.filter((l) => l.status === logFilter);
  }, [overview?.logs, logFilter]);

  const liveExpired = Boolean(
    isExpired ||
      restaurant.subscriptionStatus === 'expired' ||
      (restaurant.ownerId !== 'system_showcase' &&
        restaurant.subscriptionExpiresAt &&
        Date.now() > new Date(restaurant.subscriptionExpiresAt).getTime())
  );

  const rawCaps = overview?.capabilities || {
    canUsePosHub: false,
    canUseWebhookApi: false,
    canUseLocalBridge: false,
    canUseFileSync: false,
  };
  const capabilities = liveExpired
    ? {
        canUsePosHub: false,
        canUseWebhookApi: false,
        canUseLocalBridge: false,
        canUseFileSync: false,
      }
    : rawCaps;

  const fullOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin.replace(/\/+$/, '')
      : 'https://menulp.online';

  const normalizeEndpointUrl = (rawUrl: string | undefined, fallbackPath: string): string => {
    const candidate = (rawUrl || '').trim();
    if (!candidate) return `${fullOrigin}${fallbackPath}`;
    // Guard against any accidentally duplicated scheme+host prefix
    const deduped = candidate.replace(/^(https?:\/\/[^/]+)\1+/i, '$1');
    if (/^https?:\/\//i.test(deduped)) {
      return deduped;
    }
    return `${fullOrigin}${deduped.startsWith('/') ? deduped : `/${deduped}`}`;
  };

  const inboundFullUrl = normalizeEndpointUrl(
    overview?.inboundWebhookUrl,
    `/api/pos/inbound/${restaurant.id}`
  );
  const baseRestFullUrl = normalizeEndpointUrl(overview?.baseApiUrl, '/api/pos/v1');

  if (loading && !overview) {
    return (
      <div className="p-10 rounded-2xl bg-[#12100E] border border-[#29231B] flex flex-col items-center justify-center gap-3">
        <RefreshCw className="w-6 h-6 text-[#D4AF6A] animate-spin" />
        <p className="text-xs text-[#A89D8D]">
          {isAr ? 'جاري تحميل مركز ربط أنظمة POS...' : 'Loading POS Integration Hub...'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Hero Banner + Video Trigger */}
      <section className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-[#16130E] via-[#12100E] to-[#1A150D] border border-[#D4AF6A]/45 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 text-[#D4AF6A] text-xs font-bold">
              <Cable className="w-3.5 h-3.5" />
              <span>{isAr ? 'مركز ربط أنظمة POS المفتوح' : 'Universal Open POS Hub'}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                !capabilities.canUsePosHub
                  ? 'bg-amber-950/70 border border-amber-500/40 text-amber-200'
                  : posEnabled
                  ? 'bg-emerald-950/70 border border-emerald-500/40 text-emerald-300'
                  : 'bg-[#191612] border border-[#2D261E] text-[#A89D8D]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  !capabilities.canUsePosHub
                    ? 'bg-amber-400'
                    : posEnabled
                    ? 'bg-emerald-400'
                    : 'bg-[#7A7064]'
                }`}
              />
              <span>
                {!capabilities.canUsePosHub
                  ? liveExpired
                    ? isAr
                      ? 'متوقف مؤقتاً — الاشتراك منتهي'
                      : 'Paused — Subscription Expired'
                    : isAr
                    ? 'مقفل — للاحترافية والأعمال'
                    : 'Locked — Pro & Enterprise'
                  : posEnabled
                  ? isAr
                    ? 'الربط مفعّل'
                    : 'POS Active'
                  : isAr
                  ? 'الربط معطّل'
                  : 'POS Disabled'}
              </span>
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#F5EFE6]">
            {isAr
              ? 'اربط مطعمك بأي نظام كاشير في العالم (حديث، متوسط، أو قديم)'
              : 'Connect Any POS System Worldwide (Cloud, Windows LAN, or Offline)'}
          </h2>
          <p className="text-xs sm:text-sm text-[#A89D8D] leading-relaxed">
            {isAr
              ? 'مزامنة فورية للمنيو والأسعار والتوفر، إرسال الطلبات والفواتير لحظياً، تحديث حالات الطلب والإلغاء المتبادل، دعم أداة الجسر المحلي على Windows، وتصدير/استيراد CSV و JSON.'
              : 'Real-time menu & stock sync, instant signed order & invoice webhooks, bidirectional cancellation sync, Windows Bridge agent, and structured CSV/JSON exchange.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowVideoModal(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF6A] hover:bg-[#E2C285] text-[#090807] text-xs sm:text-sm font-extrabold shadow-lg transition-colors"
          >
            <PlayCircle className="w-5 h-5" />
            <span>{isAr ? 'انقر للمشاهدة — فيديو شرح الربط' : 'Click to Watch — POS Guide'}</span>
          </button>

          {onOpenKitchenDepartments && capabilities.canUsePosHub && (
            <button
              type="button"
              onClick={onOpenKitchenDepartments}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 hover:border-[#D4AF6A] text-[#D4AF6A] text-xs sm:text-sm font-bold transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>{isAr ? 'أقسام المطبخ وطابعاتها' : 'Kitchen Departments'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={saving || !capabilities.canUsePosHub}
            onClick={() => {
              if (!capabilities.canUsePosHub) {
                onOpenBilling();
                return;
              }
              const next = !posEnabled;
              setPosEnabled(next);
              void handleSaveConfig({ posEnabled: next });
            }}
            className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold transition-colors disabled:opacity-50 ${
              !capabilities.canUsePosHub
                ? 'bg-amber-950/50 border-amber-500/45 text-amber-200'
                : posEnabled
                ? 'bg-emerald-600/20 border-emerald-500/60 text-emerald-200 hover:bg-emerald-600/30'
                : 'bg-[#191612] border-[#2D261E] text-[#F5EFE6] hover:border-[#D4AF6A]'
            }`}
          >
            {!capabilities.canUsePosHub ? (
              <Lock className="w-4 h-4 text-amber-300" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            <span>
              {!capabilities.canUsePosHub
                ? isAr
                  ? 'مقفل — للاحترافية والأعمال'
                  : 'Locked — Pro & Enterprise'
                : posEnabled
                ? isAr
                  ? 'تعطيل الربط'
                  : 'Disable POS'
                : isAr
                ? 'تفعيل الربط الآن'
                : 'Enable POS Now'}
            </span>
          </button>
        </div>
      </section>

      {!capabilities.canUsePosHub && (
        <section className="p-6 sm:p-7 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/45 space-y-4 shadow-xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-md bg-amber-950/70 text-amber-200 border border-amber-500/40">
            <Lock className="w-3.5 h-3.5" />
            <span>
              {liveExpired
                ? isAr
                  ? 'الاشتراك منتهي — جميع إعدادات ومفاتيح POS محفوظة وموقوفة مؤقتاً لحين التجديد'
                  : 'Subscription Expired — Your POS Pairing & Keys Are Saved and Paused Until Renewal'
                : isAr
                ? 'مقفل — متاح في الباقة الاحترافية ($14.99) وباقة الأعمال ($19.99) فقط'
                : 'Locked — Exclusive to Pro ($14.99) & Enterprise ($19.99)'}
            </span>
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold text-[#F5EFE6]">
            {liveExpired
              ? isAr
                ? 'جدّد اشتراكك لاستئناف ربط نظام الكاشير (POS) فوراً دون إعادة إعداد'
                : 'Renew Your Subscription to Resume Your Existing POS Connection Instantly'
              : isAr
              ? 'اشترك في الباقة الاحترافية أو باقة الأعمال لفتح ربط أنظمة الكاشير (POS)'
              : 'Subscribe to Pro or Enterprise to Unlock Universal POS Integration'}
          </h3>
          <p className="text-xs sm:text-sm text-[#A89D8D] leading-relaxed max-w-3xl">
            {liveExpired
              ? isAr
                ? 'لم يتم حذف أي شيء من إعدادات نظام الـ POS أو مفاتيح الـ API أو الجسر المحلي أو الطابعات المرتبطة. تم قفل الخدمة مؤقتاً فقط لانتهاء الاشتراك، وبمجرد التجديد إلى الباقة الاحترافية أو الأعمال سيعود كل شيء للعمل تلقائياً كما كان تماماً.'
                : 'Nothing was deleted — your API keys, webhook URL, sync toggles, and local bridge setup remain safely preserved. Simply renew to Pro or Enterprise and everything resumes automatically without re-linking.'
              : isAr
              ? 'ميزة ربط أنظمة الكاشير العالمية (Cloud API / Webhook، أداة الجسر المحلي ثنائية الاتجاه على Windows، واستيراد وتصدير CSV / JSON) غير متاحة في التجربة المجانية أو الباقة الأساسية. قم بالترقية إلى الباقة الاحترافية (الثانية) أو باقة الأعمال (الثالثة) لتوليد مفاتيح الربط وتشغيل المزامنة الفورية فوراً.'
              : 'Universal POS Integration (Cloud API/Webhook, 2-Way Windows Bridge, and structured CSV/JSON sync) is locked on Free Trial and Starter. Upgrade to Pro (2nd tier) or Enterprise (3rd tier) to unlock API keys and instant two-way cashier sync.'}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenBilling}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF6A] hover:bg-[#E2C285] text-[#090807] text-xs sm:text-sm font-extrabold shadow-lg"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {liveExpired
                  ? isAr
                    ? 'تجديد الاشتراك الآن ($14.99 أو $19.99)'
                    : 'Renew Subscription Now'
                  : isAr
                  ? 'الترقية للاحترافية ($14.99) أو الأعمال ($19.99)'
                  : 'Upgrade to Pro ($14.99) or Enterprise ($19.99)'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowVideoModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 hover:border-[#D4AF6A] text-[#F5EFE6] text-xs font-bold"
            >
              <PlayCircle className="w-4 h-4 text-[#D4AF6A]" />
              <span>{isAr ? 'انقر للمشاهدة — شرح ربط POS قبل الاشتراك' : 'Click to Watch — POS Guide'}</span>
            </button>
          </div>
        </section>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-700/50 text-xs text-red-200 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="p-1 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-600/50 text-xs text-emerald-200 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{notice}</span>
          </span>
          <button type="button" onClick={() => setNotice('')} className="p-1 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {capabilities.canUsePosHub && (
      <>
      {/* Live Two-Way Sync Architecture Overview */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-[#12100E] border border-emerald-500/30 space-y-2">
          <div className="text-xs font-bold text-emerald-300">
            {isAr ? 'الاتجاه الأول: من منيو Menu Plus ← إلى نظام POS (Outbound / Inbox)' : 'Outbound: Menu Plus -> POS System'}
          </div>
          <p className="text-xs text-[#E6DCCB] leading-relaxed">
            {isAr
              ? 'أي طلب جديد من العملاء أو تحديث حالة (قبول، تحضير، جاهز، توصيل، مكتمل) أو إلغاء يُرسل تلقائياً بكامل أصنافه وملاحظاته ومبالغه عبر Webhook الموقّع أو يُوضع فوراً في مجلد MenuPlus-POS-Inbox عبر الجسر المحلي.'
              : 'Every digital menu order, status change, courier update, invoice, or cancellation dispatches full items, notes & totals via signed Webhook or Windows MenuPlus-POS-Inbox.'}
          </p>
        </div>
        <div className="p-4 sm:p-5 rounded-2xl bg-[#12100E] border border-sky-500/30 space-y-2">
          <div className="text-xs font-bold text-sky-300">
            {isAr ? 'الاتجاه الثاني: من نظام POS ← إلى لوحة تحكم Menu Plus (Inbound / Outbox)' : 'Inbound: POS System -> Menu Plus Dashboard'}
          </div>
          <p className="text-xs text-[#E6DCCB] leading-relaxed">
            {isAr
              ? 'أي طلب يُنشأ من الكاشير أو يتم تعديل أصنافه ومبالغه وملاحظاته (order.update) أو حالته أو إلغاؤه يُرسل عبر نقطة Inbound / REST PATCH أو مجلد MenuPlus-POS-Outbox ليظهر فوراً في لوحة المطعم مع تسجيله في المراقبة.'
              : 'Orders created in POS, item/total/note edits (order.update), status changes, and cancellations pushed to Inbound/REST or MenuPlus-POS-Outbox appear immediately in your dashboard.'}
          </p>
        </div>
      </section>

      {/* Connection Modes (3 Tiers: Modern Cloud API, Mid-Tier Windows Bridge, Legacy File Sync) */}
      <section className="p-5 rounded-2xl bg-[#12100E] border border-[#29231B] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-[#F5EFE6]">
            {isAr ? '1. اختر طريقة ربط نظام نقاط البيع (POS)' : '1. Choose Your POS Connection Mode'}
          </h3>
          {!capabilities.canUseWebhookApi && (
            <button
              type="button"
              onClick={onOpenBilling}
              className="text-xs font-bold text-[#D4AF6A] hover:underline flex items-center gap-1"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? 'ترقية للباقة الاحترافية لفتح Webhook الفوري'
                  : 'Upgrade to Pro for Live Webhooks'}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {(
            [
              {
                id: 'webhook_api' as const,
                icon: Webhook,
                locked: !capabilities.canUseWebhookApi,
                titleAr: 'ربط سحابي مباشر (API / Webhook)',
                titleEn: 'Direct Cloud API / Webhook',
                descAr:
                  'للأنظمة الحديثة والسحابية (Foodics / Square / Toast / Odoo / REST): إرسال واستقبال فوري للطلبات والمنيو والفواتير.',
                descEn:
                  'Best for modern cloud POS systems: instant HMAC-signed webhooks & live REST endpoints.',
              },
              {
                id: 'local_bridge' as const,
                icon: Monitor,
                locked: false,
                titleAr: 'ربط محلي وسيط (Windows Bridge)',
                titleEn: 'Local Windows Bridge Agent',
                descAr:
                  'للأنظمة المتوسطة والمحلية على جهاز الكاشير (Windows): أداة خفيفة تسحب الطلبات وتؤكدها دون فتح بورتات.',
                descEn:
                  'Best for Windows / LAN cashier software: polls orders securely over HTTPS without port forwarding.',
              },
              {
                id: 'file_sync' as const,
                icon: FileSpreadsheet,
                locked: false,
                titleAr: 'تبادل ملفات قياسي (CSV / JSON)',
                titleEn: 'Standard File Sync (CSV / JSON)',
                descAr:
                  'للأنظمة القديمة أو غير المتصلة: استيراد الأصناف والأسعار وتصدير الطلبات والفواتير والملغيات بنقرة واحدة.',
                descEn:
                  'Works with any legacy or offline POS: structured CSV & JSON export and batch import.',
              },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const selected = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  if (opt.locked) {
                    onOpenBilling();
                    return;
                  }
                  setMode(opt.id);
                }}
                className={`p-4 rounded-xl border text-start transition-all space-y-2 relative ${
                  selected
                    ? 'bg-[#19150E] border-[#D4AF6A] shadow-lg'
                    : 'bg-[#090807] border-[#29231B] hover:border-[#D4AF6A]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-9 h-9 rounded-lg bg-[#D4AF6A]/15 border border-[#D4AF6A]/35 text-[#D4AF6A] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  {opt.locked ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950/70 border border-amber-500/40 text-amber-200 text-[10px] font-bold">
                      <Lock className="w-3 h-3" />
                      <span>{isAr ? 'باقة احترافية+' : 'Pro+'}</span>
                    </span>
                  ) : selected ? (
                    <span className="px-2 py-0.5 rounded bg-[#D4AF6A] text-[#090807] text-[10px] font-extrabold">
                      {isAr ? 'مختار' : 'Selected'}
                    </span>
                  ) : null}
                </div>
                <div className="text-sm font-bold text-[#F5EFE6]">
                  {isAr ? opt.titleAr : opt.titleEn}
                </div>
                <p className="text-xs text-[#A89D8D] leading-relaxed">
                  {isAr ? opt.descAr : opt.descEn}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Credentials, Endpoints, Webhook URL & Sync Toggles */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 p-5 rounded-2xl bg-[#12100E] border border-[#29231B] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#D4AF6A]">
              <KeyRound className="w-4 h-4" />
              <span>{isAr ? '2. مفاتيح الربط ونقاط الاتصال الخاصة بمطعمك' : '2. Restaurant POS Keys & Endpoints'}</span>
            </div>
            {isOwner && (
              <div className="flex items-center gap-2">
                {confirmRegen ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleRegenerateKeys}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                    >
                      {isAr ? 'تأكيد إعادة التوليد' : 'Confirm Regen'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRegen(false)}
                      className="px-2 py-1 rounded-lg bg-[#191612] text-[#A89D8D] text-[11px]"
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRegen(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-semibold text-[#E6DCCB]"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#D4AF6A]" />
                    <span>{isAr ? 'إعادة توليد المفاتيح' : 'Regenerate Keys'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3 text-xs">
            {/* API Key */}
            <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B] space-y-1">
              <div className="text-[#A89D8D]">API Key (X-POS-API-Key)</div>
              <div className="flex items-center gap-2">
                <code dir="ltr" className="flex-1 font-mono-tabular text-[#F5EFE6] break-all">
                  {overview?.posConfig.apiKey || '—'}
                </code>
                <button
                  type="button"
                  onClick={() => copyValue('apiKey', overview?.posConfig.apiKey || '')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#D4AF6A] inline-flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'apiKey' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'apiKey' ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Secret Key */}
            <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B] space-y-1">
              <div className="text-[#A89D8D]">Secret Key (HMAC-SHA256 / Bridge Auth)</div>
              <div className="flex items-center gap-2">
                <code dir="ltr" className="flex-1 font-mono-tabular text-[#F5EFE6] break-all">
                  {showSecret
                    ? overview?.posConfig.secretKey || '—'
                    : overview?.posConfig.secretKey
                    ? 'mp_sk_••••••••••••••••••••••••••••'
                    : '—'}
                </code>
                <button
                  type="button"
                  onClick={() => setShowSecret((p) => !p)}
                  aria-label="Toggle secret"
                  className="p-1.5 rounded-lg bg-[#191612] border border-[#2D261E] text-[#A89D8D] hover:text-[#D4AF6A]"
                >
                  {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => copyValue('secretKey', overview?.posConfig.secretKey || '')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#D4AF6A] inline-flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'secretKey' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'secretKey' ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Inbound Webhook URL */}
            <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B] space-y-1">
              <div className="text-[#A89D8D]">
                {isAr
                  ? 'رابط الاستقبال من نظام الـ POS الخاص بك (Inbound Webhook URL)'
                  : 'Inbound Webhook URL (For external POS -> Menu Plus)'}
              </div>
              <div className="flex items-center gap-2">
                <code dir="ltr" className="flex-1 font-mono-tabular text-emerald-300 break-all">
                  {inboundFullUrl}
                </code>
                <button
                  type="button"
                  onClick={() => copyValue('inbound', inboundFullUrl)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#D4AF6A] inline-flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'inbound' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'inbound' ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Base REST API */}
            <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B] space-y-1">
              <div className="text-[#A89D8D]">
                {isAr ? 'مسار REST API القياسي (Menu / Orders / Invoices)' : 'Standard REST API Base URL'}
              </div>
              <div className="flex items-center gap-2">
                <code dir="ltr" className="flex-1 font-mono-tabular text-[#E6DCCB] break-all">
                  {baseRestFullUrl}
                </code>
                <button
                  type="button"
                  onClick={() => copyValue('baseUrl', baseRestFullUrl)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#D4AF6A] inline-flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'baseUrl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'baseUrl' ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Outbound Webhook URL */}
            <div className="pt-2 space-y-2">
              <label className="block text-xs font-bold text-[#E6DCCB]">
                {isAr
                  ? 'رابط Webhook الخارجي لدى نظام الـ POS (لإرسال الطلبات والفواتير إليه فورياً)'
                  : 'Your POS Outbound Webhook URL (Receives live orders & invoices)'}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  dir="ltr"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://pos.your-system.com/api/menuplus/webhook"
                  className="flex-1 bg-[#090807] border border-[#2D261E] rounded-xl px-3.5 py-2.5 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
                <button
                  type="button"
                  disabled={testingPing || !webhookUrl.trim()}
                  onClick={handleTestWebhook}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#231D15] text-xs font-bold disabled:opacity-50 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{testingPing ? '...' : isAr ? 'اختبار الاتصال (Ping)' : 'Test Ping'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Sync Toggles + Windows Bridge Card */}
        <section className="lg:col-span-5 space-y-5">
          <div className="p-5 rounded-2xl bg-[#12100E] border border-[#29231B] space-y-4">
            <h3 className="text-sm sm:text-base font-bold text-[#F5EFE6]">
              {isAr ? '3. نطاق المزامنة التلقائية' : '3. Granular Sync Controls'}
            </h3>
            <div className="space-y-2.5 text-xs">
              {(
                [
                  {
                    key: 'syncMenu' as const,
                    ar: 'مزامنة المنيو، الأسعار، وحالة التوفر (متوفر / نفذت الكمية)',
                    en: 'Sync Menu Items, Prices & Stock Availability',
                  },
                  {
                    key: 'syncNewOrders' as const,
                    ar: 'إرسال الطلبات الجديدة والمؤكدة فورياً للـ POS',
                    en: 'Send New & Confirmed Orders Immediately',
                  },
                  {
                    key: 'syncOrderStatusAndCancel' as const,
                    ar: 'مزامنة تحديثات الحالة والإلغاء من الطرفين (مع قفل المكتمل)',
                    en: 'Mutual Order Status & Cancellation Sync',
                  },
                  {
                    key: 'syncInvoicesAndPayments' as const,
                    ar: 'مزامنة الفواتير وأرقام الإيصال وحالة الدفع والضرائب',
                    en: 'Sync Invoice Numbers, Totals & Payment Status',
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#090807] border border-[#29231B] cursor-pointer hover:border-[#D4AF6A]/40"
                >
                  <input
                    type="checkbox"
                    checked={syncToggles[item.key]}
                    onChange={(e) =>
                      setSyncToggles((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="mt-0.5 accent-[#D4AF6A]"
                  />
                  <span className="text-[#E6DCCB] leading-relaxed">{isAr ? item.ar : item.en}</span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveConfig()}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#D4AF6A] hover:bg-[#E2C285] text-[#090807] text-xs font-extrabold disabled:opacity-60"
              >
                {saving ? '...' : isAr ? 'حفظ إعدادات POS' : 'Save POS Settings'}
              </button>
              <button
                type="button"
                disabled={pushingMenu}
                onClick={handlePushMenu}
                className="py-2.5 px-3.5 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#F5EFE6] text-xs font-bold disabled:opacity-60"
              >
                {pushingMenu ? '...' : isAr ? 'مزامنة المنيو الآن' : 'Push Menu Now'}
              </button>
            </div>
          </div>

          {/* Windows Local Bridge */}
          <div className="p-5 rounded-2xl bg-[#12100E] border border-[#29231B] space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#D4AF6A]">
              <Monitor className="w-4 h-4" />
              <span>{isAr ? 'أداة الجسر المحلي ثنائي الاتجاه (Windows / LAN)' : '2-Way Windows Local Bridge Agent'}</span>
            </div>
            <p className="text-xs text-[#A89D8D] leading-relaxed">
              {isAr
                ? 'تعمل بالاتجاهين على جهاز الكاشير (Windows): تستقبل الطلبات والتعديلات إلى MenuPlus-POS-Inbox، وترسل أي طلب جديد أو تحديث حالة من الكاشير عبر MenuPlus-POS-Outbox، وتطبع تذاكر أقسام المطبخ والكاشير تلقائياً على الطابعات المحلية وطابعات الشبكة.'
                : 'Works bidirectionally on your Windows cashier PC: saves live orders into MenuPlus-POS-Inbox, uploads local cashier orders/updates from MenuPlus-POS-Outbox, and auto-prints per-department kitchen & cashier tickets.'}
            </p>
            <button
              type="button"
              disabled={downloadingKey === 'bridge'}
              onClick={handleDownloadBridge}
              className="w-full py-2.5 px-4 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 hover:bg-[#231D15] text-[#D4AF6A] text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloadingKey === 'bridge'
                  ? '...'
                  : isAr
                  ? 'تنزيل أداة الجسر المحلي (MenuPlus-POS-Bridge.bat)'
                  : 'Download Windows Bridge (.bat)'}
              </span>
            </button>
            <ol className="text-[11px] text-[#A89D8D] space-y-1 list-decimal list-inside pt-1 border-t border-[#29231B]">
              <li>
                {isAr
                  ? 'فعّل الربط واختر وضع «ربط محلي وسيط» ثم اضغط «حفظ إعدادات POS».'
                  : 'Enable POS, choose "Local Bridge", and click "Save POS Settings".'}
              </li>
              <li>
                {isAr
                  ? 'شغّل ملف MenuPlus-POS-Bridge.bat على جهاز الكاشير (Windows 7/10/11) دون تثبيت أي برامج إضافية.'
                  : 'Double-click MenuPlus-POS-Bridge.bat on your Windows cashier PC (no extra software required).'}
              </li>
              <li>
                {isAr
                  ? 'تصل طلبات المنيو إلى MenuPlus-POS-Inbox وتُطبع تلقائياً حسب طابعات الأقسام، بينما تُرسل ملفات .json من MenuPlus-POS-Outbox مباشرة إلى لوحة التحكم.'
                  : 'Menu orders arrive in MenuPlus-POS-Inbox and auto-print per kitchen department; drop JSON events into MenuPlus-POS-Outbox to sync local POS orders & statuses back.'}
              </li>
            </ol>
          </div>
        </section>
      </div>

      {/* Export / Import CSV & JSON */}
      <section className="p-5 rounded-2xl bg-[#12100E] border border-[#29231B] space-y-4">
        <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#F5EFE6]">
          <FileSpreadsheet className="w-4 h-4 text-[#D4AF6A]" />
          <span>
            {isAr
              ? '4. استيراد وتصدير منظم (CSV / JSON) للأنظمة التقليدية أو الأوفلاين'
              : '4. Structured Export & Import (CSV / JSON)'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              { type: 'menu' as const, ar: 'قائمة الطعام والأسعار', en: 'Menu & Prices' },
              { type: 'orders' as const, ar: 'سجل الطلبات', en: 'Orders Feed' },
              { type: 'invoices' as const, ar: 'الفواتير والضرائب', en: 'Invoices & Taxes' },
              { type: 'cancellations' as const, ar: 'الطلبات الملغاة', en: 'Cancellations Log' },
            ] as const
          ).map((exp) => (
            <div key={exp.type} className="p-3.5 rounded-xl bg-[#090807] border border-[#29231B] space-y-2.5">
              <div className="text-xs font-bold text-[#E6DCCB]">{isAr ? exp.ar : exp.en}</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={downloadingKey === `${exp.type}-csv`}
                  onClick={() => handleDownloadExport(exp.type, 'csv')}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[11px] font-bold text-[#D4AF6A]"
                >
                  CSV
                </button>
                <button
                  type="button"
                  disabled={downloadingKey === `${exp.type}-json`}
                  onClick={() => handleDownloadExport(exp.type, 'json')}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[11px] font-bold text-[#E6DCCB]"
                >
                  JSON
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#D4AF6A]">
              {isAr
                ? 'استيراد تحديثات من نظام الـ POS (تحديث أسعار/توفر الأصناف أو حالات الطلبات)'
                : 'Import POS Batch Updates (Menu Availability/Prices or Order Statuses)'}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={importType}
                onChange={(e) => setImportType(e.target.value === 'orders' ? 'orders' : 'menu')}
                className="bg-[#12100E] border border-[#2D261E] rounded-lg px-2.5 py-1.5 text-xs text-[#F5EFE6]"
              >
                <option value="menu">{isAr ? 'استيراد منيو وأسعار وتوفر' : 'Menu & Availability'}</option>
                <option value="orders">{isAr ? 'استيراد حالات الطلبات' : 'Order Statuses'}</option>
              </select>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json,.txt"
                onChange={handleFileSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#E6DCCB]"
              >
                <Upload className="w-3.5 h-3.5 text-[#D4AF6A]" />
                <span>{isAr ? 'رفع ملف CSV/JSON' : 'Choose CSV/JSON File'}</span>
              </button>
            </div>
          </div>

          <textarea
            dir="ltr"
            rows={3}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={
              importType === 'menu'
                ? 'name,price,available\nClassic Burger,32,true\nTruffle Fries,18,false'
                : 'orderNumber,status,cancelReason\n1042,ready,'
            }
            className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl p-3 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
          />

          <div className="flex justify-end">
            <button
              type="button"
              disabled={importing || !importText.trim()}
              onClick={handleImportSubmit}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{importing ? '...' : isAr ? 'استيراد وتطبيق الآن' : 'Import & Apply'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Step-by-Step Developer & Merchant Integration Guide */}
      <section className="rounded-2xl bg-[#12100E] border border-[#29231B] overflow-hidden">
        <button
          type="button"
          onClick={() => setGuideOpen((p) => !p)}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-start hover:bg-[#171410] transition-colors"
        >
          <span className="flex items-center gap-2 text-sm font-bold text-[#D4AF6A]">
            <BookOpen className="w-4 h-4" />
            <span>
              {isAr
                ? 'دليل التاجر والمبرمج لربط أي نظام POS خطوة بخطوة'
                : 'Step-by-Step Merchant & Developer POS Integration Guide'}
            </span>
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[#D4AF6A] transition-transform ${guideOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {guideOpen && (
          <div className="px-5 pb-5 pt-2 border-t border-[#29231B] space-y-4 text-xs text-[#E6DCCB] leading-relaxed">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-[#090807] border border-[#29231B] space-y-1.5">
                <div className="font-bold text-[#D4AF6A]">1. Cloud POS (REST & Webhook)</div>
                <p className="text-[#A89D8D]">
                  {isAr
                    ? 'استخدم API Key و Secret Key في ترويسات X-POS-API-Key و X-POS-Secret للاتصال بمسار REST، وتحقق من توقيع الويب هوك الصادر عبر X-MenuPlus-Signature (HMAC-SHA256).'
                    : 'Authenticate REST & inbound requests with X-POS-API-Key & X-POS-Secret (or HMAC X-POS-Signature + X-POS-Timestamp), and verify outbound webhooks via X-MenuPlus-Signature.'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#090807] border border-[#29231B] space-y-1.5">
                <div className="font-bold text-[#D4AF6A]">2. Mid-Tier Windows POS (2-Way + Kitchen Print)</div>
                <p className="text-[#A89D8D]">
                  {isAr
                    ? 'شغّل MenuPlus-POS-Bridge.bat على جهاز الكاشير: يسحب الطلبات وأوامر الطباعة المقسّمة على أقسام المطبخ عبر GET /api/pos/bridge/poll، ويقرأ ملفات MenuPlus-POS-Outbox لرفع طلبات وتحديثات الكاشير عبر POST /api/pos/inbound/:id.'
                    : 'Run MenuPlus-POS-Bridge.bat on your cashier PC: polls orders & kitchen department printJobs via /api/pos/bridge/poll, prints to Windows/LAN printers, and uploads JSON events dropped into MenuPlus-POS-Outbox.'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#090807] border border-[#29231B] space-y-1.5">
                <div className="font-bold text-[#D4AF6A]">3. Legacy Offline POS</div>
                <p className="text-[#A89D8D]">
                  {isAr
                    ? 'صدّر ملفات الفواتير والطلبات والملغيات بصيغة CSV/JSON أو ارفع ملف تحديث الأسعار والتوفر من أي برنامج كاشير قديم.'
                    : 'Export daily invoices/orders/cancellations as CSV or JSON, or upload menu availability sheets from offline cashier software.'}
                </p>
              </div>
            </div>

            <pre
              dir="ltr"
              className="p-3.5 rounded-xl bg-[#090807] border border-[#29231B] text-[11px] font-mono-tabular text-[#D6CCB9] overflow-x-auto"
            >{`POST ${inboundFullUrl}
Headers:
  Content-Type: application/json
  X-POS-API-Key: ${overview?.posConfig.apiKey || 'mp_pk_...'}
  X-POS-Secret: <YOUR_SECRET_KEY>
Body JSON Examples:
  { "event": "order.create", "externalOrderId": "CASHIER-105", "customerName": "Walk-in", "fulfillmentType": "pickup", "notes": "No salt", "items": [{ "name": "Mix Grill", "quantity": 1, "unitPrice": 45, "notes": "Well done" }] }
  { "event": "order.update", "orderNumber": "1042", "notes": "Extra garlic", "status": "preparing", "items": [{ "name": "Mix Grill", "quantity": 2, "unitPrice": 45 }], "grandTotal": 90 }
  { "event": "menu.availability", "itemId": "item-123", "available": false }
  { "event": "menu.sync", "items": [{ "itemId": "item-123", "price": 29.5, "available": true }] }
  { "event": "order.status", "orderNumber": 1042, "status": "ready" }
  { "event": "order.cancel", "orderNumber": 1042, "cashierName": "Cashier" }

REST Endpoints:
  GET   ${baseRestFullUrl}/menu
  POST  ${baseRestFullUrl}/menu/sync
  GET   ${baseRestFullUrl}/orders
  GET   ${baseRestFullUrl}/orders/:orderId
  POST  ${baseRestFullUrl}/orders
  PATCH ${baseRestFullUrl}/orders/:orderId
  GET   ${baseRestFullUrl}/invoices
  POST  ${baseRestFullUrl}/orders/:orderId/status
  POST  ${baseRestFullUrl}/orders/:orderId/cancel`}</pre>
          </div>
        )}
      </section>

      {/* Sync Logs & Retry Table */}
      <section className="p-5 rounded-2xl bg-[#12100E] border border-[#29231B] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#F5EFE6]">
            <Activity className="w-4 h-4 text-[#D4AF6A]" />
            <span>{isAr ? 'سجل المراقبة والمزامنة وإعادة المحاولة' : 'POS Sync Logs & Retry'}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', ar: 'الكل', en: 'All' },
                { id: 'failed', ar: 'فاشلة', en: 'Failed' },
                { id: 'pending', ar: 'قيد الانتظار', en: 'Pending' },
                { id: 'success', ar: 'ناجحة', en: 'Success' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLogFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                  logFilter === f.id
                    ? 'bg-[#D4AF6A] text-[#090807]'
                    : 'bg-[#090807] border border-[#29231B] text-[#A89D8D] hover:text-[#F5EFE6]'
                }`}
              >
                {isAr ? f.ar : f.en}
              </button>
            ))}

            <button
              type="button"
              onClick={() => void loadPos()}
              className="p-1.5 rounded-lg bg-[#090807] border border-[#29231B] text-[#D4AF6A] hover:border-[#D4AF6A]"
              title={isAr ? 'تحديث السجل' : 'Refresh logs'}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="border border-[#29231B] rounded-xl bg-[#090807] overflow-hidden">
          <div className="overflow-x-auto max-h-[340px]">
            <table className="w-full text-start border-collapse text-xs">
              <thead className="sticky top-0 bg-[#191612] text-[#A89D8D] border-b border-[#29231B]">
                <tr>
                  <th className="py-2.5 px-3 text-start">{isAr ? 'الحدث / الاتجاه' : 'Event & Dir'}</th>
                  <th className="py-2.5 px-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="py-2.5 px-3 text-start">{isAr ? 'التفاصيل' : 'Detail'}</th>
                  <th className="py-2.5 px-3 text-start">{isAr ? 'الوقت' : 'Time'}</th>
                  <th className="py-2.5 px-3 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#29231B]">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#A89D8D]">
                      {isAr ? 'لا توجد سجلات مزامنة مطابقة حالياً.' : 'No matching POS sync logs yet.'}
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((logItem) => (
                    <tr key={logItem.id} className="hover:bg-[#14110E]">
                      <td className="py-2.5 px-3">
                        <div className="font-mono-tabular font-bold text-[#F5EFE6]" dir="ltr">
                          {logItem.eventType}
                        </div>
                        <div className="text-[11px] text-[#A89D8D]">
                          {logItem.direction === 'outbound'
                            ? isAr
                              ? 'صادر للـ POS'
                              : 'Outbound'
                            : logItem.direction === 'inbound'
                            ? isAr
                              ? 'وارد من الـ POS'
                              : 'Inbound'
                            : logItem.direction === 'export'
                            ? isAr
                              ? 'تصدير ملف'
                              : 'Export'
                            : isAr
                            ? 'استيراد ملف'
                            : 'Import'}
                          {logItem.refNumber ? ` · #${logItem.refNumber}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] ${
                            logItem.status === 'success'
                              ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-700/40'
                              : logItem.status === 'failed'
                              ? 'bg-red-950/70 text-red-300 border border-red-700/40'
                              : 'bg-amber-950/70 text-amber-300 border border-amber-700/40'
                          }`}
                        >
                          {logItem.status === 'success'
                            ? isAr
                              ? 'ناجح'
                              : 'Success'
                            : logItem.status === 'failed'
                            ? isAr
                              ? 'فاشل'
                              : 'Failed'
                            : isAr
                            ? 'معلّق'
                            : 'Pending'}
                          {logItem.httpStatus ? ` (${logItem.httpStatus})` : ''}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-[#D6CCB9] max-w-[320px]">
                        {(() => {
                          if (logItem.errorMessage) {
                            return (
                              <div className="text-red-300 leading-snug break-words" title={logItem.errorMessage}>
                                {logItem.errorMessage} ({logItem.attempts} {isAr ? 'محاولة' : 'att'})
                              </div>
                            );
                          }
                          let summaryText = '';
                          if (logItem.payloadSnapshot) {
                            try {
                              const parsed = JSON.parse(logItem.payloadSnapshot) as Record<string, unknown>;
                              if (typeof parsed.summary === 'string') {
                                summaryText = parsed.summary;
                              }
                            } catch {
                              // ignore malformed snapshot
                            }
                          }
                          return (
                            <div className="leading-snug break-words text-[#E6DCCB]">
                              {summaryText || `${logItem.attempts} ${isAr ? 'محاولة' : 'attempt(s)'}`}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-[11px] text-[#A89D8D]" dir="ltr">
                        {new Date(logItem.createdAt).toLocaleString(isAr ? 'ar-AE' : 'en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2.5 px-3 text-end">
                        {logItem.direction === 'outbound' && (
                          <button
                            type="button"
                            disabled={retryingLogId === logItem.id}
                            onClick={() => handleRetryLog(logItem)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#D4AF6A] text-[11px] font-bold disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${retryingLogId === logItem.id ? 'animate-spin' : ''}`}
                            />
                            <span>{isAr ? 'إعادة إرسال' : 'Retry'}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      </>
      )}

      {/* Bilingual POS Tutorial Video Modal */}
      {showVideoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-4xl bg-[#12100E] border border-[#D4AF6A]/45 rounded-2xl p-4 sm:p-6 space-y-4 relative shadow-2xl">
            <button
              type="button"
              onClick={() => setShowVideoModal(false)}
              aria-label={isAr ? 'إغلاق الفيديو' : 'Close video'}
              className="absolute top-3.5 left-3.5 p-2 rounded-lg bg-[#191612] text-[#A89D8D] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 pe-10">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4AF6A]">
                <PlayCircle className="w-4 h-4" />
                <span>
                  {isAr
                    ? 'شرح صوتي عربي مع إرشادات إنكليزية مكتوبة'
                    : 'Arabic Voiceover with Written English Instructions'}
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-[#F5EFE6]">
                {isAr
                  ? 'كيفية ربط أي نظام نقاط بيع (POS) بمنصة Menu Plus — حديث، متوسط، أو قديم'
                  : 'How to Connect Any POS System to Menu Plus (Cloud, Windows Bridge & CSV/JSON)'}
              </h3>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#29231B] bg-black">
              <video
                ref={videoRef}
                src="/api/pos-tutorial-video"
                controls
                autoPlay
                playsInline
                onTimeUpdate={(e) => setVideoTime(e.currentTarget.currentTime)}
                className="w-full aspect-video max-h-[55vh] bg-black"
              />
              <div className="bg-[#090807] border-t border-[#29231B] px-3.5 py-2.5 text-center" dir="ltr">
                <span className="inline-block text-[10px] font-bold text-[#D4AF6A] uppercase tracking-wider mb-0.5">
                  EN Subtitles · {activeTutorialChapter.title}
                </span>
                <p className="text-xs sm:text-sm font-medium text-[#F5EFE6] leading-snug">
                  {activeTutorialChapter.enSub}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5" dir="ltr">
              {posTutorialChapters.map((ch) => (
                <button
                  key={ch.title}
                  type="button"
                  onClick={() => {
                    if (videoRef.current) {
                      videoRef.current.currentTime = ch.start;
                      void videoRef.current.play().catch(() => undefined);
                    }
                    setVideoTime(ch.start);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                    activeTutorialChapter.title === ch.title
                      ? 'bg-[#D4AF6A] text-[#090807] border-[#D4AF6A]'
                      : 'bg-[#191612] text-[#C7B8A3] border-[#2D261E] hover:border-[#D4AF6A]/60'
                  }`}
                >
                  {ch.title}
                </button>
              ))}
            </div>

            <div className="p-2.5 rounded-xl bg-sky-950/35 border border-sky-500/30 text-[11px] text-sky-100 leading-relaxed">
              {isAr
                ? 'ملاحظة: الفيديو المرفق حالياً داخل المنصة (public/menu-plus-pos-tutorial.mp4) مدته 3 دقائق مع ترجمة إنجليزية متزامنة بالأسفل. وإذا رغبت برفع شرح مخصص جديد مدته 5 دقائق بصوت رجل عربي وحركة مؤشر الماوس، يكفي استبدال نفس ملف MP4 في السيرفر وسيظهر تلقائياً هنا.'
                : 'Note: The bundled tutorial video (public/menu-plus-pos-tutorial.mp4) is 3 minutes with synchronized English captions above. To upgrade to a custom 5-minute Arabic voiceover recording with cursor movement, replace that MP4 file and it updates automatically.'}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B]">
                <div className="font-bold text-[#D4AF6A]">01 · Cloud REST & Webhook</div>
                <p className="text-[#A89D8D] mt-0.5">
                  {isAr
                    ? 'انسخ API Key + Secret وأضف رابط الـ Webhook للاستقبال الفوري للطلبات والفواتير.'
                    : 'Use API/Secret keys & HMAC-signed webhooks for real-time order and menu sync.'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B]">
                <div className="font-bold text-[#D4AF6A]">02 · Windows Local Bridge</div>
                <p className="text-[#A89D8D] mt-0.5">
                  {isAr
                    ? 'لأنظمة الكاشير المحلية: نزّل ملف .bat وشغّله على جهاز الكاشير لسحب الطلبات تلقائياً.'
                    : 'For mid-tier LAN/Windows POS: download and run the signed .bat bridge script.'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#090807] border border-[#29231B]">
                <div className="font-bold text-[#D4AF6A]">03 · Legacy CSV / JSON</div>
                <p className="text-[#A89D8D] mt-0.5">
                  {isAr
                    ? 'للأنظمة القديمة: استورد الأصناف والأسعار وصدّر الفواتير والطلبات بملفات جاهزة.'
                    : 'For offline/legacy POS: structured CSV & JSON export and batch sheet import.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <a
                href="/api/pos-tutorial-video"
                download="MenuPlus-POS-Integration-Guide.mp4"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#D4AF6A]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isAr ? 'تنزيل الفيديو (MP4)' : 'Download Video (MP4)'}</span>
              </a>
              <button
                type="button"
                onClick={() => setShowVideoModal(false)}
                className="px-5 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
