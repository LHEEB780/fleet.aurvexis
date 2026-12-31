import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ShieldAlert, Lock } from 'lucide-react';
import {
  ContentProtectionConfig,
  PROTECTION_EVENT_LABELS,
  ProtectionEventType,
  formatRoleLabelAr,
  getProtectionConfig,
  logSecurityCopyEvent,
} from '../services/contentProtection';
import { User } from '../types';

interface ContentProtectionGuardProps {
  user?: User | null;
  brandName?: string;
  activePage?: string;
  language?: 'ar' | 'en';
  isDarkMode?: boolean;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"], .allow-copy'));
}

export default function ContentProtectionGuard({
  user,
  brandName = 'FleetAurvexis',
  activePage = 'dashboard',
  language = 'ar',
  isDarkMode = false,
}: ContentProtectionGuardProps) {
  const [config, setConfig] = useState<ContentProtectionConfig>(() => getProtectionConfig());
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [clockLabel, setClockLabel] = useState(() =>
    new Date().toISOString().slice(0, 16).replace('T', ' ')
  );
  const warningTimerRef = useRef<number | null>(null);
  const lastLogRef = useRef<{ type: string; time: number }>({ type: '', time: 0 });

  const isExempt = Boolean(config.exemptAdmin && user?.role === 'admin');
  const guardActive = config.enabled && !isExempt;

  // Listen for live config updates from Admin panel
  useEffect(() => {
    const syncConfig = () => setConfig(getProtectionConfig());
    window.addEventListener('fms-protection-config-updated', syncConfig);
    window.addEventListener('storage', syncConfig);
    return () => {
      window.removeEventListener('fms-protection-config-updated', syncConfig);
      window.removeEventListener('storage', syncConfig);
    };
  }, []);

  // Update watermark timestamp every minute
  useEffect(() => {
    const id = window.setInterval(() => {
      setClockLabel(new Date().toISOString().slice(0, 16).replace('T', ' '));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Toggle body data attributes for CSS user-select & print rules
  useEffect(() => {
    if (guardActive && config.blockCopyAndContextMenu) {
      document.body.setAttribute('data-copy-protected', 'true');
    } else {
      document.body.removeAttribute('data-copy-protected');
    }

    if (guardActive && config.blockPrint) {
      document.body.setAttribute('data-print-protected', 'true');
    } else {
      document.body.removeAttribute('data-print-protected');
    }

    return () => {
      document.body.removeAttribute('data-copy-protected');
      document.body.removeAttribute('data-print-protected');
    };
  }, [guardActive, config.blockCopyAndContextMenu, config.blockPrint]);

  const showWarning = (eventType: ProtectionEventType) => {
    const now = Date.now();
    // Deduplicate bursts so holding a key does not spam the audit log
    if (lastLogRef.current.type === eventType && now - lastLogRef.current.time < 1200) {
      return;
    }
    lastLogRef.current = { type: eventType, time: now };

    logSecurityCopyEvent({
      userName: user?.name || 'زائر / غير مسجل',
      userEmail: user?.email || 'unknown@session',
      userRole: formatRoleLabelAr(user?.role),
      eventType,
      page: activePage || window.location.pathname,
      details:
        language === 'ar'
          ? `تم رصد: ${PROTECTION_EVENT_LABELS[eventType].ar}`
          : `Detected: ${PROTECTION_EVENT_LABELS[eventType].en}`,
    });

    const msg =
      language === 'ar'
        ? `محتوى محمي بحقوق الملكية — تم تسجيل المحاولة (${PROTECTION_EVENT_LABELS[eventType].ar}).`
        : `Protected content — attempt logged (${PROTECTION_EVENT_LABELS[eventType].en}).`;

    setWarningMessage(msg);
    if (warningTimerRef.current) {
      window.clearTimeout(warningTimerRef.current);
    }
    warningTimerRef.current = window.setTimeout(() => {
      setWarningMessage(null);
    }, 3200);
  };

  useEffect(() => {
    if (!guardActive) return;

    const handleContextMenu = (e: MouseEvent) => {
      if (!config.blockCopyAndContextMenu || isEditableElement(e.target)) return;
      e.preventDefault();
      showWarning('contextmenu');
    };

    const handleCopy = (e: ClipboardEvent) => {
      if (!config.blockCopyAndContextMenu || isEditableElement(e.target)) return;
      e.preventDefault();
      showWarning('copy');
    };

    const handleCut = (e: ClipboardEvent) => {
      if (!config.blockCopyAndContextMenu || isEditableElement(e.target)) return;
      e.preventDefault();
      showWarning('cut');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const hasMod = e.ctrlKey || e.metaKey;

      // PrintScreen key detection
      if (e.key === 'PrintScreen') {
        showWarning('printscreen');
        return;
      }

      // Print shortcut (Ctrl/Cmd + P)
      if (config.blockPrint && hasMod && key === 'p') {
        e.preventDefault();
        showWarning('print');
        return;
      }

      // Save page shortcut (Ctrl/Cmd + S)
      if (config.blockCopyAndContextMenu && hasMod && key === 's') {
        e.preventDefault();
        showWarning('save_shortcut');
        return;
      }

      // Copy shortcut outside editable fields
      if (config.blockCopyAndContextMenu && hasMod && key === 'c' && !isEditableElement(e.target)) {
        e.preventDefault();
        showWarning('copy');
        return;
      }

      // View source (Ctrl/Cmd + U) & DevTools (F12 / Ctrl+Shift+I/J/C)
      if (config.blockDevShortcuts) {
        if (hasMod && key === 'u') {
          e.preventDefault();
          showWarning('view_source');
          return;
        }
        if (
          e.key === 'F12' ||
          (hasMod && e.shiftKey && (key === 'i' || key === 'j' || key === 'c'))
        ) {
          e.preventDefault();
          showWarning('devtools_shortcut');
        }
      }
    };

    const handleBeforePrint = () => {
      if (config.blockPrint) {
        showWarning('print');
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('cut', handleCut);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('beforeprint', handleBeforePrint);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('cut', handleCut);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('beforeprint', handleBeforePrint);
      if (warningTimerRef.current) {
        window.clearTimeout(warningTimerRef.current);
      }
    };
  }, [guardActive, config.blockCopyAndContextMenu, config.blockDevShortcuts, config.blockPrint, activePage, language, user?.id, user?.email, user?.name, user?.role]);

  // Build repeating diagonal SVG watermark background with user identity
  const watermarkDataUrl = useMemo(() => {
    if (!guardActive || !config.watermarkEnabled) return '';
    const line1 = `${brandName} · ${user?.name || 'Guest'}`;
    const line2 = `${user?.email || formatRoleLabelAr(user?.role)} · ${clockLabel}`;
    const strokeColor = isDarkMode ? '#cbd5e1' : '#334155';

    const escapeXml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="220" viewBox="0 0 380 220">
      <g transform="rotate(-24 190 110)" fill="${strokeColor}" font-family="Cairo, sans-serif" text-anchor="middle">
        <text x="190" y="96" font-size="13" font-weight="700" letter-spacing="0.4">${escapeXml(line1)}</text>
        <text x="190" y="116" font-size="10.5" font-weight="500">${escapeXml(line2)}</text>
      </g>
    </svg>`;

    return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
  }, [guardActive, config.watermarkEnabled, brandName, user?.name, user?.email, user?.role, clockLabel, isDarkMode]);

  return (
    <>
      {/* Subtle Dynamic User-Identity Watermark */}
      {guardActive && config.watermarkEnabled && watermarkDataUrl && (
        <div
          id="dynamic-security-watermark"
          aria-hidden="true"
          className="fixed inset-0 z-[9990] pointer-events-none select-none overflow-hidden print:hidden"
          style={{
            backgroundImage: watermarkDataUrl,
            backgroundRepeat: 'repeat',
            opacity: config.watermarkOpacity,
          }}
        />
      )}

      {/* Print Block Notice (only visible when user attempts to print/PDF while blocked) */}
      {guardActive && config.blockPrint && (
        <div
          id="security-print-block-notice"
          className="hidden print:flex fixed inset-0 z-[99999] bg-white text-slate-900 flex-col items-center justify-center p-10 text-center gap-4"
        >
          <div className="w-16 h-16 rounded-2xl bg-slate-900 text-white flex items-center justify-center">
            <Lock size={30} />
          </div>
          <h1 className="text-2xl font-black">
            {language === 'ar'
              ? 'الطباعة أو التصدير غير مصرح به'
              : 'Printing or PDF export is restricted'}
          </h1>
          <p className="text-sm text-slate-600 max-w-md leading-relaxed">
            {language === 'ar'
              ? `هذا النظام ومحتواه محميان بحقوق الملكية الفكرية لصالح ${brandName}. تم تسجيل هذه المحاولة باسم (${user?.name || 'مستخدم'} — ${user?.email || ''}) بتاريخ ${clockLabel}.`
              : `This system is protected by ${brandName} intellectual property rights. Attempt logged for ${user?.name || 'User'} (${user?.email || ''}) at ${clockLabel}.`}
          </p>
        </div>
      )}

      {/* Non-blocking Warning Toast */}
      {warningMessage && (
        <div
          role="alert"
          className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-[9995] max-w-[92vw] px-4 py-2.5 rounded-2xl bg-slate-950/95 text-white border border-purple-500/40 shadow-xl flex items-center gap-2.5 text-xs font-bold backdrop-blur-sm"
        >
          <ShieldAlert size={16} className="text-amber-400 shrink-0" />
          <span className="leading-snug">{warningMessage}</span>
        </div>
      )}
    </>
  );
}
