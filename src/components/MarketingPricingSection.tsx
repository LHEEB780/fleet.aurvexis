import React, { useState } from 'react';
import { Check, ChevronDown, ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getBaseCurrency, setBaseCurrency } from '../services/formatters';

export type PricingPlanId = 'basic' | 'pro' | 'enterprise';
export type BillingCycle = 'monthly' | 'yearly';

interface MarketingPricingSectionProps {
  language: 'ar' | 'en';
  onStartTrial: (plan: PricingPlanId, cycle: BillingCycle) => void;
  onRequestCustomQuote: () => void;
}

interface PricingCurrency {
  code: string;
  symbolAr: string;
  symbolEn: string;
  rateFromUsd: number;
}

const PRICING_CURRENCIES: PricingCurrency[] = [
  { code: 'USD', symbolAr: '$', symbolEn: '$', rateFromUsd: 1 },
  { code: 'SAR', symbolAr: 'ر.س', symbolEn: 'SAR', rateFromUsd: 3.75 },
  { code: 'AED', symbolAr: 'د.إ', symbolEn: 'AED', rateFromUsd: 3.67 },
  { code: 'JOD', symbolAr: 'د.أ', symbolEn: 'JOD', rateFromUsd: 0.71 },
  { code: 'IQD', symbolAr: 'د.ع', symbolEn: 'IQD', rateFromUsd: 1310 },
];

const PLAN_PRICES_USD: Record<PricingPlanId, { monthly: number; yearlyMonthly: number; yearlyTotal: number }> = {
  basic: { monthly: 59, yearlyMonthly: 49, yearlyTotal: 588 },
  pro: { monthly: 179, yearlyMonthly: 149, yearlyTotal: 1788 },
  enterprise: { monthly: 599, yearlyMonthly: 499, yearlyTotal: 5988 },
};

const FAQ_ITEMS = [
  {
    id: 'faq-upgrade',
    qAr: 'هل يمكنني الترقية أو إلغاء الاشتراك في أي وقت؟',
    qEn: 'Can I upgrade, downgrade, or cancel my subscription at any time?',
    aAr: 'نعم، يمكنك الترقية بين الباقات فوراً أو إلغاء التجديد التلقائي من داخل لوحة الفوترة دون أي رسوم مخفية أو التزامات طويلة الأجل.',
    aEn: 'Yes. You can switch plans immediately or stop auto-renewal anytime from the billing panel inside your workspace with no hidden fees or lock-in contracts.',
  },
  {
    id: 'faq-trial',
    qAr: 'ما الذي تشمله التجربة المجانية لمدة 14 يوماً؟',
    qEn: 'What is included in the 14-day free trial?',
    aAr: 'تمنحك التجربة وصولاً كاملاً لنظام إدارة الصيانة، وبلاغات السائقين، وخريطة المهام الحية، وأدوات التشخيص بالذكاء الاصطناعي دون الحاجة لإدخال بطاقة ائتمان.',
    aEn: 'You get full access to maintenance workflows, driver reporting, live GPS task maps, and AI diagnostic tools for 14 days with no credit card required.',
  },
  {
    id: 'faq-vat',
    qAr: 'هل تصدرون فواتير ضريبية رسمية متوافقة مع ضريبة القيمة المضافة؟',
    qEn: 'Do you issue official VAT-compliant tax invoices?',
    aAr: 'نعم، يتم إصدار فواتير ضريبية إلكترونية رسمية بصيغة PDF فور كل عملية سداد أو تحويل بنكي، وتشمل تفاصيل المنشأة والرقم المرجعي.',
    aEn: 'Yes. Official PDF tax invoices are generated automatically after every card payment or verified bank transfer, including your organization details and invoice reference.',
  },
  {
    id: 'faq-payment',
    qAr: 'ما هي طرق الدفع والعملات المقبولة؟',
    qEn: 'Which payment methods and currencies are supported?',
    aAr: 'نقبل بطاقات الائتمان وApple Pay عبر بوابة دفع مشفرة (Stripe)، بالإضافة إلى التحويل البنكي المباشر (IBAN) للشركات والجهات الحكومية، بالريال السعودي والدرهم والدولار والدينار.',
    aEn: 'We accept credit cards and Apple Pay through encrypted Stripe checkout, plus direct IBAN bank transfers for enterprises and municipalities in USD, SAR, AED, JOD, and IQD.',
  },
];

export default function MarketingPricingSection({
  language,
  onStartTrial,
  onRequestCustomQuote,
}: MarketingPricingSectionProps) {
  const isAr = language === 'ar';
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('yearly');
  const [currencyCode, setCurrencyCode] = useState<string>(() => {
    const saved = getBaseCurrency();
    return PRICING_CURRENCIES.some((c) => c.code === saved) ? saved : 'USD';
  });
  const [openFaqId, setOpenFaqId] = useState<string>('faq-upgrade');

  const activeCurrency = PRICING_CURRENCIES.find((c) => c.code === currencyCode) || PRICING_CURRENCIES[0];

  const handleCurrencyChange = (code: string) => {
    setCurrencyCode(code);
    setBaseCurrency(code);
  };

  const formatPlanAmount = (usdAmount: number): string => {
    const raw = usdAmount * activeCurrency.rateFromUsd;
    const rounded = activeCurrency.code === 'IQD' ? Math.round(raw / 1000) * 1000 : Math.round(raw);
    const numStr = rounded.toLocaleString('en-US');
    if (activeCurrency.code === 'USD') return `$${numStr}`;
    return `${numStr} ${isAr ? activeCurrency.symbolAr : activeCurrency.symbolEn}`;
  };

  const basicPrice = billingCycle === 'yearly' ? PLAN_PRICES_USD.basic.yearlyMonthly : PLAN_PRICES_USD.basic.monthly;
  const proPrice = billingCycle === 'yearly' ? PLAN_PRICES_USD.pro.yearlyMonthly : PLAN_PRICES_USD.pro.monthly;
  const enterpriseStartPrice = billingCycle === 'yearly' ? PLAN_PRICES_USD.enterprise.yearlyMonthly : PLAN_PRICES_USD.enterprise.monthly;

  const plans: Array<{
    id: PricingPlanId;
    name: string;
    kicker?: string;
    subtitle: string;
    priceLabel: string;
    strikePrice?: string;
    billingNote: string;
    ctaLabel: string;
    featured?: boolean;
    isCustom?: boolean;
    features: string[];
  }> = [
    {
      id: 'basic',
      name: isAr ? 'الباقة الأساسية' : 'Basic',
      subtitle: isAr ? 'للأساطيل الصغيرة والورش المحدودة' : 'For small fleets and single workshops',
      priceLabel: formatPlanAmount(basicPrice),
      strikePrice: billingCycle === 'yearly' ? formatPlanAmount(PLAN_PRICES_USD.basic.monthly) : undefined,
      billingNote:
        billingCycle === 'yearly'
          ? isAr
            ? `شهرياً · تُفوتر سنوياً (${formatPlanAmount(PLAN_PRICES_USD.basic.yearlyTotal)})`
            : `per month · billed annually (${formatPlanAmount(PLAN_PRICES_USD.basic.yearlyTotal)})`
          : isAr
          ? 'شهرياً · دفع مرن دون التزام'
          : 'per month · flexible monthly billing',
      ctaLabel: isAr ? 'ابدأ تجربة مجانية' : 'Start Free Trial',
      features: isAr
        ? [
            'حتى 5 مركبات ومعدات نشطة',
            'ورشتا عمل (2) و3 مستخدمين وفنيين',
            'جرد حتى 50 قطعة غيار أساسية',
            '20 استفسار شهرياً للذكاء الاصطناعي',
            'بلاغات السائقين وجدولة الصيانة الدورية',
            'فواتير ضريبية إلكترونية وتقارير تشغيل أساسية',
          ]
        : [
            'Up to 5 active vehicles and equipment',
            '2 workshops and 3 technicians / users',
            'Inventory tracking for up to 50 spare parts',
            '20 AI diagnostic assistant queries / month',
            'Driver issue reports & preventive PM schedules',
            'Tax invoices (VAT) & essential operational reports',
          ],
    },
    {
      id: 'pro',
      name: isAr ? 'الباقة المتقدمة (Pro)' : 'Pro',
      kicker: isAr ? 'الأكثر طلباً' : 'Most Popular',
      subtitle: isAr ? 'للعمليات المتنامية والأساطيل متعددة الفروع' : 'For growing fleets and multi-branch teams',
      priceLabel: formatPlanAmount(proPrice),
      strikePrice: billingCycle === 'yearly' ? formatPlanAmount(PLAN_PRICES_USD.pro.monthly) : undefined,
      billingNote:
        billingCycle === 'yearly'
          ? isAr
            ? `شهرياً · تُفوتر سنوياً (${formatPlanAmount(PLAN_PRICES_USD.pro.yearlyTotal)})`
            : `per month · billed annually (${formatPlanAmount(PLAN_PRICES_USD.pro.yearlyTotal)})`
          : isAr
          ? 'شهرياً · دفع مرن دون التزام'
          : 'per month · flexible monthly billing',
      ctaLabel: isAr ? 'ابدأ تجربة مجانية' : 'Start Free Trial',
      featured: true,
      features: isAr
        ? [
            'حتى 15 مركبة ومعدة ميدانية',
            '5 ورش صيانة و10 مستخدمين وفنيين',
            'جرد حتى 250 قطعة غيار مع تنبيهات النقص',
            'خريطة المهام الحية GPS وتوزيع الفرق',
            '120 استفسار شهرياً لوكلاء الذكاء الاصطناعي',
            'قارئ الباركود، فحوصات رقمية، وتصدير PDF',
            'فوترة ضريبية متكاملة (VAT) وسجل مدفوعات كامل',
          ]
        : [
            'Up to 15 active field vehicles and assets',
            '5 maintenance workshops & 10 users / technicians',
            'Inventory for up to 250 parts with low-stock alerts',
            'Live GPS task map & field dispatch routing',
            '120 AI agent & diagnostic queries / month',
            'Barcode scanner, digital inspections & PDF reports',
            'Full VAT invoicing & downloadable payment history',
          ],
    },
    {
      id: 'enterprise',
      name: isAr ? 'المؤسسات والبلديات' : 'Enterprise & Municipalities',
      kicker: isAr ? 'حلول مخصصة' : 'Custom Deployment',
      subtitle: isAr ? 'للشركات الكبرى والموانئ والجهات الحكومية' : 'For large enterprises, ports, and municipalities',
      priceLabel: isAr ? 'مخصصة' : 'Custom',
      billingNote: isAr
        ? `تبدأ من ${formatPlanAmount(enterpriseStartPrice)} / شهرياً (${billingCycle === 'yearly' ? 'دفع سنوي' : 'دفع شهري'})`
        : `Starting at ${formatPlanAmount(enterpriseStartPrice)} / mo (${billingCycle === 'yearly' ? 'annual' : 'monthly'})`,
      ctaLabel: isAr ? 'اطلب عرض سعر مخصص' : 'Request Custom Quote',
      isCustom: true,
      features: isAr
        ? [
            '150+ مركبة ومعدة (سعة قابلة للتوسع الكامل)',
            '20+ ورشة صيانة و50+ مستخدم بصلاحيات متعددة',
            '1,000+ استفسار شهرياً لوكلاء الذكاء الاصطناعي',
            'ربط حساسّات IoT والتكامل مع أنظمة ERP',
            'اتفاقية مستوى خدمة SLA واتفاقية سرية NDA',
            'حماية بيانات متقدمة وتخزين سحابي واسع',
            'مدير حساب ودعم فني مخصص على مدار الساعة',
          ]
        : [
            '150+ vehicles & assets (scalable to unlimited)',
            '20+ workshops & 50+ role-based team accounts',
            '1,000+ AI agent queries per month',
            'Full IoT telemetry & ERP system integrations',
            'Guaranteed SLA uptime & formal NDA agreements',
            'Advanced anti-cloning & data protection controls',
            'Dedicated account manager & 24/7 priority support',
          ],
    },
  ];

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <section
      id="pricing"
      dir={isAr ? 'rtl' : 'ltr'}
      className="py-20 bg-white border-b border-slate-200/70 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-6 space-y-12">
        {/* Section Heading */}
        <div className="max-w-2xl mx-auto text-center space-y-4">
          <p className="text-xs font-semibold text-purple-700 tracking-wide">
            {isAr ? 'الباقات والأسعار' : 'Plans & Pricing'}
          </p>
          <h2
            className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight"
            style={{ textWrap: 'balance' }}
          >
            {isAr ? 'باقات واضحة تنمو مع حجم أسطولك' : 'Clear pricing built to grow with your fleet'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isAr
              ? 'ابدأ بتجربة مجانية لمدة 14 يوماً دون بطاقة ائتمان، مع إمكانية الترقية أو الإلغاء في أي وقت.'
              : 'Start with a 14-day free trial—no credit card required. Upgrade, downgrade, or cancel anytime.'}
          </p>

          {/* Controls Row: Billing Toggle + Currency Selector */}
          <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3">
            <div
              role="group"
              aria-label={isAr ? 'دورة الفوترة' : 'Billing cycle'}
              className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80"
            >
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  billingCycle === 'monthly'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isAr ? 'دفع شهري' : 'Monthly'}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
                  billingCycle === 'yearly'
                    ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{isAr ? 'دفع سنوي' : 'Annual'}</span>
                <span
                  className={`text-[11px] font-semibold tabular-nums ${
                    billingCycle === 'yearly' ? 'text-purple-200' : 'text-emerald-700'
                  }`}
                >
                  {isAr ? 'وفر 17%' : 'Save 17%'}
                </span>
              </button>
            </div>

            <div
              role="group"
              aria-label={isAr ? 'عملة العرض' : 'Display currency'}
              className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80 overflow-x-auto max-w-full"
            >
              {PRICING_CURRENCIES.map((cur) => {
                const active = cur.code === currencyCode;
                return (
                  <button
                    key={cur.code}
                    type="button"
                    onClick={() => handleCurrencyChange(cur.code)}
                    className={`px-2.5 py-2 text-[11px] font-mono font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-purple-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cur.code}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3-Tier Pricing Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {plans.map((plan) => {
            const isFeatured = !!plan.featured;
            return (
              <div
                key={plan.id}
                className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-all ${
                  isFeatured
                    ? 'bg-gradient-to-br from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xl shadow-purple-950/20 border border-purple-700/50'
                    : 'bg-slate-50/70 text-slate-900 border border-slate-200/90 hover:border-purple-300'
                }`}
              >
                <div className="space-y-6">
                  {/* Card Heading */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 min-h-[20px]">
                      <h3 className={`text-lg font-extrabold ${isFeatured ? 'text-white' : 'text-slate-900'}`}>
                        {plan.name}
                      </h3>
                      {plan.kicker && (
                        <span
                          className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                            isFeatured ? 'text-amber-300' : 'text-purple-700'
                          }`}
                        >
                          {plan.kicker}
                        </span>
                      )}
                    </div>
                    <p className={`text-xs leading-relaxed ${isFeatured ? 'text-purple-100/85' : 'text-slate-600'}`}>
                      {plan.subtitle}
                    </p>
                  </div>

                  {/* Price Row */}
                  <div className={`pb-5 border-b ${isFeatured ? 'border-white/15' : 'border-slate-200'}`}>
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <span
                        className={`text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums ${
                          plan.isCustom ? 'font-sans' : 'font-mono'
                        } ${isFeatured ? 'text-white' : 'text-slate-900'}`}
                      >
                        {plan.priceLabel}
                      </span>
                      {plan.strikePrice && (
                        <span
                          className={`text-sm font-mono line-through tabular-nums ${
                            isFeatured ? 'text-purple-200/60' : 'text-slate-400'
                          }`}
                        >
                          {plan.strikePrice}
                        </span>
                      )}
                    </div>
                    <p className={`text-xs mt-1.5 tabular-nums ${isFeatured ? 'text-purple-200/85' : 'text-slate-500'}`}>
                      {plan.billingNote}
                    </p>
                  </div>

                  {/* Features List */}
                  <ul className="space-y-3">
                    {plan.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed">
                        <Check
                          size={16}
                          className={`shrink-0 mt-0.5 ${isFeatured ? 'text-emerald-300' : 'text-purple-700'}`}
                        />
                        <span className={isFeatured ? 'text-purple-50/95' : 'text-slate-700'}>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Button */}
                <div className="pt-7">
                  <button
                    type="button"
                    onClick={() =>
                      plan.isCustom ? onRequestCustomQuote() : onStartTrial(plan.id, billingCycle)
                    }
                    className={`w-full min-h-[44px] px-5 py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                      isFeatured
                        ? 'bg-white text-indigo-950 hover:bg-purple-50 shadow-md'
                        : 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white hover:brightness-110 shadow-sm'
                    }`}
                  >
                    <span>{plan.ctaLabel}</span>
                    <ArrowIcon size={16} className="shrink-0" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quiet Trust & Billing Summary Line */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-600 pt-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <ShieldCheck size={14} className="text-purple-700 shrink-0" />
            <span>{isAr ? 'تجربة مجانية 14 يوماً بلا بطاقة ائتمان' : '14-day free trial, no card required'}</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>{isAr ? 'فواتير ضريبية رسمية (VAT)' : 'Official VAT tax invoices'}</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>{isAr ? 'الدفع بالبطاقات أو تحويل بنكي (IBAN)' : 'Cards or direct IBAN transfer'}</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>{isAr ? 'إلغاء أو ترقية مرنة في أي وقت' : 'Cancel or upgrade anytime'}</span>
        </div>

        {/* Quick Billing FAQ */}
        <div className="max-w-3xl mx-auto pt-8 border-t border-slate-200/80 space-y-6">
          <div className="text-center space-y-1">
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
              {isAr ? 'أسئلة شائعة حول الاشتراكات والفوترة' : 'Billing & Subscription FAQ'}
            </h3>
            <p className="text-xs text-slate-500">
              {isAr
                ? 'إجابات مختصرة عن كل ما يتعلق بالتجربة المجانية والدفع والترقية.'
                : 'Quick answers about free trials, invoicing, upgrades, and payment methods.'}
            </p>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div key={item.id} className="py-1">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                    className="w-full py-3.5 flex items-center justify-between gap-4 text-start cursor-pointer group"
                  >
                    <span className="text-sm font-bold text-slate-900 group-hover:text-purple-800 transition-colors">
                      {isAr ? item.qAr : item.qEn}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-purple-700' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18 }}
                        className="pb-4 text-xs sm:text-[13px] text-slate-600 leading-relaxed"
                      >
                        {isAr ? item.aAr : item.aEn}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
