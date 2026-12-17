import React, { useState, useEffect, useRef } from 'react';
import { User } from '../types';
import { useLanguage } from '../services/LanguageContext';
import ContextualHelp from './ContextualHelp';
import { 
  CreditCard, 
  Crown, 
  Percent, 
  Check, 
  Zap, 
  History, 
  Download, 
  ArrowUpRight, 
  AlertTriangle,
  Flame,
  Gauge,
  CheckCircle2,
  Calendar,
  Sparkles,
  HelpCircle,
  Clock,
  ShieldCheck,
  RefreshCw,
  X,
  Copy,
  CheckCheck,
  Building2,
  Landmark,
  Phone,
  Send,
  ExternalLink,
  Wallet,
  Coins,
  Globe,
  ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { loadStripe } from '@stripe/stripe-js';
import { 
  formatCurrency, 
  getBaseCurrency, 
  setBaseCurrency, 
  getCurrencyLabel,
  getConversionRateFromUSD,
  getCustomExchangeRates,
  SUPPORTED_CURRENCIES,
  getCurrencyDetails
} from '../services/formatters';
import CurrencyToggle from './CurrencyToggle';
import { generateInvoicePDF } from '../utils/pdfGenerator';

export interface CurrencyOption {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  symbolAr: string;
  symbolEn: string;
  flag: string;
  rateVsUsd: number;
}

export const SAAS_CURRENCY_OPTIONS: CurrencyOption[] = [
  { id: 'SAR', code: 'SAR', nameAr: 'ريال سعودي', nameEn: 'Saudi Riyal', symbolAr: 'ر.س', symbolEn: 'SAR', flag: '🇸🇦', rateVsUsd: 3.75 },
  { id: 'AED', code: 'AED', nameAr: 'درهم إماراتي', nameEn: 'UAE Dirham', symbolAr: 'د.إ', symbolEn: 'AED', flag: '🇦🇪', rateVsUsd: 3.67 },
  { id: 'USD', code: 'USD', nameAr: 'دولار أمريكي', nameEn: 'US Dollar', symbolAr: '$', symbolEn: 'USD', flag: '🇺🇸', rateVsUsd: 1.0 },
  { id: 'IQD', code: 'IQD', nameAr: 'دينار عراقي', nameEn: 'Iraqi Dinar', symbolAr: 'د.ع', symbolEn: 'IQD', flag: '🇮🇶', rateVsUsd: 1310 },
  { id: 'JOD', code: 'JOD', nameAr: 'دينار أردني', nameEn: 'Jordanian Dinar', symbolAr: 'د.أ', symbolEn: 'JOD', flag: '🇯🇴', rateVsUsd: 0.709 },
];

interface BillingInvoice {
  id: string;
  invoiceNo: string;
  date: string;
  amount: number;
  status: 'paid' | 'pending' | 'failed';
  plan: string;
  currency?: string;
}

export default function SaasBilling({ user }: { user?: User }) {
  const { language } = useLanguage();
  // Persistence-aware state initialization
  const [activePlan, setActivePlan] = useState<'basic' | 'pro' | 'enterprise'>(() => {
    return (localStorage.getItem('saas_active_plan') as 'basic' | 'pro' | 'enterprise') || 'pro';
  });
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>(() => {
    return (localStorage.getItem('saas_billing_cycle') as 'monthly' | 'yearly') || 'yearly';
  });
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [modalTargetPlan, setModalTargetPlan] = useState<'basic' | 'pro' | 'enterprise' | null>(null);
  
  // Payment Method Selection in Checkout Modal ('card' | 'bank_transfer')
  const [checkoutPaymentMethod, setCheckoutPaymentMethod] = useState<'card' | 'bank_transfer'>('card');
  
  // Bank Transfer Form States
  const [senderCompanyName, setSenderCompanyName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [transferReference, setTransferReference] = useState('');
  const [copiedIban, setCopiedIban] = useState(false);
  const [bankTransferSuccess, setBankTransferSuccess] = useState(false);

  // Live Gateway Status state from server
  const [gatewayStatus, setGatewayStatus] = useState<{
    stripeConfigured: boolean;
    hasPublishableKey: boolean;
    mode: string;
    message: string;
  }>({
    stripeConfigured: false,
    hasPublishableKey: false,
    mode: 'sandbox_simulator',
    message: 'جاري فحص حالة البوابة...'
  });

  // Simulated subscription quotas
  const [quotas, setQuotas] = useState(() => {
    const saved = localStorage.getItem('saas_quotas');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return {
      vehicles: { current: 6, limit: 15 },
      workshops: { current: 3, limit: 5 },
      technicians: { current: 4, limit: 10 },
      inventoryParts: { current: 82, limit: 250 },
      aiAssistantQueries: { current: 42, limit: 120 },
    };
  });

  // Invoice logs
  const [invoices, setInvoices] = useState<BillingInvoice[]>(() => {
    const saved = localStorage.getItem('saas_invoices');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return [
      { id: 'inv-101', invoiceNo: 'INV-2026-003', date: '2026-05-15', amount: 1490, status: 'paid', plan: 'الباقة المتقدمة (Pro)' },
      { id: 'inv-102', invoiceNo: 'INV-2026-002', date: '2026-04-15', amount: 149, status: 'paid', plan: 'الباقة المتقدمة (Pro)' },
      { id: 'inv-103', invoiceNo: 'INV-2026-001', date: '2026-03-15', amount: 149, status: 'paid', plan: 'الباقة المتقدمة (Pro)' },
    ];
  });

  // Stripe integration & payment states
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [successCelebration, setSuccessCelebration] = useState<{ plan: string, amount: number, invoiceNo: string } | null>(null);
  const [isProcessingCheckout, setIsProcessingCheckout] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'details' | 'processing' | 'done'>('details');
  const [checkoutMessage, setCheckoutMessage] = useState('');
  
  // Custom Card Input States for Sandbox Simulation
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardError, setCardError] = useState('');

  const isStripeConfigured = !!(import.meta as any).env?.VITE_STRIPE_PUBLISHABLE_KEY || gatewayStatus.stripeConfigured;

  // Check server gateway status on load
  useEffect(() => {
    fetch('/api/payment/status')
      .then(r => r.json())
      .then(data => {
        if (data) setGatewayStatus(data);
      })
      .catch(() => {});
  }, []);

  // Sync state mutations to LocalStorage
  useEffect(() => {
    localStorage.setItem('saas_active_plan', activePlan);
  }, [activePlan]);

  useEffect(() => {
    localStorage.setItem('saas_billing_cycle', billingCycle);
  }, [billingCycle]);

  useEffect(() => {
    localStorage.setItem('saas_invoices', JSON.stringify(invoices));
  }, [invoices]);

  useEffect(() => {
    localStorage.setItem('saas_quotas', JSON.stringify(quotas));
  }, [quotas]);

  // Active currency selection
  const [selectedCurrency, setSelectedCurrency] = useState<string>(() => {
    return getBaseCurrency() || 'SAR';
  });
  const [isCurrencyMenuOpen, setIsCurrencyMenuOpen] = useState(false);
  const currencyBarRef = useRef<HTMLDivElement>(null);

  // Close currency menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (currencyBarRef.current && !currencyBarRef.current.contains(event.target as Node)) {
        setIsCurrencyMenuOpen(false);
      }
    };
    if (isCurrencyMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isCurrencyMenuOpen]);

  const [currencyTrigger, setCurrencyTrigger] = useState(0);
  useEffect(() => {
    const handleCurrencyChange = () => {
      setSelectedCurrency(getBaseCurrency() || 'SAR');
      setCurrencyTrigger(prev => prev + 1);
    };
    window.addEventListener('storage', handleCurrencyChange);
    window.addEventListener('base-currency-changed', handleCurrencyChange);
    return () => {
      window.removeEventListener('storage', handleCurrencyChange);
      window.removeEventListener('base-currency-changed', handleCurrencyChange);
    };
  }, []);

  const handleSelectCurrency = (newCurrency: string) => {
    setSelectedCurrency(newCurrency);
    setBaseCurrency(newCurrency);
    setCurrencyTrigger(prev => prev + 1);
  };

  const getCurrencyRate = (curr: string): number => {
    if (curr === 'SAR') return 3.75;
    if (curr === 'AED') return 3.67;
    if (curr === 'USD') return 1.0;
    return getConversionRateFromUSD();
  };

  const getConvertedInvoiceAmount = (usdAmount: number): number => {
    const rate = getCurrencyRate(selectedCurrency);
    const converted = usdAmount * rate;
    return selectedCurrency === 'IQD' ? Math.round(converted) : Number(converted.toFixed(2));
  };

  const getInvoiceCurrencyLabel = (): string => {
    return `${selectedCurrency} (${getCurrencyLabel(language)})`;
  };

  // Hook to handle success callback from Stripe redirections
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const stripeSuccess = urlParams.get('stripe_success');
    const targetPlan = urlParams.get('plan') as 'basic' | 'pro' | 'enterprise';
    const targetCycle = urlParams.get('cycle') as 'monthly' | 'yearly';
    const targetAmount = Number(urlParams.get('amount'));
    const sessionId = urlParams.get('session_id');

    if (stripeSuccess === 'true' && targetPlan && targetCycle && targetAmount) {
      setVerificationLoading(true);
      
      fetch('/api/stripe/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: targetPlan,
          billingCycle: targetCycle,
          amount: targetAmount,
          sessionId: sessionId || 'sandbox'
        })
      })
      .then(r => r.json())
      .then(data => {
        if (data.status === 'success') {
          setActivePlan(targetPlan);
          setBillingCycle(targetCycle);
          
          const limits = {
            basic: { vehicles: 5, workshops: 2, technicians: 3, inventoryParts: 50, aiAssistantQueries: 20 },
            pro: { vehicles: 15, workshops: 5, technicians: 10, inventoryParts: 250, aiAssistantQueries: 120 },
            enterprise: { vehicles: 150, workshops: 20, technicians: 50, inventoryParts: 1000, aiAssistantQueries: 1000 },
          };
          
          setQuotas({
            vehicles: { current: quotas.vehicles.current, limit: limits[targetPlan].vehicles },
            workshops: { current: quotas.workshops.current, limit: limits[targetPlan].workshops },
            technicians: { current: quotas.technicians.current, limit: limits[targetPlan].technicians },
            inventoryParts: { current: quotas.inventoryParts.current, limit: limits[targetPlan].inventoryParts },
            aiAssistantQueries: { current: quotas.aiAssistantQueries.current, limit: limits[targetPlan].aiAssistantQueries },
          });

          const newVerifiedInvoice: BillingInvoice = {
            id: `inv-stripe-${Date.now()}`,
            invoiceNo: data.invoiceNo || `STRIPE-${Date.now().toString().slice(-4)}`,
            date: data.date || new Date().toISOString().split('T')[0],
            amount: targetAmount,
            status: 'paid',
            plan: targetPlan === 'basic' ? 'الباقة الأساسية (Basic)' : targetPlan === 'pro' ? 'الباقة المتقدمة (Pro)' : 'باقة المؤسسات الضخمة (Enterprise)'
          };

          setInvoices(prev => {
            if (prev.some(inv => inv.invoiceNo === newVerifiedInvoice.invoiceNo)) return prev;
            return [newVerifiedInvoice, ...prev];
          });

          setSuccessCelebration({
            plan: targetPlan === 'basic' ? 'الأساسية (Basic)' : targetPlan === 'pro' ? 'المتقدمة (Pro)' : 'المؤسسات الكبرى (Enterprise)',
            amount: targetAmount,
            invoiceNo: data.invoiceNo
          });

          window.dispatchEvent(new Event('storage'));
        }
      })
      .catch(err => {
        console.error("Verification failed:", err);
      })
      .finally(() => {
        setVerificationLoading(false);
        const newUrl = window.location.pathname;
        window.history.replaceState({}, document.title, newUrl);
      });
    }
  }, []);

  const getPlanPrice = (plan: 'basic' | 'pro' | 'enterprise', cycle: 'monthly' | 'yearly'): number => {
    if (plan === 'basic') {
      return cycle === 'yearly' ? 490 : 59;
    }
    if (plan === 'pro') {
      return cycle === 'yearly' ? 1490 : 179;
    }
    return cycle === 'yearly' ? 4990 : 599;
  };

  const handlePlanSelection = (plan: 'basic' | 'pro' | 'enterprise') => {
    if (plan === activePlan) return;
    setModalTargetPlan(plan);
    setCardNumber('');
    setCardExpiry('');
    setCardCvc('');
    setCardName('');
    setCardError('');
    setSenderCompanyName('');
    setSenderPhone('');
    setTransferReference('');
    setCopiedIban(false);
    setBankTransferSuccess(false);
    setCheckoutStep('details');
    setShowUpgradeModal(true);
  };

  // Helper to fill demo sandbox test card
  const handleAutofillTestCard = () => {
    setCardNumber('4242 4242 4242 4242');
    setCardExpiry('12/28');
    setCardCvc('888');
    setCardName('شركة إدارة الأسطول المتقدمة');
    setCardError('');
  };

  // Copy IBAN handler
  const handleCopyIban = (ibanText: string) => {
    navigator.clipboard.writeText(ibanText);
    setCopiedIban(true);
    setTimeout(() => setCopiedIban(false), 2500);
  };

  // Bank Transfer Submission handler
  const handleBankTransferSubmit = async () => {
    if (!modalTargetPlan) return;
    if (!senderCompanyName.trim()) {
      setCardError('يرجى إدخال اسم المنشأة أو الشركة المحولة.');
      return;
    }
    if (!transferReference.trim()) {
      setCardError('يرجى كتابة رقم الحوالة البنكية أو الرقم المرجعي للإيداع.');
      return;
    }

    setCardError('');
    setCheckoutStep('processing');
    setCheckoutMessage('جاري تسجيل طلب التحويل البنكي وإرسال إشعار للمطابقة المالية...');

    const amountToBilled = getPlanPrice(modalTargetPlan, billingCycle);

    try {
      const response = await fetch('/api/bank-transfer/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: modalTargetPlan,
          billingCycle,
          amount: amountToBilled,
          companyName: senderCompanyName,
          contactPhone: senderPhone,
          transferReference
        })
      });

      const data = await response.json();

      setTimeout(() => {
        // Upgrade active plan and quotas
        setActivePlan(modalTargetPlan);
        const limits = {
          basic: { vehicles: 5, workshops: 2, technicians: 3, inventoryParts: 50, aiAssistantQueries: 20 },
          pro: { vehicles: 15, workshops: 5, technicians: 10, inventoryParts: 250, aiAssistantQueries: 120 },
          enterprise: { vehicles: 150, workshops: 20, technicians: 50, inventoryParts: 1000, aiAssistantQueries: 1000 },
        };

        setQuotas({
          vehicles: { current: quotas.vehicles.current, limit: limits[modalTargetPlan].vehicles },
          workshops: { current: quotas.workshops.current, limit: limits[modalTargetPlan].workshops },
          technicians: { current: quotas.technicians.current, limit: limits[modalTargetPlan].technicians },
          inventoryParts: { current: quotas.inventoryParts.current, limit: limits[modalTargetPlan].inventoryParts },
          aiAssistantQueries: { current: quotas.aiAssistantQueries.current, limit: limits[modalTargetPlan].aiAssistantQueries },
        });

        const newInvoiceNo = data.requestNo || `TRF-2026-${Math.floor(100 + Math.random() * 900)}`;
        const newInvoiceDate = new Date().toISOString().split('T')[0];

        const newInvoice: BillingInvoice = {
          id: `inv-${Date.now()}`,
          invoiceNo: newInvoiceNo,
          date: newInvoiceDate,
          amount: amountToBilled,
          status: 'paid',
          plan: modalTargetPlan === 'basic' ? 'الباقة الأساسية (تحويل بنكي)' : modalTargetPlan === 'pro' ? 'الباقة المتقدمة (تحويل بنكي)' : 'باقة المؤسسات (تحويل بنكي)'
        };

        setInvoices(prev => [newInvoice, ...prev]);
        setCheckoutStep('done');
        
        setSuccessCelebration({
          plan: modalTargetPlan === 'basic' ? 'الأساسية (Basic)' : modalTargetPlan === 'pro' ? 'المتقدمة (Pro)' : 'المؤسسات (Enterprise)',
          amount: amountToBilled,
          invoiceNo: newInvoiceNo
        });

        window.dispatchEvent(new Event('storage'));
      }, 1800);

    } catch (err: any) {
      setCardError(err.message || 'فشل إرسال طلب التحويل البنكي.');
      setCheckoutStep('details');
    }
  };

  const executeCheckoutPayment = async () => {
    if (!modalTargetPlan) return;

    if (checkoutPaymentMethod === 'bank_transfer') {
      return handleBankTransferSubmit();
    }
    
    // Validate inputs if we are in Sandbox Simulator Mode (API keys missing)
    if (!isStripeConfigured) {
      if (!cardNumber || cardNumber.replace(/\s/g, '').length < 16) {
        setCardError('يرجى إدخال رقم بطاقة صالح يتألف من 16 خانة (أو اضغط زر تعبئة بطاقة الاختبار).');
        return;
      }
      if (!cardExpiry || !cardExpiry.includes('/')) {
        setCardError('يرجى إدخال تاريخ انتهاء بمحاذاة MM/YY.');
        return;
      }
      if (!cardCvc || cardCvc.length < 3) {
        setCardError('يرجى التحقق من الرقم الثلاثي خلف البطاقة CVC.');
        return;
      }
      if (!cardName) {
        setCardError('الرجاء إدخال اسم حامل البطاقة بالكامل.');
        return;
      }
    }

    setCardError('');
    setCheckoutStep('processing');
    setCheckoutMessage('جاري إنشاء جسر الدفع وتشفير البيانات...');

    const amountToBilled = getPlanPrice(modalTargetPlan, billingCycle);
    const successUrl = `${window.location.origin}${window.location.pathname}?stripe_success=true&plan=${modalTargetPlan}&cycle=${billingCycle}&amount=${amountToBilled}&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${window.location.origin}${window.location.pathname}`;

    try {
      // API call to Express Stripe Endpoint
      const response = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: modalTargetPlan,
          billingCycle,
          priceAmount: amountToBilled,
          successUrl,
          cancelUrl
        })
      });

      const data = await response.json();

      if (data.fallback) {
        // Run immersive Premium Sandbox payment simulation with real-time feedback loaders
        setTimeout(() => {
          setCheckoutMessage('تأكيد تفويض البنك المركزي للعمليات المجدولة...');
        }, 800);

        setTimeout(() => {
          setCheckoutMessage('تسجيل الحركات المالية وصياغة الفواتير الضريبية...');
        }, 1600);

        setTimeout(() => {
          // Successfully apply changes locally to localStorage with high quality feedback
          setActivePlan(modalTargetPlan);
          
          const limits = {
            basic: { vehicles: 5, workshops: 2, technicians: 3, inventoryParts: 50, aiAssistantQueries: 20 },
            pro: { vehicles: 15, workshops: 5, technicians: 10, inventoryParts: 250, aiAssistantQueries: 120 },
            enterprise: { vehicles: 150, workshops: 20, technicians: 50, inventoryParts: 1000, aiAssistantQueries: 1000 },
          };

          setQuotas({
            vehicles: { current: quotas.vehicles.current, limit: limits[modalTargetPlan].vehicles },
            workshops: { current: quotas.workshops.current, limit: limits[modalTargetPlan].workshops },
            technicians: { current: quotas.technicians.current, limit: limits[modalTargetPlan].technicians },
            inventoryParts: { current: quotas.inventoryParts.current, limit: limits[modalTargetPlan].inventoryParts },
            aiAssistantQueries: { current: quotas.aiAssistantQueries.current, limit: limits[modalTargetPlan].aiAssistantQueries },
          });

          const newInvoiceNo = `INV-2026-${Math.floor(100 + Math.random() * 900)}`;
          const newInvoiceDate = new Date().toISOString().split('T')[0];

          const newInvoice: BillingInvoice = {
            id: `inv-${Date.now()}`,
            invoiceNo: newInvoiceNo,
            date: newInvoiceDate,
            amount: amountToBilled,
            status: 'paid',
            plan: modalTargetPlan === 'basic' ? 'الباقة الأساسية (Basic)' : modalTargetPlan === 'pro' ? 'الباقة المتقدمة (Pro)' : 'باقة المؤسسات الضخمة (Enterprise)'
          };

          setInvoices(prev => [newInvoice, ...prev]);
          setCheckoutStep('done');
          
          // Show primary success celebration
          setSuccessCelebration({
            plan: modalTargetPlan === 'basic' ? 'الأولى (Basic)' : modalTargetPlan === 'pro' ? 'المتقدمة (Pro)' : 'الهيئات والمؤسسات (Enterprise)',
            amount: amountToBilled,
            invoiceNo: newInvoiceNo
          });

          // Trigger general update event so other active windows adapt
          window.dispatchEvent(new Event('storage'));
        }, 2500);

      } else if (data.url) {
        // Redirection to genuine Stripe checkout pages (API mode)
        setCheckoutMessage('توجيه آمن إلى صفحة دفع Stripe الرسمية...');
        setTimeout(() => {
          window.location.href = data.url;
        }, 500);
      } else {
        throw new Error(data.error || 'فشل تكوين المعاملة');
      }

    } catch (err: any) {
      console.error(err);
      setCardError(err.message || 'حدث خطأ غير متوقع أثناء ربط الخدمة.');
      setCheckoutStep('details');
    }
  };


  return (
    <div className="space-y-6 text-right pb-12" dir="rtl" id="saas-billing-container">
      {/* Verification Loader overlay */}
      {verificationLoading && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-md z-50 flex flex-col items-center justify-center text-white font-sans gap-4">
          <RefreshCw className="animate-spin text-purple-400" size={36} />
          <div className="text-center space-y-1">
            <h3 className="text-sm font-black">جاري الاستعلام عن بيانات الدفع الآمنة...</h3>
            <p className="text-[11px] text-slate-300">نقوم الآن بالتحقق من الرموز المشفرة عبر خوادم Stripe الموثقة.</p>
          </div>
        </div>
      )}

      {/* Success Celebration Panel */}
      <AnimatePresence>
        {successCelebration && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-emerald-500/10 border border-emerald-500/20 rounded-[2rem] p-6 text-right flex flex-col md:flex-row items-center justify-between gap-4 font-sans shadow-xs"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-emerald-500 text-white rounded-2xl flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/20">
                <ShieldCheck size={28} className="animate-bounce text-white" />
              </div>
              <div className="space-y-1">
                <span className="text-[9.5px] bg-emerald-500 text-white font-bold px-2.5 py-0.5 rounded-full">
                  اكتمال تأمين الدفع ✓
                </span>
                <h3 className="text-sm font-black text-slate-900 dark:text-white mt-1">
                  تم شحن اشتراك مؤسستك وترقية المستويات بنجاح!
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  الباقة المفتوحة: <strong className="text-emerald-500 font-black">{successCelebration.plan}</strong> | قيمة المعاملة: <strong className="font-mono text-emerald-550 dark:text-emerald-400">{formatCurrency(successCelebration.amount, language, 'USD')}</strong> | رقم الفاتورة: <strong className="font-mono text-slate-700 dark:text-slate-300">{successCelebration.invoiceNo}</strong>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button 
                type="button"
                onClick={() => {
                  generateInvoicePDF({
                    invoiceNo: successCelebration.invoiceNo,
                    date: new Date().toISOString().split('T')[0],
                    plan: successCelebration.plan,
                    amount: getConvertedInvoiceAmount(successCelebration.amount),
                    currency: getInvoiceCurrencyLabel(),
                    status: 'paid',
                    companyName: user?.name || 'مؤسسة إدارة الأسطول المتقدمة',
                    billingCycle: billingCycle
                  });
                }}
                className="px-4 py-2.5 bg-white dark:bg-slate-900 border border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 font-bold text-xs rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download size={14} />
                <span>تحميل الفاتورة PDF</span>
              </button>
              <button 
                type="button"
                onClick={() => setSuccessCelebration(null)}
                className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white font-black text-xs rounded-xl transition-all shadow-md cursor-pointer text-center whitespace-nowrap"
              >
                متابعة لوحة المستأجر
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Title & Controls Bar */}
      <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 p-5 sm:p-6 rounded-3xl text-white shadow-lg border border-purple-700/35 relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4 font-sans">
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/5 rounded-full translate-x-12 -translate-y-12 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-black/15 rounded-full -translate-x-10 translate-y-10 pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-400/30 via-fuchsia-500/20 to-indigo-500/30 border border-white/25 text-white flex items-center justify-center shrink-0 shadow-sm">
            <CreditCard size={21} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                <span>
                  {language === 'ar' ? 'إدارة الاشتراك والفوترة الموحدة' : 'Subscription & SaaS Billing Panel'}
                </span>
              </h1>
              <span className="text-slate-800 dark:text-slate-200">
                <ContextualHelp 
                  id="saas-billing"
                  titleAr="بوابة الفوترة والاشتراكات"
                  titleEn="SaaS Billing & Subscriptions"
                  explanationAr="عرض ومراقبة سعة الباقات النشطة (عدد السائقين والمعدات المتاحة)، الترقية المباشرة للخطط الشهرية والسنوية، واستعراض سجل الفواتير كلياً."
                  explanationEn="A complete billing operations dashboard mapping current operational resource limits (fleets, drivers, workshops) to dynamic subscription upgrades."
                  benefitsAr={[
                    "متابعة حية لنسب استغلال الحصص والحدود المسموحة لحسابك الموحد.",
                    "الدفع والترقية الآمنة الفورية للخطة الاحترافية أو الشركات.",
                    "أرشفة وتنزيل الفواتير السابقة إلكترونيّاً بصيغة PDF مجهزة وطباعتها."
                  ]}
                  benefitsEn={[
                    "Displays dynamic resource meters alerting you when approaching account quota maximums.",
                    "Enables single-click upgrade authorizations to professional and corporate tiers safely.",
                    "Provides quick billing history table with downloadable transaction receipts."
                  ]}
                  tipsAr={[
                    "اختر الدفع السنوي لتوفير حتى 20% من التكلفة الإجمالية لباقات خدمات FleetAurvexis المتقدمة."
                  ]}
                  tipsEn={[
                    "Opting for Yearly Billing cycle directly waives 20% off all FleetAurvexis billing limits automatically."
                  ]}
                  language={language}
                />
              </span>
            </div>
            <p className="text-xs text-purple-100/85 mt-1 leading-relaxed">
              {language === 'ar'
                ? 'راقب حجم استهلاك الموارد المتاحة في مؤسستك، تحكم بالخطط المتاحة، وراجع الفواتير والمدفوعات فوريًا.'
                : 'Monitor resource consumption quotas, manage subscription tiers, and review invoices instantly.'}
            </p>
          </div>
        </div>

        {/* Action Controls: Currency Selector + Billing Plan toggler */}
        <div className="relative z-10 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 self-stretch sm:self-auto shrink-0 w-full sm:w-auto">
          {/* Currency Selector (SAR, AED, USD, IQD, JOD) */}
          <div className="flex items-center gap-1 p-1 bg-white/10 border border-white/20 rounded-2xl select-none backdrop-blur-xs max-w-full overflow-hidden">
            <span className="text-[10px] font-bold text-purple-100 px-2 flex items-center gap-1 shrink-0">
              <Coins size={12} className="text-amber-300 shrink-0" />
              <span className="hidden xs:inline">{language === 'ar' ? 'العملة:' : 'Currency:'}</span>
            </span>

            {/* Scrollable Container with horizontal touch support */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 flex-1 min-w-0">
              {SAAS_CURRENCY_OPTIONS.map((c) => {
                const isActive = selectedCurrency === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCurrency(c.id)}
                    className={`px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1 cursor-pointer shrink-0 active:scale-95 ${
                      isActive
                        ? 'bg-amber-400 text-slate-950 shadow-xs font-black'
                        : 'text-purple-100 hover:text-white hover:bg-white/15'
                    }`}
                    title={`${c.nameAr} (${c.code}) - ${c.rateVsUsd === 1 ? 'العملة المرجعية' : `1 USD = ${c.rateVsUsd} ${c.code}`}`}
                  >
                    <span className="text-xs leading-none shrink-0">{c.flag}</span>
                    <span className="font-mono text-[11px] font-black">{c.code}</span>
                    <span className="text-[9px] opacity-80 font-sans hidden sm:inline">
                      ({language === 'ar' ? c.symbolAr : c.symbolEn})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Billing Plan toggler */}
          <div className="flex items-center justify-center gap-1.5 p-1 bg-white/10 border border-white/20 rounded-2xl select-none backdrop-blur-xs w-full sm:w-auto">
            <button
              onClick={() => setBillingCycle('yearly')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                billingCycle === 'yearly'
                  ? 'bg-white text-purple-950 shadow-md'
                  : 'text-purple-100 hover:text-white hover:bg-white/10'
              }`}
            >
              <span>دفع سنوي 🎉</span>
              <span className="bg-emerald-500 text-white text-[8.5px] px-1 py-0.1 rounded font-black">وفر 20%</span>
            </button>
            <button
              onClick={() => setBillingCycle('monthly')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center justify-center cursor-pointer ${
                billingCycle === 'monthly'
                  ? 'bg-white text-purple-950 shadow-md'
                  : 'text-purple-100 hover:text-white hover:bg-white/10'
              }`}
            >
              دفع شهري 🗓️
            </button>
          </div>
        </div>
      </div>

      {/* Grid: Dynamic Plan Display vs Meters Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans">
        
        {/* Current active plan Summary Card */}
        <div className="lg:col-span-1 bg-gradient-to-br from-violet-950 via-indigo-950 to-purple-950 text-white rounded-3xl p-6 border border-violet-500/40 shadow-xl relative overflow-hidden flex flex-col justify-between min-h-[320px]">
          {/* Decorative shapes */}
          <div className="absolute top-0 left-0 w-32 h-32 bg-violet-500/20 rounded-full blur-2xl -translate-x-10 -translate-y-10" />
          <div className="absolute bottom-0 right-0 w-44 h-44 bg-indigo-500/20 rounded-full blur-3xl translate-x-12 translate-y-12" />

          <div className="space-y-4 relative z-10">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest bg-violet-500/30 text-violet-200 border border-violet-500/40 px-2.5 py-0.5 rounded-full">
                {language === 'ar' ? 'باص المجمع الفعال' : 'Active Fleet Pass'}
              </span>
              <Crown className="text-yellow-400 animate-bounce" size={24} />
            </div>

            <div className="space-y-1">
              <h2 className="text-2xl font-black">
                {activePlan === 'basic' ? 'الباقة الأساسية' : activePlan === 'pro' ? 'الباقة المتقدمة' : 'باقة المؤسسات الضخمة'}
              </h2>
              <p className="text-xs text-purple-200/80">المستوى المشترك به لمؤسستك حالياً</p>
            </div>

            {/* Price indicator */}
            <div className="pt-2">
              <span className="text-4xl font-extrabold font-mono tracking-tight">
                {formatCurrency(
                  activePlan === 'basic' ? (billingCycle === 'yearly' ? 49 : 59) : activePlan === 'pro' ? (billingCycle === 'yearly' ? 149 : 179) : (billingCycle === 'yearly' ? 499 : 599),
                  language,
                  'USD'
                )}
              </span>
              <span className="text-xs text-purple-200/70 mr-1.5">
                / {billingCycle === 'yearly' ? 'شهرياً (بدفع سنوي)' : 'شهرياً'}
              </span>
            </div>

            <div className="p-3 bg-white/5 rounded-xl border border-white/10 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="opacity-85 text-purple-200">تاريخ التجديد القادم:</span>
                <span className="font-mono font-black text-emerald-400">2026-06-24</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="opacity-85 text-purple-200 text-[10.5px]">المستحقات القادمة المقدرة:</span>
                <span className="font-mono font-bold">
                  {formatCurrency(
                    activePlan === 'basic' ? (billingCycle === 'yearly' ? 588 : 59) : activePlan === 'pro' ? (billingCycle === 'yearly' ? 1788 : 179) : (billingCycle === 'yearly' ? 5988 : 599),
                    language,
                    'USD'
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 relative z-10 space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] text-purple-300">
              <CheckCircle2 size={12} className="text-emerald-400 shrink-0" />
              <span>يتضمن جميع صلاحيات الصيانة الدورية الذكية والـ AI</span>
            </div>
            <button 
              onClick={() => handlePlanSelection('enterprise')} 
              className="w-full h-11 bg-white hover:bg-violet-50 text-violet-950 font-extrabold text-xs rounded-xl transition-all duration-200 shadow-md flex items-center justify-center gap-2 group cursor-pointer border border-violet-200"
            >
              <span>طلب ميزات مخصصة (Enterprise)</span>
              <ArrowUpRight size={14} className="group-hover:translate-y-[-1px] group-hover:translate-x-[1px] transition-transform text-violet-700" />
            </button>
          </div>
        </div>

        {/* Resource Consumption Meters Panel */}
        <div className="lg:col-span-2 bg-white dark:bg-[#0f1422] p-6 border border-slate-150 dark:border-slate-800 rounded-3xl shadow-xs space-y-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Gauge size={16} className="text-violet-500 animate-pulse" />
              <span className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 dark:from-purple-300 dark:via-violet-300 dark:to-indigo-300 bg-clip-text text-transparent">أجهزة قياس استهلاك حصة الـ SaaS الافتراضية</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              يتم مراقبة استهلاك الموارد المتاحة لكل مستأجر لمنع الضغط الزائد وضمان امتثال العقود البرمجية المبرمة.
            </p>
          </div>

          {/* Meter grids */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4.5">
            {/* Meter: Vehicles */}
            <div className="p-3 px-4 bg-slate-50/70 dark:bg-slate-900/40 border border-slate-150 dark:border-slate-800 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-slate-700 dark:text-slate-300">المركبات النشطة بالمجمع</span>
                <span className="font-mono text-slate-650 dark:text-slate-200">
                  {quotas.vehicles.current} / {quotas.vehicles.limit} مركبة
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200/50 dark:bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${
                    (quotas.vehicles.current / quotas.vehicles.limit) > 0.8 
                      ? 'bg-gradient-to-r from-rose-500 to-red-650' 
                      : 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950'
                  }`} 
                  style={{ width: `${Math.min(100, (quotas.vehicles.current / quotas.vehicles.limit) * 100)}%` }}
                />
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 flex justify-between items-center text-left">
                <span>الحد المتاح: {quotas.vehicles.limit}</span>
                <span className="font-mono text-[9px]">الامتلاء: {Math.round((quotas.vehicles.current / quotas.vehicles.limit) * 100)}%</span>
              </div>
            </div>

            {/* Meter: Workshops */}
            <div className="p-3 px-4 bg-slate-50/70 dark:bg-slate-900/40 border border-slate-150 dark:border-slate-800 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-slate-700 dark:text-slate-300">ورش الصيانة الفعالة</span>
                <span className="font-mono text-slate-650 dark:text-slate-200">
                  {quotas.workshops.current} / {quotas.workshops.limit} ورش
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200/50 dark:bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${
                    (quotas.workshops.current / quotas.workshops.limit) > 0.8 
                      ? 'bg-gradient-to-r from-rose-500 to-red-650' 
                      : 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950'
                  }`} 
                  style={{ width: `${Math.min(100, (quotas.workshops.current / quotas.workshops.limit) * 100)}%` }}
                />
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 flex justify-between items-center text-left">
                <span>الحد المتاح: {quotas.workshops.limit}</span>
                <span className="font-mono text-[9px]">الامتلاء: {Math.round((quotas.workshops.current / quotas.workshops.limit) * 100)}%</span>
              </div>
            </div>

            {/* Meter: Technicians */}
            <div className="p-3 px-4 bg-slate-50/70 dark:bg-slate-900/40 border border-slate-150 dark:border-slate-800 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-slate-700 dark:text-slate-300">طاقم الفنيين (المستخدمين)</span>
                <span className="font-mono text-slate-650 dark:text-slate-200">
                  {quotas.technicians.current} / {quotas.technicians.limit} مستخدم
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200/50 dark:bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${
                    (quotas.technicians.current / quotas.technicians.limit) > 0.8 
                      ? 'bg-gradient-to-r from-rose-500 to-red-650' 
                      : 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950'
                  }`} 
                  style={{ width: `${Math.min(100, (quotas.technicians.current / quotas.technicians.limit) * 100)}%` }}
                />
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 flex justify-between items-center text-left">
                <span>الحد المتاح: {quotas.technicians.limit}</span>
                <span className="font-mono text-[9px]">الامتلاء: {Math.round((quotas.technicians.current / quotas.technicians.limit) * 100)}%</span>
              </div>
            </div>

            {/* Meter: AI Queries */}
            <div className="p-3 px-4 bg-slate-50/70 dark:bg-slate-900/40 border border-slate-150 dark:border-slate-800 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <Zap size={11} className="text-violet-500 animate-pulse" />
                  <span>استفسارات الذكاء الاصطناعي الذكي</span>
                </span>
                <span className="font-mono text-slate-650 dark:text-slate-200">
                  {quotas.aiAssistantQueries.current} / {quotas.aiAssistantQueries.limit} استهداف
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200/50 dark:bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${
                    (quotas.aiAssistantQueries.current / quotas.aiAssistantQueries.limit) > 0.8 
                      ? 'bg-gradient-to-r from-rose-500 to-red-650' 
                      : 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950'
                  }`} 
                  style={{ width: `${Math.min(100, (quotas.aiAssistantQueries.current / quotas.aiAssistantQueries.limit) * 100)}%` }}
                />
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 flex justify-between items-center text-left">
                <span>الحد المتاح: {quotas.aiAssistantQueries.limit}</span>
                <span className="font-mono text-[9px]">الامتلاء: {Math.round((quotas.aiAssistantQueries.current / quotas.aiAssistantQueries.limit) * 100)}%</span>
              </div>
            </div>
          </div>

          <div className="p-2.5 bg-yellow-500/10 text-yellow-600 dark:text-amber-400 rounded-2xl border border-yellow-500/10 text-[10px] flex items-start gap-2 select-none">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>
              نصيحة إشرافية: إذا قارب أي مؤشر من 80%، فسيقوم النظام بإخطار المالك ميكانيكيًا لطلب خطة مرنة تناسب المتطلبات دون انقطاع.
            </span>
          </div>
        </div>

      </div>

      {/* Pricing Table Section */}
      <div className="bg-white dark:bg-[#0f1422] border border-slate-100 dark:border-slate-800 rounded-3xl p-5 md:p-6 shadow-xs space-y-5">
        <div className="pb-3 border-b border-slate-150/50 dark:border-slate-800/60 font-sans">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Percent size={16} className="text-purple-500" />
            <span>باقات الاشتراك وخارطة الخدمات المتطابقة</span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            قارن بين الميزات الأساسية لمختلف الباقات والمستويات. اختر ما تراه متناسباً لعملياتك مع كفالة تامة.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 font-sans">
          {/* Plan: Basic */}
          <div className={`p-5 rounded-2xl border transition-all ${
            activePlan === 'basic' 
              ? 'border-purple-500 bg-purple-50/5 dark:bg-purple-950/10 ring-1 ring-purple-500' 
              : 'border-slate-150 dark:border-slate-800 bg-slate-50/20'
          }`}>
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="text-xs font-black text-slate-800 dark:text-slate-200">الباقة الأساسية (Basic)</h4>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">للأساطيل الصغيرة والورش المحدودة</p>
                </div>
                {activePlan === 'basic' && (
                  <span className="text-[9px] bg-emerald-500 text-white font-bold px-2 py-0.5 rounded-full">الخطة النشطة</span>
                )}
              </div>

              <div>
                <span className="text-2xl font-black font-mono">
                  {formatCurrency(billingCycle === 'yearly' ? '49' : '59', language, 'USD')}
                </span>
                <span className="text-[10px] text-slate-500 mr-1">/ شهريًا</span>
              </div>

              <button 
                disabled={activePlan === 'basic'}
                onClick={() => handlePlanSelection('basic')}
                className={`w-full py-2 px-3 rounded-lg text-xs font-bold transition-all text-center ${
                  activePlan === 'basic' 
                    ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed' 
                    : 'bg-slate-900 hover:bg-slate-850 text-white dark:bg-slate-800 dark:hover:bg-slate-750 cursor-pointer'
                }`}
              >
                {activePlan === 'basic' ? 'الباقة الحالية' : 'التحويل لهذه الباقة ⚡'}
              </button>

              <div className="space-y-2 pt-2 border-t border-slate-150/50 dark:border-slate-800/60 text-[10px] text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>تتبع حد 5 مركبات نشطة فقط</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>محطة عمل وورشة عمل ثنائية (2)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>جدول صيانة يدوي (بدون تنبيه SMS)</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-350 dark:text-slate-600 line-through">
                  <span>صحة المستودع الذكي وطلبات الشراء التلقائية</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-350 dark:text-slate-600 line-through">
                  <span>مساعد مهندس AI (أوتوماتيكي بالكامل)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Plan: Pro */}
          <div className={`p-5 rounded-2xl border transition-all relative ${
            activePlan === 'pro' 
              ? 'border-violet-500 bg-gradient-to-br from-violet-500/10 via-indigo-500/5 to-purple-500/10 dark:from-[#1d1433] dark:to-[#171128] ring-2 ring-violet-500/20 shadow-xl shadow-violet-500/5' 
              : 'border-slate-150 dark:border-slate-800 bg-slate-50/20'
          }`}>
            <div className="absolute top-3.5 left-3.5 bg-violet-500/10 text-violet-600 border border-violet-500/20 text-[8.5px] font-black px-2 py-0.5 rounded-md flex items-center gap-0.5">
              <Flame size={9} className="animate-pulse text-violet-600" />
              <span>الأكثر طلباً</span>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="text-xs font-black text-slate-850 dark:text-slate-250">الخطة المتقدمة (Pro)</h4>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">للأساطيل الكبيرة والمجمعات المركزية</p>
                </div>
                {activePlan === 'pro' && (
                  <span className="text-[9px] bg-emerald-500 text-white font-bold px-2 py-0.5 rounded-full shrink-0">الخطة النشطة</span>
                )}
              </div>

              <div>
                <span className="text-2xl font-black font-mono">
                  {formatCurrency(billingCycle === 'yearly' ? '149' : '179', language, 'USD')}
                </span>
                <span className="text-[10px] text-slate-500 mr-1">/ شهريًا</span>
              </div>

              <button 
                disabled={activePlan === 'pro'}
                onClick={() => handlePlanSelection('pro')}
                className={`w-full py-2 px-3 rounded-lg text-xs font-bold transition-all text-center ${
                  activePlan === 'pro' 
                    ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white cursor-pointer shadow-md shadow-purple-950/35 border border-purple-700/35'
                }`}
              >
                {activePlan === 'pro' ? 'الباقة الحالية' : 'التحويل لهذه الباقة 🌟'}
              </button>

              <div className="space-y-2 pt-2 border-t border-slate-150/50 dark:border-slate-800/60 text-[10px] text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>تتبع حد 15 مركبة ومعدة ميدانية</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>إدارة 5 ورش صيانة مخصصة</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>120 استفسار متاح لـ مساعد القيادة والـ AI</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>قارئ الباركود والملصقات وتنبيهات ميكانيكية</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>تصدير تقارير محاسبية ومالية بنسق PDF</span>
                </div>
              </div>
            </div>
          </div>

          {/* Plan: Enterprise */}
          <div className={`p-5 rounded-2xl border transition-all ${
            activePlan === 'enterprise' 
              ? 'border-violet-500 bg-gradient-to-br from-violet-500/10 via-indigo-500/5 to-purple-500/10 dark:from-[#1d1433] dark:to-[#171128] ring-2 ring-violet-500/20 shadow-xl shadow-violet-500/5' 
              : 'border-slate-150 dark:border-slate-800 bg-slate-50/20'
          }`}>
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="text-xs font-black text-slate-850 dark:text-slate-250">باقة الهيئات الكبرى (Enterprise)</h4>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">للشركات والموانئ والمجموعات الكبرى</p>
                </div>
                {activePlan === 'enterprise' && (
                  <span className="text-[9px] bg-emerald-500 text-white font-bold px-2 py-0.5 rounded-full">الخطة النشطة</span>
                )}
              </div>

              <div>
                <span className="text-2xl font-black font-mono">
                  {formatCurrency(billingCycle === 'yearly' ? '499' : '599', language, 'USD')}
                </span>
                <span className="text-[10px] text-slate-500 mr-1">/ شهريًا</span>
              </div>

              <button 
                disabled={activePlan === 'enterprise'}
                onClick={() => handlePlanSelection('enterprise')}
                className={`w-full py-2 px-3 rounded-lg text-xs font-bold transition-all text-center ${
                  activePlan === 'enterprise' 
                    ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white cursor-pointer shadow-md shadow-purple-950/35 border border-purple-700/35'
                }`}
              >
                {activePlan === 'enterprise' ? 'الباقة الحالية' : 'التحويل لهذه الباقة 🚀'}
              </button>

              <div className="space-y-2 pt-2 border-t border-slate-150/50 dark:border-slate-800/60 text-[10px] text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>عدد غير محدود من المركبات الصيانة</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>دعم كامل لربط الحساسات عن بعد IoT</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>عقود مخصصة (SLA) بدعم على مدار الساعة</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0" />
                  <span>تخزين سحابي بلا حدود للمستندات واللوحات</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Invoices History section */}
      <div className="bg-white dark:bg-[#0f1422] border border-slate-100 dark:border-slate-800 rounded-3xl p-5 md:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-sans">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 shrink-0">
              <History size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  {language === 'ar' ? 'سجل الفواتير والدفع للحساب' : 'Invoices & Billing History'}
                </h3>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  {selectedCurrency} ({selectedCurrency === 'SAR' ? 'ر.س' : selectedCurrency === 'AED' ? 'د.إ' : selectedCurrency === 'IQD' ? 'د.ع' : selectedCurrency === 'JOD' ? 'د.أ' : '$'})
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {language === 'ar' 
                  ? `يتم تحديث مبالغ الفواتير تلقائياً وفقاً للعملة المختارة (${selectedCurrency})`
                  : `Invoices and receipts automatically reflect the selected currency (${selectedCurrency})`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center flex-wrap">
            {/* Quick Currency Toggle for IQD and JOD */}
            <CurrencyToggle language={language} variant="compact" />

            {/* Quick currency switch pills */}
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/60 dark:border-slate-700/50 text-[11px] font-mono font-bold max-w-full overflow-x-auto no-scrollbar">
              {SAAS_CURRENCY_OPTIONS.map((c) => {
                const isActive = selectedCurrency === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCurrency(c.id)}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      isActive
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-black'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title={c.nameAr}
                  >
                    <span>{c.flag}</span>
                    <span>{c.code}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Currency & Invoice Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-50/80 dark:bg-slate-900/40 rounded-2xl border border-slate-100 dark:border-slate-800 text-xs font-sans">
          <div className="flex items-center justify-between p-1.5 px-2.5">
            <span className="text-slate-500 font-medium">
              {language === 'ar' ? 'إجمالي المدفوعات المسددة:' : 'Total Invoiced:'}
            </span>
            <span className="font-mono font-black text-slate-900 dark:text-white text-[13px]">
              {formatCurrency(invoices.reduce((acc, inv) => acc + (inv.status === 'paid' ? inv.amount : 0), 0), language, 'USD')}
            </span>
          </div>
          <div className="flex items-center justify-between p-1.5 px-2.5 border-t sm:border-t-0 sm:border-x border-slate-200/60 dark:border-slate-800">
            <span className="text-slate-500 font-medium">
              {language === 'ar' ? 'سعر الصرف المطبق:' : 'Exchange Rate:'}
            </span>
            <span className="font-mono font-bold text-violet-600 dark:text-violet-400 text-[11.5px]">
              {selectedCurrency === 'SAR' ? '1 USD = 3.75 SAR' 
                : selectedCurrency === 'AED' ? '1 USD = 3.67 AED' 
                : selectedCurrency === 'IQD' ? `1 USD = ${getConversionRateFromUSD().toLocaleString()} IQD`
                : selectedCurrency === 'JOD' ? `1 USD = ${getConversionRateFromUSD()} JOD`
                : '1 USD = 1.00 USD'}
            </span>
          </div>
          <div className="flex items-center justify-between p-1.5 px-2.5 border-t sm:border-t-0 border-slate-200/60 dark:border-slate-800">
            <span className="text-slate-500 font-medium">
              {language === 'ar' ? 'الفواتير الضريبية:' : 'Paid Invoices:'}
            </span>
            <span className="font-mono font-black text-emerald-600 dark:text-emerald-400">
              {invoices.filter(i => i.status === 'paid').length} {language === 'ar' ? 'مسددة بنجاح ✓' : 'Settled ✓'}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs font-sans border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800/85 text-slate-400 font-bold">
                <th className="py-2.5 px-3">رقم الفاتورة</th>
                <th className="py-2.5 px-3">التاريخ</th>
                <th className="py-2.5 px-3">تفاصيل الخطة</th>
                <th className="py-2.5 px-3">القيمة الإجمالية ({selectedCurrency})</th>
                <th className="py-2.5 px-3">الحالة المالية</th>
                <th className="py-2.5 px-3 text-left">مستندات</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-b border-slate-50 dark:border-slate-800/40 hover:bg-slate-50/50 dark:hover:bg-slate-900/30">
                  <td className="py-3 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">{inv.invoiceNo}</td>
                  <td className="py-3 px-3 text-slate-500 dark:text-slate-400">{inv.date}</td>
                  <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-200">{inv.plan}</td>
                  <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">
                    {formatCurrency(inv.amount, language, 'USD')}
                  </td>
                  <td className="py-3 px-3">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                      مكتملة الدفع ✓
                    </span>
                  </td>
                  <td className="py-3 px-3 text-left">
                    <button 
                      onClick={() => {
                        const convertedAmount = getConvertedInvoiceAmount(inv.amount);
                        generateInvoicePDF({
                          invoiceNo: inv.invoiceNo,
                          date: inv.date,
                          plan: inv.plan,
                          amount: convertedAmount,
                          currency: getInvoiceCurrencyLabel(),
                          status: inv.status,
                          companyName: user?.name || 'مؤسسة إدارة الأسطول المتقدمة',
                          billingCycle: billingCycle
                        });
                      }}
                      className="p-1.5 text-slate-500 hover:text-purple-600 dark:text-slate-400 dark:hover:text-purple-400 transition-colors inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg hover:scale-[1.03] active:scale-[0.98] cursor-pointer shadow-2xs"
                      title="تحميل كـ PDF"
                    >
                      <Download size={13} />
                      <span className="text-[9.5px] font-bold">تحميل PDF ({selectedCurrency})</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dynamic Upgrade / Checkout dialog modal with Dual Payment Channels */}
      <AnimatePresence>
        {showUpgradeModal && modalTargetPlan && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Overlay background */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (checkoutStep !== 'processing') setShowUpgradeModal(false);
              }}
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            />
            {/* Modal Body */}
            <motion.div 
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white dark:bg-[#0f1422] border border-slate-100 dark:border-slate-800 rounded-3xl p-5 md:p-6 shadow-2xl max-w-lg w-full relative z-10 text-right font-sans space-y-4 max-h-[90vh] overflow-y-auto"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-purple-500/10 text-purple-600 flex items-center justify-center rounded-xl shrink-0">
                    <CreditCard size={20} className="text-purple-500" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-slate-900 dark:text-white leading-none">تأكيد الاشتراك وتفويض الدفع</h3>
                    <span className="text-[10px] text-slate-450 dark:text-slate-500 block mt-1">اختر وسيلة الدفع المناسبة لمنشأتك</span>
                  </div>
                </div>
                {checkoutStep !== 'processing' && (
                  <button 
                    onClick={() => setShowUpgradeModal(false)}
                    className="p-1 px-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              {checkoutStep === 'details' && (
                <div className="space-y-4">
                  {/* Payment Channel Tabs */}
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setCheckoutPaymentMethod('card')}
                      className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        checkoutPaymentMethod === 'card'
                          ? 'bg-white dark:bg-[#0f1422] text-purple-600 dark:text-purple-400 shadow-xs'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <CreditCard size={14} />
                      <span>بطاقة ائتمان / Stripe</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutPaymentMethod('bank_transfer')}
                      className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        checkoutPaymentMethod === 'bank_transfer'
                          ? 'bg-white dark:bg-[#0f1422] text-purple-600 dark:text-purple-400 shadow-xs'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <Landmark size={14} />
                      <span>تحويل بنكي مباشر (IBAN)</span>
                    </button>
                  </div>

                  {/* Pricing Overview */}
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-100 dark:border-slate-800 text-xs space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">الباقة المعتمدة حالياً:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {activePlan === 'basic' ? 'الباقة الأساسية' : activePlan === 'pro' ? 'الباقة المتقدمة' : 'باقة الهيئات (Enterprise)'}
                      </span>
                    </div>
                    <div className="flex justify-between text-purple-600 dark:text-purple-400">
                      <span className="font-bold">الباقة المستهدفة والترقية:</span>
                      <span className="font-black">
                        {modalTargetPlan === 'basic' ? 'الأساسية' : modalTargetPlan === 'pro' ? 'المتقدمة' : 'الهيئات والمؤسسات'}
                      </span>
                    </div>
                    <hr className="border-slate-100 dark:border-slate-800" />
                    <div className="flex justify-between text-[13px] font-black">
                      <span className="text-slate-800 dark:text-slate-200">الإجمالي المستحق للدفع:</span>
                      <span className="font-mono text-emerald-500 font-extrabold flex items-center gap-0.5">
                        <span>{formatCurrency(getPlanPrice(modalTargetPlan, billingCycle), language, 'USD')}</span>
                        <span className="text-[10px] text-slate-400 font-medium">/ {billingCycle === 'yearly' ? 'سنة' : 'شهر'}</span>
                      </span>
                    </div>
                  </div>

                  {/* Error Notification */}
                  {cardError && (
                    <div className="p-2.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-xl text-[11px] font-bold text-center border border-rose-500/20">
                      ⚠️ {cardError}
                    </div>
                  )}

                  {/* TAB 1: CARD / STRIPE PAYMENT */}
                  {checkoutPaymentMethod === 'card' && (
                    <div className="space-y-3">
                      {/* Status indicator */}
                      <div className={`p-2.5 rounded-xl border text-[10.5px] leading-relaxed font-bold flex items-center justify-between gap-2 ${
                        isStripeConfigured 
                          ? 'bg-emerald-500/5 border-emerald-500/10 text-emerald-600'
                          : 'bg-purple-500/5 border-purple-500/10 text-purple-600'
                      }`}>
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-current animate-pulse shrink-0" />
                          <span>
                            {isStripeConfigured 
                              ? 'مفتاح بوابة Stripe حقيقي نشط لبيئة الإنتاج 🔓' 
                              : 'أنت في بيئة Sandbox للمحاكاة التفاعلية 🧪'}
                          </span>
                        </div>
                        {!isStripeConfigured && (
                          <button
                            type="button"
                            onClick={handleAutofillTestCard}
                            className="px-2 py-0.5 bg-purple-600 hover:bg-purple-700 text-white rounded-md text-[9.5px] font-black transition-all cursor-pointer"
                          >
                            تعبئة بطاقة اختبار 💳
                          </button>
                        )}
                      </div>

                      {/* Card inputs (shown in Sandbox simulator) */}
                      {!isStripeConfigured ? (
                        <div className="space-y-2.5 font-sans">
                          <div>
                            <input
                              type="text"
                              placeholder="رقم بطاقة الائتمان (16 رقمًا)"
                              value={cardNumber}
                              onChange={(e) => {
                                const val = e.target.value.replace(/\s?/g, '').replace(/(\d{4})/g, '$1 ').trim();
                                setCardNumber(val.slice(0, 19));
                              }}
                              className="w-full text-xs font-mono font-bold px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 outline-none bg-slate-50/50 dark:bg-slate-900 focus:border-purple-500 text-slate-950 dark:text-white"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              placeholder="انتهاء الصلاحية MM / YY"
                              value={cardExpiry}
                              onChange={(e) => {
                                let val = e.target.value.replace(/\s/g, '');
                                if (val.length === 2 && !val.includes('/')) {
                                  val += '/';
                                }
                                setCardExpiry(val.slice(0, 5));
                              }}
                              className="w-full text-xs font-mono font-bold px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 outline-none bg-slate-50/50 dark:bg-slate-900 focus:border-purple-500 text-slate-950 dark:text-white"
                            />
                            <input
                              type="password"
                              placeholder="الرقم السري CVC/CVV"
                              value={cardCvc}
                              onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 3))}
                              className="w-full text-xs font-mono font-bold px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 outline-none bg-slate-50/50 dark:bg-slate-900 focus:border-purple-500 text-slate-950 dark:text-white text-center"
                            />
                          </div>
                          <div>
                            <input
                              type="text"
                              placeholder="اسم حامل البطاقة بالكامل"
                              value={cardName}
                              onChange={(e) => setCardName(e.target.value)}
                              className="w-full text-xs font-medium px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 outline-none bg-slate-50/50 dark:bg-slate-900 focus:border-purple-500 text-slate-950 dark:text-white text-right"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 bg-purple-500/10 text-purple-600 rounded-xl text-[11px] leading-relaxed border border-purple-500/10">
                          🔒 سيتم توجيهك بأمان إلى صفحة Stripe المشفرة 100% لإتمام تفويض الدفع ببطاقتك أو Apple Pay، وستودع الأرباح مباشرة في حساب الآيبان الخاص بمالك النظام.
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 2: DIRECT BANK TRANSFER (IBAN) */}
                  {checkoutPaymentMethod === 'bank_transfer' && (
                    <div className="space-y-3 text-xs">
                      {/* Bank Details Card */}
                      <div className="p-3.5 bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-2xl border border-indigo-500/20 space-y-2.5 shadow-md">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-violet-300 font-bold flex items-center gap-1">
                            <Landmark size={14} />
                            <span>الحساب البنكي الرسمي المعتمد (IBAN)</span>
                          </span>
                          <span className="text-[9px] bg-emerald-500/20 text-emerald-300 font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                            معتمد رسميّاً ✓
                          </span>
                        </div>
                        <div className="space-y-1.5 text-[11px] border-t border-white/10 pt-2 font-mono">
                          <div className="flex justify-between items-center">
                            <span className="text-slate-400 font-sans">اسم البنك:</span>
                            <span className="text-slate-100 font-sans font-bold">مصرف الراجحي / البنك الأهلي</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-slate-400 font-sans">اسم المستفيد:</span>
                            <span className="text-slate-100 font-sans font-bold">مؤسسة فليت أورفيكس للحلول الرقمية</span>
                          </div>
                          <div className="flex justify-between items-center bg-white/5 p-2 rounded-xl border border-white/10 mt-1">
                            <span className="text-slate-300 text-[10px] font-sans">رقم الآيبان:</span>
                            <div className="flex items-center gap-2">
                              <span className="text-violet-200 font-black font-mono text-[11.5px] select-all">SA4480000456608010167890</span>
                              <button
                                type="button"
                                onClick={() => handleCopyIban('SA4480000456608010167890')}
                                className="p-1 px-2 bg-violet-600 hover:bg-violet-500 text-white rounded-lg text-[9.5px] font-sans font-bold flex items-center gap-1 transition-all cursor-pointer"
                              >
                                {copiedIban ? <CheckCheck size={12} className="text-emerald-300" /> : <Copy size={12} />}
                                <span>{copiedIban ? 'تم النسخ' : 'نسخ'}</span>
                              </button>
                            </div>
                          </div>
                          <div className="flex justify-between items-center bg-emerald-500/10 p-2 rounded-xl border border-emerald-500/20 mt-1.5">
                            <span className="text-emerald-300 text-[10.5px] font-sans font-bold">المبلغ المطلوب تحويله ({selectedCurrency}):</span>
                            <span className="text-white font-mono font-black text-xs">
                              {formatCurrency(getPlanPrice(modalTargetPlan, billingCycle), language, 'USD')}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Bank Transfer Inputs */}
                      <div className="space-y-2.5 font-sans">
                        <span className="text-[10.5px] font-black text-slate-600 dark:text-slate-400 block">بيانات إثبات الحوالة البنكية:</span>
                        <div>
                          <input
                            type="text"
                            placeholder="اسم الشركة أو المنشأة المحولة"
                            value={senderCompanyName}
                            onChange={(e) => setSenderCompanyName(e.target.value)}
                            className="w-full text-xs font-medium px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 outline-none bg-slate-50/50 dark:bg-slate-900 focus:border-purple-500 text-slate-950 dark:text-white text-right"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            placeholder="رقم مرجع الحوالة البنكية"
                            value={transferReference}
                            onChange={(e) => setTransferReference(e.target.value)}
                            className="w-full text-xs font-mono font-bold px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 outline-none bg-slate-50/50 dark:bg-slate-900 focus:border-purple-500 text-slate-950 dark:text-white text-right"
                          />
                          <input
                            type="text"
                            placeholder="رقم هاتف مسؤول المالية"
                            value={senderPhone}
                            onChange={(e) => setSenderPhone(e.target.value)}
                            className="w-full text-xs font-mono font-bold px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 outline-none bg-slate-50/50 dark:bg-slate-900 focus:border-purple-500 text-slate-950 dark:text-white text-right"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Footer buttons */}
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={executeCheckoutPayment}
                      className="py-2.5 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-md shadow-purple-950/35 border border-purple-700/35 flex items-center justify-center gap-1.5"
                    >
                      {checkoutPaymentMethod === 'bank_transfer' ? (
                        <>
                          <Send size={13} />
                          <span>تأكيد إشعار التحويل البنكي ✓</span>
                        </>
                      ) : (
                        <span>{isStripeConfigured ? 'التوجيه لـ Stripe 🔒' : 'إرساء دفع محاكى ✓'}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowUpgradeModal(false)}
                      className="py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-black transition-all cursor-pointer"
                    >
                      إلغاء الأمر
                    </button>
                  </div>
                </div>
              )}

              {/* Step: Processing spinner */}
              {checkoutStep === 'processing' && (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="relative">
                    <div className="w-16 h-16 rounded-full border-4 border-slate-100 dark:border-slate-800 border-t-purple-600 animate-spin" />
                    <Sparkles className="text-yellow-400 absolute inset-0 m-auto animate-ping" size={20} />
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="text-sm font-black text-slate-800 dark:text-slate-100">جاري معالجة الاشتراك بأمان...</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs leading-normal">
                      {checkoutMessage}
                    </p>
                  </div>
                </div>
              )}

              {/* Step: Done checkmark */}
              {checkoutStep === 'done' && (
                <div className="py-6 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="w-14 h-14 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/20">
                    <CheckCircle2 size={32} className="animate-bounce" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">تمت المعاملة وتحديث المستويات!</h4>
                    <p className="text-[10.5px] text-slate-500 max-w-xs font-semibold leading-relaxed">
                      ✓ مع تحيات نظام إدارة الأساطيل الذكي، تم تفويض الرتب والخصومات المقررة على حساب المستأجر.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowUpgradeModal(false)}
                    className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs rounded-xl transition-all shadow-md cursor-pointer"
                  >
                    الدخول للوحة التحكم المحدثة
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
