export type ProtectionEventType =
  | 'copy'
  | 'cut'
  | 'contextmenu'
  | 'printscreen'
  | 'print'
  | 'save_shortcut'
  | 'view_source'
  | 'devtools_shortcut';

export interface SecurityCopyEvent {
  id: string;
  timestamp: string;
  userName: string;
  userEmail: string;
  userRole: string;
  eventType: ProtectionEventType;
  page: string;
  details: string;
}

export interface ContentProtectionConfig {
  enabled: boolean;
  watermarkEnabled: boolean;
  watermarkOpacity: number; // 0.04 to 0.14
  blockCopyAndContextMenu: boolean;
  blockDevShortcuts: boolean;
  blockPrint: boolean;
  exemptAdmin: boolean;
  // Deferred domain lock — intentionally disabled by default per user request
  domainLockEnabled: boolean;
  allowedDomains: string[];
}

const CONFIG_STORAGE_KEY = 'fms_content_protection_config_v1';
const EVENTS_STORAGE_KEY = 'fms_security_copy_events_v1';
const MAX_EVENTS = 200;

export const DEFAULT_PROTECTION_CONFIG: ContentProtectionConfig = {
  enabled: true,
  watermarkEnabled: true,
  watermarkOpacity: 0.06,
  blockCopyAndContextMenu: true,
  blockDevShortcuts: true,
  blockPrint: true,
  exemptAdmin: false,
  // Domain lock is kept off until the official domain is ready
  domainLockEnabled: false,
  allowedDomains: [],
};

export const PROTECTION_EVENT_LABELS: Record<
  ProtectionEventType,
  { ar: string; en: string }
> = {
  copy: { ar: 'محاولة نسخ نص', en: 'Copy attempt' },
  cut: { ar: 'محاولة قص نص', en: 'Cut attempt' },
  contextmenu: { ar: 'فتح قائمة الزر الأيمن', en: 'Right-click menu' },
  printscreen: { ar: 'ضغط مفتاح تصوير الشاشة (PrintScreen)', en: 'PrintScreen key' },
  print: { ar: 'محاولة طباعة / حفظ PDF', en: 'Print / Save PDF' },
  save_shortcut: { ar: 'محاولة حفظ الصفحة (Ctrl+S)', en: 'Save page shortcut' },
  view_source: { ar: 'محاولة عرض كود الصفحة (Ctrl+U)', en: 'View source shortcut' },
  devtools_shortcut: { ar: 'محاولة فتح أدوات المطور (DevTools)', en: 'DevTools shortcut' },
};

export function getProtectionConfig(): ContentProtectionConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_PROTECTION_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PROTECTION_CONFIG,
      ...parsed,
      allowedDomains: Array.isArray(parsed?.allowedDomains)
        ? parsed.allowedDomains
        : DEFAULT_PROTECTION_CONFIG.allowedDomains,
    };
  } catch {
    return DEFAULT_PROTECTION_CONFIG;
  }
}

export function saveProtectionConfig(config: ContentProtectionConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent('fms-protection-config-updated', { detail: config }));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSecurityCopyEvents(): SecurityCopyEvent[] {
  try {
    const raw = localStorage.getItem(EVENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function logSecurityCopyEvent(
  event: Omit<SecurityCopyEvent, 'id' | 'timestamp'>
): SecurityCopyEvent {
  const newEvent: SecurityCopyEvent = {
    id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
    ...event,
  };

  try {
    const existing = getSecurityCopyEvents();
    const updated = [newEvent, ...existing].slice(0, MAX_EVENTS);
    localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('fms-security-events-updated', { detail: newEvent }));
  } catch {
    // Ignore storage errors
  }

  return newEvent;
}

export function clearSecurityCopyEvents(): void {
  try {
    localStorage.removeItem(EVENTS_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('fms-security-events-updated'));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Helper prepared for future domain locking once the user sets official production domains.
 * Returns true (allowed) whenever domainLockEnabled is false or allowedDomains is empty.
 */
export function isCurrentDomainAllowed(config: ContentProtectionConfig): boolean {
  if (!config.domainLockEnabled || !config.allowedDomains.length) return true;
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1') return true;
  return config.allowedDomains.some((domain) => {
    const clean = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    return Boolean(clean) && (host === clean || host.endsWith(`.${clean}`));
  });
}

export function formatRoleLabelAr(role?: string): string {
  switch (role) {
    case 'admin': return 'مدير النظام';
    case 'fleet_manager': return 'مدير الحركة';
    case 'technician': return 'فني صيانة';
    case 'viewer': return 'مراقب';
    case 'driver': return 'سائق';
    default: return role || 'مستخدم';
  }
}
