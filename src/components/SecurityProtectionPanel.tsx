import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  Eye,
  Printer,
  Copy,
  Terminal,
  Globe,
  Search,
  Download,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import {
  ContentProtectionConfig,
  PROTECTION_EVENT_LABELS,
  ProtectionEventType,
  SecurityCopyEvent,
  clearSecurityCopyEvents,
  getProtectionConfig,
  getSecurityCopyEvents,
  saveProtectionConfig,
} from '../services/contentProtection';

interface SecurityProtectionPanelProps {
  language: 'ar' | 'en';
}

export default function SecurityProtectionPanel({ language }: SecurityProtectionPanelProps) {
  const isAr = language === 'ar';
  const [config, setConfig] = useState<ContentProtectionConfig>(() => getProtectionConfig());
  const [events, setEvents] = useState<SecurityCopyEvent[]>(() => getSecurityCopyEvents());
  const [searchTerm, setSearchTerm] = useState('');
  const [eventFilter, setEventFilter] = useState<'all' | ProtectionEventType>('all');
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const syncEvents = () => setEvents(getSecurityCopyEvents());
    const syncConfig = () => setConfig(getProtectionConfig());
    window.addEventListener('fms-security-events-updated', syncEvents);
    window.addEventListener('fms-protection-config-updated', syncConfig);
    window.addEventListener('storage', () => {
      syncEvents();
      syncConfig();
    });
    return () => {
      window.removeEventListener('fms-security-events-updated', syncEvents);
      window.removeEventListener('fms-protection-config-updated', syncConfig);
    };
  }, []);

  const updateSetting = <K extends keyof ContentProtectionConfig>(
    key: K,
    value: ContentProtectionConfig[K]
  ) => {
    const next = { ...config, [key]: value };
    setConfig(next);
    saveProtectionConfig(next);
    setSavedToast(isAr ? 'تم حفظ إعدادات الحماية وتطبيقها فوراً.' : 'Protection settings saved and applied.');
    window.setTimeout(() => setSavedToast(null), 2500);
  };

  const filteredEvents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return events.filter((ev) => {
      const matchesType = eventFilter === 'all' || ev.eventType === eventFilter;
      if (!q) return matchesType;
      return (
        matchesType &&
        (ev.userName.toLowerCase().includes(q) ||
          ev.userEmail.toLowerCase().includes(q) ||
          ev.page.toLowerCase().includes(q) ||
          ev.details.toLowerCase().includes(q))
      );
    });
  }, [events, searchTerm, eventFilter]);

  const handleExportCsv = () => {
    if (!filteredEvents.length) return;
    const headers = ['Timestamp', 'User', 'Email', 'Role', 'Event', 'Page', 'Details'];
    const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filteredEvents.map((ev) =>
      [
        ev.timestamp,
        ev.userName,
        ev.userEmail,
        ev.userRole,
        PROTECTION_EVENT_LABELS[ev.eventType]?.[isAr ? 'ar' : 'en'] || ev.eventType,
        ev.page,
        ev.details,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `security_attempts_log_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleClearEvents = () => {
    clearSecurityCopyEvents();
    setEvents([]);
    setConfirmClear(false);
    setSavedToast(isAr ? 'تم مسح سجل المحاولات بنجاح.' : 'Security attempts log cleared.');
    window.setTimeout(() => setSavedToast(null), 2500);
  };

  const toggleItems: Array<{
    key: 'enabled' | 'watermarkEnabled' | 'blockCopyAndContextMenu' | 'blockDevShortcuts' | 'blockPrint' | 'exemptAdmin';
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'enabled',
      titleAr: 'تفعيل منظومة الحماية الشاملة',
      titleEn: 'Master Content Protection',
      descAr: 'تشغيل أو إيقاف جميع طبقات الردع والعلامة المائية ورصد المحاولات.',
      descEn: 'Enable or pause all anti-copy, watermark, and logging safeguards.',
      icon: <ShieldCheck size={16} />,
    },
    {
      key: 'watermarkEnabled',
      titleAr: 'العلامة المائية الديناميكية بهوية المستخدم',
      titleEn: 'Dynamic User Watermark',
      descAr: 'طباعة شفافة لاسم المستخدم والبريد والوقت فوق الصفحات لكشف مصدر أي لقطة شاشة.',
      descEn: 'Subtle repeating overlay with user name, email, and timestamp.',
      icon: <Eye size={16} />,
    },
    {
      key: 'blockCopyAndContextMenu',
      titleAr: 'منع النسخ والزر الأيمن وتحديد النصوص',
      titleEn: 'Block Copy & Context Menu',
      descAr: 'تعطيل التحديد واختصارات النسخ والحفظ مع إبقاء حقول الكتابة شغالة.',
      descEn: 'Prevent text selection, copy, save, and right-click outside input fields.',
      icon: <Copy size={16} />,
    },
    {
      key: 'blockDevShortcuts',
      titleAr: 'منع اختصارات عرض الكود وأدوات المطور',
      titleEn: 'Block Source & DevTools Shortcuts',
      descAr: 'حجب اختصارات F12 وCtrl+U وCtrl+Shift+I وتسجيل أي محاولة في السجل.',
      descEn: 'Intercept F12, Ctrl+U, and Ctrl+Shift+I and log attempts.',
      icon: <Terminal size={16} />,
    },
    {
      key: 'blockPrint',
      titleAr: 'منع الطباعة والحفظ بصيغة PDF',
      titleEn: 'Block Print & Save as PDF',
      descAr: 'إخفاء محتوى النظام عند محاولة الطباعة وعرض رسالة حقوق ملكية.',
      descEn: 'Replace printed output with an ownership restriction notice.',
      icon: <Printer size={16} />,
    },
    {
      key: 'exemptAdmin',
      titleAr: 'استثناء حساب المدير من القيود',
      titleEn: 'Exempt Admin Role',
      descAr: 'يسمح للمدير بالنسخ والطباعة بحرية مع بقاء الحماية فعالة لباقي الأدوار.',
      descEn: 'Allow admin users to copy/print freely while protecting other roles.',
      icon: <Lock size={16} />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck size={18} className="text-purple-600 dark:text-purple-400" />
            <span>{isAr ? 'حماية النظام ومنع النسخ وتتبع التسريب' : 'System Protection & Leak Tracking'}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAr
              ? 'إدارة العلامة المائية، منع النسخ والطباعة، وسجل رصد المحاولات المشبوهة داخل المتصفح.'
              : 'Manage dynamic watermarks, copy deterrence, and detected browser attempt logs.'}
          </p>
        </div>

        <div className="text-xs font-bold tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
          {isAr
            ? `المحاولات المرصودة: ${events.length}`
            : `Logged attempts: ${events.length}`}
        </div>
      </div>

      {savedToast && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Protection Layer Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {toggleItems.map((item) => {
          const isOn = Boolean(config[item.key]);
          const disabled = item.key !== 'enabled' && !config.enabled;
          return (
            <div
              key={item.key}
              className={`p-4 rounded-2xl border flex items-start justify-between gap-3 transition ${
                disabled
                  ? 'opacity-55 bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'
                  : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 border border-purple-200/70 dark:border-purple-800/40 flex items-center justify-center shrink-0 mt-0.5">
                  {item.icon}
                </div>
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-black text-slate-900 dark:text-white">
                    {isAr ? item.titleAr : item.titleEn}
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {isAr ? item.descAr : item.descEn}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={disabled}
                onClick={() => updateSetting(item.key, !isOn)}
                className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed ${
                  isOn
                    ? 'bg-gradient-to-r from-indigo-950 via-purple-800 to-violet-700'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
                aria-pressed={isOn}
                aria-label={isAr ? item.titleAr : item.titleEn}
              >
                <span
                  className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-xs transition-all ${
                    isOn
                      ? (isAr ? 'left-1' : 'right-1')
                      : (isAr ? 'right-1' : 'left-1')
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>

      {/* Watermark Opacity & Deferred Domain Lock Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-4 rounded-2xl border bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-900 dark:text-white">
              {isAr ? 'وضوح العلامة المائية' : 'Watermark Opacity'}
            </span>
            <span className="font-mono tabular-nums text-purple-600 dark:text-purple-400">
              {Math.round(config.watermarkOpacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.03}
            max={0.14}
            step={0.01}
            value={config.watermarkOpacity}
            onChange={(e) => updateSetting('watermarkOpacity', parseFloat(e.target.value))}
            disabled={!config.enabled || !config.watermarkEnabled}
            className="w-full accent-purple-700 cursor-pointer disabled:opacity-50"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isAr
              ? 'ينصح بإبقائها بين 5% و8% حتى تظل غير مزعجة أثناء العمل وواضحة عند تصوير الشاشة.'
              : 'Keep between 5% and 8% for comfortable reading and clear screenshot tracing.'}
          </p>
        </div>

        <div className="p-4 rounded-2xl border bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Globe size={15} className="text-slate-500" />
              <span>{isAr ? 'قفل النطاق (Domain Lock)' : 'Domain Lock'}</span>
            </span>
            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
              {isAr ? 'مؤجل — غير مفعل' : 'Deferred — Inactive'}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {isAr
              ? 'جاهز للتفعيل لاحقاً عند ربط الدومين الرسمي، لمنع تشغيل ملفات النظام على أي موقع غير مصرح به.'
              : 'Ready to enable once your official production domain is connected, preventing unauthorized hosting.'}
          </p>
        </div>
      </div>

      {/* Security Attempts Audit Log */}
      <div className="rounded-2xl border bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldAlert size={16} className="text-amber-500" />
              <span>{isAr ? 'سجل محاولات النسخ والتصوير المرصودة' : 'Detected Copy & Capture Attempts'}</span>
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isAr
                ? 'يرصد المحاولات التي تقع داخل المتصفح فقط مع هوية المستخدم والصفحة والوقت.'
                : 'Captures browser-level attempts along with user identity, page, and timestamp.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!filteredEvents.length}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer transition"
            >
              <Download size={13} />
              <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
            </button>

            {confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleClearEvents}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer hover:bg-rose-700"
                >
                  {isAr ? 'تأكيد المسح' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={!events.length}
                className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer transition"
              >
                <Trash2 size={13} />
                <span>{isAr ? 'مسح السجل' : 'Clear'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-2.5 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="relative flex-1 min-w-0">
            <Search size={14} className={`absolute top-1/2 -translate-y-1/2 text-slate-400 ${isAr ? 'right-3' : 'left-3'}`} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم، البريد، أو الصفحة...' : 'Search by name, email, or page...'}
              className={`w-full h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-purple-500 ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
            />
          </div>

          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value as 'all' | ProtectionEventType)}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold focus:outline-none focus:border-purple-500 cursor-pointer"
          >
            <option value="all">{isAr ? 'جميع أنواع المحاولات' : 'All event types'}</option>
            {(Object.keys(PROTECTION_EVENT_LABELS) as ProtectionEventType[]).map((key) => (
              <option key={key} value={key}>
                {PROTECTION_EVENT_LABELS[key][isAr ? 'ar' : 'en']}
              </option>
            ))}
          </select>
        </div>

        {/* Log Table */}
        {filteredEvents.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-[11px] bg-slate-50/40 dark:bg-slate-950/30">
                  <th className="text-start py-2.5 px-4 font-bold">{isAr ? 'الوقت' : 'Time'}</th>
                  <th className="text-start py-2.5 px-4 font-bold">{isAr ? 'المستخدم' : 'User'}</th>
                  <th className="text-start py-2.5 px-4 font-bold">{isAr ? 'نوع المحاولة' : 'Event'}</th>
                  <th className="text-start py-2.5 px-4 font-bold">{isAr ? 'الصفحة' : 'Page'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {ev.timestamp}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{ev.userName}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {ev.userEmail} · {ev.userRole}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                      {PROTECTION_EVENT_LABELS[ev.eventType]?.[isAr ? 'ar' : 'en'] || ev.eventType}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {ev.page}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 px-4 text-center space-y-1.5">
            <ShieldCheck size={24} className="mx-auto text-emerald-500/70" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {isAr ? 'لا توجد محاولات نسخ أو تصوير مسجلة حالياً.' : 'No copy or capture attempts recorded yet.'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isAr
                ? 'سيظهر هنا فوراً أي مستخدم يحاول النسخ أو الطباعة أو ضغط اختصارات المطور.'
                : 'Any blocked copy, print, or DevTools shortcut attempt will appear here automatically.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
