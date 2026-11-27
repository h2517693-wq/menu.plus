import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  activatePreviewPlan,
  capturePayPalOrder,
  createPayPalOrder,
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

  const paypalContainerRef = useRef<HTMLDivElement | null>(null);
  const renderedKeyRef = useRef<string>('');
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId) || SUBSCRIPTION_PLANS[1];
  const price = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
  const isAr = lang === 'ar';

  const prepareHostedCheckout = useCallback(async () => {
    if (!config.paypalClientId || !config.paypalSecretConfigured) return;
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
        returnUrl: originUrl,
        cancelUrl: originUrl,
      });
      if (res.orderId && res.approvalUrl) {
        setHostedOrder({ orderId: res.orderId, approvalUrl: res.approvalUrl });
      }
    } catch {
      // Inline SDK buttons still work even if pre-fetch didn't return an approval link
    } finally {
      setPreparingHosted(false);
    }
  }, [
    token,
    restaurant.id,
    planId,
    billingCycle,
    config.paypalClientId,
    config.paypalSecretConfigured,
  ]);

  useEffect(() => {
    if (!open) {
      renderedKeyRef.current = '';
      setHostedOrder(null);
      return;
    }
    setError('');
    setNotice('');
    setDone(false);
    prepareHostedCheckout();
  }, [open, planId, billingCycle, prepareHostedCheckout]);

  useEffect(() => {
    if (
      !open ||
      !config.paypalClientId ||
      !config.paypalSecretConfigured ||
      !paypalContainerRef.current
    ) {
      return;
    }

    const renderKey = `${restaurant.id}:${planId}:${billingCycle}:${config.paypalClientId}`;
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
              returnUrl: originUrl,
              cancelUrl: originUrl,
            });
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
              });
              setDone(true);
              onSuccessRef.current(captured.restaurant);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'تعذر تأكيد الدفع عبر PayPal.');
            } finally {
              setLoading(false);
            }
          },
          onCancel: () => {
            setNotice(
              isAr
                ? 'أُغلقت نافذة الدفع المنبثقة. إذا أُغلقت تلقائياً داخل المعاينة، استخدم زر «فتح بوابة الدفع في نافذة مستقلة» بالأسفل لإدخال البطاقة براحتك.'
                : 'Checkout window closed. If your browser blocked the popup inside the preview, use the standalone checkout button below.'
            );
          },
          onError: () => {
            setNotice(
              isAr
                ? 'تعذر فتح نافذة البطاقة المضمّنة داخل الإطار. يمكنك إتمام الدفع بالبطاقة فوراً عبر زر «فتح بوابة الدفع في نافذة مستقلة» بالأسفل.'
                : 'Inline popup could not stay open inside the embedded frame. Use the standalone checkout link below to pay with card or PayPal.'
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
    config.paypalClientId,
    config.paypalSecretConfigured,
    token,
    restaurant.id,
    planId,
    billingCycle,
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
      });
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

  const handleSandboxActivate = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await activatePreviewPlan(token, {
        restaurantId: restaurant.id,
        planId,
        billingCycle,
      });
      setDone(true);
      onSuccessRef.current(res.restaurant);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تفعيل الباقة.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-[#12100E] border border-[#2D261E] rounded-2xl overflow-hidden shadow-2xl my-8 relative">
        {/* Menu Plus Obsidian & Champagne Gold Top Strip */}
        <div className="bg-[#191612] px-6 py-5 text-[#F5EFE6] flex items-center justify-between gap-4 border-b border-[#D4AF6A]/45">
          <div>
            <div className="text-[11px] font-semibold text-[#D4AF6A] tracking-wide">
              MENU PLUS · SECURE CHECKOUT
            </div>
            <h3 className="text-xl font-extrabold mt-0.5 text-[#F5EFE6]">
              {isAr ? 'بوابة الدفع وإتمام الاشتراك' : 'Subscription Checkout'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-2 rounded-xl bg-[#12100E] border border-[#2D261E] text-[#A89D8D] hover:text-[#F5EFE6] hover:border-[#D4AF6A] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-7">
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
                  <span className="text-2xl font-extrabold text-[#D4AF6A]">${price.toFixed(2)}</span>
                  <span className="block text-[11px] font-semibold text-[#A89D8D]">USD</span>
                </div>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-300 font-medium">
                  {error}
                </div>
              )}

              {notice && (
                <div className="p-3.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-200 font-medium leading-relaxed">
                  {notice}
                </div>
              )}

              {config.paypalClientId && config.paypalSecretConfigured ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/35 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#D4AF6A]">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          {isAr
                            ? `بوابة الدفع جاهزة (${config.paypalMode === 'live' ? 'دفع فعلي Live' : 'تجريبي'})`
                            : `Checkout Ready (${config.paypalMode})`}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#E6DCCB]">
                        <Lock className="w-3 h-3 text-[#D4AF6A]" />
                        <span>SSL</span>
                      </span>
                    </div>
                    <p className="text-xs text-[#E6DCCB] leading-relaxed">
                      {isAr
                        ? 'اختر الدفع عبر PayPal أو البطاقة البنكية (Visa / Mastercard). وفي حال أُغلقت نافذة البطاقة داخل الإطار، استخدم زر النافذة المستقلة بالأسفل.'
                        : 'Pay with PayPal or Visa / Mastercard. If the inline card popup is blocked inside this frame, use the standalone checkout link below.'}
                    </p>
                  </div>

                  {!sdkReady && !error && (
                    <div className="py-3 text-center text-xs text-[#A89D8D]">
                      {isAr ? 'جاري تحميل أزرار PayPal والبطاقة البنكية...' : 'Loading PayPal & Card checkout...'}
                    </div>
                  )}

                  <div ref={paypalContainerRef} className="min-h-[96px] rounded-xl bg-white/95 p-2" />

                  {/* Reliable Standalone Checkout Fallback for Iframe / Card Popups */}
                  <div className="p-4 rounded-xl bg-[#191612] border border-[#2D261E] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#F5EFE6] flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4 text-[#D4AF6A]" />
                        <span>
                          {isAr
                            ? 'الدفع في نافذة مستقلة (PayPal أو البطاقة البنكية)'
                            : 'Standalone Checkout Page (PayPal / Card)'}
                        </span>
                      </span>
                    </div>
                    <p className="text-[11px] text-[#A89D8D] leading-relaxed">
                      {isAr
                        ? 'افتح صفحة PayPal الرسمية في تبويب مستقل لإدخال بيانات البطاقة دون انقطاع، ثم اضغط «تأكيد الدفع وتفعيل الباقة».'
                        : 'Open PayPal’s full hosted page in a clean browser tab to enter card details uninterrupted, then click Verify & Activate.'}
                    </p>

                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      {hostedOrder?.approvalUrl ? (
                        <a
                          href={hostedOrder.approvalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-2.5 px-3 rounded-xl bg-[#D4AF6A] hover:bg-[#E2C285] text-[#090807] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{isAr ? 'فتح صفحة الدفع الكاملة الآن' : 'Open Full Checkout Page'}</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled={preparingHosted}
                          onClick={prepareHostedCheckout}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-[#D4AF6A] hover:bg-[#E2C285] text-[#090807] text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${preparingHosted ? 'animate-spin' : ''}`} />
                          <span>
                            {preparingHosted
                              ? isAr
                                ? 'جاري تجهيز الرابط...'
                                : 'Preparing link...'
                              : isAr
                              ? 'تجهيز رابط الدفع المباشر'
                              : 'Prepare Direct Checkout Link'}
                          </span>
                        </button>
                      )}

                      {hostedOrder && (
                        <button
                          type="button"
                          disabled={verifyingHosted}
                          onClick={handleVerifyHostedOrder}
                          className="flex-1 py-2.5 px-3 rounded-xl border border-[#D4AF6A]/60 bg-[#D4AF6A]/15 hover:bg-[#D4AF6A] hover:text-[#090807] text-[#D4AF6A] text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {verifyingHosted
                              ? isAr
                                ? 'جاري التحقق...'
                                : 'Verifying...'
                              : isAr
                              ? 'تأكيد الدفع وتفعيل الباقة'
                              : 'Verify & Activate Plan'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-amber-950/45 border border-amber-500/35 text-xs text-[#E6DCCB] space-y-2 leading-relaxed">
                    <div className="flex items-center gap-2 font-bold text-[#D4AF6A]">
                      <CreditCard className="w-4 h-4" />
                      <span>{isAr ? 'تفعيل الباقة الفوري' : 'Instant Plan Activation'}</span>
                    </div>
                    <p>
                      {isAr
                        ? 'يمكنك تفعيل الباقة الآن بالوضع التجريبي لمعاينة جميع المزايا وإزالة عبارة «طُوّر بواسطة Menu Plus» من قائمتك.'
                        : 'Activate this plan in preview mode to unlock all features and remove "Powered by Menu Plus" from your menu.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleSandboxActivate}
                    className="w-full py-3 px-4 rounded-xl bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] disabled:opacity-60 transition-colors"
                  >
                    {loading
                      ? isAr
                        ? 'جاري التفعيل...'
                        : 'Activating...'
                      : isAr
                      ? `تفعيل الباقة الآن ($${price.toFixed(2)})`
                      : `Activate Plan Now ($${price.toFixed(2)})`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
