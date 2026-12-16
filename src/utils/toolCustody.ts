import { Technician, ToolCustodyItem, User } from '../types';
import { safeSetItem } from './storage';

export const TECH_CUSTODY_STORAGE_KEY = 'fleet_tech_custody_tools_v1';
export const TECH_CUSTODY_UPDATED_EVENT = 'tech-custody-updated';

export const DEFAULT_CUSTODY_TOOLS: ToolCustodyItem[] = [
  {
    id: 'cust-201-1',
    technicianId: '201',
    name: 'مفك براغي هيدروليكي معاير أوتوماتيكياً',
    serialNumber: 'TL-HYD-804',
    category: 'معدات كهروميكانيكية',
    quantity: 1,
    condition: 'ممتازة',
    handoverDate: '2026-05-12',
    handedOverBy: 'المهندس خالد',
    notes: 'تمت المعايرة قبل التسليم في ممر 8',
    checked: true,
  },
  {
    id: 'cust-201-2',
    technicianId: '201',
    name: 'جهاز تشخيص الحساسات اللاسلكي OBD3',
    serialNumber: 'OBD3-9921',
    category: 'أجهزة فحص إلكتروني',
    quantity: 1,
    condition: 'جديدة',
    handoverDate: '2026-05-15',
    handedOverBy: 'المهندس خالد',
    notes: 'يشمل كابل التوصيل الثقيل وحقيبة الحماية',
    checked: true,
  },
  {
    id: 'cust-201-3',
    technicianId: '201',
    name: 'رافعة بلي لقمة المغناطيس',
    serialNumber: 'MAG-LFT-312',
    category: 'معدات رفع وسحب',
    quantity: 1,
    condition: 'ممتازة',
    handoverDate: '2026-05-18',
    handedOverBy: 'المهندس خالد',
    notes: 'قيد الاستخدام الميداني على محرك ديزل',
    checked: false,
  },
  {
    id: 'cust-201-4',
    technicianId: '201',
    name: 'طقم كشاف تسريب الفريون بالأشعة البنفسجية',
    serialNumber: 'UV-LEAK-118',
    category: 'أدوات التبريد والفحص',
    quantity: 1,
    condition: 'ممتازة',
    handoverDate: '2026-05-20',
    handedOverBy: 'المهندس خالد',
    notes: 'مرفق معه نظارات الحماية الخاصة',
    checked: true,
  },
  {
    id: 'cust-202-1',
    technicianId: '202',
    name: 'جهاز فحص الضفائر والالتماس الرقمي Fluke',
    serialNumber: 'ELC-FLK-502',
    category: 'أجهزة فحص إلكتروني',
    quantity: 1,
    condition: 'جديدة',
    handoverDate: '2026-05-14',
    handedOverBy: 'المهندس خالد',
    checked: true,
  },
];

export function loadAllCustodyTools(): ToolCustodyItem[] {
  try {
    const raw = localStorage.getItem(TECH_CUSTODY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[ToolCustody] Failed to parse stored custody tools:', err);
  }
  return DEFAULT_CUSTODY_TOOLS;
}

export function saveAllCustodyTools(items: ToolCustodyItem[]): void {
  try {
    safeSetItem(TECH_CUSTODY_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.warn('[ToolCustody] Failed to persist custody tools:', err);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TECH_CUSTODY_UPDATED_EVENT, { detail: items }));
  }
}

export function resolveTechnicianIdForUser(user: User | undefined, technicians: Technician[]): string {
  if (!user) return '201';
  // Direct technician ID match
  const byId = technicians.find((t) => t.id === user.id);
  if (byId) return byId.id;

  // Demo user 'u2' ('الفني أحمد') maps to primary demo technician '201' ('أحمد حميد رشيد')
  if (user.id === 'u2') return '201';

  const cleanUserName = user.name.replace(/^الفني\s+/i, '').trim();
  const byName = technicians.find(
    (t) =>
      t.name.includes(cleanUserName) ||
      cleanUserName.includes(t.name.split(' ')[0] || '')
  );
  if (byName) return byName.id;

  return '201';
}

export function getCustodyToolsForTechnician(
  technicianId: string,
  allTools?: ToolCustodyItem[]
): ToolCustodyItem[] {
  const source = allTools ?? loadAllCustodyTools();
  return source.filter((item) => item.technicianId === technicianId);
}
