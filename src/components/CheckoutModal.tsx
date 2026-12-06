import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import {
  capturePayPalOrder,
  createPayPalOrder,
  validatePayPalPromo,
} from '../lib/api';
import {
  SUBSCRIPTION_PLANS,
  type BillingCycle,
  type Language,
  type PlanId,
  type PublicPlatformConfig,
  type Restaurant,
} from '../types';

interface CheckoutModalProps {
  open: boolean;
  lang: Language;
  token: string;
  restaurant: Restaurant;
  planId: PlanId;
  billingCycle: BillingCycle;
  config: PublicPlatformConfig;
  onClose: () => void;
  onSuccess: (updatedRestaurant: Restaurant) => void;
}

declare global {
  interface Window {
    paypal?: {
      Buttons: (opts: {
        createOrder: () => Promise<string>;
        onApprove: (data: { orderID: string }) => Promise<void>;
        onCancel?: () => void;
        onError: (err: unknown) => void;
        style?: Record<string, string | number>;
      }) => { render: (el: HTMLElement) => Promise<void> };
    };
  }
}

export function CheckoutModal({
  open,
  lang,
  token,
  restaurant,
  planId,
  billingCycle,
  config,
  onClose,
  onSuccess,
}: CheckoutModalProps) {
  const [loading, setLoading] = useState(false);
  const [sdkReady, setSdkReady] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [done, setDone] = useState(false);

  const [hostedOrder, setHostedOrder] = useState<{
    orderId: string;
    approvalUrl: string;
  } | null>(null);
  const [preparingHosted, setPreparingHosted] = useState(false);
  const [verifyingHosted, setVerifyingHosted] = useState(false);
  const [autoPollingHosted, setAutoPollingHosted] = useState(false);
  const [showAltCheckout, setShowAltCheckout] = useState(false);
  const [paymentGateway, setPaymentGateway] = useState<'paypal' | 'shamcash'>('paypal');

  const [promoInput, setPromoInput] = useState('');
  const [promoChecking, setPromoChecking] = useState(false);
  const [promoError, setPromoError] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountPercent: number;
    originalAmount: number;
    discountAmount: number;
    finalAmount: number;
    note?: string;
  } | null>(null);

  const paypalContainerRef = useRef<HTMLDivElement | null>(null);
  const renderedKeyRef = useRef<string>('');
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId) || SUBSCRIPTION_PLANS[1];
  const price = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
  const effectivePrice = appliedPromo ? appliedPromo.finalAmount : price;
  const activePromoCode = appliedPromo?.code;
  const isAr = lang === 'ar';

  const isPayPalReady = Boolean(
    config.paypalClientId && config.paypalSecretConfigured && !config.paypalDetached
  );

  const savePendingPayPalOrder = useCallback(
    (orderId: string, promoCodeUsed?: string) => {
      try {
        window.localStorage.setItem(
          'menuplus_pending_paypal',
          JSON.stringify({
            orderId,
            restaurantId: restaurant.id,
            planId,
            billingCycle,
            promoCode: promoCodeUsed || undefined,
            createdAt: Date.now(),
          })
        );
      } catch {
        // Ignore storage errors
      }
    },
    [restaurant.id, planId, billingCycle]
  );

  const clearPendingPayPalOrder = useCallback(() => {
    try {
      window.localStorage.removeItem('menuplus_pending_paypal');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const prepareHostedCheckout = useCallback(
    async (promoOverride?: string) => {
      if (!isPayPalReady) return;
      const promoToSend = promoOverride !== undefined ? promoOverride : activePromoCode;
      setPreparingHosted(true);
      try {
        const originUrl =
          typeof window !== 'undefined' && /^https?:/.test(window.location.origin)
            ? window.location.origin
            : undefined;
        const res = await createPayPalOrder(token, {
          restaurantId: restaurant.id,
          planId,
          billingCycle,
          promoCode: promoToSend || undefined,
          returnUrl: originUrl ? `${originUrl}/?paypal_return=1` : undefined,
          cancelUrl: originUrl ? `${originUrl}/?paypal_cancel=1` : undefined,
        });
        if (res.orderId) {
          savePendingPayPalOrder(res.orderId, promoToSend);
        }
        if (res.orderId && res.approvalUrl) {
          setHostedOrder({ orderId: res.orderId, approvalUrl: res.approvalUrl });
        }
      } catch {
        // Inline SDK buttons still work even if pre-fetch didn't return an approval link
      } finally {
        setPreparingHosted(false);
      }
    },
    [token, restaurant.id, planId, billingCycle, activePromoCode, isPayPalReady, savePendingPayPalOrder]
  );

  useEffect(() => {
    if (!open) {
      renderedKeyRef.current = '';
      setHostedOrder(null);
      setAutoPollingHosted(false);
      setShowAltCheckout(false);
      setPaymentGateway('paypal');
      setPromoInput('');
      setPromoError('');
      setAppliedPromo(null);
      return;
    }
    setError('');
    setNotice('');
    setDone(false);
    setAutoPollingHosted(false);
    setShowAltCheckout(false);
    setPaymentGateway('paypal');
    setPromoError('');
    prepareHostedCheckout();
  }, [open, planId, billingCycle, prepareHostedCheckout]);

  const handleApplyPromo = async () => {
    const clean = promoInput.trim().toUpperCase();
    if (!clean) {
      setPromoError(isAr ? 'أدخل كود الخصم أولاً.' : 'Enter a promo code first.');
      return;
    }
    setPromoChecking(true);
    setPromoError('');
    setError('');
    try {
      const res = await validatePayPalPromo(token, {
        planId,
        billingCycle,
        promoCode: clean,
      });
      setAppliedPromo({
        code: res.code,
        discountPercent: res.discountPercent,
        originalAmount: res.originalAmount,
        discountAmount: res.discountAmount,
        finalAmount: res.finalAmount,
        note: res.note,
      });
      setPromoInput(res.code);
      setHostedOrder(null);
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'كود الخصم غير صالح.'
          : 'Invalid promo code.'
      );
    } finally {
      setPromoChecking(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError('');
    setHostedOrder(null);
  };

  // Automatic verification on tab return / focus / interval when using external fallback
  useEffect(() => {
    if (!open || done || !hostedOrder?.orderId || !autoPollingHosted) return;
    let active = true;
    let busy = false;

    const tryAutoCapture = async () => {
      if (!active || busy) return;
      busy = true;
      try {
        const captured = await capturePayPalOrder(token, {
          orderId: hostedOrder.orderId,
          restaurantId: restaurant.id,
          planId,
          billingCycle,
          promoCode: activePromoCode,
        });
        if (!active) return;
        clearPendingPayPalOrder();
        setDone(true);
        setAutoPollingHosted(false);
        setError('');
        setNotice('');
        onSuccessRef.current(captured.restaurant);
      } catch {
        // Still awaiting payment completion in PayPal — continue automatic silent checks
      } finally {
        busy = false;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void tryAutoCapture();
      }
    };
    const onFocus = () => {
      void tryAutoCapture();
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    const interval = window.setInterval(() => {
      void tryAutoCapture();
    }, 3000);

    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(interval);
    };
  }, [
    open,
    done,
    hostedOrder?.orderId,
    autoPollingHosted,
    token,
    restaurant.id,
    planId,
    billingCycle,
    activePromoCode,
    clearPendingPayPalOrder,
  ]);

  useEffect(() => {
    if (
      !open ||
      !isPayPalReady ||
      !paypalContainerRef.current
    ) {
      return;
    }

    const renderKey = `${restaurant.id}:${planId}:${billingCycle}:${config.paypalClientId}:${activePromoCode || ''}`;
    // Prevent React re-renders from wiping out an already-open PayPal / Card form
    if (renderedKeyRef.current === renderKey && paypalContainerRef.current.childElementCount > 0) {
      return;
    }

    let cancelled = false;
    setSdkReady(false);

    const renderButtons = () => {
      if (cancelled || !window.paypal || !paypalContainerRef.current) return;
      paypalContainerRef.current.innerHTML = '';
      renderedKeyRef.current = renderKey;
      window.paypal
        .Buttons({
          style: {
            layout: 'vertical',
            color: 'gold',
            shape: 'rect',
            label: 'paypal',
            height: 46,
          },
          createOrder: async () => {
            setError('');
            setNotice('');
            const originUrl =
              typeof window !== 'undefined' && /^https?:/.test(window.location.origin)
                ? window.location.origin
                : undefined;
            const res = await createPayPalOrder(token, {
              restaurantId: restaurant.id,
              planId,
              billingCycle,
              promoCode: activePromoCode,
              returnUrl: originUrl ? `${originUrl}/?paypal_return=1` : undefined,
              cancelUrl: originUrl ? `${originUrl}/?paypal_cancel=1` : undefined,
            });
            if (res.orderId) {
              savePendingPayPalOrder(res.orderId, activePromoCode);
            }
            if (res.orderId && res.approvalUrl) {
              setHostedOrder({ orderId: res.orderId, approvalUrl: res.approvalUrl });
            }
            return res.orderId;
          },
          onApprove: async (data) => {
            setLoading(true);
            setError('');
            try {
              const captured = await capturePayPalOrder(token, {
                orderId: data.orderID,
                restaurantId: restaurant.id,
                planId,
                billingCycle,
                promoCode: activePromoCode,
              });
              clearPendingPayPalOrder();
              setDone(true);
              onSuccessRef.current(captured.restaurant);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'تعذر تأكيد الدفع عبر PayPal.');
            } finally {
              setLoading(false);
            }
          },
          onCancel: () => {
            setShowAltCheckout(true);
            setNotice(
              isAr
                ? 'تم إيقاف النافذة مؤقتاً. يمكنك إعادة الضغط على زر الدفع أعلاه أو استخدام رابط المتصفح البديل بالأسفل.'
                : 'Payment window closed. Click PayPal / Card above again or use the alternative checkout button below.'
            );
          },
          onError: () => {
            setShowAltCheckout(true);
            setNotice(
              isAr
                ? 'إذا لم تفتح نافذة البطاقة داخل متصفحك، يمكنك إتمام الدفع عبر الرابط السريع بالأسفل وسيتم تفعيل باقتك تلقائياً.'
                : 'If the inline card popup is blocked on your browser, use the quick link below and your plan will unlock automatically.'
            );
          },
        })
        .render(paypalContainerRef.current)
        .then(() => {
          if (!cancelled) setSdkReady(true);
        })
        .catch(() => {
          if (!cancelled) {
            setError(isAr ? 'تعذر عرض أزرار الدفع من PayPal.' : 'Could not render PayPal payment buttons.');
          }
        });
    };

    const expectedSrc = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(
      config.paypalClientId
    )}&currency=USD&intent=capture&enable-funding=card&disable-funding=paylater,venmo`;
    const existingScript = document.querySelector<HTMLScriptElement>('script[data-mp-paypal="true"]');

    if (window.paypal && existingScript?.src === expectedSrc) {
      renderButtons();
      return () => {
        cancelled = true;
      };
    }

    if (existingScript && existingScript.src !== expectedSrc) {
      existingScript.remove();
      delete window.paypal;
    }

    const script = document.createElement('script');
    script.src = expectedSrc;
    script.dataset.mpPaypal = 'true';
    script.async = true;
    script.onload = renderButtons;
    script.onerror = () => {
      if (!cancelled) {
        setError(isAr ? 'تعذر الاتصال بخادم الدفع من PayPal.' : 'Could not load PayPal SDK.');
      }
    };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [
    open,
    isPayPalReady,
    config.paypalClientId,
    token,
    restaurant.id,
    planId,
    billingCycle,
    activePromoCode,
    savePendingPayPalOrder,
    clearPendingPayPalOrder,
    isAr,
  ]);

  if (!open) return null;

  const handleVerifyHostedOrder = async () => {
    if (!hostedOrder) return;
    setVerifyingHosted(true);
    setError('');
    setNotice('');
    try {
      const captured = await capturePayPalOrder(token, {
        orderId: hostedOrder.orderId,
        restaurantId: restaurant.id,
        planId,
        billingCycle,
        promoCode: activePromoCode,
      });
      clearPendingPayPalOrder();
      setDone(true);
      onSuccessRef.current(captured.restaurant);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'لم يكتمل الدفع بعد، يرجى إتمامه في صفحة PayPal ثم الضغط مجدداً.'
          : 'Payment is not completed yet. Complete it in the PayPal tab then click verify.'
      );
    } finally {
      setVerifyingHosted(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/75 backdrop-blur-xs p-2.5 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-[#12100E] border border-[#2D261E] rounded-2xl overflow-hidden shadow-2xl my-auto">
        {/* Menu Plus Obsidian & Champagne Gold Top Strip */}
        <div className="bg-[#191612] px-4 sm:px-6 py-4 sm:py-5 text-[#F5EFE6] flex items-center justify-between gap-3 border-b border-[#D4AF6A]/45">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#D4AF6A] tracking-wide">
              MENU PLUS · SECURE CHECKOUT
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold mt-0.5 text-[#F5EFE6]">
              {isAr ? 'بوابة الدفع وإتمام الاشتراك' : 'Subscription Checkout'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-2 rounded-xl bg-[#12100E] border border-[#2D261E] text-[#A89D8D] hover:text-[#F5EFE6] hover:border-[#D4AF6A] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-7 max-h-[82vh] overflow-y-auto">
          {done ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-extrabold text-[#F5EFE6]">
                {isAr ? 'تم تفعيل اشتراكك بنجاح!' : 'Subscription Activated!'}
              </h3>
              <p className="text-sm text-[#A89D8D]">
                {isAr
                  ? `مطعم ${restaurant.name} يعمل الآن على ${plan.nameAr} وتمت إزالة عبارة «طُوّر بواسطة Menu Plus» تلقائياً.`
                  : `${restaurant.nameEn} is now active on ${plan.nameEn} with white-label branding enabled.`}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] transition-colors"
              >
                {isAr ? 'العودة للوحة التحكم' : 'Return to Dashboard'}
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Plan Summary Card */}
              <div className="p-4 rounded-2xl bg-[#191612] border border-[#2D261E] flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-[#D4AF6A]">
                    {isAr ? `مطعم: ${restaurant.name}` : `Restaurant: ${restaurant.nameEn}`}
                  </div>
                  <div className="text-base font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr ? plan.nameAr : plan.nameEn}
                  </div>
                  <div className="text-xs text-[#A89D8D] mt-0.5">
                    {billingCycle === 'annual'
                      ? isAr
                        ? 'اشتراك سنوي · تجديد كل 12 شهراً'
                        : 'Annual Plan · Billed yearly'
                      : isAr
                      ? 'اشتراك شهري · تجديد كل 30 يوماً'
                      : 'Monthly Plan · Billed monthly'}
                  </div>
                </div>
                <div className="text-end font-mono-tabular">
                  {appliedPromo && (
                    <span className="block text-xs text-[#A89D8D] line-through">
                      ${price.toFixed(2)}
                    </span>
                  )}
                  <span className="text-2xl font-extrabold text-[#D4AF6A]">
                    ${effectivePrice.toFixed(2)}
                  </span>
                  <span className="block text-[11px] font-semibold text-[#A89D8D]">USD</span>
                </div>
              </div>

              {/* Payment Gateway Selector: PayPal vs Sham Cash (Syria) */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-[#E6DCCB]">
                  {isAr ? 'اختر طريقة الدفع المناسبة' : 'Choose Payment Gateway'}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentGateway('paypal')}
                    className={`p-3 rounded-xl border text-start transition-all flex items-center gap-2.5 ${
                      paymentGateway === 'paypal'
                        ? 'bg-[#1F1A13] border-[#D4AF6A] shadow-md'
                        : 'bg-[#191612] border-[#2D261E] hover:border-[#D4AF6A]/45'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#003087] text-white flex items-center justify-center shrink-0 border border-sky-400/30">
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
                        <path
                          d="M7.5 19.5L9.1 9.5C9.2 8.8 9.8 8.2 10.5 8.2H15.1C17.6 8.2 19 9.5 18.6 11.9C18.2 14.3 16.3 15.6 13.7 15.6H11.5L10.8 19.5H7.5Z"
                          fill="#FFFFFF"
                        />
                        <path
                          d="M9.6 15.6L10.5 10.2C10.6 9.8 11 9.5 11.4 9.5H15.2C16.9 9.5 17.8 10.4 17.5 12C17.2 13.7 15.8 14.6 13.9 14.6H11.1L9.6 15.6Z"
                          fill="#38BDF8"
                        />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#F5EFE6] truncate">
                        {isAr ? 'باي بال / بطاقة' : 'PayPal / Card'}
                      </div>
                      <div className="text-[10px] text-[#D4AF6A] truncate">
                        {isAr ? 'تفعيل فوري ومباشر' : 'Instant Activation'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentGateway('shamcash')}
                    className={`p-3 rounded-xl border text-start transition-all flex items-center gap-2.5 ${
                      paymentGateway === 'shamcash'
                        ? 'bg-[#10221B] border-emerald-400 shadow-md'
                        : 'bg-[#191612] border-[#2D261E] hover:border-emerald-500/45'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-800 flex items-center justify-center shrink-0 border border-emerald-400/40">
                      <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none" aria-hidden="true">
                        <rect x="2" y="2" width="32" height="32" rx="8" fill="#064E3B" stroke="#34D399" strokeWidth="1.5" />
                        <path
                          d="M11 14C11 11.8 12.8 10 15 10H23C24.1 10 25 10.9 25 12C25 13.1 24.1 14 23 14H15.5C14.7 14 14 14.7 14 15.5C14 16.3 14.7 17 15.5 17H20.5C23 17 25 19 25 21.5C25 24 23 26 20.5 26H13C11.9 26 11 25.1 11 24C11 22.9 11.9 22 13 22H20.2C21 22 21.6 21.4 21.6 20.6C21.6 19.8 21 19.2 20.2 19.2H15C12.8 19.2 11 17.4 11 15.2V14Z"
                          fill="#FDE68A"
                        />
                        <circle cx="25.5" cy="9.5" r="2.2" fill="#34D399" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#F5EFE6] truncate">
                        {isAr ? 'شام كاش (سوريا)' : 'Sham Cash (Syria)'}
                      </div>
                      <div className="text-[10px] text-emerald-300 truncate">
                        {isAr ? 'قيد التطوير · قريباً' : 'Coming Soon'}
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Sham Cash (Syria) Coming Soon Notice */}
              {paymentGateway === 'shamcash' && (
                <div className="p-5 rounded-2xl bg-gradient-to-br from-[#0E1D17] to-[#12100E] border border-emerald-500/45 space-y-4 text-center">
                  <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-900 border border-emerald-400/50 flex items-center justify-center shadow-lg">
                    <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none" aria-label="Sham Cash Logo">
                      <rect x="3" y="3" width="42" height="42" rx="11" fill="#064E3B" stroke="#34D399" strokeWidth="2" />
                      <path
                        d="M15 18.5C15 15.5 17.5 13 20.5 13H30.5C32 13 33.2 14.2 33.2 15.7C33.2 17.2 32 18.4 30.5 18.4H21C19.8 18.4 19 19.3 19 20.4C19 21.5 19.8 22.3 21 22.3H27.5C30.8 22.3 33.5 25 33.5 28.3C33.5 31.6 30.8 34.3 27.5 34.3H17.5C16 34.3 14.8 33.1 14.8 31.6C14.8 30.1 16 28.9 17.5 28.9H27.1C28.2 28.9 29 28.1 29 27C29 25.9 28.2 25.1 27.1 25.1H20.5C17.5 25.1 15 22.6 15 19.6V18.5Z"
                        fill="#FDE68A"
                      />
                      <circle cx="34.5" cy="12" r="3" fill="#34D399" />
                    </svg>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs font-extrabold text-emerald-300 tracking-wide">
                      SHAM CASH · سوريا
                    </div>
                    <h4 className="text-base sm:text-lg font-extrabold text-[#F5EFE6]">
                      {isAr
                        ? 'بوابة شام كاش قيد التطوير — ستتوفر قريباً'
                        : 'Sham Cash Syria — Under Development & Coming Soon'}
                    </h4>
                    <p className="text-xs text-[#E6DCCB] leading-relaxed">
                      {isAr
                        ? 'نعمل حالياً على ربط وتفعيل الدفع المباشر عبر تطبيق شام كاش في الجمهورية العربية السورية لتسهيل اشتراكات المطاعم. هذه الميزة قيد التطوير وستنطلق قريباً جداً، ويمكنك حالياً إتمام اشتراكك فوراً عبر PayPal أو البطاقة البنكية.'
                        : 'We are currently completing direct technical integration with Sham Cash (Syria) to support instant local wallet subscriptions. It will launch very soon — please switch back to PayPal or Bank Card to activate immediately.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPaymentGateway('paypal')}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF6A] hover:bg-[#E2C285] text-[#090807] text-xs font-extrabold transition-colors"
                  >
                    {isAr ? 'المتابعة عبر PayPal / البطاقة البنكية' : 'Continue with PayPal / Card'}
                  </button>
                </div>
              )}

              {/* Promo / Discount Code Input (Active for PayPal) */}
              {isPayPalReady && paymentGateway === 'paypal' && (
                <div className="p-3.5 rounded-2xl bg-[#191612] border border-[#2D261E] space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#E6DCCB]">
                    <span className="inline-flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-[#D4AF6A]" />
                      <span>{isAr ? 'هل لديك كود خصم؟' : 'Have a promo code?'}</span>
                    </span>
                    {appliedPromo && (
                      <button
                        type="button"
                        onClick={handleRemovePromo}
                        className="text-[11px] text-rose-300 hover:underline font-semibold"
                      >
                        {isAr ? 'إزالة الكود' : 'Remove'}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={24}
                      disabled={promoChecking || loading || Boolean(appliedPromo)}
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder={isAr ? 'مثال: SAVE25' : 'e.g. SAVE25'}
                      className="flex-1 min-w-0 bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] uppercase focus:outline-none focus:border-[#D4AF6A] disabled:opacity-70"
                    />
                    {!appliedPromo && (
                      <button
                        type="button"
                        disabled={promoChecking || loading || !promoInput.trim()}
                        onClick={handleApplyPromo}
                        className="px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] disabled:opacity-50 shrink-0 transition-colors"
                      >
                        {promoChecking ? '...' : isAr ? 'تطبيق' : 'Apply'}
                      </button>
                    )}
                  </div>
                  {promoError && (
                    <div className="text-[11px] text-red-300 font-medium">{promoError}</div>
                  )}
                  {appliedPromo && (
                    <div className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-[11px] text-emerald-200 flex items-center justify-between gap-2">
                      <span>
                        {isAr
                          ? `تم تطبيق كود ${appliedPromo.code} — خصم ${appliedPromo.discountPercent}% (-$${appliedPromo.discountAmount.toFixed(2)})`
                          : `Promo ${appliedPromo.code} applied — ${appliedPromo.discountPercent}% off (-$${appliedPromo.discountAmount.toFixed(2)})`}
                      </span>
                      <span className="font-mono-tabular font-bold text-emerald-300 shrink-0">
                        ${appliedPromo.finalAmount.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {error && paymentGateway === 'paypal' && (
                <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-300 font-medium">
                  {error}
                </div>
              )}

              {notice && paymentGateway === 'paypal' && (
                <div className="p-3.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-200 font-medium leading-relaxed">
                  {notice}
                </div>
              )}

              {isPayPalReady ? (
                <div className={paymentGateway === 'paypal' ? 'space-y-4' : 'hidden'}>
                  <div className="p-3.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/35 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#D4AF6A]">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>
                          {isAr
                            ? 'دفع إلكتروني آمن عبر PayPal والبطاقة البنكية'
                            : 'Secured Digital Checkout (PayPal & Cards)'}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#E6DCCB] shrink-0">
                        <Lock className="w-3 h-3 text-[#D4AF6A]" />
                        <span>SSL</span>
                      </span>
                    </div>
                    <p className="text-xs text-[#E6DCCB] leading-relaxed">
                      {isAr
                        ? 'أكمل الدفع مباشرة من الأزرار بالأسفل (PayPal أو بطاقة Visa / Mastercard)، وسيتم تفعيل باقتك تلقائياً فور الدفع.'
                        : 'Pay directly below using PayPal or Visa / Mastercard; your subscription activates automatically once completed.'}
                    </p>
                  </div>

                  {!sdkReady && !error && (
                    <div className="py-3 text-center text-xs text-[#A89D8D]">
                      {isAr ? 'جاري تحميل أزرار PayPal والبطاقة البنكية...' : 'Loading PayPal & Card checkout...'}
                    </div>
                  )}

                  <div
                    ref={paypalContainerRef}
                    className="min-h-[96px] rounded-xl bg-white/95 p-2.5 sm:p-3 overflow-x-hidden"
                  />

                  {autoPollingHosted && (
                    <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400 shrink-0" />
                        <span>
                          {isAr
                            ? 'بانتظار إتمام الدفع — سيتم التفعيل تلقائياً فور نجاح العملية...'
                            : 'Awaiting payment completion — plan will activate automatically...'}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={verifyingHosted}
                        onClick={handleVerifyHostedOrder}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shrink-0"
                      >
                        {verifyingHosted ? '...' : isAr ? 'تحقق الآن' : 'Check'}
                      </button>
                    </div>
                  )}

                  {/* Subtle Mobile Browser Fallback Toggle (Only shown if inline popup has issues) */}
                  <div className="pt-1 text-center">
                    {!showAltCheckout ? (
                      <button
                        type="button"
                        onClick={() => setShowAltCheckout(true)}
                        className="text-[11px] text-[#A89D8D] hover:text-[#D4AF6A] underline"
                      >
                        {isAr
                          ? 'مشكلة في فتح نافذة الدفع على الجوال؟ اضغط هنا للرابط السريع'
                          : 'Trouble opening card sheet on mobile? Use direct link'}
                      </button>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] text-start space-y-2.5">
                        <div className="text-xs font-bold text-[#F5EFE6] flex items-center gap-1.5">
                          <CreditCard className="w-4 h-4 text-[#D4AF6A]" />
                          <span>
                            {isAr ? 'رابط دفع بديل للجوال (تفعيل تلقائي)' : 'Mobile Fallback Checkout (Auto-Activates)'}
                          </span>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          {hostedOrder?.approvalUrl ? (
                            <a
                              href={hostedOrder.approvalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setAutoPollingHosted(true)}
                              className="flex-1 py-2.5 px-3 rounded-xl bg-[#D4AF6A] hover:bg-[#E2C285] text-[#090807] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>{isAr ? 'إتمام الدفع بالمتصفح' : 'Pay in Browser'}</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              disabled={preparingHosted}
                              onClick={() => prepareHostedCheckout()}
                              className="flex-1 py-2.5 px-3 rounded-xl bg-[#D4AF6A] hover:bg-[#E2C285] text-[#090807] text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${preparingHosted ? 'animate-spin' : ''}`} />
                              <span>{preparingHosted ? '...' : isAr ? 'تجهيز رابط الدفع' : 'Prepare Link'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : paymentGateway === 'paypal' ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-amber-950/45 border border-amber-500/35 text-xs text-[#E6DCCB] space-y-2.5 leading-relaxed">
                    <div className="flex items-center gap-2 font-bold text-[#D4AF6A]">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>
                        {isAr
                          ? 'بوابة الدفع PayPal مفصولة أو بانتظار مفاتيح الإنتاج'
                          : 'PayPal Gateway Detached / Awaiting Live Credentials'}
                      </span>
                    </div>
                    <p>
                      {isAr
                        ? 'تم فصل مفاتيح PayPal API من بيئة التطوير مؤقتاً للحماية. لا يمكن تفعيل أي باقة مدفوعة مجاناً؛ يرجى ربط PAYPAL_CLIENT_ID و PAYPAL_CLIENT_SECRET على الاستضافة لإتمام الدفع والتحقق الآمن.'
                        : 'PayPal credentials are currently detached from this environment. Paid plans cannot be activated without a verified PayPal payment; attach PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET on the host server to accept payments.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#191612] border border-[#2D261E] text-[#F5EFE6] text-xs font-bold hover:border-[#D4AF6A] transition-colors"
                  >
                    {isAr ? 'إغلاق والعودة للوحة التحكم' : 'Close & Return'}
                  </button>
                </div>
              ) : null}
            </div>
          )}

          <div className="pt-2 border-t border-[#29231B] text-[11px] text-center text-[#A89D8D]">
            {isAr ? 'بإتمام الدفع فإنك توافق على ' : 'By completing payment, you agree to our '}
            <a
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#D4AF6A] underline hover:text-[#E2C285]"
            >
              {isAr ? 'الشروط والأحكام وسياسة الاسترجاع' : 'Terms, Subscriptions & Refund Policy'}
            </a>
            {isAr ? ' و' : ' & '}
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#D4AF6A] underline hover:text-[#E2C285]"
            >
              {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
            </a>
            .
          </div>
        </div>
      </div>
    </div>
  );
}
