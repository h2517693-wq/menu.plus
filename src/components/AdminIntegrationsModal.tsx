import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  Film,
  KeyRound,
  Link2,
  Loader2,
  MessageCircle,
  PlayCircle,
  Plus,
  Power,
  RefreshCw,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  Tag,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  adminChangePasscode,
  adminClaim,
  adminCreatePromoCode,
  adminDeletePromoCode,
  adminLogin,
  adminRecoverPayment,
  adminUpdatePromoCode,
  adminUpdateRestaurant,
  adminUpdateRestaurantKyc,
  fetchAdminOverview,
  updateAdminSettings,
} from '../lib/api';
import {
  computeAdminMonthlyStatement,
  downloadAdminMonthlyReportPdf,
  downloadAdminMonthlyStatementCsv,
  downloadAdminReportPdf,
} from '../lib/pdfExport';
import { playSubscriptionAlertSound } from '../lib/soundAlerts';
import type {
  AdminOverviewResponse,
  BillingCycle,
  KycVerificationStatus,
  Language,
  PlanId,
  PromoCode,
  PublicPlatformConfig,
} from '../types';

interface AdminIntegrationsModalProps {
  open: boolean;
  standalone?: boolean;
  lang: Language;
  config: PublicPlatformConfig;
  onClose: () => void;
  onConfigUpdated: () => Promise<void>;
}

type AdminTab = 'subscribers' | 'monthly' | 'promos' | 'channels';
type SubFilter = 'all' | 'active' | 'trial' | 'expiring_or_expired';

function cleanWaDigits(phone?: string): string {
  return (phone || '').replace(/[^\d]/g, '');
}

export function AdminIntegrationsModal({
  open,
  standalone = false,
  lang,
  config,
  onClose,
  onConfigUpdated,
}: AdminIntegrationsModalProps) {
  const [adminToken, setAdminToken] = useState<string>('');
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [forgotPasscodeMode, setForgotPasscodeMode] = useState(false);
  const [oldPasscode, setOldPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmNewPasscode, setConfirmNewPasscode] = useState('');
  const [showOldPasscode, setShowOldPasscode] = useState(false);
  const [showNewPasscode, setShowNewPasscode] = useState(false);
  const [showConfirmNewPasscode, setShowConfirmNewPasscode] = useState(false);
  const [authError, setAuthError] = useState('');
  const [passcodeSuccessBanner, setPasscodeSuccessBanner] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [inTabOldPasscode, setInTabOldPasscode] = useState('');
  const [inTabNewPasscode, setInTabNewPasscode] = useState('');
  const [inTabConfirmPasscode, setInTabConfirmPasscode] = useState('');
  const [showInTabOldPasscode, setShowInTabOldPasscode] = useState(false);
  const [showInTabNewPasscode, setShowInTabNewPasscode] = useState(false);
  const [inTabPasscodeBusy, setInTabPasscodeBusy] = useState(false);
  const [inTabPasscodeMsg, setInTabPasscodeMsg] = useState('');
  const [inTabPasscodeErr, setInTabPasscodeErr] = useState('');

  const [tab, setTab] = useState<AdminTab>('subscribers');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState('');
  const [subFilter, setSubFilter] = useState<SubFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const [whatsappChannelUrl, setWhatsappChannelUrl] = useState(config.whatsappChannelUrl);
  const [supportWhatsAppNumber, setSupportWhatsAppNumber] = useState(
    config.supportWhatsAppNumber || '971551608801'
  );
  const [instagramUrl, setInstagramUrl] = useState(config.instagramUrl);
  const [facebookUrl, setFacebookUrl] = useState(config.facebookUrl || '');
  const [tiktokUrl, setTiktokUrl] = useState(config.tiktokUrl || '');
  const [copiedReminderId, setCopiedReminderId] = useState<string | null>(null);
  const [paypalRefFilter, setPaypalRefFilter] = useState<string>('');

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [refreshStatus, setRefreshStatus] = useState<{
    type: 'idle' | 'loading' | 'updated' | 'up_to_date';
    text: string;
  }>({ type: 'idle', text: '' });
  const [copiedExternalUrl, setCopiedExternalUrl] = useState(false);

  const [promoList, setPromoList] = useState<PromoCode[]>([]);
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoDiscount, setNewPromoDiscount] = useState('25');
  const [newPromoNote, setNewPromoNote] = useState('');
  const [newPromoMaxUses, setNewPromoMaxUses] = useState('');
  const [newPromoExpiresAt, setNewPromoExpiresAt] = useState('');
  const [promoCreating, setPromoCreating] = useState(false);
  const [promoBusyId, setPromoBusyId] = useState<string | null>(null);
  const [confirmDeletePromoId, setConfirmDeletePromoId] = useState<string | null>(null);
  const [copiedPromoId, setCopiedPromoId] = useState<string | null>(null);
  const [promoMsg, setPromoMsg] = useState('');
  const [promoErr, setPromoErr] = useState('');
  const [promoAdOpenNum, setPromoAdOpenNum] = useState<1 | 2 | null>(null);
  const [promoAdDownloadingNum, setPromoAdDownloadingNum] = useState<1 | 2 | null>(null);
  const [copiedPromoUrlNum, setCopiedPromoUrlNum] = useState<1 | 2 | null>(null);

  // Monthly Statement (Day 1 -> Day 30/31) & PayPal Recovery Ledger
  const [statementMonth, setStatementMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [recoverOpen, setRecoverOpen] = useState(false);
  const [recoverMode, setRecoverMode] = useState<'verify_paypal' | 'manual_ledger'>('verify_paypal');
  const [recoverOrderId, setRecoverOrderId] = useState('');
  const [recoverRestId, setRecoverRestId] = useState('');
  const [recoverPlanId, setRecoverPlanId] = useState<PlanId>('pro');
  const [recoverCycle, setRecoverCycle] = useState<BillingCycle>('monthly');
  const [recoverAmount, setRecoverAmount] = useState('14.99');
  const [recoverDate, setRecoverDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recoverBusy, setRecoverBusy] = useState(false);
  const [recoverMsg, setRecoverMsg] = useState('');
  const [recoverErr, setRecoverErr] = useState('');

  const prevCountsRef = useRef<{ payments: number; users: number } | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    setWhatsappChannelUrl(config.whatsappChannelUrl);
    setSupportWhatsAppNumber(config.supportWhatsAppNumber || '971551608801');
    setInstagramUrl(config.instagramUrl);
    setFacebookUrl(config.facebookUrl || '');
    setTiktokUrl(config.tiktokUrl || '');

    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setSaveError('');
      setSaveMessage('');
      setAuthError('');
      setForgotPasscodeMode(false);
      setOldPasscode('');
      setNewPasscode('');
      setConfirmNewPasscode('');
      setInTabPasscodeMsg('');
      setInTabPasscodeErr('');
    }
  }, [open, config]);

  const loadOverview = useCallback(
    async (tok: string, allowAlertSound = false): Promise<AdminOverviewResponse | null> => {
      try {
        setOverviewError('');
        const data = await fetchAdminOverview(tok);
        const nextCounts = {
          payments: data.summary.totalPaymentsCount,
          users: data.summary.totalUsers,
        };
        if (
          allowAlertSound &&
          soundEnabled &&
          prevCountsRef.current &&
          (nextCounts.payments > prevCountsRef.current.payments ||
            nextCounts.users > prevCountsRef.current.users)
        ) {
          playSubscriptionAlertSound();
        }
        prevCountsRef.current = nextCounts;
        setOverview(data);
        if (Array.isArray(data.promoCodes)) {
          setPromoList(data.promoCodes);
        }
        return data;
      } catch (err) {
        setOverviewError(err instanceof Error ? err.message : 'Failed to load admin overview.');
        return null;
      }
    },
    [soundEnabled]
  );

  // Initial load + 10-second polling for live new-subscription audio alerts
  useEffect(() => {
    if (!open || !adminToken) return;
    setOverviewLoading(true);
    loadOverview(adminToken, false).finally(() => setOverviewLoading(false));

    const timer = setInterval(() => {
      loadOverview(adminToken, true);
    }, 10000);
    return () => clearInterval(timer);
  }, [open, adminToken, loadOverview]);

  const filteredSubscribers = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    const refQ = paypalRefFilter.trim().toLowerCase();
    const matchingRestaurantIdsByRef = refQ
      ? new Set(
          overview.payments
            .filter((p) => p.paypalOrderId.toLowerCase().includes(refQ))
            .map((p) => p.restaurantId)
        )
      : null;

    return overview.subscribers.filter((s) => {
      if (subFilter === 'active' && s.effectiveStatus !== 'active') return false;
      if (subFilter === 'trial' && s.effectiveStatus !== 'trial') return false;
      if (
        subFilter === 'expiring_or_expired' &&
        !(s.effectiveStatus === 'expired' || s.daysRemaining <= 3)
      ) {
        return false;
      }
      if (matchingRestaurantIdsByRef && !matchingRestaurantIdsByRef.has(s.restaurantId)) {
        return false;
      }
      if (!q) return true;
      return (
        s.restaurantName.toLowerCase().includes(q) ||
        s.ownerName.toLowerCase().includes(q) ||
        s.ownerEmail.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.whatsappNumber.toLowerCase().includes(q)
      );
    });
  }, [overview, subFilter, searchQuery, paypalRefFilter]);

  const filteredPayments = useMemo(() => {
    if (!overview) return [];
    const refQ = paypalRefFilter.trim().toLowerCase();
    const q = searchQuery.trim().toLowerCase();
    return overview.payments.filter((p) => {
      if (refQ && !p.paypalOrderId.toLowerCase().includes(refQ)) return false;
      if (
        q &&
        !p.restaurantName.toLowerCase().includes(q) &&
        !p.paypalOrderId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [overview, paypalRefFilter, searchQuery]);

  const monthlyStatement = useMemo(
    () => (overview ? computeAdminMonthlyStatement(overview, statementMonth) : null),
    [overview, statementMonth]
  );

  if (!open) return null;

  const isAr = lang === 'ar';
  const externalAdminUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/platform-admin`
      : 'https://menulp.online/platform-admin';
  const originBase =
    typeof window !== 'undefined' ? window.location.origin : 'https://menulp.online';
  const promoPlayerUrlAll = `${originBase}/promo-ad`;
  const promoAds = [
    {
      num: 1 as const,
      titleAr: 'الإعلان الأول (30 ثانية): المنيو الرقمي QR والبيع المباشر بدون 0% عمولة',
      titleEn: 'Ad #1 (30s): Luxury QR Menu, GPS Delivery & 0% Commission',
      descAr: 'صوت عربي رجولي واضح يستهدف أصحاب المطاعم لإيقاف عمولات تطبيقات التوصيل.',
      descEn: 'Clear male Arabic voiceover targeting restaurant owners to eliminate 3rd-party commissions.',
      playerUrl: `${originBase}/promo-ad-1`,
      mp4Url: `${originBase}/api/promo-ad-video-1`,
      apiPath: '/api/promo-ad-video-1',
      filename: 'MenuPlus-Promo-Ad-1-30s.mp4',
    },
    {
      num: 2 as const,
      titleAr: 'الإعلان الثاني (30 ثانية): الطابعات الحرارية، المطبخ، وربط الكاشير POS',
      titleEn: 'Ad #2 (30s): Kitchen Routing, Thermal Printers, POS & Security',
      descAr: 'صوت عربي رجولي واضح يركز على السرعة، طباعة أقسام المطبخ، الربط مع POS، والأمان.',
      descEn: 'Clear male Arabic voiceover highlighting kitchen printers, POS sync & multi-branch control.',
      playerUrl: `${originBase}/promo-ad-2`,
      mp4Url: `${originBase}/api/promo-ad-video-2`,
      apiPath: '/api/promo-ad-video-2',
      filename: 'MenuPlus-Promo-Ad-2-30s.mp4',
    },
  ];

  const handleDownloadPromoAdMp4 = async (adNum: 1 | 2, apiPath: string, filename: string) => {
    if (promoAdDownloadingNum !== null) return;
    setPromoAdDownloadingNum(adNum);
    setSaveError('');
    try {
      const resp = await fetch(`${apiPath}?download=1`);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      setSaveMessage(
        isAr
          ? `تم تنزيل الفيديو الإعلاني ${adNum} (${filename}) بنجاح.`
          : `Promo ad video #${adNum} (${filename}) downloaded.`
      );
    } catch {
      const fallback = document.createElement('a');
      fallback.href = `${apiPath}?download=1`;
      fallback.target = '_blank';
      fallback.rel = 'noopener noreferrer';
      fallback.click();
    } finally {
      setPromoAdDownloadingNum(null);
    }
  };

  const handleManualRefresh = async () => {
    if (!adminToken || overviewLoading) return;
    const prevUsers = overview?.summary.totalUsers ?? 0;
    const prevRestaurants = overview?.summary.totalRestaurants ?? 0;
    const prevPayments = overview?.summary.totalPaymentsCount ?? 0;
    const prevRevenue = overview?.summary.totalNetRevenue ?? 0;

    setOverviewLoading(true);
    setRefreshStatus({
      type: 'loading',
      text: isAr
        ? 'جاري فحص التحديثات وجلب أحدث بيانات المشتركين والمدفوعات...'
        : 'Checking for updates and fetching latest subscribers & payments...',
    });

    try {
      const [freshOverview] = await Promise.all([
        loadOverview(adminToken, true),
        onConfigUpdated(),
        new Promise((resolve) => setTimeout(resolve, 450)),
      ]);

      if (!freshOverview) {
        setRefreshStatus({ type: 'idle', text: '' });
        return;
      }

      const diffUsers = freshOverview.summary.totalUsers - prevUsers;
      const diffRestaurants = freshOverview.summary.totalRestaurants - prevRestaurants;
      const diffPayments = freshOverview.summary.totalPaymentsCount - prevPayments;
      const diffRevenue = Number((freshOverview.summary.totalNetRevenue - prevRevenue).toFixed(2));
      const nowTime = new Date().toLocaleTimeString(isAr ? 'ar-AE' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      if (diffUsers > 0 || diffRestaurants > 0 || diffPayments > 0 || diffRevenue > 0) {
        const partsAr: string[] = [];
        const partsEn: string[] = [];
        if (diffUsers > 0) {
          partsAr.push(`+${diffUsers} عميل جديد`);
          partsEn.push(`+${diffUsers} new user(s)`);
        }
        if (diffRestaurants > 0) {
          partsAr.push(`+${diffRestaurants} مطعم جديد`);
          partsEn.push(`+${diffRestaurants} new restaurant(s)`);
        }
        if (diffPayments > 0) {
          partsAr.push(`+${diffPayments} دفعة اشتراك (+$${diffRevenue.toFixed(2)})`);
          partsEn.push(`+${diffPayments} payment(s) (+$${diffRevenue.toFixed(2)})`);
        }
        setRefreshStatus({
          type: 'updated',
          text: isAr
            ? `تم التحديث (${nowTime}) — يوجد تحديث جديد: ${partsAr.join(' · ')}`
            : `Updated (${nowTime}) — New activity: ${partsEn.join(' · ')}`,
        });
      } else {
        setRefreshStatus({
          type: 'up_to_date',
          text: isAr
            ? `تم التحديث (${nowTime}) — جميع البيانات محدثة الآن ولا توجد تحديثات جديدة إضافية.`
            : `Refreshed (${nowTime}) — Everything is up to date.`,
        });
      }
    } finally {
      setOverviewLoading(false);
    }
  };

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setPasscodeSuccessBanner('');
    setAuthLoading(true);
    try {
      const cleanPasscode = passcode.trim();
      const res = config.needsAdminClaim
        ? await adminClaim(cleanPasscode)
        : await adminLogin(cleanPasscode);
      setAdminToken(res.token);
      setPasscode('');
      await onConfigUpdated();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تعذر التحقق من رمز المسؤول.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleChangeAdminPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setPasscodeSuccessBanner('');
    const oldClean = oldPasscode.trim();
    const newClean = newPasscode.trim();
    const confirmClean = confirmNewPasscode.trim();

    if (!oldClean) {
      setAuthError(lang === 'ar' ? 'يرجى إدخال كلمة المرور القديمة.' : 'Please enter the old passcode.');
      return;
    }
    if (newClean.length < 6 || newClean.length > 64) {
      setAuthError(
        lang === 'ar'
          ? 'يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل.'
          : 'New passcode must be at least 6 characters.'
      );
      return;
    }
    if (newClean !== confirmClean) {
      setAuthError(
        lang === 'ar'
          ? 'كلمتا المرور الجديدتان غير متطابقتين. تأكد من كتابتهما بنفس الشكل.'
          : 'New passcode and confirmation do not match.'
      );
      return;
    }

    setAuthLoading(true);
    try {
      const res = await adminChangePasscode(oldClean, newClean);
      setPasscode('');
      setOldPasscode('');
      setNewPasscode('');
      setConfirmNewPasscode('');
      setForgotPasscodeMode(false);
      setAdminToken(res.token);
      setPasscodeSuccessBanner(
        lang === 'ar'
          ? 'تم التحقق من كلمة المرور القديمة وحفظ كلمة المرور الجديدة بنجاح — يمكنك الدخول بها من الآن فصاعداً.'
          : 'Old passcode verified and new passcode saved permanently.'
      );
      await onConfigUpdated();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تعذر تغيير كلمة مرور إدارة المنصة.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleInTabChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setInTabPasscodeErr('');
    setInTabPasscodeMsg('');
    const oldClean = inTabOldPasscode.trim();
    const newClean = inTabNewPasscode.trim();
    const confirmClean = inTabConfirmPasscode.trim();

    if (!oldClean) {
      setInTabPasscodeErr(
        lang === 'ar' ? 'يرجى إدخال كلمة المرور الحالية.' : 'Please enter current passcode.'
      );
      return;
    }
    if (newClean.length < 6 || newClean.length > 64) {
      setInTabPasscodeErr(
        lang === 'ar'
          ? 'يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل.'
          : 'New passcode must be at least 6 characters.'
      );
      return;
    }
    if (newClean !== confirmClean) {
      setInTabPasscodeErr(
        lang === 'ar'
          ? 'كلمتا المرور الجديدتان غير متطابقتين.'
          : 'New passcode and confirmation do not match.'
      );
      return;
    }

    setInTabPasscodeBusy(true);
    try {
      const res = await adminChangePasscode(oldClean, newClean);
      setAdminToken(res.token);
      setPasscode('');
      setInTabOldPasscode('');
      setInTabNewPasscode('');
      setInTabConfirmPasscode('');
      setInTabPasscodeMsg(
        lang === 'ar'
          ? 'تم حفظ كلمة مرور إدارة المنصة الجديدة بنجاح وتفعيلها فوراً.'
          : 'New platform admin passcode saved and active.'
      );
      await onConfigUpdated();
    } catch (err) {
      setInTabPasscodeErr(
        err instanceof Error ? err.message : 'تعذر تحديث كلمة مرور إدارة المنصة.'
      );
    } finally {
      setInTabPasscodeBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    setSaveMessage('');
    try {
      await updateAdminSettings(adminToken, {
        whatsappChannelUrl: whatsappChannelUrl.trim(),
        supportWhatsAppNumber: supportWhatsAppNumber.trim(),
        instagramUrl: instagramUrl.trim(),
        facebookUrl: facebookUrl.trim(),
        tiktokUrl: tiktokUrl.trim(),
      });
      await onConfigUpdated();
      await loadOverview(adminToken, false);
      setSaveMessage(isAr ? 'تم حفظ روابط المنصة بنجاح.' : 'Official channels saved.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdminQuickAction = async (
    restaurantId: string,
    payload: { planId?: PlanId; subscriptionStatus?: 'active' | 'trial' | 'expired'; extendDays?: number }
  ) => {
    if (!adminToken) return;
    setActionBusyId(restaurantId);
    try {
      await adminUpdateRestaurant(adminToken, restaurantId, payload);
      await loadOverview(adminToken, false);
    } catch (err) {
      setOverviewError(err instanceof Error ? err.message : 'تعذر تحديث الاشتراك.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleAdminKycAction = async (restaurantId: string, status: KycVerificationStatus) => {
    if (!adminToken) return;
    setActionBusyId(restaurantId);
    try {
      await adminUpdateRestaurantKyc(adminToken, restaurantId, { verificationStatus: status });
      await loadOverview(adminToken, false);
    } catch (err) {
      setOverviewError(err instanceof Error ? err.message : 'تعذر تحديث حالة التوثيق.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setPromoErr('');
    setPromoMsg('');
    const cleanCode = newPromoCode.trim().toUpperCase();
    const pct = Number(newPromoDiscount);
    if (!cleanCode) {
      setPromoErr(isAr ? 'أدخل رمز الكود أولاً.' : 'Enter a promo code first.');
      return;
    }
    setPromoCreating(true);
    try {
      const res = await adminCreatePromoCode(adminToken, {
        code: cleanCode,
        discountPercent: pct,
        note: newPromoNote.trim() || undefined,
        maxUses: newPromoMaxUses.trim() ? Number(newPromoMaxUses.trim()) : null,
        expiresAt: newPromoExpiresAt.trim() || null,
        active: true,
      });
      setPromoList(res.promoCodes);
      setNewPromoCode('');
      setNewPromoDiscount('25');
      setNewPromoNote('');
      setNewPromoMaxUses('');
      setNewPromoExpiresAt('');
      setPromoMsg(
        isAr
          ? `تمت إضافة كود الخصم «${res.promoCode.code}» بنسبة ${res.promoCode.discountPercent}% وحفظه بنجاح.`
          : `Promo code "${res.promoCode.code}" (${res.promoCode.discountPercent}%) created.`
      );
    } catch (err) {
      setPromoErr(err instanceof Error ? err.message : 'تعذر إضافة كود الخصم.');
    } finally {
      setPromoCreating(false);
    }
  };

  const handleTogglePromo = async (promo: PromoCode) => {
    if (!adminToken) return;
    setPromoBusyId(promo.id);
    setPromoErr('');
    setPromoMsg('');
    try {
      const res = await adminUpdatePromoCode(adminToken, promo.id, { active: !promo.active });
      setPromoList(res.promoCodes);
      setPromoMsg(
        res.promoCode.active
          ? isAr
            ? `تم تفعيل كود «${res.promoCode.code}».`
            : `Enabled "${res.promoCode.code}".`
          : isAr
          ? `تم إيقاف كود «${res.promoCode.code}».`
          : `Paused "${res.promoCode.code}".`
      );
    } catch (err) {
      setPromoErr(err instanceof Error ? err.message : 'تعذر تحديث حالة الكود.');
    } finally {
      setPromoBusyId(null);
    }
  };

  const handleDeletePromo = async (id: string) => {
    if (!adminToken) return;
    setPromoBusyId(id);
    setPromoErr('');
    setPromoMsg('');
    try {
      const res = await adminDeletePromoCode(adminToken, id);
      setPromoList(res.promoCodes);
      setConfirmDeletePromoId(null);
      setPromoMsg(isAr ? 'تم حذف كود الخصم نهائياً.' : 'Promo code deleted.');
    } catch (err) {
      setPromoErr(err instanceof Error ? err.message : 'تعذر حذف كود الخصم.');
    } finally {
      setPromoBusyId(null);
    }
  };



  return (
    <div
      className={
        standalone
          ? 'min-h-screen bg-[#090807] flex items-start sm:items-center justify-center p-2.5 sm:p-6 overflow-y-auto overflow-x-hidden no-print'
          : 'fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 p-2.5 sm:p-4 overflow-y-auto overflow-x-hidden no-print'
      }
    >
      <div
        className={`w-full ${
          adminToken ? 'max-w-6xl' : 'max-w-xl'
        } bg-[#12100E] border border-[#2D261E] rounded-2xl p-4 sm:p-7 my-auto relative text-[#F5EFE6] shadow-2xl overflow-x-hidden`}
      >
        <button
          type="button"
          onClick={onClose}
          title={standalone ? (isAr ? 'العودة للمنصة الرئيسية' : 'Return to Main Platform') : isAr ? 'إغلاق' : 'Close'}
          aria-label={standalone ? (isAr ? 'العودة للمنصة الرئيسية' : 'Return to Main Platform') : isAr ? 'إغلاق' : 'Close'}
          className="absolute top-4 left-4 p-2 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612]"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 pe-10">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#D4AF6A]">
              <Shield className="w-3.5 h-3.5" />
              <span>{isAr ? 'رابط خارجي خاص بمالك المنصة فقط (مخفي عن العملاء)' : 'Private External Platform Owner Portal'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#F5EFE6] mt-0.5">
              {isAr ? 'إدارة المنصة والمشتركين وصافي الاشتراكات' : 'Platform Admin, Subscribers & Revenue'}
            </h2>
          </div>

          {adminToken && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) playSubscriptionAlertSound();
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold ${
                  soundEnabled
                    ? 'bg-emerald-950/60 border-emerald-600/50 text-emerald-300'
                    : 'bg-[#090807] border-[#2D261E] text-[#A89D8D]'
                }`}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{soundEnabled ? (isAr ? 'صوت الاشتراك مفعّل' : 'Alert Sound On') : isAr ? 'صامت' : 'Muted'}</span>
              </button>

              <button
                type="button"
                onClick={() => playSubscriptionAlertSound()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#090807] border border-[#2D261E] text-[11px] text-[#D4AF6A] hover:border-[#D4AF6A]"
                title={isAr ? 'تجربة صوت الاشتراك القوي' : 'Test Alert Sound'}
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{isAr ? 'اختبار الصوت' : 'Test Sound'}</span>
              </button>

              <button
                type="button"
                disabled={overviewLoading}
                onClick={handleManualRefresh}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#090807] border border-[#D4AF6A]/60 text-xs font-bold text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] disabled:opacity-75 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${overviewLoading ? 'animate-spin' : ''}`} />
                <span>
                  {overviewLoading
                    ? isAr
                      ? 'جاري التحديث...'
                      : 'Updating...'
                    : isAr
                    ? 'تحديث'
                    : 'Refresh'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAdminToken('');
                  setPasscode('');
                  setOldPasscode('');
                  setNewPasscode('');
                  setConfirmNewPasscode('');
                  setAuthError('');
                  setPasscodeSuccessBanner('');
                  setForgotPasscodeMode(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#090807] border border-[#2D261E] text-xs font-bold text-[#A89D8D] hover:text-[#F5EFE6] hover:border-[#D4AF6A]/50 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{isAr ? 'قفل اللوحة' : 'Lock'}</span>
              </button>
            </div>
          )}
        </div>

        {adminToken && passcodeSuccessBanner && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl border bg-emerald-950/60 border-emerald-500/60 text-emerald-200 text-xs font-semibold flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{passcodeSuccessBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setPasscodeSuccessBanner('')}
              className="text-[11px] opacity-75 hover:opacity-100 px-2 py-0.5 rounded bg-black/30"
            >
              {isAr ? 'إغلاق' : 'Dismiss'}
            </button>
          </div>
        )}

        {adminToken && refreshStatus.type !== 'idle' && (
          <div
            className={`mb-4 px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
              refreshStatus.type === 'loading'
                ? 'bg-[#090807] border-[#D4AF6A]/50 text-[#D4AF6A]'
                : refreshStatus.type === 'updated'
                ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200'
                : 'bg-[#090807] border-[#29231B] text-[#E6DCCB]'
            }`}
          >
            <div className="flex items-center gap-2">
              {refreshStatus.type === 'loading' ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#D4AF6A] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>{refreshStatus.text}</span>
            </div>
            {refreshStatus.type !== 'loading' && (
              <button
                type="button"
                onClick={() => setRefreshStatus({ type: 'idle', text: '' })}
                className="text-[11px] opacity-75 hover:opacity-100 px-2 py-0.5 rounded bg-black/30"
              >
                {isAr ? 'إغلاق' : 'Dismiss'}
              </button>
            )}
          </div>
        )}

        {!adminToken ? (
          forgotPasscodeMode ? (
            <form
              key="admin-forgot-passcode-form"
              autoComplete="off"
              onSubmit={handleChangeAdminPasscode}
              className="space-y-4 max-w-md"
            >
              <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B] text-xs text-[#E6DCCB] space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-[#D4AF6A]">
                  <KeyRound className="w-4 h-4" />
                  <span>{isAr ? 'تغيير كلمة مرور إدارة المنصة' : 'Reset Platform Admin Passcode'}</span>
                </div>
                <p className="text-[#A89D8D]">
                  {isAr
                    ? 'أدخل كلمة المرور القديمة ثم كلمة المرور الجديدة وتأكيدها لحفظها فوراً والدخول إلى لوحة الإدارة.'
                    : 'Enter your old passcode followed by the new passcode and confirmation to save and unlock.'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="admin-reset-old-passcode"
                  className="block text-xs font-medium text-[#E6DCCB] mb-1.5"
                >
                  {isAr ? 'كلمة المرور القديمة' : 'Old Passcode'}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#A89D8D] absolute top-3 right-3" />
                  <input
                    id="admin-reset-old-passcode"
                    name="admin_old_passcode"
                    type={showOldPasscode ? 'text' : 'password'}
                    autoComplete="off"
                    required
                    dir="ltr"
                    value={oldPasscode}
                    onChange={(e) => setOldPasscode(e.target.value)}
                    placeholder="••••••"
                    className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-10 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPasscode((p) => !p)}
                    aria-label={isAr ? 'إظهار/إخفاء' : 'Toggle visibility'}
                    className="absolute top-2 left-2 p-1.5 rounded-md text-[#A89D8D] hover:text-[#D4AF6A]"
                  >
                    {showOldPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-reset-new-passcode"
                  className="block text-xs font-medium text-[#E6DCCB] mb-1.5"
                >
                  {isAr ? 'كلمة المرور الجديدة (6 أحرف فأكثر)' : 'New Passcode (6+ chars)'}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#A89D8D] absolute top-3 right-3" />
                  <input
                    id="admin-reset-new-passcode"
                    name="admin_new_passcode"
                    type={showNewPasscode ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    dir="ltr"
                    value={newPasscode}
                    onChange={(e) => setNewPasscode(e.target.value)}
                    placeholder="••••••"
                    className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-10 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPasscode((p) => !p)}
                    aria-label={isAr ? 'إظهار/إخفاء' : 'Toggle visibility'}
                    className="absolute top-2 left-2 p-1.5 rounded-md text-[#A89D8D] hover:text-[#D4AF6A]"
                  >
                    {showNewPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-reset-confirm-passcode"
                  className="block text-xs font-medium text-[#E6DCCB] mb-1.5"
                >
                  {isAr ? 'تأكيد كلمة المرور الجديدة' : 'Confirm New Passcode'}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#A89D8D] absolute top-3 right-3" />
                  <input
                    id="admin-reset-confirm-passcode"
                    name="admin_confirm_new_passcode"
                    type={showConfirmNewPasscode ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    dir="ltr"
                    value={confirmNewPasscode}
                    onChange={(e) => setConfirmNewPasscode(e.target.value)}
                    placeholder="••••••"
                    className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-10 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmNewPasscode((p) => !p)}
                    aria-label={isAr ? 'إظهار/إخفاء' : 'Toggle visibility'}
                    className="absolute top-2 left-2 p-1.5 rounded-md text-[#A89D8D] hover:text-[#D4AF6A]"
                  >
                    {showConfirmNewPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="p-3 rounded-lg bg-red-950/60 border border-red-800/60 text-xs text-red-200">
                  {authError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={authLoading}
                  className="px-6 py-2.5 rounded-lg bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] disabled:opacity-60"
                >
                  {authLoading ? '...' : isAr ? 'حفظ كلمة المرور الجديدة والدخول' : 'Save New Passcode & Unlock'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForgotPasscodeMode(false);
                    setAuthError('');
                    setOldPasscode('');
                    setNewPasscode('');
                    setConfirmNewPasscode('');
                  }}
                  className="px-4 py-2.5 rounded-lg border border-[#2D261E] text-xs font-semibold text-[#A89D8D] hover:text-[#F5EFE6]"
                >
                  {isAr ? 'العودة لتسجيل الدخول' : 'Back'}
                </button>
              </div>
            </form>
          ) : (
            <form
              key="admin-login-form"
              autoComplete="off"
              onSubmit={handleAdminAuth}
              className="space-y-4 max-w-md"
            >
              <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B] text-xs text-[#E6DCCB] space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-[#D4AF6A]">
                  <Shield className="w-4 h-4" />
                  <span>
                    {config.needsAdminClaim
                      ? isAr
                        ? 'الإعداد الأول لمالك المنصة'
                        : 'First-Run Admin Setup'
                      : isAr
                      ? 'تحقق مالك المنصة'
                      : 'Platform Owner Verification'}
                  </span>
                </div>
                <p className="text-[#A89D8D]">
                  {config.needsAdminClaim
                    ? isAr
                      ? 'اختر رمز مرور خاصاً بك (6 أحرف فأكثر) لقفل لوحة تحكم المنصة والمشتركين.'
                      : 'Set your owner passcode (6+ chars) to protect the platform console.'
                    : isAr
                    ? 'هذه اللوحة خاصة بمالك المنصة فقط ولا يمكن لأي عميل مطعم فتحها. أدخل رمز المسؤول للمتابعة.'
                    : 'Restricted to the platform owner. Enter your passcode to continue.'}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="admin-login-passcode"
                    className="block text-xs font-medium text-[#E6DCCB]"
                  >
                    {config.needsAdminClaim
                      ? isAr
                        ? 'تعيين رمز مالك المنصة'
                        : 'New Owner Passcode'
                      : isAr
                      ? 'رمز مالك المنصة'
                      : 'Owner Passcode'}
                  </label>
                  {!config.needsAdminClaim && (
                    <button
                      type="button"
                      onClick={() => {
                        setForgotPasscodeMode(true);
                        setAuthError('');
                        setOldPasscode('');
                        setNewPasscode('');
                        setConfirmNewPasscode('');
                      }}
                      className="text-xs font-bold text-[#D4AF6A] hover:underline"
                    >
                      {isAr ? 'نسيت كلمة المرور؟' : 'Forgot Passcode?'}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#A89D8D] absolute top-3 right-3" />
                  <input
                    id="admin-login-passcode"
                    name="admin_login_passcode"
                    type={showPasscode ? 'text' : 'password'}
                    autoComplete="off"
                    required
                    minLength={6}
                    dir="ltr"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="••••••"
                    className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-10 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((p) => !p)}
                    aria-label={isAr ? 'إظهار/إخفاء' : 'Toggle visibility'}
                    className="absolute top-2 left-2 p-1.5 rounded-md text-[#A89D8D] hover:text-[#D4AF6A]"
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="p-3 rounded-lg bg-red-950/60 border border-red-800/60 text-xs text-red-200">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="px-6 py-2.5 rounded-lg bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] disabled:opacity-60"
              >
                {authLoading ? '...' : isAr ? 'فتح لوحة تحكم المنصة' : 'Unlock Platform Console'}
              </button>
            </form>
          )
        ) : (
          <div className="space-y-5">
            {/* Persistent External PayPal Net Profit Strip — ALWAYS visible outside tabs */}
            {overview && (
              <div className="p-4 rounded-2xl bg-gradient-to-l from-[#0B1E17] via-[#0F1B16] to-[#12100E] border border-emerald-500/45 shadow-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-5">
                    <div>
                      <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5" />
                        <span>
                          {isAr
                            ? 'صافي الربح من PayPal (ثابت بالخارج ومحمي لا يُحذف)'
                            : 'Live PayPal Net Profit (Permanent & Protected)'}
                        </span>
                      </div>
                      <div className="text-2xl sm:text-3xl font-black font-mono-tabular text-emerald-400 mt-0.5">
                        ${overview.summary.livePayPalRevenue.toFixed(2)}
                      </div>
                    </div>

                    <div className="h-10 w-px bg-[#29231B] hidden sm:block" />

                    <div>
                      <div className="text-[11px] text-[#A89D8D]">
                        {isAr ? 'إجمالي صافي الاشتراكات' : 'Total Net Subscriptions'}
                      </div>
                      <div className="text-xl font-extrabold font-mono-tabular text-[#D4AF6A] mt-0.5">
                        ${overview.summary.totalNetRevenue.toFixed(2)}
                      </div>
                    </div>

                    <div className="h-10 w-px bg-[#29231B] hidden sm:block" />

                    <div>
                      <div className="text-[11px] text-[#A89D8D]">
                        {isAr ? 'الدفعات المحمية في السجل' : 'Protected Ledger Txns'}
                      </div>
                      <div className="text-xl font-extrabold font-mono-tabular text-[#F5EFE6] mt-0.5">
                        {overview.summary.totalPaymentsCount}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTab('monthly')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition-colors"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{isAr ? 'الكشف الشهري (1 ← 30/31)' : 'Monthly Statement'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRecoverErr('');
                        setRecoverMsg('');
                        if (!recoverRestId && overview.subscribers.length > 0) {
                          setRecoverRestId(overview.subscribers[0].restaurantId);
                        }
                        setRecoverOpen((p) => !p);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#090807] border border-[#D4AF6A]/55 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] text-xs font-bold transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        {isAr ? 'استرداد / توثيق عملية PayPal' : 'Recover / Verify PayPal Order'}
                      </span>
                    </button>
                  </div>
                </div>

                {recoverOpen && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!adminToken || recoverBusy) return;
                      setRecoverBusy(true);
                      setRecoverErr('');
                      setRecoverMsg('');
                      try {
                        const res = await adminRecoverPayment(adminToken, {
                          mode: recoverMode,
                          paypalOrderId: recoverOrderId.trim() || undefined,
                          restaurantId: recoverRestId || undefined,
                          planId: recoverPlanId,
                          billingCycle: recoverCycle,
                          amount: Number(recoverAmount),
                          createdAt: recoverDate ? `${recoverDate}T12:00:00.000Z` : undefined,
                        });
                        await loadOverview(adminToken, false);
                        setRecoverOrderId('');
                        setRecoverMsg(
                          isAr
                            ? `تم حفظ وتثبيت الدفعة في السجل الدائم بنجاح (${res.payment.paypalOrderId} · $${res.payment.amount.toFixed(2)}).`
                            : `Payment saved permanently (${res.payment.paypalOrderId} · $${res.payment.amount.toFixed(2)}).`
                        );
                      } catch (err) {
                        setRecoverErr(
                          err instanceof Error ? err.message : 'تعذر توثيق دفعة PayPal.'
                        );
                      } finally {
                        setRecoverBusy(false);
                      }
                    }}
                    className="p-3.5 rounded-xl bg-[#090807]/90 border border-[#D4AF6A]/40 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#D4AF6A]">
                        {isAr
                          ? 'تحقق أو استرداد دفعة PayPal وحفظها في السجل المالي المحمي'
                          : 'Verify or Record PayPal Payment in Permanent Ledger'}
                      </span>
                      <div className="inline-flex rounded-lg border border-[#29231B] p-0.5 bg-[#12100E]">
                        <button
                          type="button"
                          onClick={() => setRecoverMode('verify_paypal')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                            recoverMode === 'verify_paypal'
                              ? 'bg-[#D4AF6A] text-[#090807]'
                              : 'text-[#A89D8D]'
                          }`}
                        >
                          {isAr ? 'تحقق من رقم PayPal Order ID' : 'Verify Live PayPal Order'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRecoverMode('manual_ledger')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                            recoverMode === 'manual_ledger'
                              ? 'bg-[#D4AF6A] text-[#090807]'
                              : 'text-[#A89D8D]'
                          }`}
                        >
                          {isAr ? 'قيد دفعة PayPal مؤكدة مسبقاً' : 'Record Settled PayPal Entry'}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                      <div>
                        <label className="block text-[11px] text-[#A89D8D] mb-1">
                          {isAr ? 'المطعم / المشترك' : 'Restaurant / Subscriber'}
                        </label>
                        <select
                          required
                          value={recoverRestId}
                          onChange={(e) => setRecoverRestId(e.target.value)}
                          className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-2.5 py-2 text-xs text-[#F5EFE6]"
                        >
                          {overview.subscribers.map((s) => (
                            <option key={s.restaurantId} value={s.restaurantId}>
                              {s.restaurantName} ({s.ownerName})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#A89D8D] mb-1">
                          {isAr ? 'رقم طلب PayPal (Order ID)' : 'PayPal Order ID'}
                        </label>
                        <input
                          type="text"
                          required
                          dir="ltr"
                          value={recoverOrderId}
                          onChange={(e) => setRecoverOrderId(e.target.value)}
                          placeholder="مثال: 5O190127TN364715T"
                          className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-2.5 py-2 text-xs font-mono-tabular text-[#F5EFE6]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#A89D8D] mb-1">
                          {isAr ? 'الباقة والدورة' : 'Plan & Cycle'}
                        </label>
                        <div className="flex gap-1.5">
                          <select
                            value={recoverPlanId}
                            onChange={(e) => setRecoverPlanId(e.target.value as PlanId)}
                            className="flex-1 bg-[#12100E] border border-[#2D261E] rounded-lg px-2 py-2 text-xs text-[#F5EFE6]"
                          >
                            <option value="starter">Starter</option>
                            <option value="pro">Pro</option>
                            <option value="enterprise">Enterprise</option>
                          </select>
                          <select
                            value={recoverCycle}
                            onChange={(e) => setRecoverCycle(e.target.value as BillingCycle)}
                            className="flex-1 bg-[#12100E] border border-[#2D261E] rounded-lg px-2 py-2 text-xs text-[#F5EFE6]"
                          >
                            <option value="monthly">{isAr ? 'شهري' : 'Monthly'}</option>
                            <option value="annual">{isAr ? 'سنوي' : 'Annual'}</option>
                          </select>
                        </div>
                      </div>

                      {recoverMode === 'manual_ledger' ? (
                        <div className="flex gap-1.5">
                          <div className="flex-1">
                            <label className="block text-[11px] text-[#A89D8D] mb-1">
                              {isAr ? 'المبلغ USD' : 'Amount USD'}
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0.5"
                              required
                              dir="ltr"
                              value={recoverAmount}
                              onChange={(e) => setRecoverAmount(e.target.value)}
                              className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-2 py-2 text-xs font-mono-tabular text-[#F5EFE6]"
                            />
                          </div>
                          <div className="flex-1">
                            <label className="block text-[11px] text-[#A89D8D] mb-1">
                              {isAr ? 'تاريخ العملية' : 'Date'}
                            </label>
                            <input
                              type="date"
                              value={recoverDate}
                              onChange={(e) => setRecoverDate(e.target.value)}
                              className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-2 py-2 text-xs font-mono-tabular text-[#F5EFE6]"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-end">
                          <p className="text-[11px] text-[#A89D8D] leading-snug">
                            {isAr
                              ? 'سيتصل الخادم بـ PayPal للتحقق من المبلغ وتثبيته مباشرة في السجل.'
                              : 'Queries PayPal Orders API and records verified net amount permanently.'}
                          </p>
                        </div>
                      )}
                    </div>

                    {recoverErr && (
                      <div className="text-xs text-rose-300 font-semibold">{recoverErr}</div>
                    )}
                    {recoverMsg && (
                      <div className="text-xs text-emerald-300 font-semibold">{recoverMsg}</div>
                    )}

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRecoverOpen(false)}
                        className="px-3 py-1.5 rounded-lg border border-[#29231B] text-xs text-[#A89D8D]"
                      >
                        {isAr ? 'إغلاق' : 'Close'}
                      </button>
                      <button
                        type="submit"
                        disabled={recoverBusy}
                        className="px-4 py-1.5 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                      >
                        {recoverBusy
                          ? '...'
                          : recoverMode === 'verify_paypal'
                          ? isAr
                            ? 'تحقق واسترداد من PayPal'
                            : 'Verify & Restore PayPal'
                          : isAr
                          ? 'تثبيت في السجل الدائم'
                          : 'Save to Ledger'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Console Sub-tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#29231B] pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTab('subscribers')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                    tab === 'subscribers'
                      ? 'bg-[#D4AF6A] text-[#090807]'
                      : 'bg-[#090807] border border-[#29231B] text-[#A89D8D] hover:text-[#F5EFE6]'
                  }`}
                >
                  {isAr ? 'المشتركون وصافي الاشتراكات' : 'Subscribers & Net Revenue'}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('monthly')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                    tab === 'monthly'
                      ? 'bg-[#D4AF6A] text-[#090807]'
                      : 'bg-[#090807] border border-[#29231B] text-[#A89D8D] hover:text-[#F5EFE6]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{isAr ? 'الكشف الشهري (1 ← 30/31)' : 'Monthly Statement (1..30/31)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('promos')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                    tab === 'promos'
                      ? 'bg-[#D4AF6A] text-[#090807]'
                      : 'bg-[#090807] border border-[#29231B] text-[#A89D8D] hover:text-[#F5EFE6]'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>{isAr ? 'أكواد الخصم' : 'Promo Codes'}</span>
                  {promoList.length > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-tabular ${
                        tab === 'promos'
                          ? 'bg-[#090807]/20 text-[#090807]'
                          : 'bg-[#191612] text-[#D4AF6A]'
                      }`}
                    >
                      {promoList.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('channels')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                    tab === 'channels'
                      ? 'bg-[#D4AF6A] text-[#090807]'
                      : 'bg-[#090807] border border-[#29231B] text-[#A89D8D] hover:text-[#F5EFE6]'
                  }`}
                >
                  {isAr ? 'إعدادات المنصة وPayPal والقنوات' : 'Channels & PayPal Config'}
                </button>
              </div>

              {overview && (
                <button
                  type="button"
                  onClick={() => downloadAdminReportPdf(overview, lang)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold"
                >
                  <FileDown className="w-4 h-4" />
                  <span>{isAr ? 'تحميل تقرير المشتركين PDF' : 'Download Subscribers PDF'}</span>
                </button>
              )}
            </div>

            {overviewError && (
              <div className="p-3 rounded-lg bg-red-950/60 border border-red-800/60 text-xs text-red-200">
                {overviewError}
              </div>
            )}

            {tab === 'subscribers' && overview && (
              <div className="space-y-5">
                {/* KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-4 rounded-xl bg-[#090807] border border-[#D4AF6A]/40">
                    <div className="flex items-center justify-between text-xs text-[#A89D8D]">
                      <span>{isAr ? 'صافي الاشتراكات' : 'Net Subscriptions'}</span>
                      <DollarSign className="w-4 h-4 text-[#D4AF6A]" />
                    </div>
                    <div className="mt-2 text-2xl font-extrabold font-mono-tabular text-[#D4AF6A]">
                      ${overview.summary.totalNetRevenue.toFixed(2)}
                    </div>
                    <div className="mt-1 text-[11px] font-mono-tabular text-emerald-400">
                      {isAr
                        ? `PayPal حقيقي: $${overview.summary.livePayPalRevenue.toFixed(2)}`
                        : `PayPal Verified: $${overview.summary.livePayPalRevenue.toFixed(2)}`}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B]">
                    <div className="flex items-center justify-between text-xs text-[#A89D8D]">
                      <span>{isAr ? 'المشتركون النشطون' : 'Active Paid'}</span>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="mt-2 text-2xl font-extrabold font-mono-tabular text-emerald-400">
                      {overview.summary.activePaidCount}
                    </div>
                    <div className="mt-1 text-[11px] text-[#A89D8D]">
                      {isAr ? `إجمالي العملاء: ${overview.summary.totalUsers}` : `Users: ${overview.summary.totalUsers}`}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B]">
                    <div className="flex items-center justify-between text-xs text-[#A89D8D]">
                      <span>{isAr ? 'فترة التجربة المجانية' : 'Free Trial'}</span>
                      <Users className="w-4 h-4 text-amber-400" />
                    </div>
                    <div className="mt-2 text-2xl font-extrabold font-mono-tabular text-amber-400">
                      {overview.summary.trialCount}
                    </div>
                    <div className="mt-1 text-[11px] text-[#A89D8D]">
                      {isAr
                        ? `إجمالي المطاعم: ${overview.summary.totalRestaurants}`
                        : `Restaurants: ${overview.summary.totalRestaurants}`}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B]">
                    <div className="flex items-center justify-between text-xs text-[#A89D8D]">
                      <span>{isAr ? 'قريب التجديد / منتهي' : 'Expiring / Expired'}</span>
                      <BellRing className="w-4 h-4 text-rose-400" />
                    </div>
                    <div className="mt-2 text-2xl font-extrabold font-mono-tabular text-rose-400">
                      {overview.summary.expiringSoonCount + overview.summary.expiredCount}
                    </div>
                    <div className="mt-1 text-[11px] text-[#A89D8D]">
                      {isAr
                        ? `منتهي: ${overview.summary.expiredCount} · قريب: ${overview.summary.expiringSoonCount}`
                        : `Expired: ${overview.summary.expiredCount}`}
                    </div>
                  </div>
                </div>

                {/* Filter & Search Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        {
                          id: 'all',
                          ar: `الكل (${overview.subscribers.length})`,
                          en: `All (${overview.subscribers.length})`,
                        },
                        {
                          id: 'active',
                          ar: `مشترك مدفوع (${overview.summary.activePaidCount})`,
                          en: `Active Paid (${overview.summary.activePaidCount})`,
                        },
                        {
                          id: 'trial',
                          ar: `المشتركون المجانيون (${overview.summary.trialCount})`,
                          en: `Free Subscribers (${overview.summary.trialCount})`,
                        },
                        {
                          id: 'expiring_or_expired',
                          ar: `قريب التجديد / منتهي (${overview.summary.expiringSoonCount + overview.summary.expiredCount})`,
                          en: `Expiring / Expired (${overview.summary.expiringSoonCount + overview.summary.expiredCount})`,
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSubFilter(f.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          subFilter === f.id
                            ? 'bg-[#D4AF6A] text-[#090807]'
                            : 'bg-[#090807] border border-[#29231B] text-[#A89D8D] hover:text-[#F5EFE6]'
                        }`}
                      >
                        {isAr ? f.ar : f.en}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-52">
                      <Search className="w-4 h-4 text-[#A89D8D] absolute top-2.5 right-3" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={isAr ? 'ابحث باسم المطعم أو الهاتف...' : 'Search client or phone...'}
                        className="w-full bg-[#090807] border border-[#2D261E] rounded-xl pr-9 pl-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div className="relative flex-1 sm:w-52">
                      <KeyRound className="w-3.5 h-3.5 text-[#D4AF6A] absolute top-2.5 right-3" />
                      <input
                        type="search"
                        dir="ltr"
                        value={paypalRefFilter}
                        onChange={(e) => setPaypalRefFilter(e.target.value)}
                        placeholder={isAr ? 'بحث برقم مرجع PayPal...' : 'PayPal Ref ID...'}
                        className="w-full bg-[#090807] border border-[#2D261E] rounded-xl pr-9 pl-3 py-2 text-xs text-[#F5EFE6] font-mono-tabular focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                  </div>
                </div>

                {/* Subscribers Table */}
                <div className="border border-[#29231B] rounded-xl bg-[#090807] overflow-hidden">
                  <div className="overflow-x-auto max-h-[38vh]">
                    <table className="w-full text-start border-collapse text-xs">
                      <thead className="sticky top-0 bg-[#191612] text-[#A89D8D] border-b border-[#29231B]">
                        <tr>
                          <th className="py-3 px-3 text-start">{isAr ? 'المطعم والعميل' : 'Restaurant & Owner'}</th>
                          <th className="py-3 px-3 text-start">{isAr ? 'رقم الهاتف / الواتساب' : 'Phone / WhatsApp'}</th>
                          <th className="py-3 px-3 text-start">{isAr ? 'الباقة والحالة' : 'Plan & Status'}</th>
                          <th className="py-3 px-3 text-start">{isAr ? 'المتبقي' : 'Days Left'}</th>
                          <th className="py-3 px-3 text-start">{isAr ? 'المدفوع' : 'Paid'}</th>
                          <th className="py-3 px-3 text-end">{isAr ? 'تذكير وإدارة' : 'Reminder & Control'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#29231B]">
                        {filteredSubscribers.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-[#A89D8D]">
                              {isAr ? 'لا توجد حسابات مطابقة للبحث.' : 'No matching subscribers.'}
                            </td>
                          </tr>
                        ) : (
                          filteredSubscribers.map((sub) => {
                            const contactPhone = sub.whatsappNumber || sub.phone;
                            const waDigits = cleanWaDigits(contactPhone);
                            const cleanPlatformWa = cleanWaDigits(supportWhatsAppNumber) || '971551608801';
                            const waMsg = isAr
                              ? `مرحباً ${sub.ownerName}، معك فريق منصة Menu Plus (+${cleanPlatformWa}). نذكّرك باشتراك مطعم «${sub.restaurantName}» (${
                                  sub.effectiveStatus === 'expired'
                                    ? 'انتهت الفترة المجانية'
                                    : sub.effectiveStatus === 'trial'
                                    ? `في الباقة المجانية — متبقي ${sub.daysRemaining} أيام`
                                    : `متبقي ${sub.daysRemaining} أيام`
                                }). يمكنك ترقية أو تجديد اشتراكك مباشرة من لوحة التحكم للاستمرار بدون توقف.`
                              : `Hello ${sub.ownerName} from Menu Plus (+${cleanPlatformWa})! Reminder for "${sub.restaurantName}" subscription (${sub.daysRemaining} days remaining).`;
                            const isBusy = actionBusyId === sub.restaurantId;

                            return (
                              <tr key={sub.restaurantId} className="hover:bg-[#14110E]">
                                <td className="py-3 px-3">
                                  <div className="font-bold text-[#F5EFE6]">{sub.restaurantName}</div>
                                  <div className="text-[11px] text-[#A89D8D]">
                                    {sub.ownerName} · <span dir="ltr">{sub.ownerEmail}</span>
                                  </div>
                                  {sub.kycStatus && sub.kycStatus !== 'unsubmitted' && (
                                    <div className="mt-1 inline-flex items-center gap-1 text-[10px]">
                                      <span
                                        className={`px-1.5 py-0.5 rounded font-bold ${
                                          sub.kycStatus === 'verified'
                                            ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-700/40'
                                            : 'bg-sky-950/70 text-sky-300 border border-sky-700/40'
                                        }`}
                                      >
                                        {sub.kycStatus === 'verified'
                                          ? isAr
                                            ? 'نشاط موثق KYC'
                                            : 'KYC Verified'
                                          : isAr
                                          ? 'طلب توثيق KYC'
                                          : 'KYC Pending'}
                                      </span>
                                      {sub.kycBusinessName && (
                                        <span className="text-[#A89D8D] truncate max-w-[140px]">
                                          ({sub.kycBusinessName})
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-3 font-mono-tabular" dir="ltr">
                                  {contactPhone || <span className="text-[#6B7280]">—</span>}
                                </td>
                                <td className="py-3 px-3">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-md font-bold text-[10px] ${
                                      sub.effectiveStatus === 'active'
                                        ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-700/40'
                                        : sub.effectiveStatus === 'trial'
                                        ? 'bg-amber-950/70 text-amber-300 border border-amber-700/40'
                                        : 'bg-red-950/70 text-red-300 border border-red-700/40'
                                    }`}
                                  >
                                    {sub.effectiveStatus === 'active'
                                      ? `${sub.planId.toUpperCase()} (${sub.billingCycle})`
                                      : sub.effectiveStatus === 'trial'
                                      ? isAr
                                        ? 'مجاني / تجربة'
                                        : 'Free Trial'
                                      : isAr
                                      ? 'منتهي'
                                      : 'Expired'}
                                  </span>
                                </td>
                                <td className="py-3 px-3 font-mono-tabular font-bold">
                                  <span
                                    className={
                                      sub.daysRemaining <= 3 ? 'text-rose-400' : 'text-emerald-400'
                                    }
                                  >
                                    {sub.daysRemaining} {isAr ? 'يوم' : 'd'}
                                  </span>
                                </td>
                                <td className="py-3 px-3 font-mono-tabular font-bold text-[#D4AF6A]">
                                  ${sub.totalPaid.toFixed(2)}
                                </td>
                                <td className="py-3 px-3 text-end">
                                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                    {waDigits ? (
                                      <a
                                        href={`https://wa.me/${waDigits}?text=${encodeURIComponent(waMsg)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#16A34A] text-white text-[11px] font-bold hover:bg-[#15803D] whitespace-nowrap"
                                      >
                                        <MessageCircle className="w-3 h-3" />
                                        <span>{isAr ? 'تذكير واتساب' : 'WhatsApp'}</span>
                                      </a>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard?.writeText(waMsg).catch(() => undefined);
                                          setCopiedReminderId(sub.restaurantId);
                                          setTimeout(() => setCopiedReminderId(null), 2200);
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#191612] border border-[#2D261E] text-emerald-300 hover:border-emerald-500 text-[11px] font-bold whitespace-nowrap"
                                      >
                                        <MessageCircle className="w-3 h-3" />
                                        <span>
                                          {copiedReminderId === sub.restaurantId
                                            ? isAr
                                              ? 'تم نسخ الرسالة'
                                              : 'Copied'
                                            : isAr
                                            ? 'نسخ تذكير واتساب'
                                            : 'Copy Reminder'}
                                        </span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        handleAdminKycAction(
                                          sub.restaurantId,
                                          sub.kycStatus === 'verified' ? 'pending' : 'verified'
                                        )
                                      }
                                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap disabled:opacity-50 ${
                                        sub.kycStatus === 'verified'
                                          ? 'bg-emerald-950/60 border-emerald-600/50 text-emerald-300'
                                          : 'bg-[#191612] border-[#2D261E] text-sky-300 hover:border-sky-500'
                                      }`}
                                    >
                                      <ShieldCheck className="w-3 h-3" />
                                      <span>
                                        {sub.kycStatus === 'verified'
                                          ? isAr
                                            ? 'موثق'
                                            : 'Verified'
                                          : isAr
                                          ? 'توثيق KYC'
                                          : 'Verify KYC'}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        handleAdminQuickAction(sub.restaurantId, {
                                          subscriptionStatus: 'active',
                                          extendDays: 30,
                                        })
                                      }
                                      className="px-2 py-1 rounded-lg bg-[#191612] border border-[#2D261E] text-[#D4AF6A] hover:border-[#D4AF6A] text-[11px] font-bold whitespace-nowrap disabled:opacity-50"
                                    >
                                      +30d
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        handleAdminQuickAction(sub.restaurantId, {
                                          subscriptionStatus:
                                            sub.effectiveStatus === 'expired' ? 'active' : 'expired',
                                          extendDays: sub.effectiveStatus === 'expired' ? 30 : undefined,
                                        })
                                      }
                                      className="px-2 py-1 rounded-lg bg-[#191612] border border-[#2D261E] text-[#A89D8D] hover:text-white text-[11px] whitespace-nowrap disabled:opacity-50"
                                    >
                                      {sub.effectiveStatus === 'expired'
                                        ? isAr
                                          ? 'تفعيل'
                                          : 'Activate'
                                        : isAr
                                        ? 'إيقاف'
                                        : 'Pause'}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Recent Payments Ledger */}
                {overview.payments.length > 0 && (
                  <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B] space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#D4AF6A]">
                      <span>
                        {isAr ? 'أحدث عمليات دفع الاشتراكات ومرجع PayPal' : 'Latest PayPal Subscription Payments'}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#A89D8D]">
                        {filteredPayments.length} / {overview.payments.length}
                      </span>
                    </div>
                    <div className="max-h-36 overflow-y-auto divide-y divide-[#29231B] text-[11px] font-mono-tabular">
                      {filteredPayments.slice(0, 20).map((p) => (
                        <div key={p.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[#E6DCCB]">
                            {p.ownerName ? `${p.ownerName} · ` : ''}
                            {p.restaurantName} · {p.planId.toUpperCase()} ({p.billingCycle})
                            {p.promoCode ? ` · 🏷️ ${p.promoCode} (-${p.discountPercent || 0}%)` : ''}
                          </span>
                          <span className="text-[#D4AF6A] select-all" dir="ltr">
                            {p.paypalOrderId}
                          </span>
                          <span className="font-bold text-emerald-400">
                            ${p.amount.toFixed(2)} ({p.provider})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'monthly' && overview && monthlyStatement && (
              <div className="space-y-5">
                {/* Month Selector & Statement Period (Day 1 -> Day 28/29/30/31) */}
                <div className="p-4 rounded-2xl bg-[#090807] border border-[#D4AF6A]/45 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-extrabold text-[#F5EFE6] flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#D4AF6A]" />
                      <span>
                        {isAr
                          ? `الكشف المالي الشهري — يبدأ من 1 وينتهي في ${monthlyStatement.period.daysInMonth}`
                          : `Monthly Financial Statement — Day 1 to Day ${monthlyStatement.period.daysInMonth}`}
                      </span>
                    </div>
                    <div className="text-xs text-[#A89D8D] font-mono-tabular">
                      {isAr
                        ? `الفترة المحاسبية: من ${monthlyStatement.period.startDateStr} (اليوم 1) إلى ${monthlyStatement.period.endDateStr} (اليوم ${monthlyStatement.period.daysInMonth})`
                        : `Period: ${monthlyStatement.period.startDateStr} → ${monthlyStatement.period.endDateStr}`}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="month"
                      dir="ltr"
                      value={statementMonth}
                      onChange={(e) => {
                        if (e.target.value) setStatementMonth(e.target.value);
                      }}
                      className="bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    />
                    <button
                      type="button"
                      onClick={() => downloadAdminMonthlyReportPdf(overview, statementMonth, lang)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>{isAr ? 'تحميل الكشف الشهري PDF' : 'Download Monthly PDF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadAdminMonthlyStatementCsv(overview, statementMonth, lang)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] text-xs font-bold transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
                    </button>
                  </div>
                </div>

                {/* Monthly Financial KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-4 rounded-xl bg-[#090807] border border-emerald-500/45">
                    <div className="text-xs text-emerald-300">
                      {isAr ? 'صافي ربح PayPal للشهر' : 'Monthly PayPal Net Profit'}
                    </div>
                    <div className="mt-1.5 text-2xl font-black font-mono-tabular text-emerald-400">
                      ${monthlyStatement.paypalNetUsd.toFixed(2)}
                    </div>
                    <div className="mt-1 text-[11px] text-[#A89D8D]">
                      {isAr ? 'صافي أرباح الشهر بعد الخصم' : 'Net PayPal profit this month'}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#090807] border border-[#D4AF6A]/40">
                    <div className="text-xs text-[#A89D8D]">
                      {isAr ? 'الربح الإجمالي قبل الخصم' : 'Gross Before Discounts'}
                    </div>
                    <div className="mt-1.5 text-2xl font-extrabold font-mono-tabular text-[#D4AF6A]">
                      ${monthlyStatement.grossBeforeDiscountUsd.toFixed(2)}
                    </div>
                    <div className="mt-1 text-[11px] font-mono-tabular text-rose-300">
                      {isAr
                        ? `الخصومات: -$${monthlyStatement.totalDiscountsUsd.toFixed(2)}`
                        : `Discounts: -$${monthlyStatement.totalDiscountsUsd.toFixed(2)}`}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B]">
                    <div className="text-xs text-[#A89D8D]">
                      {isAr ? 'إجمالي صافي الشهر (كل القنوات)' : 'Total Monthly Net'}
                    </div>
                    <div className="mt-1.5 text-2xl font-extrabold font-mono-tabular text-[#F5EFE6]">
                      ${monthlyStatement.netTotalUsd.toFixed(2)}
                    </div>
                    <div className="mt-1 text-[11px] text-[#A89D8D]">
                      {isAr
                        ? `عدد العمليات المكتملة: ${monthlyStatement.completedPayments.length}`
                        : `Completed payments: ${monthlyStatement.completedPayments.length}`}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B]">
                    <div className="text-xs text-[#A89D8D]">
                      {isAr ? 'المشتركون الدافعون في الشهر' : 'Paying Subscribers'}
                    </div>
                    <div className="mt-1.5 text-2xl font-extrabold font-mono-tabular text-sky-400">
                      {monthlyStatement.uniqueSubscribersCount}
                    </div>
                    <div className="mt-1 text-[11px] text-[#A89D8D]">
                      {isAr
                        ? `من ${monthlyStatement.period.startDateStr} إلى ${monthlyStatement.period.endDateStr}`
                        : `${monthlyStatement.period.startDateStr} - ${monthlyStatement.period.endDateStr}`}
                    </div>
                  </div>
                </div>

                {/* Subscribers Summary for the Selected Month */}
                <div className="border border-[#29231B] rounded-xl bg-[#090807] overflow-hidden">
                  <div className="px-4 py-3 bg-[#191612] border-b border-[#29231B] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#D4AF6A]">
                      {isAr
                        ? 'أسماء المشتركين ومطاعمهم وإجمالي مدفوعاتهم خلال الشهر'
                        : 'Monthly Subscribers Summary'}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-[#A89D8D]">
                      {monthlyStatement.subscriberSummaries.length}
                    </span>
                  </div>
                  <div className="overflow-x-auto max-h-56">
                    <table className="w-full text-start border-collapse text-xs">
                      <thead className="sticky top-0 bg-[#12100E] text-[#A89D8D] border-b border-[#29231B]">
                        <tr>
                          <th className="py-2.5 px-3 text-start">{isAr ? 'اسم المشترك' : 'Subscriber'}</th>
                          <th className="py-2.5 px-3 text-start">{isAr ? 'اسم المطعم' : 'Restaurant'}</th>
                          <th className="py-2.5 px-3 text-start">{isAr ? 'التواصل' : 'Contact'}</th>
                          <th className="py-2.5 px-3 text-start">{isAr ? 'آخر باقة' : 'Plan'}</th>
                          <th className="py-2.5 px-3 text-start">{isAr ? 'العمليات' : 'Txns'}</th>
                          <th className="py-2.5 px-3 text-end">{isAr ? 'الإجمالي المدفوع' : 'Total Paid'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#29231B]">
                        {monthlyStatement.subscriberSummaries.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-6 text-center text-[#A89D8D]">
                              {isAr
                                ? `لا توجد عمليات دفع مسجلة في شهر ${monthlyStatement.period.monthKey}.`
                                : `No subscriber payments recorded for ${monthlyStatement.period.monthKey}.`}
                            </td>
                          </tr>
                        ) : (
                          monthlyStatement.subscriberSummaries.map((sub) => (
                            <tr key={sub.key} className="hover:bg-[#14110E]">
                              <td className="py-2.5 px-3 font-bold text-[#F5EFE6]">{sub.ownerName}</td>
                              <td className="py-2.5 px-3 text-[#E6DCCB]">{sub.restaurantName}</td>
                              <td className="py-2.5 px-3 text-[11px] text-[#A89D8D]" dir="ltr">
                                {sub.ownerPhone || sub.ownerEmail || '—'}
                              </td>
                              <td className="py-2.5 px-3 font-mono-tabular text-[#D4AF6A]">{sub.latestPlan}</td>
                              <td className="py-2.5 px-3 font-mono-tabular">{sub.transactionsCount}</td>
                              <td className="py-2.5 px-3 text-end font-mono-tabular font-bold text-emerald-400">
                                ${sub.totalUsd.toFixed(2)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Detailed Itemized Transactions Ledger for the Selected Month */}
                <div className="border border-[#29231B] rounded-xl bg-[#090807] overflow-hidden">
                  <div className="px-4 py-3 bg-[#191612] border-b border-[#29231B] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#D4AF6A]">
                      {isAr
                        ? `دفتر عمليات الشهر التفصيلي (${monthlyStatement.period.startDateStr} ← ${monthlyStatement.period.endDateStr})`
                        : `Itemized Monthly Ledger (${monthlyStatement.period.startDateStr} -> ${monthlyStatement.period.endDateStr})`}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-[#A89D8D]">
                      {monthlyStatement.completedPayments.length}
                    </span>
                  </div>
                  <div className="overflow-x-auto max-h-64">
                    <table className="w-full text-start border-collapse text-xs">
                      <thead className="sticky top-0 bg-[#12100E] text-[#A89D8D] border-b border-[#29231B]">
                        <tr>
                          <th className="py-2.5 px-3 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                          <th className="py-2.5 px-3 text-start">{isAr ? 'المشترك والمطعم' : 'Subscriber & Restaurant'}</th>
                          <th className="py-2.5 px-3 text-start">{isAr ? 'الباقة' : 'Plan'}</th>
                          <th className="py-2.5 px-3 text-start">{isAr ? 'مرجع PayPal / القيد' : 'PayPal Ref'}</th>
                          <th className="py-2.5 px-3 text-end">{isAr ? 'الصافي USD' : 'Net USD'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#29231B]">
                        {monthlyStatement.completedPayments.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-[#A89D8D]">
                              {isAr
                                ? 'لا توجد حركات مالية مكتملة لهذا الشهر حتى الآن.'
                                : 'No completed transactions in this month.'}
                            </td>
                          </tr>
                        ) : (
                          monthlyStatement.completedPayments.map((p) => (
                            <tr key={p.id} className="hover:bg-[#14110E]">
                              <td className="py-2.5 px-3 font-mono-tabular text-[11px] text-[#A89D8D]" dir="ltr">
                                {new Date(p.createdAt).toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-[#F5EFE6]">
                                  {p.ownerName || p.restaurantName}
                                </div>
                                <div className="text-[11px] text-[#A89D8D]">{p.restaurantName}</div>
                              </td>
                              <td className="py-2.5 px-3 font-mono-tabular text-[#E6DCCB]">
                                {p.planId.toUpperCase()} ({p.billingCycle})
                                {p.promoCode ? (
                                  <span className="ms-1 text-[10px] text-amber-300">
                                    · {p.promoCode} (-{p.discountPercent || 0}%)
                                  </span>
                                ) : null}
                              </td>
                              <td className="py-2.5 px-3 font-mono-tabular text-[11px] text-[#D4AF6A] select-all" dir="ltr">
                                {p.paypalOrderId} ({p.provider})
                              </td>
                              <td className="py-2.5 px-3 text-end font-mono-tabular font-bold text-emerald-400">
                                ${Number(p.amount || 0).toFixed(2)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === 'promos' && (
              <div className="space-y-5">
                <form
                  onSubmit={handleCreatePromo}
                  className="p-4 sm:p-5 rounded-xl bg-[#090807] border border-[#D4AF6A]/35 space-y-4"
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-[#D4AF6A]">
                    <Plus className="w-4 h-4" />
                    <span>{isAr ? 'إضافة كود خصم جديد للاشتراكات' : 'Create Subscription Promo Code'}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#E6DCCB] mb-1">
                        {isAr ? 'رمز الكود (إنجليزي وأرقام)' : 'Promo Code (Alphanumeric)'}
                      </label>
                      <input
                        type="text"
                        required
                        dir="ltr"
                        maxLength={24}
                        value={newPromoCode}
                        onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                        placeholder="SAVE25"
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] uppercase focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#E6DCCB] mb-1">
                        {isAr ? 'نسبة الخصم (%)' : 'Discount (%)'}
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={95}
                        dir="ltr"
                        value={newPromoDiscount}
                        onChange={(e) => setNewPromoDiscount(e.target.value)}
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#E6DCCB] mb-1">
                        {isAr ? 'حد الاستخدام (اتركه فارغاً = مفتوح)' : 'Max Uses (Optional)'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        dir="ltr"
                        value={newPromoMaxUses}
                        onChange={(e) => setNewPromoMaxUses(e.target.value)}
                        placeholder={isAr ? 'مفتوح' : 'Unlimited'}
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#E6DCCB] mb-1">
                        {isAr ? 'تاريخ الانتهاء (اختياري)' : 'Expiry Date (Optional)'}
                      </label>
                      <input
                        type="date"
                        dir="ltr"
                        value={newPromoExpiresAt}
                        onChange={(e) => setNewPromoExpiresAt(e.target.value)}
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                    <div className="flex-1">
                      <label className="block text-[11px] text-[#E6DCCB] mb-1">
                        {isAr ? 'ملاحظة داخلية أو وصف العرض (اختياري)' : 'Note / Campaign Label (Optional)'}
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={newPromoNote}
                        onChange={(e) => setNewPromoNote(e.target.value)}
                        placeholder={isAr ? 'مثال: خصم الإطلاق لأول 50 مطعم' : 'Launch campaign discount'}
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={promoCreating}
                      className="px-5 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] disabled:opacity-60 shrink-0"
                    >
                      {promoCreating ? '...' : isAr ? 'إضافة وتفعيل الكود' : 'Add & Activate Code'}
                    </button>
                  </div>

                  {promoErr && (
                    <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-800/60 text-xs text-red-200">
                      {promoErr}
                    </div>
                  )}
                  {promoMsg && (
                    <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-700/60 text-xs text-emerald-200">
                      {promoMsg}
                    </div>
                  )}
                </form>

                <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B] space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#D4AF6A]">
                    <span>{isAr ? 'أكواد الخصم المسجلة' : 'Active & Archived Promo Codes'}</span>
                    <span className="font-mono-tabular text-[#A89D8D]">{promoList.length}</span>
                  </div>

                  {promoList.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#A89D8D]">
                      {isAr
                        ? 'لا توجد أكواد خصم مضافة بعد. أضف أول كود خصم من النموذج أعلاه ليتمكن العملاء من استخدامه قبل الدفع عبر PayPal.'
                        : 'No promo codes yet. Add one above so subscribers can redeem discounts at PayPal checkout.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-[#29231B]">
                      {promoList.map((promo) => {
                        const isExpired = Boolean(
                          promo.expiresAt && !Number.isNaN(Date.parse(promo.expiresAt)) && Date.parse(promo.expiresAt) <= Date.now()
                        );
                        const isExhausted =
                          typeof promo.maxUses === 'number' &&
                          promo.maxUses > 0 &&
                          (promo.usedCount || 0) >= promo.maxUses;
                        const busy = promoBusyId === promo.id;

                        return (
                          <div
                            key={promo.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="space-y-1 min-w-[200px]">
                              <div className="flex flex-wrap items-center gap-2">
                                <code
                                  dir="ltr"
                                  className="px-2.5 py-1 rounded-md bg-[#12100E] border border-[#D4AF6A]/45 text-xs font-mono-tabular font-extrabold text-[#D4AF6A]"
                                >
                                  {promo.code}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(promo.code).catch(() => undefined);
                                    setCopiedPromoId(promo.id);
                                    setTimeout(() => setCopiedPromoId(null), 1600);
                                  }}
                                  className="p-1 rounded bg-[#12100E] border border-[#29231B] text-[#A89D8D] hover:text-[#D4AF6A]"
                                  title={isAr ? 'نسخ الكود' : 'Copy code'}
                                >
                                  {copiedPromoId === promo.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <span className="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/50 text-[11px] font-mono-tabular font-bold text-emerald-300">
                                  -{promo.discountPercent}%
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                    !promo.active
                                      ? 'bg-amber-950/70 border-amber-700/50 text-amber-300'
                                      : isExpired || isExhausted
                                      ? 'bg-rose-950/70 border-rose-700/50 text-rose-300'
                                      : 'bg-emerald-950/70 border-emerald-700/50 text-emerald-300'
                                  }`}
                                >
                                  {!promo.active
                                    ? isAr
                                      ? 'متوقف'
                                      : 'Paused'
                                    : isExpired
                                    ? isAr
                                      ? 'منتهي الصلاحية'
                                      : 'Expired'
                                    : isExhausted
                                    ? isAr
                                      ? 'مكتمل الاستخدام'
                                      : 'Maxed Out'
                                    : isAr
                                    ? 'مفعّل'
                                    : 'Active'}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#A89D8D] flex flex-wrap items-center gap-3">
                                <span className="font-mono-tabular">
                                  {isAr ? 'الاستخدام:' : 'Uses:'} {promo.usedCount || 0}
                                  {promo.maxUses ? ` / ${promo.maxUses}` : ` / ∞`}
                                </span>
                                <span>
                                  {promo.expiresAt
                                    ? `${isAr ? 'ينتهي:' : 'Expires:'} ${promo.expiresAt.slice(0, 10)}`
                                    : isAr
                                    ? 'مفتوح المدة'
                                    : 'No expiry'}
                                </span>
                                {promo.note && <span className="text-[#E6DCCB]">· {promo.note}</span>}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleTogglePromo(promo)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors disabled:opacity-50 ${
                                  promo.active
                                    ? 'bg-amber-950/60 border-amber-700/50 text-amber-200 hover:bg-amber-900/60'
                                    : 'bg-emerald-950/60 border-emerald-700/50 text-emerald-200 hover:bg-emerald-900/60'
                                }`}
                              >
                                <Power className="w-3.5 h-3.5" />
                                <span>
                                  {promo.active
                                    ? isAr
                                      ? 'إيقاف'
                                      : 'Pause'
                                    : isAr
                                    ? 'تفعيل'
                                    : 'Activate'}
                                </span>
                              </button>

                              {confirmDeletePromoId === promo.id ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleDeletePromo(promo.id)}
                                    className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold disabled:opacity-50"
                                  >
                                    {busy ? '...' : isAr ? 'تأكيد الحذف' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => setConfirmDeletePromoId(null)}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#12100E] border border-[#29231B] text-xs text-[#A89D8D]"
                                  >
                                    {isAr ? 'إلغاء' : 'Cancel'}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirmDeletePromoId(promo.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-950/60 border border-rose-700/50 text-rose-200 hover:bg-rose-900/60 text-xs font-bold disabled:opacity-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'حذف' : 'Delete'}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'channels' && (
              <form onSubmit={handleSave} className="space-y-5 max-w-2xl">
                <section className="p-5 rounded-xl bg-[#090807] border border-[#29231B] space-y-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#D4AF6A]">
                    <Share2 className="w-4 h-4" />
                    <span>{isAr ? 'روابط القنوات الرسمية لمنصة Menu Plus' : 'Official Social Channels'}</span>
                  </div>
                  <p className="text-[11px] text-[#A89D8D] leading-relaxed">
                    {isAr
                      ? 'أي رابط تضيفه وتحفظه هنا (واتساب، إنستغرام، فيسبوك، تيك توك) سيظهر تلقائياً للعملاء في الصفحة الرئيسية وصفحات الخصوصية والشروط، وعند تركه فارغاً يختفي تلقائياً.'
                      : 'Any link saved here automatically appears in the homepage footer and legal pages; leave optional links blank to hide them.'}
                  </p>
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="block text-xs text-[#E6DCCB] mb-1">
                        {isAr ? 'رقم واتساب الرسمي للمنصة (التواصل والتذكير)' : 'Official Platform WhatsApp Number'}
                      </label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={supportWhatsAppNumber}
                        onChange={(e) => setSupportWhatsAppNumber(e.target.value)}
                        placeholder="971551608801"
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#E6DCCB] mb-1">
                        {isAr ? 'رابط قناة واتساب' : 'WhatsApp Channel URL'}
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        value={whatsappChannelUrl}
                        onChange={(e) => setWhatsappChannelUrl(e.target.value)}
                        placeholder="https://whatsapp.com/channel/..."
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#E6DCCB] mb-1">
                        {isAr ? 'رابط إنستغرام (Instagram)' : 'Instagram URL'}
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        value={instagramUrl}
                        onChange={(e) => setInstagramUrl(e.target.value)}
                        placeholder="https://www.instagram.com/..."
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#E6DCCB] mb-1">
                        {isAr ? 'رابط فيسبوك (Facebook) — اختياري' : 'Facebook URL — Optional'}
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        value={facebookUrl}
                        onChange={(e) => setFacebookUrl(e.target.value)}
                        placeholder="https://www.facebook.com/..."
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#E6DCCB] mb-1">
                        {isAr ? 'رابط تيك توك (TikTok) — اختياري' : 'TikTok URL — Optional'}
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        value={tiktokUrl}
                        onChange={(e) => setTiktokUrl(e.target.value)}
                        placeholder="https://www.tiktok.com/@..."
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                  </div>
                </section>

                <section className="p-4 rounded-xl bg-[#090807] border border-[#D4AF6A]/35 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF6A]">
                    <Link2 className="w-4 h-4" />
                    <span>
                      {isAr
                        ? 'الرابط الخارجي الخاص بإدارة المنصة (احفظه لديك — مخفي تماماً عن العملاء)'
                        : 'Private External Admin URL (Bookmark this — hidden from customers)'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <code
                      dir="ltr"
                      className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[#12100E] border border-[#2D261E] text-xs font-mono-tabular text-[#F5EFE6] break-all select-all"
                    >
                      {externalAdminUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(externalAdminUrl).catch(() => undefined);
                        setCopiedExternalUrl(true);
                        setTimeout(() => setCopiedExternalUrl(false), 2200);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285]"
                    >
                      {copiedExternalUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>
                        {copiedExternalUrl
                          ? isAr
                            ? 'تم النسخ'
                            : 'Copied'
                          : isAr
                          ? 'نسخ الرابط'
                          : 'Copy Link'}
                      </span>
                    </button>
                  </div>
                </section>

                <section className="p-4 sm:p-5 rounded-xl bg-[#090807] border border-[#D4AF6A]/45 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#D4AF6A]">
                      <Film className="w-4 h-4" />
                      <span>
                        {isAr
                          ? 'الفيديوهات الإعلانية للمنصة (فيديوهان × 30 ثانية — صوت عربي رجولي واضح جداً)'
                          : '2 Promotional Ad Videos (30s each — Clear Male Arabic Voiceover)'}
                      </span>
                    </div>
                    <a
                      href={promoPlayerUrlAll}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded bg-[#D4AF6A]/15 text-[#D4AF6A] hover:bg-[#D4AF6A]/25"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{isAr ? 'فتح صفحة الفيديوين معاً' : 'Open Both Ads Page'}</span>
                    </a>
                  </div>
                  <p className="text-[11px] text-[#A89D8D] leading-relaxed">
                    {isAr
                      ? 'فيديوهان إعلانيان منفصلان جاهزان للإعلانات الممولة على فيسبوك، إنستغرام، X، وتيك توك بصوت بشري عربي نقي ومفهوم ودقة HD.'
                      : 'Two distinct 30s HD commercials with natural male Arabic voiceover ready for Facebook, Instagram, X, and TikTok paid ads.'}
                  </p>

                  <div className="space-y-3">
                    {promoAds.map((ad) => (
                      <div
                        key={ad.num}
                        className="p-3.5 rounded-xl bg-[#12100E] border border-[#2D261E] space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-extrabold text-[#F5EFE6]">
                            {isAr ? ad.titleAr : ad.titleEn}
                          </div>
                          <span className="text-[11px] font-mono-tabular px-2 py-0.5 rounded bg-[#D4AF6A]/15 text-[#D4AF6A]">
                            MP4 · 1280×720 · 30s
                          </span>
                        </div>
                        <p className="text-[11px] text-[#A89D8D]">
                          {isAr ? ad.descAr : ad.descEn}
                        </p>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPromoAdOpenNum((cur) => (cur === ad.num ? null : ad.num))
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                          >
                            <PlayCircle className="w-4 h-4" />
                            <span>
                              {promoAdOpenNum === ad.num
                                ? isAr
                                  ? 'إخفاء المشاهدة'
                                  : 'Hide Video'
                                : isAr
                                ? `مشاهدة الإعلان ${ad.num}`
                                : `Watch Ad #${ad.num}`}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={promoAdDownloadingNum !== null}
                            onClick={() =>
                              void handleDownloadPromoAdMp4(ad.num, ad.apiPath, ad.filename)
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#090807] border border-[#D4AF6A]/50 hover:border-[#D4AF6A] text-xs font-bold text-[#D4AF6A] disabled:opacity-60"
                          >
                            {promoAdDownloadingNum === ad.num ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                            <span>
                              {promoAdDownloadingNum === ad.num
                                ? isAr
                                  ? 'جاري التنزيل...'
                                  : 'Downloading...'
                                : isAr
                                ? `تنزيل الإعلان ${ad.num} (MP4)`
                                : `Download Ad #${ad.num} MP4`}
                            </span>
                          </button>

                          <a
                            href={ad.playerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#090807] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#F5EFE6]"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#D4AF6A]" />
                            <span>{isAr ? `صفحة الإعلان ${ad.num}` : `Ad #${ad.num} Page`}</span>
                          </a>

                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(ad.mp4Url);
                                setCopiedPromoUrlNum(ad.num);
                                setTimeout(() => setCopiedPromoUrlNum(null), 2200);
                              } catch {
                                // ignore clipboard errors
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#090807] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#A89D8D] hover:text-[#F5EFE6]"
                          >
                            {copiedPromoUrlNum === ad.num ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#D4AF6A]" />
                            )}
                            <span>
                              {copiedPromoUrlNum === ad.num
                                ? isAr
                                  ? 'تم النسخ'
                                  : 'Copied'
                                : isAr
                                ? 'نسخ رابط MP4'
                                : 'Copy MP4 URL'}
                            </span>
                          </button>
                        </div>

                        <div className="p-2.5 rounded-lg bg-[#090807] border border-[#29231B] text-[11px] text-[#A89D8D] space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{isAr ? 'رابط المشاهدة والتنزيل:' : 'Watch URL:'}</span>
                            <a
                              href={ad.playerUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              dir="ltr"
                              className="font-mono-tabular text-[#D4AF6A] underline break-all"
                            >
                              {ad.playerUrl}
                            </a>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{isAr ? 'رابط MP4 المباشر:' : 'Direct MP4 URL:'}</span>
                            <a
                              href={ad.mp4Url}
                              target="_blank"
                              rel="noopener noreferrer"
                              dir="ltr"
                              className="font-mono-tabular text-[#E6DCCB] underline break-all"
                            >
                              {ad.mp4Url}
                            </a>
                          </div>
                        </div>

                        {promoAdOpenNum === ad.num && (
                          <div className="rounded-xl overflow-hidden border border-[#29231B] bg-black">
                            <video
                              key={ad.apiPath}
                              src={ad.apiPath}
                              controls
                              autoPlay
                              playsInline
                              preload="metadata"
                              className="w-full aspect-video bg-black"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                {saveError && (
                  <div className="p-3 rounded-lg bg-red-950/60 border border-red-800/60 text-xs text-red-200">
                    {saveError}
                  </div>
                )}
                {saveMessage && (
                  <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-700/60 text-xs text-emerald-200">
                    {saveMessage}
                  </div>
                )}

                <div className="flex items-center justify-end gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 rounded-lg bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] disabled:opacity-60"
                  >
                    {saving ? '...' : isAr ? 'حفظ التغييرات' : 'Save Changes'}
                  </button>
                </div>
              </form>
            )}

            {tab === 'channels' && (
              <form
                key="admin-in-tab-change-passcode"
                autoComplete="off"
                onSubmit={handleInTabChangePasscode}
                className="mt-6 p-5 rounded-xl bg-[#090807] border border-[#D4AF6A]/40 space-y-4 max-w-2xl"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#D4AF6A]">
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {isAr ? 'تغيير كلمة مرور إدارة المنصة' : 'Change Platform Admin Passcode'}
                  </span>
                </div>
                <p className="text-[11px] text-[#A89D8D] leading-relaxed">
                  {isAr
                    ? 'أدخل كلمة المرور الحالية ثم كلمة المرور الجديدة وتأكيدها لحفظها فوراً في الخادم والسحابة.'
                    : 'Enter your current passcode, new passcode, and confirmation to update immediately.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="admin-intab-old-passcode"
                      className="block text-[11px] text-[#E6DCCB] mb-1"
                    >
                      {isAr ? 'كلمة المرور الحالية' : 'Current Passcode'}
                    </label>
                    <div className="relative">
                      <input
                        id="admin-intab-old-passcode"
                        name="admin_intab_old_passcode"
                        type={showInTabOldPasscode ? 'text' : 'password'}
                        autoComplete="off"
                        required
                        dir="ltr"
                        value={inTabOldPasscode}
                        onChange={(e) => setInTabOldPasscode(e.target.value)}
                        placeholder="••••••"
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg ps-3 pe-9 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowInTabOldPasscode((p) => !p)}
                        aria-label={isAr ? 'إظهار/إخفاء' : 'Toggle visibility'}
                        className="absolute inset-y-0 end-2 flex items-center text-[#A89D8D] hover:text-[#D4AF6A]"
                      >
                        {showInTabOldPasscode ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-intab-new-passcode"
                      className="block text-[11px] text-[#E6DCCB] mb-1"
                    >
                      {isAr ? 'كلمة المرور الجديدة (6+)' : 'New Passcode (6+)'}
                    </label>
                    <div className="relative">
                      <input
                        id="admin-intab-new-passcode"
                        name="admin_intab_new_passcode"
                        type={showInTabNewPasscode ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        dir="ltr"
                        value={inTabNewPasscode}
                        onChange={(e) => setInTabNewPasscode(e.target.value)}
                        placeholder="••••••"
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg ps-3 pe-9 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowInTabNewPasscode((p) => !p)}
                        aria-label={isAr ? 'إظهار/إخفاء' : 'Toggle visibility'}
                        className="absolute inset-y-0 end-2 flex items-center text-[#A89D8D] hover:text-[#D4AF6A]"
                      >
                        {showInTabNewPasscode ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-intab-confirm-passcode"
                      className="block text-[11px] text-[#E6DCCB] mb-1"
                    >
                      {isAr ? 'تأكيد كلمة المرور الجديدة' : 'Confirm New Passcode'}
                    </label>
                    <input
                      id="admin-intab-confirm-passcode"
                      name="admin_intab_confirm_passcode"
                      type={showInTabNewPasscode ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      dir="ltr"
                      value={inTabConfirmPasscode}
                      onChange={(e) => setInTabConfirmPasscode(e.target.value)}
                      placeholder="••••••"
                      className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>
                </div>

                {inTabPasscodeErr && (
                  <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-800/60 text-xs text-red-200">
                    {inTabPasscodeErr}
                  </div>
                )}
                {inTabPasscodeMsg && (
                  <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-700/60 text-xs text-emerald-200">
                    {inTabPasscodeMsg}
                  </div>
                )}

                <div className="flex items-center justify-end">
                  <button
                    type="submit"
                    disabled={inTabPasscodeBusy}
                    className="px-5 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] disabled:opacity-60"
                  >
                    {inTabPasscodeBusy
                      ? '...'
                      : isAr
                      ? 'حفظ كلمة المرور الجديدة'
                      : 'Save New Passcode'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
