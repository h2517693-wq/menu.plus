import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bluetooth,
  CheckCircle2,
  Languages,
  Pause,
  Play,
  Printer,
  RefreshCw,
  Usb,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { ackPrinterBridgeJob, pollPrinterBridge } from '../lib/api';
import { playOrderAlertSound } from '../lib/soundAlerts';
import {
  buildEscPosReceiptBytes,
  buildOrderFromCloudPrintJob,
  getBrowserHardwarePrintSupport,
  pairSerialThermalPrinter,
  pairUsbThermalPrinter,
  printDepartmentTicketsViaSystemFrame,
  printReceiptTextViaSystemFrame,
  printViaSystemThermalFrame,
  sendBytesOverSerial,
  sendBytesOverWebUsb,
  sendEscPosBase64ToSerial,
  sendEscPosBase64ToWebUsb,
} from '../lib/thermalPrinter';
import type { CloudPrintJob, KitchenDepartment, Language, PrinterConfig, Restaurant } from '../types';

interface PrinterBridgeViewProps {
  pairingToken: string;
  lang: Language;
  onToggleLang: () => void;
  onBackHome: () => void;
}

type HardwareMode = 'usb' | 'serial' | 'system';

export function PrinterBridgeView({
  pairingToken,
  lang,
  onToggleLang,
  onBackHome,
}: PrinterBridgeViewProps) {
  const isAr = lang === 'ar';
  const hw = getBrowserHardwarePrintSupport();

  const [activeToken, setActiveToken] = useState(pairingToken);
  const [restaurantInfo, setRestaurantInfo] = useState<Pick<
    Restaurant,
    'id' | 'name' | 'nameEn' | 'currency'
  > | null>(null);
  const [printers, setPrinters] = useState<PrinterConfig[]>([]);
  const [departments, setDepartments] = useState<KitchenDepartment[]>([]);
  const [pendingJobs, setPendingJobs] = useState<CloudPrintJob[]>([]);
  const [recentJobs, setRecentJobs] = useState<CloudPrintJob[]>([]);
  const [hardwareMode, setHardwareMode] = useState<HardwareMode>(hw.webUsb ? 'usb' : 'system');
  const [pairedPrinterLabel, setPairedPrinterLabel] = useState<string>('');
  const [usbIds, setUsbIds] = useState<{ vendorId?: number; productId?: number }>({});
  const [autoRunning, setAutoRunning] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [lastSyncAt, setLastSyncAt] = useState<string>('');
  const [busyJobId, setBusyJobId] = useState<string | null>(null);

  const inFlightJobIdsRef = useRef<Set<string>>(new Set());

  const buildJobPrinterCfg = useCallback(
    (job: CloudPrintJob): PrinterConfig => ({
      id: job.printerId,
      registered: true,
      printerName: job.departmentName || job.printerName || 'POS Printer',
      connectionType: hardwareMode,
      paperWidth: job.paperWidth || '80mm',
      autoPrintNewOrders: true,
      autoCut: true,
      copies: Math.max(1, Math.min(5, job.copies || 1)),
      ticketMode: job.isCashier || job.ticketMode === 'customer' ? 'customer' : 'kitchen',
      showItemPrices: Boolean(job.isCashier || job.ticketMode === 'customer'),
      usbVendorId: usbIds.vendorId,
      usbProductId: usbIds.productId,
      serialBaudRate: 9600,
    }),
    [hardwareMode, usbIds.productId, usbIds.vendorId]
  );

  const buildJobRestaurantInfo = useCallback(
    () => ({
      id: restaurantInfo?.id || 'pos',
      name: restaurantInfo?.name || 'Menu Plus',
      nameEn: restaurantInfo?.nameEn || restaurantInfo?.name || 'Menu Plus',
      phone: '',
      whatsappNumber: '',
      address: '',
      logoUrl: '',
      currency: restaurantInfo?.currency || '$',
    }),
    [restaurantInfo]
  );

  const dispatchSingleJob = useCallback(
    async (job: CloudPrintJob, modeOverride?: HardwareMode) => {
      const mode = modeOverride || hardwareMode;
      setBusyJobId(job.id);
      setStatusError('');
      try {
        const jobOrder = buildOrderFromCloudPrintJob(job, restaurantInfo);
        const restInfo = buildJobRestaurantInfo();
        const cfg = buildJobPrinterCfg(job);

        if (mode === 'usb') {
          if (!job.escposIsRaster && jobOrder) {
            const bytes = buildEscPosReceiptBytes(jobOrder, restInfo, lang, cfg);
            await sendBytesOverWebUsb(bytes, cfg);
          } else {
            await sendEscPosBase64ToWebUsb(job.escposBase64, cfg);
          }
        } else if (mode === 'serial') {
          if (!job.escposIsRaster && jobOrder) {
            const bytes = buildEscPosReceiptBytes(jobOrder, restInfo, lang, cfg);
            await sendBytesOverSerial(bytes, cfg);
          } else {
            await sendEscPosBase64ToSerial(job.escposBase64, cfg);
          }
        } else if (jobOrder) {
          await printViaSystemThermalFrame(jobOrder, restInfo, lang, cfg);
        } else {
          await printReceiptTextViaSystemFrame(
            job.receiptText || `Order #${job.orderNumber}`,
            `${restaurantInfo?.name || 'Menu Plus'} — ${job.departmentName ? `${job.departmentName} · ` : ''}#${job.orderNumber}`,
            job.paperWidth || '80mm',
            job.copies || 1
          );
        }

        await ackPrinterBridgeJob(activeToken, job.id);
        setPendingJobs((prev) => prev.filter((j) => j.id !== job.id));
        setRecentJobs((prev) =>
          prev.map((j) =>
            j.id === job.id ? { ...j, status: 'printed', printedAt: new Date().toISOString() } : j
          )
        );
        setStatusNotice(
          isAr
            ? `تمت طباعة وتأكيد الطلب #${job.orderNumber}${job.departmentName ? ` (${job.departmentName})` : ''} بنجاح.`
            : `Printed & acknowledged order #${job.orderNumber}.`
        );
      } catch (err) {
        setStatusError(
          err instanceof Error
            ? err.message
            : isAr
            ? `تعذر طباعة الطلب #${job.orderNumber}`
            : `Failed to print #${job.orderNumber}`
        );
      } finally {
        setBusyJobId(null);
      }
    },
    [activeToken, buildJobPrinterCfg, buildJobRestaurantInfo, hardwareMode, isAr, lang, restaurantInfo]
  );

  const handleBatchPrintPendingSystem = useCallback(async () => {
    const structured = pendingJobs
      .map((job) => ({ job, order: buildOrderFromCloudPrintJob(job, restaurantInfo) }))
      .filter((x): x is { job: CloudPrintJob; order: NonNullable<typeof x.order> } => Boolean(x.order));
    if (structured.length === 0) {
      for (const job of pendingJobs) {
        await dispatchSingleJob(job, 'system');
      }
      return;
    }
    setBusyJobId('batch');
    setStatusError('');
    try {
      const restInfo = buildJobRestaurantInfo();
      const firstOrder = structured[0].order;
      await printDepartmentTicketsViaSystemFrame(
        firstOrder,
        restInfo,
        structured.map(({ job, order }) => ({
          key: job.id,
          department: {
            id: job.departmentId || job.printerId,
            name: job.departmentName || job.printerName,
            nameEn: job.departmentName || job.printerName,
            printerName: job.printerName,
            paperWidth: job.paperWidth || '80mm',
            copies: Math.max(1, Math.min(5, job.copies || 1)),
            ticketMode: job.isCashier || job.ticketMode === 'customer' ? 'customer' : 'kitchen',
            isCashier: Boolean(job.isCashier),
            autoPrint: true,
            categoryIds: [],
            enabled: true,
          },
          items: order.items,
          scopedOrder: order,
        })),
        lang
      );
      for (const { job } of structured) {
        await ackPrinterBridgeJob(activeToken, job.id);
      }
      const doneIds = new Set(structured.map((x) => x.job.id));
      setPendingJobs((prev) => prev.filter((j) => !doneIds.has(j.id)));
      setRecentJobs((prev) =>
        prev.map((j) => (doneIds.has(j.id) ? { ...j, status: 'printed', printedAt: new Date().toISOString() } : j))
      );
      setStatusNotice(
        isAr
          ? `تمت طباعة ${structured.length} تذكرة أقسام دفعة واحدة بنجاح.`
          : `Batch printed ${structured.length} department ticket(s).`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : isAr ? 'تعذر الطباعة المجمّعة.' : 'Batch print failed.');
    } finally {
      setBusyJobId(null);
    }
  }, [activeToken, buildJobRestaurantInfo, dispatchSingleJob, isAr, lang, pendingJobs, restaurantInfo]);

  const syncBridge = useCallback(async () => {
    if (!activeToken.trim()) return;
    try {
      const res = await pollPrinterBridge(activeToken.trim());
      setRestaurantInfo(res.restaurant);
      setPrinters(res.printers || []);
      setDepartments(res.kitchenDepartments || []);
      setPendingJobs(res.jobs || []);
      setRecentJobs(res.recentJobs || []);
      setLastSyncAt(new Date().toLocaleTimeString());
      setStatusError('');

      if (autoRunning && res.jobs && res.jobs.length > 0) {
        for (const job of res.jobs) {
          if (inFlightJobIdsRef.current.has(job.id)) continue;
          inFlightJobIdsRef.current.add(job.id);
          if (soundOn) {
            playOrderAlertSound();
          }
          // For silent hardware modes (USB OTG / Bluetooth Serial), dispatch immediately;
          // for Android System Print, only auto-dispatch if user explicitly keeps System active
          await dispatchSingleJob(job);
        }
      }
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر الاتصال بخادم الطباعة السحابي.'
          : 'Failed to reach Cloud Print Bridge server.'
      );
    }
  }, [activeToken, autoRunning, dispatchSingleJob, isAr, soundOn]);

  useEffect(() => {
    void syncBridge();
    const timer = window.setInterval(() => {
      void syncBridge();
    }, 2500);
    return () => window.clearInterval(timer);
  }, [syncBridge]);

  const handlePairUsb = async () => {
    setStatusError('');
    try {
      const info = await pairUsbThermalPrinter();
      setUsbIds({ vendorId: info.vendorId, productId: info.productId });
      setPairedPrinterLabel(info.printerName);
      setHardwareMode('usb');
      setStatusNotice(
        isAr
          ? `تم ربط الطابعة الحرارية USB: ${info.printerName}`
          : `USB Printer paired: ${info.printerName}`
      );
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : isAr ? 'تعذر ربط طابعة USB.' : 'USB pairing failed.'
      );
    }
  };

  const handlePairSerial = async () => {
    setStatusError('');
    try {
      const info = await pairSerialThermalPrinter();
      setPairedPrinterLabel(info.printerName);
      setHardwareMode('serial');
      setStatusNotice(
        isAr
          ? `تم ربط طابعة بلوتوث/Serial: ${info.printerName}`
          : `Serial/Bluetooth Printer paired: ${info.printerName}`
      );
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : isAr ? 'تعذر ربط طابعة بلوتوث/Serial.' : 'Serial pairing failed.'
      );
    }
  };

  const handleLocalTest = async () => {
    const sampleJob: CloudPrintJob = {
      id: `local_test_${Date.now()}`,
      restaurantId: restaurantInfo?.id || 'test',
      printerId: 'prt_1',
      printerName: pairedPrinterLabel || 'Android POS Station',
      paperWidth: '80mm',
      copies: 1,
      orderId: 'test',
      orderNumber: 'TEST-80MM',
      receiptText: `${restaurantInfo?.name || 'Menu Plus'}\n--------------------------------\n${
        isAr ? 'اختبار محطة طباعة الأندرويد والتابلت' : 'Android / Tablet Print Station Check'
      }\n1 x TEST ITEM = 10.00\n--------------------------------\nOK`,
      escposBase64: btoa('\x1b@\nMenu Plus Print Bridge\nAndroid Station Test OK\n\n\n\x1d\x56\x42\x00'),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    setBusyJobId(sampleJob.id);
    setStatusError('');
    try {
      if (hardwareMode === 'usb') {
        await sendEscPosBase64ToWebUsb(sampleJob.escposBase64, {
          usbVendorId: usbIds.vendorId,
          usbProductId: usbIds.productId,
        });
      } else if (hardwareMode === 'serial') {
        await sendEscPosBase64ToSerial(sampleJob.escposBase64, { serialBaudRate: 9600 });
      } else {
        await printReceiptTextViaSystemFrame(
          sampleJob.receiptText,
          `${restaurantInfo?.name || 'Menu Plus'} — TEST`,
          '80mm',
          1
        );
      }
      setStatusNotice(isAr ? 'تم إرسال الورقة التجريبية بنجاح!' : 'Test print dispatched!');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Test print failed.');
    } finally {
      setBusyJobId(null);
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#090807] text-[#F5EFE6] p-4 sm:p-6 md:p-8"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#12100E] border border-[#2D261E]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 flex items-center justify-center text-[#D4AF6A]">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-[#F5EFE6]">
                {isAr ? 'محطة الطباعة السحابية — Menu Plus' : 'Menu Plus Cloud Print Station'}
              </h1>
              <div className="text-xs text-[#A89D8D] flex flex-wrap items-center gap-2 mt-0.5">
                <span className="text-[#D4AF6A] font-bold">
                  {restaurantInfo
                    ? isAr
                      ? restaurantInfo.name
                      : restaurantInfo.nameEn
                    : isAr
                    ? 'جاري التحقق من رمز الربط...'
                    : 'Connecting...'}
                </span>
                {lastSyncAt && (
                  <span className="font-mono-tabular text-[11px] text-emerald-400">
                    ● {isAr ? `آخر مزامنة: ${lastSyncAt}` : `Synced: ${lastSyncAt}`}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              className="p-2 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#D4AF6A]"
              title={isAr ? 'صوت التنبيه' : 'Alert Sound'}
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#7A7064]" />}
            </button>
            <button
              type="button"
              onClick={onToggleLang}
              className="p-2 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#E6DCCB]"
            >
              <Languages className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="px-3 py-2 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#E6DCCB]"
            >
              {isAr ? 'الرئيسية' : 'Home'}
            </button>
          </div>
        </div>

        {/* Status & Pairing Token Bar */}
        <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF6A]">
              <Activity className="w-4 h-4" />
              <span>{isAr ? 'حالة الاتصال التلقائي (كل 2.5 ثانية)' : 'Live Cloud Polling (2.5s)'}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoRunning((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  autoRunning
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                    : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                }`}
              >
                {autoRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>
                  {autoRunning
                    ? isAr
                      ? 'الطباعة التلقائية مفعّلة'
                      : 'Auto-Print Active'
                    : isAr
                    ? 'متوقف مؤقتاً'
                    : 'Paused'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void syncBridge()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#D4AF6A]" />
                <span>{isAr ? 'تحديث' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              dir="ltr"
              value={activeToken}
              onChange={(e) => setActiveToken(e.target.value)}
              placeholder="MP-XXXX-XXXXXXXX"
              className="flex-1 bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#D4AF6A]"
            />
            <button
              type="button"
              onClick={handleLocalTest}
              className="px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
            >
              {isAr ? 'طباعة تجريبية الآن' : 'Test Print Now'}
            </button>
          </div>
        </div>

        {/* Hardware Connection Selector */}
        <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-3">
          <div className="text-xs font-extrabold text-[#F5EFE6]">
            {isAr
              ? 'اختر طريقة إخراج الفاتورة من هذا الجهاز (جوال / تابلت أندرويد)'
              : 'Select Hardware Output on This Device'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              disabled={!hw.webUsb}
              onClick={handlePairUsb}
              className={`p-3 rounded-xl border text-start transition-colors ${
                hardwareMode === 'usb'
                  ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#F5EFE6]'
                  : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
              } disabled:opacity-45`}
            >
              <div className="flex items-center gap-2 font-bold text-xs text-[#D4AF6A]">
                <Usb className="w-4 h-4" />
                <span>{isAr ? 'كابل USB OTG مباشر' : 'Direct USB OTG'}</span>
              </div>
              <div className="text-[11px] mt-1">
                {hw.webUsb
                  ? pairedPrinterLabel && hardwareMode === 'usb'
                    ? pairedPrinterLabel
                    : isAr
                    ? 'اضغط لاقتران الطابعة الحرارية'
                    : 'Tap to pair USB POS'
                  : isAr
                  ? 'غير مدعوم على هذا المتصفح'
                  : 'Use Chrome Android'}
              </div>
            </button>

            <button
              type="button"
              disabled={!hw.webSerial}
              onClick={handlePairSerial}
              className={`p-3 rounded-xl border text-start transition-colors ${
                hardwareMode === 'serial'
                  ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#F5EFE6]'
                  : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
              } disabled:opacity-45`}
            >
              <div className="flex items-center gap-2 font-bold text-xs text-[#D4AF6A]">
                <Bluetooth className="w-4 h-4" />
                <span>{isAr ? 'بلوتوث / Serial' : 'Bluetooth / Serial'}</span>
              </div>
              <div className="text-[11px] mt-1">
                {hw.webSerial
                  ? isAr
                    ? 'طابعات الجيب المحمولة'
                    : 'Portable thermal printers'
                  : isAr
                  ? 'استخدم وضع النظام للبلوتوث'
                  : 'Use System print for BT'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setHardwareMode('system')}
              className={`p-3 rounded-xl border text-start transition-colors ${
                hardwareMode === 'system'
                  ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#F5EFE6]'
                  : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-xs text-[#D4AF6A]">
                <Wifi className="w-4 h-4" />
                <span>{isAr ? 'طابعة أندرويد / Wi-Fi' : 'Android / Wi-Fi Print'}</span>
              </div>
              <div className="text-[11px] mt-1">
                {isAr
                  ? 'يطبع عبر خدمة الطباعة المثبتة على الجوال'
                  : 'Uses Android Print / RawBT / AirPrint'}
              </div>
            </button>
          </div>
        </div>

        {statusError && (
          <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-300">
            {statusError}
          </div>
        )}
        {statusNotice && (
          <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-300">
            {statusNotice}
          </div>
        )}

        {/* Registered Printers Summary */}
        {printers.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-2">
            <div className="text-xs font-bold text-[#A89D8D]">
              {isAr ? 'الطابعات المسجلة في المطعم:' : 'Registered Restaurant Printers:'}
            </div>
            <div className="flex flex-wrap gap-2">
              {printers.map((p, idx) => (
                <div
                  key={p.id || idx}
                  className="px-3 py-1.5 rounded-xl bg-[#191612] border border-[#2D261E] text-xs flex items-center gap-2"
                >
                  <Printer className="w-3.5 h-3.5 text-[#D4AF6A]" />
                  <span className="font-bold">{p.printerName || 'POS Printer'}</span>
                  <span className="font-mono-tabular text-[10px] text-[#A89D8D]">
                    {p.paperWidth}
                    {p.ipAddress ? ` · ${p.ipAddress}:${p.port || 9100}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Kitchen Departments Summary */}
        {departments.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-2">
            <div className="text-xs font-bold text-[#A89D8D]">
              {isAr ? 'أقسام المطبخ المفعّلة للفرز:' : 'Active Kitchen Departments:'}
            </div>
            <div className="flex flex-wrap gap-2">
              {departments
                .filter((d) => d.enabled !== false)
                .map((d) => (
                  <div
                    key={d.id}
                    className="px-3 py-1.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/35 text-xs flex items-center gap-2"
                  >
                    <span className="font-bold text-[#D4AF6A]">{isAr ? d.name : d.nameEn}</span>
                    {d.printerName && (
                      <span className="font-mono-tabular text-[10px] text-[#A89D8D]">{d.printerName}</span>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Pending & Recent Jobs */}
        <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[#F5EFE6]">
              {isAr ? 'طابور الفواتير المرسلة للطباعة' : 'Cloud Print Queue & History'}
            </h2>
            <div className="flex items-center gap-2">
              {pendingJobs.length > 1 && hardwareMode === 'system' && (
                <button
                  type="button"
                  disabled={busyJobId === 'batch'}
                  onClick={() => void handleBatchPrintPendingSystem()}
                  className="px-3 py-1 rounded-lg bg-[#D4AF6A] text-[#090807] text-[11px] font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                >
                  {isAr ? `طباعة الكل (${pendingJobs.length})` : `Print All (${pendingJobs.length})`}
                </button>
              )}
              <span className="text-xs font-mono-tabular text-[#D4AF6A]">
                {isAr ? `قيد الانتظار: ${pendingJobs.length}` : `Pending: ${pendingJobs.length}`}
              </span>
            </div>
          </div>

          {recentJobs.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#A89D8D]">
              {isAr
                ? 'أبقِ هذه الصفحة مفتوحة على التابلت أو الجوال؛ ستصل كل الطلبات الجديدة وتُطبع تلقائياً هنا.'
                : 'Keep this station open; new orders will arrive and print automatically.'}
            </div>
          ) : (
            <div className="space-y-2">
              {recentJobs.map((job) => (
                <div
                  key={job.id}
                  className="p-3 rounded-xl bg-[#191612] border border-[#2D261E] flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-bold">
                      <span className="font-mono-tabular text-[#D4AF6A]">#{job.orderNumber}</span>
                      {job.departmentName && (
                        <span className="px-2 py-0.5 rounded bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 text-[#D4AF6A] text-[10px] font-extrabold">
                          {job.departmentName}
                        </span>
                      )}
                      <span>{job.printerName}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          job.status === 'printed'
                            ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/35'
                            : 'bg-amber-950/70 text-amber-300 border border-amber-500/35'
                        }`}
                      >
                        {job.status === 'printed'
                          ? isAr
                            ? 'تمت الطباعة'
                            : 'Printed'
                          : isAr
                          ? 'جاري الطباعة'
                          : 'Pending'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#A89D8D] font-mono-tabular">
                      {new Date(job.createdAt).toLocaleString()} · {job.paperWidth} ·{' '}
                      {job.copies}x
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyJobId === job.id}
                    onClick={() => void dispatchSingleJob(job)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D4AF6A] text-[#090807] font-bold hover:bg-[#E2C285] disabled:opacity-50"
                  >
                    {job.status === 'printed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Printer className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {busyJobId === job.id
                        ? '...'
                        : job.status === 'printed'
                        ? isAr
                          ? 'إعادة طباعة'
                          : 'Reprint'
                        : isAr
                        ? 'طباعة الآن'
                        : 'Print Now'}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
