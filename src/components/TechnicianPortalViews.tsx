import React, { useState, useMemo } from 'react';
import {
  Truck,
  Wrench,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ClipboardList,
  Flame,
  Cpu,
  Search,
  Check,
  Droplets,
  Shield,
  Disc,
  Wind,
  Battery,
  Building2,
  Package,
  Info,
  BookOpen,
  X,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Play,
  Pause,
  Camera,
  UploadCloud,
  History,
  Phone,
  FileText,
  Sparkles,
  Award,
  MapPin,
  Calendar,
  ArrowUpRight,
  Send,
  Download,
  ZoomIn,
  UserCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { User, MaintenanceOrder, Vehicle, Technician, InventoryItem, ToolCustodyItem } from '../types';
import ContextualHelp from './ContextualHelp';
import LanguageSwitcher from './LanguageSwitcher';
import { SignaturePad } from './SignaturePad';
import CameraCapture from './CameraCapture';
import SmartDiagnostic from './SmartDiagnostic';
import VoiceNoteField from './VoiceNoteField';
import { getPartImage } from './Inventory';
import { safeSetItem } from '../utils/storage';
import MobileGpsBeacon from './MobileGpsBeacon';

export interface CatalogResult {
  title: string;
  catalogRef: string;
  diagnoseSteps: string[];
  replaceSteps: string[];
  requiredTools: string[];
  safetyNotes: string[];
}

export interface QuickGuideOperation {
  id: string;
  titleAr: string;
  titleEn: string;
  durationAr: string;
  durationEn: string;
  frequencyAr: string;
  frequencyEn: string;
  stepsAr: string[];
  stepsEn: string[];
  approvedByAr: string;
  approvedByEn: string;
  docRef: string;
}

export type ToolAuditItem = ToolCustodyItem;

const VehicleThumbnail: React.FC<{ vehicle?: Vehicle; size?: 'sm' | 'md' }> = ({ vehicle, size = 'md' }) => {
  const [imgError, setImgError] = useState(false);

  const getVehicleThumbUrl = () => {
    if (!vehicle) {
      return 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&q=80&w=300';
    }
    if (vehicle.image) return vehicle.image;
    const descriptor = `${vehicle.name || ''} ${vehicle.type || ''}`.toLowerCase();
    if (descriptor.includes('حفار') || descriptor.includes('رافعة') || descriptor.includes('معدة') || descriptor.includes('komatsu') || descriptor.includes('cat')) {
      return 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&q=80&w=300';
    }
    if (descriptor.includes('حافلة') || descriptor.includes('bus')) {
      return 'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&q=80&w=300';
    }
    if (descriptor.includes('شاحنة') || descriptor.includes('truck') || descriptor.includes('مرسيدس')) {
      return 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&q=80&w=300';
    }
    return 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&q=80&w=300';
  };

  const src = getVehicleThumbUrl();
  const boxClass = size === 'sm' ? 'w-9 h-9 rounded-xl' : 'w-11 h-11 rounded-xl';

  return (
    <div className={`${boxClass} bg-emerald-50 dark:bg-emerald-950/40 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs`}>
      {!imgError && src ? (
        <img
          src={src}
          alt={vehicle?.name || 'Vehicle'}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
        />
      ) : (
        <Truck size={size === 'sm' ? 15 : 18} className="text-emerald-600 dark:text-emerald-400" />
      )}
    </div>
  );
};

const PartThumbnail: React.FC<{ item: InventoryItem }> = ({ item }) => {
  const [imgError, setImgError] = useState(false);
  const src = getPartImage(item);

  return (
    <div className="w-14 h-14 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
      {!imgError && src ? (
        <img
          src={src}
          alt={item.name}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
        />
      ) : (
        <Package size={20} className="text-purple-600 dark:text-purple-400" />
      )}
    </div>
  );
};

const normalizeArabicText = (val: string) =>
  val
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const GENERIC_VEHICLE_TOKENS = new Set([
  'شاحنه', 'شاحنات', 'مركبه', 'مركبات', 'سياره', 'سيارات', 'بيك', 'اب',
  'جميع', 'الكل', 'الاسطول', 'الخفيف', 'الثقيل', 'الثقيله', 'خفيفه',
  'معده', 'معدات', 'هندسيه', 'نقل', 'جماعي', 'ديزل', 'بنزين', 'اصلي',
  'الاصلي', 'بريميوم', 'مع', 'في', 'من', 'و', 'mp4', 'fh4', 'fm', 'all',
]);

const isPartCompatibleWithVehicle = (item: InventoryItem, vehicle: Vehicle): boolean => {
  const vehNorm = normalizeArabicText(vehicle.name || '');
  if (!vehNorm) return false;

  const vehTokens = vehNorm
    .split(' ')
    .filter((t) => t.length >= 3 && !GENERIC_VEHICLE_TOKENS.has(t));

  const targets = item.compatibleVehicles || [];
  if (targets.length === 0) {
    const itemNameNorm = normalizeArabicText(item.name || '');
    return vehTokens.some((t) => itemNameNorm.includes(t));
  }

  return targets.some((target) => {
    const tNorm = normalizeArabicText(target);
    if (!tNorm) return false;
    if (
      tNorm.includes('جميع مركبات') ||
      tNorm.includes('كافه المركبات') ||
      tNorm.includes('all vehicles')
    ) {
      return true;
    }
    if (tNorm.includes(vehNorm) || vehNorm.includes(tNorm)) return true;

    const targetTokens = tNorm
      .split(' ')
      .filter((t) => t.length >= 3 && !GENERIC_VEHICLE_TOKENS.has(t));
    return vehTokens.some((vt) =>
      targetTokens.some((tt) => tt === vt || tt.includes(vt) || vt.includes(tt))
    );
  });
};

const isPartRelevantToOrderCategory = (item: InventoryItem, orderCategory?: string): boolean => {
  if (!orderCategory) return true;
  const catNorm = normalizeArabicText(item.category || '');
  const nameNorm = normalizeArabicText(item.name || '');
  const combined = `${catNorm} ${nameNorm}`;

  switch (orderCategory) {
    case 'mechanical':
      return (
        /فلاتر|فرامل|اقراص وزيوت|اطارات|ميكانيك|اخري/.test(catNorm) ||
        /زيت|فلتر|فرامل|وسادات|اطار|محرك|سير|تروس|بواجي|ديزل|مغذي|قير|قابض/.test(combined)
      );
    case 'electrical':
      return (
        /كهرباء|بطاريات|حساسات/.test(catNorm) ||
        /كهرب|بطاريه|حساس|شمع|سلف|دينمو|فيوز|ظفيره|اضاءه/.test(combined)
      );
    case 'cooling':
      return (
        /تبريد|تكييف|فلاتر|اقراص وزيوت/.test(catNorm) ||
        /مبرد|رديتر|فريون|تكييف|مروحه|ماء|ثرموستات/.test(combined)
      );
    case 'hydraulic':
      return (
        /هيدروليك|اقراص وزيوت/.test(catNorm) ||
        /هيدروليك|خرطوم|حلقه|طرمبه|بستم|عازل/.test(combined)
      );
    case 'bodywork':
      return (
        /هيكل|سمكره|اخري/.test(catNorm) ||
        /هيكل|باب|صدام|مراه|زجاج|قفل/.test(combined)
      );
    default:
      return true;
  }
};

const formatTaskSummaryTitle = (rawDescription: string): string => {
  if (!rawDescription) return '';
  const beforeAiBlock = rawDescription
    .split(/\[(?:تحليل الذكاء الاصطناعي|ملخص الفحص الهندسي)\]:/)[0]
    .replace(/^تشخيص ذكي(?:\s*\([^)]+\)|\s*ميكانيكي)?:\s*/u, '')
    .replace(/#{1,6}\s*/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return beforeAiBlock || rawDescription.replace(/#{1,6}\s*/g, '').replace(/\*\*/g, '').trim();
};

const cleanDiagnosticMarkdown = (rawDescription: string): string => {
  if (!rawDescription) return '';
  return rawDescription
    .replace(/#{1,6}\s*/g, '')
    .replace(/\*\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

interface TechnicianPortalViewsProps {
  activeSection: string;
  onNavigateToSection: (section: string) => void;
  user: User;
  language: 'ar' | 'en';
  orders: MaintenanceOrder[];
  vehicles: Vehicle[];
  technicians: Technician[];
  inventory: InventoryItem[];
  setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  drivers: any[];
  workshopsList: any[];
  techWorkStatus: 'available' | 'busy' | 'away';
  onChangeTechWorkStatus: (status: 'available' | 'busy' | 'away') => void;
  hasTechAvatarError: boolean;
  setHasTechAvatarError: React.Dispatch<React.SetStateAction<boolean>>;
  handleTechAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  toastMessage: string | null;
  triggerToast: (msg: string) => void;
  saveOrdersToLocalStorage: (newOrders: MaintenanceOrder[]) => void;
  runningOrderId: string | null;
  activeSeconds: number;
  handleStartTimer: (orderId: string, initialSeconds: number) => void;
  handlePauseTimer: () => void;
  formatTime: (totalSeconds: number) => string;
  formatTimeArabic: (totalSeconds: number) => string;
  handleProgressChange: (orderId: string, value: number) => void;
  handleCompleteOrder: (orderId: string) => void;
  expandedTasks: Record<string, boolean>;
  setExpandedTasks: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  expandedVehicleOrderId: string | null;
  setExpandedVehicleOrderId: React.Dispatch<React.SetStateAction<string | null>>;
  isVehiclePartsCatalogOpen: boolean;
  setIsVehiclePartsCatalogOpen: React.Dispatch<React.SetStateAction<boolean>>;
  selectedCatalogVehicle: Vehicle | null;
  setSelectedCatalogVehicle: React.Dispatch<React.SetStateAction<Vehicle | null>>;
  partsCatalogSearchQuery: string;
  setPartsCatalogSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  showOverdueModal: boolean;
  setShowOverdueModal: React.Dispatch<React.SetStateAction<boolean>>;
  toolsAudit: ToolAuditItem[];
  handleToggleTool: (toolId: string) => void;
  quickGuideOperations: QuickGuideOperation[];
  selectedQuickGuideOpId: string | null;
  setSelectedQuickGuideOpId: React.Dispatch<React.SetStateAction<string | null>>;
  quickGuideStepsProgress: Record<string, Record<number, boolean>>;
  setQuickGuideStepsProgress: React.Dispatch<React.SetStateAction<Record<string, Record<number, boolean>>>>;
  handleQuickGuideStepToggle: (opId: string, stepIdx: number) => void;
  handleResetQuickGuideProgress: (opId: string) => void;
  aiCatalogSource: 'active_tasks' | 'custom_query';
  setAiCatalogSource: React.Dispatch<React.SetStateAction<'active_tasks' | 'custom_query'>>;
  selectedActiveOrderId: string;
  setSelectedActiveOrderId: React.Dispatch<React.SetStateAction<string>>;
  aiCatalogCustomQuery: string;
  setAiCatalogCustomQuery: React.Dispatch<React.SetStateAction<string>>;
  aiCatalogLoading: boolean;
  aiCatalogLoadingStep: string;
  aiCatalogResult: CatalogResult | null;
  aiCatalogProgress: Record<string, boolean>;
  isAiCatalogModalOpen: boolean;
  setIsAiCatalogModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleConsultAiCatalog: () => void;
  handleToggleCatalogProgress: (key: string) => void;
  handleResetCatalogProgress: () => void;
  handleMarkAllCatalogCompleted: () => void;
}

const DEMO_TODAY = '2026-06-03';

export default function TechnicianPortalViews({
  activeSection,
  onNavigateToSection,
  user,
  language,
  orders,
  vehicles,
  technicians,
  inventory,
  setInventory,
  drivers,
  workshopsList,
  techWorkStatus,
  onChangeTechWorkStatus,
  hasTechAvatarError,
  setHasTechAvatarError,
  handleTechAvatarChange,
  toastMessage,
  triggerToast,
  saveOrdersToLocalStorage,
  runningOrderId,
  activeSeconds,
  handleStartTimer,
  handlePauseTimer,
  formatTime,
  formatTimeArabic,
  handleProgressChange,
  handleCompleteOrder,
  expandedTasks,
  setExpandedTasks,
  expandedVehicleOrderId,
  setExpandedVehicleOrderId,
  isVehiclePartsCatalogOpen,
  setIsVehiclePartsCatalogOpen,
  selectedCatalogVehicle,
  setSelectedCatalogVehicle,
  partsCatalogSearchQuery,
  setPartsCatalogSearchQuery,
  showOverdueModal,
  setShowOverdueModal,
  toolsAudit,
  handleToggleTool,
  quickGuideOperations,
  selectedQuickGuideOpId,
  setSelectedQuickGuideOpId,
  quickGuideStepsProgress,
  setQuickGuideStepsProgress,
  handleQuickGuideStepToggle,
  handleResetQuickGuideProgress,
  aiCatalogSource,
  setAiCatalogSource,
  selectedActiveOrderId,
  setSelectedActiveOrderId,
  aiCatalogCustomQuery,
  setAiCatalogCustomQuery,
  aiCatalogLoading,
  aiCatalogLoadingStep,
  aiCatalogResult,
  aiCatalogProgress,
  isAiCatalogModalOpen,
  setIsAiCatalogModalOpen,
  handleConsultAiCatalog,
  handleToggleCatalogProgress,
  handleResetCatalogProgress,
  handleMarkAllCatalogCompleted,
}: TechnicianPortalViewsProps) {
  const isAr = language === 'ar';

  // Local filters for focused sections
  const [dailyTasksFilter, setDailyTasksFilter] = useState<'all' | 'remaining' | 'completed'>('all');
  const [overdueFilter, setOverdueFilter] = useState<'all' | 'overdue' | 'urgent'>('all');
  const [inProgressStatusFilter, setInProgressStatusFilter] = useState<'all' | 'in-progress' | 'pending'>('all');
  const [inProgressPriorityFilter, setInProgressPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [completedSearchQuery, setCompletedSearchQuery] = useState('');
  const [completedCategoryFilter, setCompletedCategoryFilter] = useState<string>('all');
  const [completedDateFrom, setCompletedDateFrom] = useState('');
  const [completedDateTo, setCompletedDateTo] = useState('');
  const [partsSearchTerm, setPartsSearchTerm] = useState('');
  const [partsModalOrderId, setPartsModalOrderId] = useState<string | null>(null);
  const [partsModalFilterMode, setPartsModalFilterMode] = useState<'fault-and-vehicle' | 'vehicle-all' | 'all-warehouse'>('fault-and-vehicle');
  const [cabinetFilter, setCabinetFilter] = useState<'all' | 'in-bay' | 'checked-out'>('all');
  const [cabinetSearchQuery, setCabinetSearchQuery] = useState('');
  const [previewCustodyTool, setPreviewCustodyTool] = useState<ToolCustodyItem | null>(null);
  const [supplyQuantities, setSupplyQuantities] = useState<Record<string, number>>({});

  const openOrderPartsModal = (order: MaintenanceOrder) => {
    setPartsModalOrderId(order.id);
    setPartsModalFilterMode('fault-and-vehicle');
    setPartsSearchTerm('');
  };

  // Normalize active section fallback
  const validSections = [
    'dashboard',
    'tech-daily-tasks',
    'tech-in-progress',
    'tech-overdue',
    'tech-completed',
    'tech-diagnostic',
    'tech-catalogs',
    'tech-parts',
  ];
  const currentSection = validSections.includes(activeSection) ? activeSection : 'dashboard';

  // Derived technician data
  const techOrders = useMemo(
    () => orders.filter((o) => o.technicianId === '201' && o.status !== 'completed'),
    [orders]
  );

  const myOverdueOrders = useMemo(
    () =>
      orders.filter((o) => {
        const isMine = o.technicianId === '201' || o.technicianId === user.id;
        return o.status !== 'completed' && isMine && o.date < DEMO_TODAY;
      }),
    [orders, user.id]
  );

  const urgentNotOverdueOrders = useMemo(
    () => techOrders.filter((o) => o.priority === 'high' && o.date >= DEMO_TODAY),
    [techOrders]
  );

  const myCompletedOrders = useMemo(
    () =>
      orders
        .filter((o) => {
          const isMine = o.technicianId === '201' || o.technicianId === user.id || o.technicianId === 'u2';
          return o.status === 'completed' && isMine;
        })
        .sort((a, b) => (b.lastUpdate || b.date || '').localeCompare(a.lastUpdate || a.date || '')),
    [orders, user.id]
  );

  const myCompletedThisMonth = useMemo(
    () =>
      myCompletedOrders.filter((o) => {
        const dateStr = o.lastUpdate || o.date;
        if (!dateStr) return false;
        const d = new Date(dateStr);
        return d.getFullYear() === 2026 && (d.getMonth() === 5 || d.getMonth() === 6);
      }),
    [myCompletedOrders]
  );

  const vehiclesMaintainedThisMonth = useMemo(
    () => new Set(myCompletedThisMonth.map((o) => o.vehicleId)).size,
    [myCompletedThisMonth]
  );

  const pendingOrdersCount = useMemo(
    () =>
      orders.filter((o) => {
        const isMine = o.technicianId === '201' || o.technicianId === user.id || o.technicianId === 'u2';
        return o.status === 'pending' && isMine;
      }).length,
    [orders, user.id]
  );

  const todayTasks = useMemo(
    () => orders.filter((o) => o.technicianId === '201' && (o.date === DEMO_TODAY || o.status !== 'completed')),
    [orders]
  );

  const assignedWorkshop = {
    id: 'WS-1',
    name: isAr ? 'ورشة الميكانيك المركزي والصيانة الثقيلة (الصالة أ)' : 'Central Heavy Mechanics Workshop (Hall A)',
    bay: isAr ? 'ممر رقم 8 (رافعة مجهّزة)' : 'Bay #8 (Hydraulic Lift Equipped)',
    location: isAr ? 'الضلع الشمالي لساحة المجمع العام' : 'North Wing - Main Fleet Yard',
    supervisor: isAr ? 'م. سفيان عبدالحميد (أبو أحمد)' : 'Eng. Sofyan Abdulhameed',
    specialization: isAr ? 'ميكانيك ثقيل وتعامد هيدروليكي' : 'Heavy Mechanics & Hydraulics',
  };

  // Actions
  const handleSmartDiagnosticOrder = (partialOrder: Partial<MaintenanceOrder>) => {
    const brandNewOrder: MaintenanceOrder = {
      id: `WO-${Date.now()}`,
      vehicleId: partialOrder.vehicleId || '',
      orderNumber: `WO-2026-${Math.floor(100 + Math.random() * 900)}`,
      date: DEMO_TODAY,
      description: partialOrder.description || '',
      category: partialOrder.category || 'mechanical',
      status: 'in-progress',
      technicianId: '201',
      workshopId: partialOrder.workshopId || 'WS-1',
      priority: partialOrder.priority || 'medium',
      cost: partialOrder.cost,
      partsUsed: partialOrder.partsUsed,
      isArchived: false,
      progress: partialOrder.progress || 20,
      milestones: partialOrder.milestones || [
        { title: 'التشخيص الأولي وفحص الدوائر', checked: false },
        { title: 'فك الأجزاء المتأثرة والتصوير', checked: false },
        { title: 'تركيب قطع الغيار المستلمة', checked: false },
        { title: 'الاختبار الميداني والتحقق الفني', checked: false },
      ],
      lastUpdate: DEMO_TODAY,
      techNotes: partialOrder.techNotes || '',
    };

    const updatedOrders = [brandNewOrder, ...orders];
    saveOrdersToLocalStorage(updatedOrders);
    triggerToast(isAr ? 'تم إنشاء أمر الصيانة الميداني وإسناده لك بنجاح!' : 'Field work order created and assigned to you successfully!');
    onNavigateToSection('tech-in-progress');
  };

  const handleReopenOrder = (orderId: string) => {
    const updated = orders.map((o) => {
      if (o.id === orderId) {
        return {
          ...o,
          status: 'in-progress' as const,
          progress: 50,
          lastUpdate: new Date().toISOString().split('T')[0],
        };
      }
      return o;
    });
    saveOrdersToLocalStorage(updated);
    triggerToast(isAr ? 'تم إعادة فتح الصيانة ونقلها لقائمة المهام قيد الإنجاز!' : 'Maintenance task reopened and moved to in-progress tasks!');
  };

  const handleUpdateOrderPhotos = (orderId: string, beforeUrl: string | undefined, afterUrl: string | undefined) => {
    const updated = orders.map((o) => {
      if (o.id === orderId) {
        const updatedOrder = { ...o };
        if (beforeUrl !== undefined) updatedOrder.photoBeforeUrl = beforeUrl;
        if (afterUrl !== undefined) updatedOrder.photoAfterUrl = afterUrl;
        return updatedOrder;
      }
      return o;
    });
    saveOrdersToLocalStorage(updated);
    triggerToast(isAr ? 'تم تحديث الصور وتوثيقها بنجاح!' : 'Photos updated and documented successfully!');
  };

  const handleIssuePartToOrder = (orderId: string, item: InventoryItem) => {
    if (item.quantity <= 0) {
      triggerToast(isAr ? 'عذراً، هذه القطعة غير متوفرة في المستودع حالياً!' : 'Sorry, this part is currently out of stock!');
      return;
    }
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) {
      triggerToast(isAr ? 'يرجى اختيار أمر عمل نشط أولاً!' : 'Please select an active work order first!');
      return;
    }
    const label = `${item.name} (${item.partNumber})`;
    const currentParts = targetOrder.partsUsed || [];
    if (currentParts.includes(label)) {
      triggerToast(isAr ? 'هذه القطعة مضافة بالفعل لهذا الأمر!' : 'This part is already issued to this order!');
      return;
    }
    const updatedOrders = orders.map((o) =>
      o.id === orderId ? { ...o, partsUsed: [...currentParts, label] } : o
    );
    saveOrdersToLocalStorage(updatedOrders);

    const updatedInventory = inventory.map((invItem) =>
      invItem.id === item.id ? { ...invItem, quantity: Math.max(0, invItem.quantity - 1) } : invItem
    );
    setInventory(updatedInventory);
    safeSetItem('fleet_inventory_v2', JSON.stringify(updatedInventory));

    triggerToast(
      isAr
        ? `تم صرف (${item.name}) لأمر العمل ${targetOrder.orderNumber} خصماً من المخزون!`
        : `Issued (${item.name}) to order ${targetOrder.orderNumber} from inventory!`
    );
  };

  const getEstimatedDuration = (order: MaintenanceOrder) => {
    if (order.estimatedDuration) return order.estimatedDuration;
    const desc = order.description.toLowerCase();
    if (desc.includes('فحص دوري') || desc.includes('معايرة') || desc.includes('فحص فني') || desc.includes('periodic') || desc.includes('inspection')) {
      return isAr ? 'ساعة ونصف' : '1.5 hours';
    }
    if (desc.includes('تبديل زيت') || desc.includes('تغيير زيت') || desc.includes('تيل الفرامل') || desc.includes('oil') || desc.includes('brakes')) {
      return isAr ? 'ساعة واحدة' : '1 hour';
    }
    if (desc.includes('تسريب') || desc.includes('خزان') || desc.includes('leak') || desc.includes('tank')) {
      return isAr ? 'ساعتان' : '2 hours';
    }
    if (desc.includes('ناقل الحركة') || desc.includes('عطل جسيم') || desc.includes('توضيب') || desc.includes('transmission')) {
      return isAr ? '4 ساعات' : '4 hours';
    }
    if (desc.includes('حساسات') || desc.includes('كهرب') || desc.includes('sensor') || desc.includes('electrical')) {
      return isAr ? '3 ساعات' : '3 hours';
    }
    if (order.priority === 'high') return isAr ? '3 ساعات' : '3 hours';
    if (order.priority === 'medium') return isAr ? 'ساعتان' : '2 hours';
    return isAr ? 'ساعة واحدة' : '1 hour';
  };

  const getCategoryLabel = (cat: string) => {
    if (!isAr) return cat;
    const map: Record<string, string> = {
      mechanical: 'ميكانيك',
      electrical: 'كهرباء',
      cooling: 'تبريد وتكييف',
      hydraulic: 'هيدروليك',
      bodywork: 'هيكل وسمكرة',
    };
    return map[cat] || cat;
  };

  const getDaysOverdue = (dateStr: string) => {
    const due = new Date(dateStr).getTime();
    const ref = new Date(DEMO_TODAY).getTime();
    if (isNaN(due) || isNaN(ref) || due >= ref) return 0;
    return Math.max(1, Math.round((ref - due) / (1000 * 60 * 60 * 24)));
  };

  const tQuickDailyList = {
    title: isAr ? 'قائمة المهام اليومية السريعة' : 'Quick Daily To-Do List',
    subtitle: isAr ? `المهام الموكلة إليك لليوم (${DEMO_TODAY})` : `Your assigned tasks for today (${DEMO_TODAY})`,
    completedLabel: isAr ? 'مهام منجزة لليوم:' : "Today's Completed Tasks:",
    noTasksTitle: isAr ? 'يوم عمل مريح وهادئ!' : 'A Quiet, Clear Workday!',
    noTasksDesc: isAr ? 'لا توجد أي مهام صيانة موكلة إليك لهذا اليوم. أسطولك بأمان!' : 'No maintenance tasks are assigned to you for today. Great job!',
    vehicleLabel: isAr ? 'المركبة:' : 'Vehicle:',
    estDurationLabel: isAr ? 'الوقت المتوقع:' : 'Est. Duration:',
    completeTask: isAr ? 'أكمل المهمة' : 'Complete Task',
    reopenTask: isAr ? 'إعادة فتح' : 'Reopen',
    statusCompleted: isAr ? 'مكتملة' : 'Completed',
    statusInProgress: isAr ? 'قيد العمل' : 'In-Progress',
    statusPending: isAr ? 'قيد الانتظار' : 'Pending',
  };

  // Filtered In-Progress Tasks
  const filteredActiveOrders = useMemo(() => {
    return techOrders.filter((o) => {
      if (inProgressStatusFilter !== 'all' && o.status !== inProgressStatusFilter) return false;
      if (inProgressPriorityFilter !== 'all' && o.priority !== inProgressPriorityFilter) return false;
      return true;
    });
  }, [techOrders, inProgressStatusFilter, inProgressPriorityFilter]);

  // Filtered Completed Archive
  const hasCompletedFilters = Boolean(
    completedSearchQuery.trim() ||
    completedCategoryFilter !== 'all' ||
    completedDateFrom ||
    completedDateTo
  );

  const filteredCompletedOrders = useMemo(() => {
    return myCompletedOrders.filter((o) => {
      if (completedCategoryFilter !== 'all' && o.category !== completedCategoryFilter) return false;
      if (completedDateFrom || completedDateTo) {
        const rawDate = o.lastUpdate || o.date || '';
        const normalizedMatch = rawDate.match(/^\d{4}-\d{2}-\d{2}/);
        const orderDate = normalizedMatch ? normalizedMatch[0] : (o.date || '').slice(0, 10);
        if (!orderDate) return false;
        if (completedDateFrom && orderDate < completedDateFrom) return false;
        if (completedDateTo && orderDate > completedDateTo) return false;
      }
      if (completedSearchQuery.trim()) {
        const q = completedSearchQuery.toLowerCase();
        const vehicle = vehicles.find((v) => v.id === o.vehicleId);
        const matchOrder = o.orderNumber.toLowerCase().includes(q) || o.description.toLowerCase().includes(q) || (o.techNotes || '').toLowerCase().includes(q);
        const matchVeh = vehicle ? vehicle.name.toLowerCase().includes(q) || vehicle.plateNumber.toLowerCase().includes(q) : false;
        if (!matchOrder && !matchVeh) return false;
      }
      return true;
    });
  }, [myCompletedOrders, completedCategoryFilter, completedDateFrom, completedDateTo, completedSearchQuery, vehicles]);

  const totalCompletedSeconds = useMemo(
    () => myCompletedOrders.reduce((sum, o) => sum + (o.actualWorkTime || 0), 0),
    [myCompletedOrders]
  );

  // Reusable Quick Daily To-Do List renderer (dedicated tech-daily-tasks view)
  const renderQuickDailyTodoCard = () => {
    const completedToday = todayTasks.filter((o) => o.status === 'completed').length;
    const totalToday = todayTasks.length;
    const remainingCount = totalToday - completedToday;
    const progressPct = totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : 100;
    const isFullyCompleted = progressPct === 100;

    const visibleDailyTasks = todayTasks.filter((o) => {
      if (dailyTasksFilter === 'remaining') return o.status !== 'completed';
      if (dailyTasksFilter === 'completed') return o.status === 'completed';
      return true;
    });

    return (
      <div className="space-y-5">
        {/* Brand Purple Gradient Header */}
        <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 p-4 sm:p-5 rounded-3xl text-white shadow-lg relative overflow-hidden space-y-4">
          <div className="absolute top-0 right-0 w-28 h-28 bg-white/5 rounded-full translate-x-10 -translate-y-10 pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-20 h-20 bg-black/15 rounded-full -translate-x-6 translate-y-6 pointer-events-none" />

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-400/30 via-fuchsia-500/20 to-indigo-500/30 border border-white/25 text-white flex items-center justify-center shrink-0 shadow-sm">
                <ClipboardList size={20} />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black text-white leading-snug">
                    {tQuickDailyList.title}
                  </h2>
                  <ContextualHelp
                    id="tech-daily-todo"
                    titleAr="دليل قائمة المهام اليومية السريعة"
                    titleEn="Quick Daily To-Do List Guide"
                    explanationAr="لوحة مركزة تمكن الفني من متابعة مهام اليوم وتشغيل المؤقت وإرفاق الصور وصرف القطع والتوقيع الرقمي."
                    explanationEn="A focused list that lets technicians track today's tasks, log timer hours, attach inspection photos, and sign off completions."
                    benefitsAr={[
                      'بدء وإيقاف مؤقت العمل مباشرة من بطاقة المهمة.',
                      'توثيق الملاحظات الصوتية والصور والتوقيع الرقمي في مكان واحد.',
                    ]}
                    benefitsEn={[
                      'Start and pause work timers directly from each task card.',
                      'Record voice notes, photos, and digital signatures in one view.',
                    ]}
                    language={language}
                  />
                </div>
                <p className="text-xs text-purple-100/90 font-medium leading-relaxed">
                  {tQuickDailyList.subtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateToSection('dashboard')}
              className="relative z-10 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl text-xs font-black cursor-pointer transition-all whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <span>{isAr ? 'رجوع للملخص اليومي' : 'Back to Overview'}</span>
            </button>
          </div>

          {totalToday > 0 && (
            <div className="relative z-10 pt-3 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs font-bold text-purple-100">
                <span>{tQuickDailyList.completedLabel}</span>
                <span className="font-black text-white tabular-nums">
                  {completedToday} / {totalToday}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-white/15 text-white text-[11px] font-black tabular-nums">
                  {progressPct}%
                </span>
              </div>

              <div className="flex items-center gap-3 flex-1 sm:max-w-xs">
                <div className="flex-1 h-2 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700 bg-gradient-to-r from-emerald-400 to-teal-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-bold text-purple-100 whitespace-nowrap">
                  {isFullyCompleted
                    ? isAr
                      ? 'اكتمل الإنجاز'
                      : 'All done'
                    : isAr
                      ? `متبقي ${remainingCount}`
                      : `${remainingCount} left`}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Clean Summary Metrics & Filter Bar */}
        {totalToday > 0 && (
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="grid grid-cols-3 gap-2.5 flex-1">
              <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 text-center">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold block">
                  {isAr ? 'إجمالي اليوم' : 'Total Today'}
                </span>
                <span className="text-lg font-black text-slate-900 dark:text-white tabular-nums">
                  {totalToday}
                </span>
              </div>
              <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 text-center">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold block">
                  {isAr ? 'المنجزة' : 'Completed'}
                </span>
                <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {completedToday}
                </span>
              </div>
              <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 text-center">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold block">
                  {isAr ? 'المتبقية' : 'Remaining'}
                </span>
                <span className={`text-lg font-black tabular-nums ${remainingCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'}`}>
                  {remainingCount}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200/70 dark:border-slate-800 self-start md:self-center">
              {(
                [
                  { id: 'all', ar: `الكل (${totalToday})`, en: `All (${totalToday})` },
                  { id: 'remaining', ar: `المتبقية (${remainingCount})`, en: `Remaining (${remainingCount})` },
                  { id: 'completed', ar: `المنجزة (${completedToday})`, en: `Done (${completedToday})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDailyTasksFilter(tab.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                    dailyTasksFilter === tab.id
                      ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {isAr ? tab.ar : tab.en}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Daily Tasks Grid */}
        {visibleDailyTasks.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 text-center py-10 px-6 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 size={22} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-black text-slate-900 dark:text-slate-100">
                {todayTasks.length === 0
                  ? tQuickDailyList.noTasksTitle
                  : isAr
                    ? 'لا توجد مهام ضمن هذا التصنيف'
                    : 'No tasks in this filter'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                {todayTasks.length === 0
                  ? tQuickDailyList.noTasksDesc
                  : isAr
                    ? 'جرّب التبديل إلى تبويب "الكل" لعرض جميع مهام اليوم.'
                    : 'Switch to All to see all tasks for today.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {visibleDailyTasks.map((order) => {
              const vehicle = vehicles.find((v) => v.id === order.vehicleId);
              const isCompleted = order.status === 'completed';
              const isExpanded = !!expandedTasks[order.id];
              const isRunning = runningOrderId === order.id;
              const elapsed = isRunning ? activeSeconds : order.actualWorkTime || 0;
              const summaryTitle = formatTaskSummaryTitle(order.description);
              const cleanDetails = cleanDiagnosticMarkdown(order.description);
              const scopedPartsForOrder = vehicle
                ? inventory.filter((item) => isPartCompatibleWithVehicle(item, vehicle))
                : inventory;
              const selectableParts = scopedPartsForOrder.length > 0 ? scopedPartsForOrder : inventory;

              let priClass = 'text-slate-500 dark:text-slate-400';
              let priText = isAr ? 'أولوية اعتيادية' : 'Normal Priority';
              if (order.priority === 'high') {
                priClass = 'text-rose-600 dark:text-rose-400';
                priText = isAr ? 'أولوية قصوى' : 'High Priority';
              } else if (order.priority === 'medium') {
                priClass = 'text-amber-600 dark:text-amber-400';
                priText = isAr ? 'أولوية متوسطة' : 'Medium Priority';
              }

              return (
                <div
                  key={order.id}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest('button, a, select, canvas, input, textarea')) return;
                    setExpandedTasks((prev) => ({ ...prev, [order.id]: !prev[order.id] }));
                  }}
                  className={`group p-4 sm:p-5 rounded-3xl border transition-all duration-200 flex flex-col justify-between gap-3.5 cursor-pointer select-none ${
                    isCompleted
                      ? 'bg-white/80 dark:bg-slate-900/70 border-emerald-200/80 dark:border-emerald-900/40'
                      : isExpanded
                        ? 'bg-white dark:bg-slate-900 border-purple-400/70 dark:border-purple-700/60 shadow-md'
                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-purple-300 dark:hover:border-purple-800 shadow-soft'
                  }`}
                >
                  {/* Card Top Metadata */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-black text-slate-500 dark:text-slate-400 tabular-nums">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                        <span className={`font-black ${priClass}`}>{priText}</span>
                      </div>

                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-black shrink-0">
                          <CheckCircle2 size={13} />
                          <span>{tQuickDailyList.statusCompleted}</span>
                        </span>
                      ) : order.status === 'in-progress' ? (
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-black shrink-0">
                          <Clock size={12} />
                          <span>{tQuickDailyList.statusInProgress}</span>
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400 font-black shrink-0">
                          {tQuickDailyList.statusPending}
                        </span>
                      )}
                    </div>

                    {/* Clean 2-Line Headline (No raw markdown or strikethrough clutter) */}
                    <h4
                      className={`text-sm font-black leading-snug line-clamp-2 ${
                        isCompleted
                          ? 'text-slate-500 dark:text-slate-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {summaryTitle}
                    </h4>

                    {/* Vehicle & Duration */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {vehicle ? (
                        <div className="flex items-center gap-2.5 min-w-0">
                          <VehicleThumbnail vehicle={vehicle} size="sm" />
                          <div className="min-w-0">
                            <span className="text-xs font-black text-slate-800 dark:text-slate-100 block truncate">
                              {vehicle.name}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400 block">
                              {vehicle.plateNumber}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 font-bold">
                          {isAr ? 'بدون مركبة محددة' : 'No vehicle assigned'}
                        </span>
                      )}

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-bold shrink-0">
                        <Clock size={12} className="text-amber-500 shrink-0" />
                        <span>{getEstimatedDuration(order)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Controls & Documentation */}
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-3 overflow-hidden"
                      >
                        <div className="space-y-1.5">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-black block">
                            {isAr ? 'التفاصيل الفنية للمهمة:' : 'Task Technical Details:'}
                          </span>
                          <p className="text-xs text-slate-700 dark:text-slate-300 font-medium bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200/60 dark:border-slate-800 whitespace-pre-line leading-relaxed max-h-48 overflow-y-auto">
                            {cleanDetails}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                          {vehicle && (
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800">
                              <span className="text-slate-400 font-bold block mb-0.5">{isAr ? 'رقم اللوحة' : 'Plate'}</span>
                              <span className="font-mono font-black text-slate-800 dark:text-slate-200">{vehicle.plateNumber}</span>
                            </div>
                          )}
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800">
                            <span className="text-slate-400 font-bold block mb-0.5">{isAr ? 'تاريخ الجدولة' : 'Scheduled Date'}</span>
                            <span className="font-mono font-black text-slate-800 dark:text-slate-200 tabular-nums">{order.date}</span>
                          </div>
                        </div>

                        <VoiceNoteField
                          value={order.techNotes || ''}
                          onChange={(val) => {
                            const updated = orders.map((o) => (o.id === order.id ? { ...o, techNotes: val } : o));
                            saveOrdersToLocalStorage(updated);
                          }}
                          label={isAr ? 'ملاحظات الفني (صوتية وكتابية):' : 'Tech Notes (Voice & Text):'}
                          placeholder={isAr ? 'اكتب ملاحظات الصيانة أو استخدم الميكروفون...' : 'Type notes or tap mic...'}
                          rows={2}
                        />

                        {/* Inspection Photo */}
                        <div className="space-y-1.5 bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                          <span className="text-[11px] font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                            <Camera size={13} className="text-purple-600 dark:text-purple-400" />
                            <span>{isAr ? 'صورة المعاينة الميدانية:' : 'Inspection Photo:'}</span>
                          </span>
                          <div
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault();
                              const file = e.dataTransfer.files?.[0];
                              if (file && file.type.startsWith('image/')) {
                                const reader = new FileReader();
                                reader.onload = () => {
                                  const updated = orders.map((o) => (o.id === order.id ? { ...o, photoUrl: reader.result as string } : o));
                                  saveOrdersToLocalStorage(updated);
                                  triggerToast(isAr ? 'تم رفع صورة المعاينة بنجاح!' : 'Inspection photo uploaded!');
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                            onClick={() => {
                              const input = document.createElement('input');
                              input.type = 'file';
                              input.accept = 'image/*';
                              input.onchange = (e) => {
                                const file = (e.target as HTMLInputElement).files?.[0];
                                if (file) {
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    const updated = orders.map((o) => (o.id === order.id ? { ...o, photoUrl: reader.result as string } : o));
                                    saveOrdersToLocalStorage(updated);
                                    triggerToast(isAr ? 'تم رفع صورة المعاينة بنجاح!' : 'Inspection photo uploaded!');
                                  };
                                  reader.readAsDataURL(file);
                                }
                              };
                              input.click();
                            }}
                            className="border border-dashed border-slate-300 dark:border-slate-700 hover:border-purple-500 rounded-xl p-3 text-center transition-all cursor-pointer bg-white/70 dark:bg-slate-900/50"
                          >
                            {order.photoUrl ? (
                              <div className="space-y-2">
                                <img src={order.photoUrl} alt="Inspection preview" className="max-h-28 mx-auto rounded-lg border border-slate-200 dark:border-slate-800" referrerPolicy="no-referrer" />
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const updated = orders.map((o) => (o.id === order.id ? { ...o, photoUrl: undefined } : o));
                                    saveOrdersToLocalStorage(updated);
                                    triggerToast(isAr ? 'تم حذف الصورة.' : 'Photo removed.');
                                  }}
                                  className="text-rose-600 font-black text-[11px] px-2.5 py-1 bg-rose-50 dark:bg-rose-950/40 rounded-lg cursor-pointer"
                                >
                                  {isAr ? 'حذف الصورة' : 'Delete Photo'}
                                </button>
                              </div>
                            ) : (
                              <div className="py-1.5 space-y-1">
                                <UploadCloud size={18} className="mx-auto text-slate-400" />
                                <p className="text-[11px] font-bold text-slate-500">{isAr ? 'انقر أو اسحب لإرفاق صورة' : 'Click or drag image'}</p>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Inline Compatible Part Issue */}
                        <div className="space-y-2 bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                          <span className="text-[11px] font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                            <Package size={13} className="text-purple-600 dark:text-purple-400" />
                            <span>
                              {isAr
                                ? vehicle
                                  ? `صرف قطعة غيار متوافقة مع ${vehicle.name}:`
                                  : 'صرف قطعة غيار لهذه المهمة:'
                                : 'Issue Compatible Part:'}
                            </span>
                          </span>
                          {order.partsUsed && order.partsUsed.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {order.partsUsed.map((partName, idx) => (
                                <span key={idx} className="inline-flex items-center gap-1 text-[10px] font-black bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-lg border border-emerald-500/15">
                                  <span>{partName}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updatedParts = (order.partsUsed || []).filter((_, pIdx) => pIdx !== idx);
                                      saveOrdersToLocalStorage(orders.map((o) => (o.id === order.id ? { ...o, partsUsed: updatedParts } : o)));
                                    }}
                                    className="hover:text-rose-500 font-bold cursor-pointer"
                                  >
                                    ×
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                          <select
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val) {
                                const item = inventory.find((i) => i.id === val);
                                if (item) handleIssuePartToOrder(order.id, item);
                                e.target.value = '';
                              }
                            }}
                            className="w-full text-xs font-bold p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <option value="">{isAr ? '-- اختر قطعة لصرفها فوراً --' : '-- Select part to issue --'}</option>
                            {selectableParts.map((item) => (
                              <option key={item.id} value={item.id} disabled={item.quantity <= 0}>
                                {item.name} ({item.partNumber}) - {isAr ? 'متوفر' : 'Stock'}: {item.quantity}
                              </option>
                            ))}
                          </select>
                        </div>

                        {!isCompleted && (
                          <SignaturePad
                            savedSignature={order.signature}
                            language={language}
                            onSave={(sig) => saveOrdersToLocalStorage(orders.map((o) => (o.id === order.id ? { ...o, signature: sig } : o)))}
                            onClear={() => saveOrdersToLocalStorage(orders.map((o) => (o.id === order.id ? { ...o, signature: undefined } : o)))}
                          />
                        )}

                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (isCompleted) {
                                handleReopenOrder(order.id);
                              } else {
                                if (!order.signature) {
                                  triggerToast(
                                    isAr
                                      ? 'يرجى رسم التوقيع الرقمي أدناه أولاً لتوثيق الصيانة!'
                                      : 'Please draw your digital signature first!'
                                  );
                                  return;
                                }
                                handleCompleteOrder(order.id);
                              }
                            }}
                            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                              isCompleted
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                            }`}
                          >
                            {isCompleted ? (
                              <>
                                <RotateCcw size={13} />
                                <span>{tQuickDailyList.reopenTask}</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 size={13} />
                                <span>{tQuickDailyList.completeTask}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Card Quick-Action Footer (Timer + Expand Toggle) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      {!isCompleted ? (
                        isRunning ? (
                          <button
                            type="button"
                            onClick={() => handlePauseTimer()}
                            className="px-3 py-1.5 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white font-black text-[11px] rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Pause size={12} />
                            <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleStartTimer(order.id, order.actualWorkTime || 0)}
                            className="px-3 py-1.5 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white font-black text-[11px] rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Play size={11} fill="currentColor" />
                            <span>{isAr ? 'ابدأ العمل' : 'Start'}</span>
                          </button>
                        )
                      ) : null}

                      {(elapsed > 0 || isRunning) && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg font-mono tabular-nums font-black ${
                            isRunning
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <Clock size={11} />
                          <span>{formatTime(elapsed)}</span>
                        </span>
                      )}

                      {!isCompleted && (order.actualWorkTime || 0) > 0 && !isRunning && (
                        <button
                          type="button"
                          onClick={() => {
                            const updated = orders.map((o) => (o.id === order.id ? { ...o, actualWorkTime: 0 } : o));
                            saveOrdersToLocalStorage(updated);
                            triggerToast(isAr ? 'تم تصفير مؤقت العمل للمهمة' : 'Task timer reset');
                          }}
                          className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-500 rounded-lg cursor-pointer"
                          title={isAr ? 'تصفير المؤقت' : 'Reset Timer'}
                        >
                          <RotateCcw size={13} />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedTasks((prev) => ({ ...prev, [order.id]: !prev[order.id] }))}
                      className="inline-flex items-center gap-1 text-[11px] font-black text-slate-500 dark:text-slate-400 hover:text-purple-700 dark:hover:text-purple-300 transition-colors cursor-pointer"
                    >
                      <span>{isExpanded ? (isAr ? 'إخفاء التفاصيل' : 'Hide Details') : (isAr ? 'التفاصيل والتوقيع' : 'Details & Sign')}</span>
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // Reusable Active Task Card renderer (used in tech-in-progress)
  const renderActiveTaskCard = (order: MaintenanceOrder) => {
    const vehicle = vehicles.find((v) => v.id === order.vehicleId);
    const isRunning = runningOrderId === order.id;
    const elapsed = isRunning ? activeSeconds : order.actualWorkTime || 0;
    const isCompleted = order.status === 'completed';
    const progressVal = order.progress || 0;
    const summaryTitle = formatTaskSummaryTitle(order.description);
    const cleanDetails = cleanDiagnosticMarkdown(order.description);
    const hasExtraDiagnosticDetails = cleanDetails.length > summaryTitle.length + 12;
    const isDetailsExpanded = !!expandedTasks[order.id];

    let colorClass = 'from-rose-500 via-orange-500 to-amber-500';
    let progressLabel = isAr ? 'متأخر / قيد التشخيص' : 'Delayed / Diagnosing';
    let textClass = 'text-rose-600 dark:text-rose-400';
    let bgClass = 'bg-rose-500/10 border-rose-500/20';
    if (progressVal === 100) {
      colorClass = 'from-emerald-500 to-teal-400';
      progressLabel = isAr ? 'مكتمل وجاهز للتسليم المعياري' : 'Completed & Ready';
      textClass = 'text-emerald-600 dark:text-emerald-400';
      bgClass = 'bg-emerald-500/10 border-emerald-500/20';
    } else if (progressVal >= 35) {
      colorClass = 'from-indigo-600 via-purple-600 to-violet-500';
      progressLabel = isAr ? 'عمل جاري ومستمر (جيد)' : 'In Progress (On Track)';
      textClass = 'text-purple-700 dark:text-purple-300';
      bgClass = 'bg-purple-500/10 border-purple-500/20';
    }

    const milestonesList = order.milestones || [
      { title: 'التشخيص الأولي وفحص الدوائر', checked: false },
      { title: 'فك الأجزاء المتأثرة والتصوير', checked: false },
      { title: 'تركيب قطع الغيار المستلمة', checked: false },
      { title: 'اختبار السلامة الفنية والمعايرة', checked: false },
    ];
    const completedMilestonesCount = milestonesList.filter((m) => m.checked).length;

    let priorityLabel = isAr ? 'أولوية اعتيادية' : 'Low Priority';
    let priorityColor = 'text-slate-500 dark:text-slate-400';
    let priorityDot = 'bg-slate-400';
    if (order.priority === 'high') {
      priorityLabel = isAr ? 'أولوية قصوى' : 'High Priority';
      priorityColor = 'text-rose-600 dark:text-rose-400';
      priorityDot = 'bg-rose-500';
    } else if (order.priority === 'medium') {
      priorityLabel = isAr ? 'أولوية متوسطة' : 'Medium Priority';
      priorityColor = 'text-amber-600 dark:text-amber-400';
      priorityDot = 'bg-amber-500';
    }

    return (
      <div
        key={order.id}
        className={`p-4 sm:p-5 bg-white dark:bg-slate-900 rounded-3xl border shadow-soft space-y-4 transition-all ${
          isRunning
            ? 'border-purple-400/70 dark:border-purple-700/60 ring-2 ring-purple-500/10'
            : 'border-slate-200/80 dark:border-slate-800/80'
        }`}
      >
        {/* Top Metadata Row */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-[11px] font-bold">
            <span className="font-mono font-black bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg text-slate-700 dark:text-slate-200 tabular-nums">
              {order.orderNumber}
            </span>
            <span
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black ${
                order.status === 'in-progress'
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {order.status === 'in-progress' ? (isAr ? 'قيد الإنجاز' : 'In Progress') : isAr ? 'بانتظار البدء' : 'Pending'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-[11px] font-black">
            <span className={`inline-flex items-center gap-1.5 ${priorityColor}`}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${priorityDot}`} />
              <span>{priorityLabel}</span>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-bold">
              <Clock size={12} className="text-purple-600 dark:text-purple-400 shrink-0" />
              <span>{getEstimatedDuration(order)}</span>
            </span>
          </div>
        </div>

        {/* Clean Responsive Vehicle Info Card */}
        {vehicle && (
          <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden bg-slate-50/70 dark:bg-slate-950/60">
            <div
              onClick={() => setExpandedVehicleOrderId(expandedVehicleOrderId === order.id ? null : order.id)}
              className="flex items-center justify-between gap-3 p-3 hover:bg-purple-50/40 dark:hover:bg-purple-950/20 transition-all cursor-pointer select-none"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <VehicleThumbnail vehicle={vehicle} size="md" />
                <div className="min-w-0 flex-1 space-y-1">
                  <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 block leading-snug">
                    {vehicle.name}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="inline-flex items-stretch border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 text-[10px] overflow-hidden leading-none h-5">
                      <span className="px-2 flex items-center justify-center font-black text-slate-800 dark:text-slate-100 font-mono">
                        {vehicle.plateNumber}
                      </span>
                      <span className="px-1.5 flex items-center justify-center bg-emerald-600 text-[7px] text-white font-black">
                        KSA
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">
                      {vehicle.type || (isAr ? 'آلية نقل' : 'Fleet Asset')}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all border shrink-0 ${
                  expandedVehicleOrderId === order.id
                    ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 border-purple-700 text-white'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {expandedVehicleOrderId === order.id ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </div>
            </div>

            <AnimatePresence initial={false}>
              {expandedVehicleOrderId === order.id && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="overflow-hidden bg-white/60 dark:bg-slate-950/40 border-t border-slate-200/70 dark:border-slate-800"
                >
                  <div className="p-3.5 space-y-3 text-xs">
                    {(() => {
                      const assignedDriver = drivers.find((d) => d.assignedVehicleId === vehicle.id || d.id === vehicle.assignedDriverId);
                      return assignedDriver ? (
                        <div className="flex items-center gap-3 p-2.5 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl">
                          <div className="w-9 h-9 rounded-full bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 font-black flex items-center justify-center shrink-0 overflow-hidden">
                            {assignedDriver.avatar ? (
                              <img src={assignedDriver.avatar} alt={assignedDriver.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              assignedDriver.name.charAt(0)
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="font-black text-slate-800 dark:text-slate-100 block truncate text-[11px]">{assignedDriver.name}</span>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono">
                              <Phone size={10} />
                              <span>{assignedDriver.phone}</span>
                            </div>
                          </div>
                        </div>
                      ) : null;
                    })()}

                    <div className="grid grid-cols-2 gap-2 text-[10.5px]">
                      <div className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl space-y-0.5">
                        <span className="text-[9.5px] text-slate-400 font-bold flex items-center gap-1">
                          <Calendar size={10} className="text-purple-600 dark:text-purple-400" />
                          <span>{isAr ? 'آخر صيانة:' : 'Last Maint:'}</span>
                        </span>
                        <span className="font-black text-slate-700 dark:text-slate-200 font-mono block">
                          {vehicle.lastMaintenance || '2026-05-01'}
                        </span>
                      </div>
                      <div className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl space-y-0.5">
                        <span className="text-[9.5px] text-slate-400 font-bold flex items-center gap-1">
                          <MapPin size={10} className="text-purple-600 dark:text-purple-400" />
                          <span>{isAr ? 'القسم / الموقع:' : 'Department:'}</span>
                        </span>
                        <span className="font-black text-slate-700 dark:text-slate-200 truncate block">
                          {vehicle.subDepartment || vehicle.department || (isAr ? 'الورشة المركزية' : 'Central Depot')}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedCatalogVehicle(vehicle);
                        setPartsCatalogSearchQuery('');
                        setIsVehiclePartsCatalogOpen(true);
                      }}
                      className="w-full py-2 px-3 bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/35 dark:hover:bg-purple-900/40 text-purple-700 dark:text-purple-300 font-black rounded-xl border border-purple-200/60 dark:border-purple-900/40 flex items-center justify-center gap-1.5 cursor-pointer text-[11px] whitespace-nowrap"
                    >
                      <BookOpen size={13} />
                      <span>{isAr ? 'استعراض كتالوج قطع الغيار المعتمد' : 'Browse Spare Parts Catalog'}</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Clean Task Headline & Optional Full Diagnostic Report */}
        <div className="space-y-2">
          <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 leading-relaxed">
            {summaryTitle}
          </h4>

          {hasExtraDiagnosticDetails && (
            <div>
              <button
                type="button"
                onClick={() => setExpandedTasks((prev) => ({ ...prev, [order.id]: !prev[order.id] }))}
                className="inline-flex items-center gap-1 text-[11px] font-black text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
              >
                <span>{isDetailsExpanded ? (isAr ? 'إخفاء التقرير الفني' : 'Hide Technical Report') : (isAr ? 'عرض تفاصيل الفحص الفني' : 'View Technical Details')}</span>
                {isDetailsExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
              {isDetailsExpanded && (
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 font-medium bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 whitespace-pre-line leading-relaxed max-h-48 overflow-y-auto">
                  {cleanDetails}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Work Timer */}
        <div
          className={`p-3 rounded-2xl border transition-all ${
            isRunning
              ? 'bg-emerald-500/[0.05] border-emerald-500/30 ring-1 ring-emerald-500/10'
              : 'bg-slate-50 dark:bg-slate-950 border-slate-200/70 dark:border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isRunning ? 'bg-emerald-500 text-white animate-pulse' : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-purple-700 dark:text-purple-400'
                }`}
              >
                <Clock size={16} />
              </div>
              <div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold block">
                  {isAr ? 'وقت العمل الفعلي المسجل' : 'Logged Maintenance Time'}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatTime(elapsed)}
                  </span>
                  {isRunning && (
                    <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-black">
                      {isAr ? 'نشط الآن' : 'Active'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {!isCompleted ? (
                <>
                  {isRunning ? (
                    <button
                      type="button"
                      onClick={() => handlePauseTimer()}
                      className="py-2 px-3.5 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white font-black text-[11px] rounded-xl transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
                    >
                      <Pause size={12} />
                      <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartTimer(order.id, order.actualWorkTime || 0)}
                      className="py-2 px-3.5 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white font-black text-[11px] rounded-xl transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
                    >
                      <Play size={11} fill="currentColor" />
                      <span>{isAr ? 'ابدأ العمل' : 'Start Work'}</span>
                    </button>
                  )}

                  {(order.actualWorkTime || 0) > 0 && !isRunning && (
                    <button
                      type="button"
                      onClick={() => {
                        saveOrdersToLocalStorage(orders.map((o) => (o.id === order.id ? { ...o, actualWorkTime: 0 } : o)));
                        triggerToast(isAr ? 'تم تصفير مؤقت المهمة' : 'Task timer reset');
                      }}
                      className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-500 rounded-xl cursor-pointer border border-transparent hover:border-rose-200 dark:hover:border-rose-900/40"
                      title={isAr ? 'تصفير المؤقت' : 'Reset Timer'}
                    >
                      <RotateCcw size={13} />
                    </button>
                  )}
                </>
              ) : (
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-500/10 px-2 py-1 rounded-lg">
                  {isAr ? `الوقت: ${formatTimeArabic(elapsed)}` : `Logged: ${formatTime(elapsed)}`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Milestones */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10.5px] font-black">
            <span className="text-slate-500 dark:text-slate-400">
              {isAr ? 'مراحل ومحطات الصيانة الإلزامية:' : 'Required Maintenance Milestones:'}
            </span>
            <span className="text-purple-700 dark:text-purple-300 tabular-nums">
              {completedMilestonesCount} / {milestonesList.length}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {milestonesList.map((milestone, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  const updatedMilestones = milestonesList.map((m, mIdx) => (mIdx === idx ? { ...m, checked: !m.checked } : m));
                  const checkedCount = updatedMilestones.filter((m) => m.checked).length;
                  const newProgress = Math.round((checkedCount / updatedMilestones.length) * 100);
                  saveOrdersToLocalStorage(
                    orders.map((o) =>
                      o.id === order.id
                        ? { ...o, milestones: updatedMilestones, progress: newProgress, lastUpdate: new Date().toISOString().split('T')[0] }
                        : o
                    )
                  );
                }}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                  milestone.checked
                    ? 'bg-emerald-500/5 border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-extrabold'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-purple-300 dark:hover:border-purple-800'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                    milestone.checked
                      ? 'border-emerald-500 bg-emerald-500 text-white'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                  }`}
                >
                  {milestone.checked && <Check size={10} strokeWidth={3} />}
                </div>
                <span className="text-[11px] font-bold leading-snug">{milestone.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Progress Slider */}
        <div className="space-y-2.5 bg-slate-50 dark:bg-slate-950 p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">
              {isAr ? 'نسبة تقدم الإصلاح والجاهزية:' : 'Repair Progress:'}
            </span>
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-black ${textClass} ${bgClass}`}>
                {progressLabel}
              </span>
              <span className="text-purple-700 dark:text-purple-300 font-mono tabular-nums text-xs font-black">
                {progressVal}%
              </span>
            </div>
          </div>

          <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div className={`h-full bg-gradient-to-l ${colorClass} transition-all duration-300`} style={{ width: `${progressVal}%` }} />
          </div>

          <div className="flex items-center gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={() => handleProgressChange(order.id, Math.max(0, progressVal - 10))}
              aria-label={isAr ? 'إنقاص نسبة الإنجاز' : 'Decrease progress'}
              className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer shrink-0"
            >
              -
            </button>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={progressVal}
              onChange={(e) => handleProgressChange(order.id, parseInt(e.target.value, 10))}
              className="flex-1 accent-purple-700 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg cursor-pointer"
            />
            <button
              type="button"
              onClick={() => handleProgressChange(order.id, Math.min(100, progressVal + 10))}
              aria-label={isAr ? 'زيادة نسبة الإنجاز' : 'Increase progress'}
              className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer shrink-0"
            >
              +
            </button>
          </div>
        </div>

        {/* Issued Parts Chips if any */}
        {order.partsUsed && order.partsUsed.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <span className="text-[10.5px] font-black text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Package size={12} className="text-purple-600 dark:text-purple-400" />
              <span>{isAr ? 'قطع الغيار المصروفة لأمر العمل:' : 'Issued Spare Parts:'}</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {order.partsUsed.map((partName, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 text-[10.5px] font-black bg-purple-50 dark:bg-purple-950/35 text-purple-800 dark:text-purple-200 px-2.5 py-1 rounded-lg border border-purple-200/70 dark:border-purple-900/50"
                >
                  {partName}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Card Action Footer */}
        <div className="flex items-center justify-between gap-2.5 flex-wrap pt-3 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[10.5px] text-slate-400 font-bold tabular-nums">
            {isAr ? `آخر تحديث: ${order.lastUpdate || order.date}` : `Last update: ${order.lastUpdate || order.date}`}
          </span>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => openOrderPartsModal(order)}
              className="px-3 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/40 text-purple-700 dark:text-purple-200 border border-purple-200/70 dark:border-purple-900/50 font-black text-[11px] cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Package size={13} />
              <span>{isAr ? 'طلب قطعة غيار' : 'Request Part'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleCompleteOrder(order.id)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs whitespace-nowrap"
            >
              <CheckCircle2 size={14} />
              <span>{isAr ? 'تأكيد الاكتمال والإغلاق' : 'Complete & Close'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`space-y-6 ${isAr ? 'text-right' : 'text-left'} animate-fadeIn`} dir={isAr ? 'rtl' : 'ltr'}>
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed bottom-5 left-5 bg-slate-900 dark:bg-slate-800 text-white px-4 py-3 rounded-2xl shadow-xl z-50 flex items-center gap-2.5 border border-slate-700/50"
          >
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="text-xs font-black">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* VIEW 1: DAILY OVERVIEW (dashboard)                                    */}
      {/* ===================================================================== */}
      {currentSection === 'dashboard' && (
        <div className="space-y-6">
          {/* Technician Hero Header */}
          <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 rounded-[2rem] p-5 sm:p-6 text-white shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full translate-x-12 -translate-y-12" />
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-black/10 rounded-full -translate-x-6 translate-y-6" />

            <div className="relative z-10 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="relative shrink-0 group">
                  <button
                    type="button"
                    onClick={() => document.getElementById('tech-dashboard-avatar-picker')?.click()}
                    title={isAr ? 'تغيير الصورة الشخصية' : 'Change profile photo'}
                    className="w-14 h-14 rounded-2xl bg-white/10 p-0.5 shadow-md flex items-center justify-center ring-4 ring-white/20 cursor-pointer hover:scale-105 transition-all relative overflow-hidden"
                  >
                    {!hasTechAvatarError && user.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.name}
                        className="w-full h-full rounded-[14px] object-cover"
                        referrerPolicy="no-referrer"
                        onError={() => setHasTechAvatarError(true)}
                      />
                    ) : (
                      <div className="w-full h-full rounded-[14px] bg-indigo-950 text-white font-black text-lg flex items-center justify-center">
                        <span>{user.name ? (user.name.startsWith('الفني ') ? user.name.substring(6, 7) : user.name.charAt(0)) : 'أ'}</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/45 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-[14px]">
                      <Camera size={16} className="text-white" />
                    </div>
                  </button>
                  <input id="tech-dashboard-avatar-picker" type="file" className="hidden" accept="image/*" onChange={handleTechAvatarChange} />
                  <span
                    className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-indigo-950 ${
                      techWorkStatus === 'available' ? 'bg-emerald-400' : techWorkStatus === 'busy' ? 'bg-amber-400' : 'bg-rose-400'
                    }`}
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 bg-white/20 text-white rounded-md text-[10px] font-black">
                      {isAr ? 'بوابة العمل الميداني للفنيين' : 'Technician Field Workspace'}
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-400/20 text-emerald-100 rounded-md text-[10px] font-black flex items-center gap-1 border border-emerald-300/30">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
                      <span>{isAr ? 'متصل ونشط' : 'Active On-Duty'}</span>
                    </span>
                  </div>
                  <h1 className="text-lg font-black tracking-tight text-white">
                    <span>{user.name}</span>
                    <span className="text-purple-200 mx-2">|</span>
                    <span className="text-xs text-purple-100 font-bold">{user.title}</span>
                  </h1>
                  <p className="text-[11px] text-purple-100/90 leading-relaxed max-w-xl">
                    {isAr
                      ? 'تابع مهامك المجدولة والمتأخرة، سجل أوقات العمل الفعلية، ووثّق الصيانات المنجزة من القائمة الجانبية.'
                      : 'Track active and overdue tasks, log actual repair durations, and review completed service logs from the sidebar.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigateToSection('tech-diagnostic')}
                  className="px-4 py-2.5 text-xs font-black rounded-2xl cursor-pointer transition-all flex items-center justify-center gap-1.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 whitespace-nowrap"
                >
                  <Sparkles size={14} />
                  <span>{isAr ? 'التشخيص الذكي للأعطال' : 'Smart AI Diagnostic'}</span>
                </button>

                <LanguageSwitcher />

                <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-md p-2 rounded-2xl border border-white/15">
                  <div className="flex gap-1 bg-black/15 p-1 rounded-xl">
                    {(
                      [
                        { id: 'available', ar: 'متوفر', en: 'Ready' },
                        { id: 'busy', ar: 'مشغول', en: 'Busy' },
                        { id: 'away', ar: 'استراحة', en: 'Break' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onChangeTechWorkStatus(st.id)}
                        className={`px-2.5 py-1 text-[10px] font-black rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                          techWorkStatus === st.id ? 'bg-white text-purple-950 shadow-xs' : 'text-white/80 hover:text-white'
                        }`}
                      >
                        {isAr ? st.ar : st.en}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Interactive KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. In Progress */}
            <button
              type="button"
              onClick={() => onNavigateToSection('tech-in-progress')}
              className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft flex items-center justify-between text-start hover:shadow-md hover:border-amber-500/35 transition-all cursor-pointer group"
            >
              <div className="space-y-1.5">
                <span className="text-[11px] text-amber-600 dark:text-amber-400 font-black block">
                  {isAr ? 'المهام قيد الإنجاز' : 'In-Progress Tasks'}
                </span>
                <span className="text-3xl font-black tabular-nums text-slate-900 dark:text-slate-100 block leading-none">
                  {techOrders.length}
                </span>
                <span className="text-[10px] text-slate-400 font-bold flex items-center gap-1">
                  <span>{isAr ? 'فتح قائمة العمل' : 'Open task board'}</span>
                  <ArrowUpRight size={11} />
                </span>
              </div>
              <div className="p-3.5 bg-amber-50 dark:bg-amber-950/45 text-amber-600 dark:text-amber-400 rounded-2xl group-hover:bg-amber-500 group-hover:text-white transition-all">
                <Clock size={22} />
              </div>
            </button>

            {/* 2. Overdue & Urgent */}
            <button
              type="button"
              onClick={() => onNavigateToSection('tech-overdue')}
              className={`bg-white dark:bg-slate-900 p-5 rounded-3xl border shadow-soft flex items-center justify-between text-start hover:shadow-md transition-all cursor-pointer group ${
                myOverdueOrders.length > 0
                  ? 'border-rose-300/80 dark:border-rose-900/60 hover:border-rose-500'
                  : 'border-slate-200/70 dark:border-slate-800 hover:border-emerald-500/30'
              }`}
            >
              <div className="space-y-1.5">
                <span className="text-[11px] text-rose-600 dark:text-rose-400 font-black block">
                  {isAr ? 'المهام المتأخرة والعاجلة' : 'Overdue & Urgent'}
                </span>
                <span className="text-3xl font-black tabular-nums text-slate-900 dark:text-slate-100 block leading-none">
                  {myOverdueOrders.length}
                </span>
                <span className="text-[10px] text-slate-400 font-bold flex items-center gap-1">
                  <span>
                    {myOverdueOrders.length > 0
                      ? isAr
                        ? 'مراجعة ومعالجة فورية'
                        : 'Needs immediate action'
                      : isAr
                        ? 'لا توجد مهام متأخرة'
                        : 'All schedules on time'}
                  </span>
                  <ArrowUpRight size={11} />
                </span>
              </div>
              <div
                className={`p-3.5 rounded-2xl transition-all ${
                  myOverdueOrders.length > 0
                    ? 'bg-rose-50 dark:bg-rose-950/45 text-rose-600 dark:text-rose-400 group-hover:bg-rose-600 group-hover:text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                }`}
              >
                <AlertTriangle size={22} />
              </div>
            </button>

            {/* 3. Completed Log */}
            <button
              type="button"
              onClick={() => onNavigateToSection('tech-completed')}
              className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft flex items-center justify-between text-start hover:shadow-md hover:border-emerald-500/35 transition-all cursor-pointer group"
            >
              <div className="space-y-1.5">
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-black block">
                  {isAr ? 'الصيانات المنجزة' : 'Completed Repairs'}
                </span>
                <span className="text-3xl font-black tabular-nums text-slate-900 dark:text-slate-100 block leading-none">
                  {myCompletedOrders.length}
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                  {isAr ? `${vehiclesMaintainedThisMonth} مركبات هذا الشهر` : `${vehiclesMaintainedThisMonth} vehicles this month`}
                </span>
              </div>
              <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/45 text-emerald-600 dark:text-emerald-400 rounded-2xl group-hover:bg-emerald-600 group-hover:text-white transition-all">
                <CheckCircle2 size={22} />
              </div>
            </button>

            {/* 4. Electromechanical Bay Tool Cabinet */}
            <button
              type="button"
              onClick={() => onNavigateToSection('tech-parts')}
              className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft flex items-center justify-between text-start hover:shadow-md hover:border-purple-500/35 transition-all cursor-pointer group"
            >
              <div className="space-y-1.5 min-w-0">
                <span className="text-[11px] text-purple-700 dark:text-purple-400 font-black block">
                  {isAr ? 'عهدة الأدوات والمعدات' : 'Tools & Equipment Custody'}
                </span>
                <span className="text-base font-black text-slate-900 dark:text-slate-100 block truncate max-w-[170px]">
                  {assignedWorkshop.bay}
                </span>
                <span className="text-[10px] text-slate-400 font-bold tabular-nums">
                  {isAr
                    ? `${toolsAudit.filter((t) => t.checked).length} من ${toolsAudit.length} أدوات متوفرة`
                    : `${toolsAudit.filter((t) => t.checked).length}/${toolsAudit.length} tools in bay`}
                </span>
              </div>
              <div className="p-3.5 bg-purple-50 dark:bg-purple-950/45 text-purple-700 dark:text-purple-400 rounded-2xl group-hover:bg-purple-700 group-hover:text-white transition-all shrink-0">
                <Wrench size={22} />
              </div>
            </button>
          </div>

          {/* Overdue Quick Banner if any exist */}
          {myOverdueOrders.length > 0 && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                  <AlertTriangle size={18} />
                </div>
                <div>
                  <h3 className="text-xs font-black text-rose-700 dark:text-rose-300">
                    {isAr
                      ? `تنبيه: لديك ${myOverdueOrders.length} مهام صيانة متأخرة تتطلب معالجة عاجلة`
                      : `Alert: You have ${myOverdueOrders.length} overdue maintenance tasks requiring urgent action`}
                  </h3>
                  <p className="text-[10.5px] text-rose-600/80 dark:text-rose-300/80 font-bold">
                    {isAr ? 'انتقل لقسم المهام المتأخرة لبدء الإصلاح وتحديث حالة الآليات.' : 'Open Overdue & Urgent tasks to begin repair immediately.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateToSection('tech-overdue')}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-xl cursor-pointer whitespace-nowrap shadow-xs"
              >
                {isAr ? 'مراجعة المهام المتأخرة' : 'Review Overdue Tasks'}
              </button>
            </div>
          )}

          {/* Overview Main Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-5">
              {(() => {
                const completedToday = todayTasks.filter((o) => o.status === 'completed').length;
                const totalToday = todayTasks.length;
                const remainingCount = totalToday - completedToday;
                const progressPct = totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : 100;

                return (
                  <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <ClipboardList size={20} />
                        </div>
                        <div>
                          <h3 className="text-sm font-black text-slate-900 dark:text-white">
                            {isAr ? 'قائمة المهام اليومية السريعة' : 'Quick Daily Tasks'}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                            {isAr
                              ? `تم إنجاز ${completedToday} من أصل ${totalToday} مهام اليوم (${progressPct}%)`
                              : `${completedToday} of ${totalToday} daily tasks completed (${progressPct}%)`}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onNavigateToSection('tech-daily-tasks')}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white text-xs font-black cursor-pointer transition-all whitespace-nowrap shrink-0 self-start sm:self-center"
                      >
                        <ClipboardList size={14} />
                        <span>{isAr ? 'فتح قائمة المهام السريعة' : 'Open Quick Daily Tasks'}</span>
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden border border-slate-200/50 dark:border-slate-800">
                        <div
                          className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>{isAr ? `المتبقي للعمل: ${remainingCount}` : `Remaining: ${remainingCount}`}</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-black">{progressPct}%</span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="space-y-5">
              {/* Bay Summary */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 size={15} className="text-purple-700 dark:text-purple-400" />
                    <h3 className="text-xs font-black text-slate-900 dark:text-white">
                      {isAr ? 'معلومات الممر والورشة' : 'Assigned Bay Info'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateToSection('tech-parts')}
                    className="text-[10px] font-black text-purple-700 dark:text-purple-400 hover:underline cursor-pointer"
                  >
                    {isAr ? 'إدارة العهدة' : 'Manage'}
                  </button>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1 text-[11px]">
                  <span className="text-[10px] text-slate-400 block">{isAr ? 'المنشأة:' : 'Workshop:'}</span>
                  <span className="font-black text-slate-800 dark:text-slate-100 block">{assignedWorkshop.name}</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[9.5px] text-slate-400 block">{isAr ? 'الممر:' : 'Bay:'}</span>
                    <span className="font-black text-purple-700 dark:text-purple-400">{assignedWorkshop.bay}</span>
                  </div>
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[9.5px] text-slate-400 block">{isAr ? 'المشرف:' : 'Supervisor:'}</span>
                    <span className="font-black text-slate-800 dark:text-slate-200 truncate block">{assignedWorkshop.supervisor}</span>
                  </div>
                </div>
              </div>

              {/* Performance Quality Snapshot */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Award size={15} className="text-emerald-600 dark:text-emerald-400" />
                    <h3 className="text-xs font-black text-slate-900 dark:text-white">
                      {isAr ? 'مؤشر الإنجاز والجودة' : 'Quality & Efficiency'}
                    </h3>
                  </div>
                  <span className="text-sm font-black tabular-nums text-emerald-600 dark:text-emerald-400">94.8%</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-center">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-bold">{isAr ? 'المركبات المنجزة' : 'Vehicles Done'}</span>
                    <span className="text-lg font-black tabular-nums text-emerald-600 dark:text-emerald-400">{vehiclesMaintainedThisMonth}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-bold">{isAr ? 'طلبات بانتظار البدء' : 'Pending'}</span>
                    <span className="text-lg font-black tabular-nums text-amber-600 dark:text-amber-400">{pendingOrdersCount}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateToSection('tech-completed')}
                  className="w-full py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 text-[11px] font-black cursor-pointer transition-colors"
                >
                  {isAr ? 'عرض سجل الصيانات الكامل' : 'Open Full Service Log'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 1B: QUICK DAILY TASKS (tech-daily-tasks)                         */}
      {/* ===================================================================== */}
      {currentSection === 'tech-daily-tasks' && (
        <div className="space-y-5">
          {renderQuickDailyTodoCard()}
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 2: IN-PROGRESS TASKS (tech-in-progress)                          */}
      {/* ===================================================================== */}
      {currentSection === 'tech-in-progress' && (
        <div className="space-y-5">
          {/* Brand Purple Gradient Header */}
          <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 p-4 sm:p-5 rounded-3xl text-white shadow-lg relative overflow-hidden space-y-4">
            <div className="absolute top-0 right-0 w-28 h-28 bg-white/5 rounded-full translate-x-10 -translate-y-10 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-20 h-20 bg-black/15 rounded-full -translate-x-6 translate-y-6 pointer-events-none" />

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-400/30 via-fuchsia-500/20 to-indigo-500/30 border border-white/25 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Wrench size={20} />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base sm:text-lg font-black text-white leading-snug">
                      {isAr ? 'المهام قيد الإنجاز والعمل الميداني' : 'Active & In-Progress Tasks'}
                    </h2>
                    <ContextualHelp
                      id="tech-in-progress-help"
                      titleAr="دليل المهام قيد الإنجاز"
                      titleEn="Active Tasks Guide"
                      explanationAr="لوحة متابعة أوامر العمل الجارية في الممر، حيث يمكنك تشغيل مؤقت العمل الفعلي، إتمام مراحل الصيانة، صرف قطع الغيار، وتأكيد الإغلاق."
                      explanationEn="Manage your active work orders in the workshop bay, log work timers, complete mandatory milestones, and close finished repairs."
                      benefitsAr={[
                        'تشغيل مؤقت الصيانة الفعلي وتحديث نسبة الجاهزية تلقائياً عند تعليم المراحل.',
                        'استعراض بيانات المركبة والسائق وكتالوج القطع المعتمد مباشرة من كل بطاقة.',
                      ]}
                      benefitsEn={[
                        'Run real-time repair timers and sync progress percentages with milestones.',
                        'Access vehicle details, driver contacts, and approved part catalogs on every card.',
                      ]}
                      language={language}
                    />
                  </div>
                  <p className="text-xs text-purple-100/90 font-medium leading-relaxed">
                    {isAr
                      ? `${techOrders.length} أوامر صيانة نشطة موكلة إليك حالياً في ${assignedWorkshop.bay}`
                      : `${techOrders.length} active work orders currently assigned to you in ${assignedWorkshop.bay}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigateToSection('tech-daily-tasks')}
                className="relative z-10 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl text-xs font-black cursor-pointer transition-all whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                <ClipboardList size={14} />
                <span>{isAr ? 'قائمة المهام السريعة' : 'Quick Daily Tasks'}</span>
              </button>
            </div>

            <div className="relative z-10 pt-3 border-t border-white/15 grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10.5px] text-purple-100/85 font-bold block">
                  {isAr ? 'الكل النشط' : 'Total Active'}
                </span>
                <span className="text-lg font-black text-white tabular-nums">{techOrders.length}</span>
              </div>
              <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10.5px] text-purple-100/85 font-bold block">
                  {isAr ? 'قيد العمل' : 'In Progress'}
                </span>
                <span className="text-lg font-black text-amber-300 tabular-nums">
                  {techOrders.filter((o) => o.status === 'in-progress').length}
                </span>
              </div>
              <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10.5px] text-purple-100/85 font-bold block">
                  {isAr ? 'أولوية قصوى' : 'High Priority'}
                </span>
                <span className="text-lg font-black text-rose-300 tabular-nums">
                  {techOrders.filter((o) => o.priority === 'high').length}
                </span>
              </div>
            </div>
          </div>

          {/* Live Mobile GPS Sharing Beacon for field technicians */}
          <MobileGpsBeacon
            crewId={user.id || 'tech-active'}
            crewName={user.name || (isAr ? 'فني ميداني' : 'Field Technician')}
            role="technician"
            compact
          />

          {/* Segmented Filters Bar */}
          <div className="bg-white dark:bg-slate-900 p-2.5 sm:p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/70 dark:border-slate-800 overflow-x-auto">
              {(
                [
                  { id: 'all', ar: 'الكل', en: 'All' },
                  { id: 'in-progress', ar: 'قيد العمل', en: 'In Progress' },
                  { id: 'pending', ar: 'بانتظار البدء', en: 'Pending' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInProgressStatusFilter(tab.id)}
                  className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                    inProgressStatusFilter === tab.id
                      ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isAr ? tab.ar : tab.en}
                </button>
              ))}
            </div>

            <select
              value={inProgressPriorityFilter}
              onChange={(e) => setInProgressPriorityFilter(e.target.value as any)}
              className="px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-black text-slate-700 dark:text-slate-200 outline-none cursor-pointer w-full sm:w-auto"
            >
              <option value="all">{isAr ? 'كل الأولويات' : 'All Priorities'}</option>
              <option value="high">{isAr ? 'أولوية قصوى' : 'High Priority'}</option>
              <option value="medium">{isAr ? 'أولوية متوسطة' : 'Medium Priority'}</option>
              <option value="low">{isAr ? 'أولوية عادية' : 'Low Priority'}</option>
            </select>
          </div>

          {filteredActiveOrders.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 p-10 rounded-3xl text-center border border-dashed border-slate-200 dark:border-slate-800 space-y-3">
              <CheckCircle2 size={38} className="text-emerald-500 mx-auto" />
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-200">
                {isAr ? 'لا توجد مهام نشطة مطابقة لهذا التصنيف!' : 'No active tasks match the selected filter!'}
              </h3>
              <p className="text-xs text-slate-400">
                {isAr ? 'يمكنك فتح التشخيص الذكي لإنشاء أمر صيانة جديد أو مراجعة سجل الصيانات.' : 'Run Smart Diagnostic to create a task or view completed logs.'}
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setInProgressStatusFilter('all');
                    setInProgressPriorityFilter('all');
                  }}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-black rounded-xl cursor-pointer"
                >
                  {isAr ? 'إظهار الكل' : 'Reset Filters'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToSection('tech-diagnostic')}
                  className="px-4 py-2 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white text-xs font-black rounded-xl cursor-pointer"
                >
                  {isAr ? 'فتح التشخيص الذكي' : 'Open Smart Diagnostic'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              {filteredActiveOrders.map((order) => renderActiveTaskCard(order))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 3: OVERDUE & URGENT TASKS (tech-overdue)                         */}
      {/* ===================================================================== */}
      {currentSection === 'tech-overdue' && (() => {
        const totalAlertCount = myOverdueOrders.length + urgentNotOverdueOrders.length;
        const maxDaysLate = myOverdueOrders.reduce((max, o) => Math.max(max, getDaysOverdue(o.date)), 0);
        const showOverdueSection = (overdueFilter === 'all' || overdueFilter === 'overdue') && myOverdueOrders.length > 0;
        const showUrgentSection = (overdueFilter === 'all' || overdueFilter === 'urgent') && urgentNotOverdueOrders.length > 0;

        const renderOverdueOrUrgentCard = (order: MaintenanceOrder, kind: 'overdue' | 'urgent') => {
          const vehicle = vehicles.find((v) => v.id === order.vehicleId);
          const daysLate = kind === 'overdue' ? getDaysOverdue(order.date) : 0;
          const summaryTitle = formatTaskSummaryTitle(order.description);
          const cleanDetails = cleanDiagnosticMarkdown(order.description);
          const hasExtraDetails = cleanDetails.length > summaryTitle.length + 12;
          const isDetailsExpanded = !!expandedTasks[order.id];
          const isRunning = runningOrderId === order.id;
          const progressVal = order.progress || 0;

          return (
            <div
              key={order.id}
              className={`p-4 sm:p-5 bg-white dark:bg-slate-900 rounded-3xl border shadow-soft space-y-3.5 flex flex-col justify-between transition-all ${
                isRunning
                  ? 'border-purple-400/70 dark:border-purple-700/60 ring-2 ring-purple-500/10'
                  : kind === 'overdue'
                    ? 'border-rose-200/80 dark:border-rose-900/50 hover:border-rose-300 dark:hover:border-rose-800'
                    : 'border-amber-200/80 dark:border-amber-900/50 hover:border-amber-300 dark:hover:border-amber-800'
              }`}
            >
              <div className="space-y-3">
                {/* Top Metadata Row */}
                <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-bold">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-black bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg text-slate-700 dark:text-slate-200 tabular-nums">
                      {order.orderNumber}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 font-black">
                      {getCategoryLabel(order.category)}
                    </span>
                  </div>

                  {kind === 'overdue' ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-black bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20">
                      <AlertTriangle size={12} />
                      <span>{isAr ? `متأخرة منذ ${daysLate} يوم` : `${daysLate}d overdue`}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-black bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                      <Flame size={12} />
                      <span>{isAr ? 'أولوية قصوى · اليوم' : 'High Priority · Today'}</span>
                    </span>
                  )}
                </div>

                {/* Clean 2-Line Task Title + Optional Expandable Technical Report */}
                <div className="space-y-1.5">
                  <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug line-clamp-2">
                    {summaryTitle}
                  </h4>
                  {hasExtraDetails && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setExpandedTasks((prev) => ({ ...prev, [order.id]: !prev[order.id] }))}
                        className="inline-flex items-center gap-1 text-[11px] font-black text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
                      >
                        <span>
                          {isDetailsExpanded
                            ? isAr
                              ? 'إخفاء التقرير الفني'
                              : 'Hide Technical Report'
                            : isAr
                              ? 'عرض التفاصيل الفنية'
                              : 'View Technical Details'}
                        </span>
                        {isDetailsExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                      {isDetailsExpanded && (
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 font-medium bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 whitespace-pre-line leading-relaxed max-h-40 overflow-y-auto">
                          {cleanDetails}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Responsive Vehicle Box */}
                {vehicle && (
                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <VehicleThumbnail vehicle={vehicle} size="md" />
                      <div className="min-w-0 flex-1 space-y-1">
                        <span className="text-xs font-black text-slate-900 dark:text-slate-100 block truncate">
                          {vehicle.name}
                        </span>
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="inline-flex items-stretch border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 text-[10px] overflow-hidden leading-none h-5">
                            <span className="px-2 flex items-center justify-center font-black text-slate-800 dark:text-slate-100 font-mono">
                              {vehicle.plateNumber}
                            </span>
                            <span className="px-1.5 flex items-center justify-center bg-emerald-600 text-[7px] text-white font-black">
                              KSA
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">
                            {vehicle.type || (isAr ? 'آلية نقل' : 'Fleet Asset')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Schedule, Duration & Mini Progress */}
                <div className="space-y-2 bg-slate-50/70 dark:bg-slate-950/60 p-3 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 tabular-nums">
                      <Calendar size={12} className={kind === 'overdue' ? 'text-rose-500' : 'text-amber-500'} />
                      <span>{isAr ? `الموعد: ${order.date}` : `Scheduled: ${order.date}`}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                      <Clock size={12} className="text-purple-600 dark:text-purple-400" />
                      <span>{getEstimatedDuration(order)}</span>
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10.5px] font-black">
                      <span className="text-slate-500 dark:text-slate-400">{isAr ? 'نسبة الإنجاز الحالية' : 'Current Progress'}</span>
                      <span className={`tabular-nums font-mono ${kind === 'overdue' ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}`}>
                        {progressVal}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          kind === 'overdue'
                            ? 'bg-gradient-to-r from-rose-500 to-orange-500'
                            : 'bg-gradient-to-r from-amber-500 to-purple-600'
                        }`}
                        style={{ width: `${progressVal}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Footer */}
              <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    if (!isRunning) handleStartTimer(order.id, order.actualWorkTime || 0);
                    onNavigateToSection('tech-in-progress');
                    triggerToast(
                      isAr
                        ? `تم فتح المهمة العاجلة ${order.orderNumber} في لوحة التنفيذ`
                        : `Opened urgent task ${order.orderNumber}`
                    );
                  }}
                  className={`flex-1 py-2 px-3.5 text-white font-black text-[11px] rounded-xl cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shadow-xs transition-all ${
                    kind === 'overdue'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110'
                  }`}
                >
                  <Play size={12} fill="currentColor" />
                  <span>
                    {isRunning
                      ? isAr
                        ? 'متابعة التنفيذ الآن'
                        : 'Resume Execution'
                      : isAr
                        ? 'بدء العمل الفوري'
                        : 'Start Work Now'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedActiveOrderId(order.id);
                    onNavigateToSection('tech-catalogs');
                  }}
                  className="py-2 px-3 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/40 text-purple-700 dark:text-purple-300 border border-purple-200/70 dark:border-purple-900/50 font-black text-[11px] rounded-xl cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <BookOpen size={12} />
                  <span>{isAr ? 'دليل الكتالوج' : 'SOP Catalog'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openOrderPartsModal(order)}
                  className="py-2 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-black text-[11px] rounded-xl cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Package size={12} />
                  <span>{isAr ? 'طلب قطعة' : 'Part'}</span>
                </button>
              </div>
            </div>
          );
        };

        return (
          <div className="space-y-5">
            {/* Brand Purple Gradient Header */}
            <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 p-4 sm:p-5 rounded-3xl text-white shadow-lg relative overflow-hidden space-y-4">
              <div className="absolute top-0 right-0 w-28 h-28 bg-white/5 rounded-full translate-x-10 -translate-y-10 pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-20 h-20 bg-black/15 rounded-full -translate-x-6 translate-y-6 pointer-events-none" />

              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-400/30 via-fuchsia-500/20 to-indigo-500/30 border border-white/25 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <AlertTriangle size={20} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-black text-white leading-snug">
                        {isAr ? 'المهام المتأخرة والعاجلة' : 'Overdue & Urgent Maintenance Tasks'}
                      </h2>
                      <ContextualHelp
                        id="tech-overdue-help"
                        titleAr="دليل المهام المتأخرة والعاجلة"
                        titleEn="Overdue & Urgent Tasks Guide"
                        explanationAr="مركز استجابة سريعة يجمع أوامر الصيانة التي تجاوزت تاريخ الاستحقاق أو المصنفة بأولوية قصوى لتشغيل العمل عليها فوراً."
                        explanationEn="Rapid-response board grouping past-due orders and today's high-priority tickets so technicians can prioritize critical fleet repairs."
                        benefitsAr={[
                          'تمييز المهام المتأخرة بعدد أيام التأخير والمهام العاجلة لليوم.',
                          'بدء المؤقت والانتقال مباشرة للعمل الميداني أو استشارة الكتالوج وطلب القطع.',
                        ]}
                        benefitsEn={[
                          'Separates past-due work orders with delay counters from today’s high-priority jobs.',
                          'Launch timers, inspect SOP catalog guides, or request spare parts in one tap.',
                        ]}
                        language={language}
                      />
                    </div>
                    <p className="text-xs text-purple-100/90 font-medium leading-relaxed">
                      {isAr
                        ? 'الأعمال التي تجاوزت موعد التنفيذ المحدد أو المصنفة بأولوية قصوى لسرعة إعادة المركبة للخدمة.'
                        : 'Tickets past scheduled date or marked high priority requiring rapid turnaround.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateToSection('tech-in-progress')}
                  className="relative z-10 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl text-xs font-black cursor-pointer transition-all whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  <Wrench size={14} />
                  <span>{isAr ? 'المهام قيد الإنجاز' : 'Active Tasks'}</span>
                </button>
              </div>

              <div className="relative z-10 pt-3 border-t border-white/15 grid grid-cols-3 gap-2.5 text-center">
                <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                  <span className="text-[10.5px] text-purple-100/85 font-bold block">
                    {isAr ? 'متأخرة عن الموعد' : 'Past-Due'}
                  </span>
                  <span className="text-lg font-black text-rose-300 tabular-nums">{myOverdueOrders.length}</span>
                </div>
                <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                  <span className="text-[10.5px] text-purple-100/85 font-bold block">
                    {isAr ? 'عاجلة اليوم' : 'Urgent Today'}
                  </span>
                  <span className="text-lg font-black text-amber-300 tabular-nums">{urgentNotOverdueOrders.length}</span>
                </div>
                <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                  <span className="text-[10.5px] text-purple-100/85 font-bold block">
                    {isAr ? 'أقصى تأخير' : 'Max Delay'}
                  </span>
                  <span className="text-lg font-black text-white tabular-nums">
                    {maxDaysLate > 0 ? (isAr ? `${maxDaysLate} يوم` : `${maxDaysLate}d`) : isAr ? '0 يوم' : '0d'}
                  </span>
                </div>
              </div>
            </div>

            {/* Segmented Filter Tabs */}
            {totalAlertCount > 0 && (
              <div className="bg-white dark:bg-slate-900 p-2.5 sm:p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-soft flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/70 dark:border-slate-800 w-full sm:w-auto overflow-x-auto">
                  {(
                    [
                      { id: 'all', ar: `الكل (${totalAlertCount})`, en: `All (${totalAlertCount})` },
                      { id: 'overdue', ar: `متأخرة (${myOverdueOrders.length})`, en: `Overdue (${myOverdueOrders.length})` },
                      { id: 'urgent', ar: `عاجلة اليوم (${urgentNotOverdueOrders.length})`, en: `Urgent (${urgentNotOverdueOrders.length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOverdueFilter(tab.id)}
                      className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                        overdueFilter === tab.id
                          ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {isAr ? tab.ar : tab.en}
                    </button>
                  ))}
                </div>

                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 px-1">
                  {isAr ? 'مرتبة حسب الأولوية وتاريخ الاستحقاق' : 'Ordered by urgency & due date'}
                </span>
              </div>
            )}

            {totalAlertCount === 0 ? (
              <div className="bg-white dark:bg-slate-900 p-10 rounded-3xl text-center border border-dashed border-emerald-200 dark:border-emerald-900/40 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={26} />
                </div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  {isAr ? 'عمل ممتاز! لا توجد أي مهام متأخرة أو حرجة حالياً' : 'Excellent! Zero overdue or urgent tasks right now'}
                </h3>
                <p className="text-xs text-slate-400">
                  {isAr ? 'جميع أوامر الصيانة المسندة لك تسير ضمن الجدول الزمني المعتمد.' : 'All assigned work orders are running on schedule.'}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateToSection('tech-in-progress')}
                  className="px-4 py-2 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white text-xs font-black rounded-xl cursor-pointer"
                >
                  {isAr ? 'الانتقال للمهام قيد الإنجاز' : 'Go to Active Tasks'}
                </button>
              </div>
            ) : !showOverdueSection && !showUrgentSection ? (
              <div className="bg-white dark:bg-slate-900 p-10 rounded-3xl text-center border border-dashed border-slate-200 dark:border-slate-800 space-y-3">
                <CheckCircle2 size={28} className="text-emerald-500 mx-auto" />
                <h3 className="text-xs font-black text-slate-800 dark:text-slate-200">
                  {isAr ? 'لا توجد مهام ضمن هذا التصنيف' : 'No tasks in this category'}
                </h3>
                <button
                  type="button"
                  onClick={() => setOverdueFilter('all')}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-black rounded-xl cursor-pointer"
                >
                  {isAr ? 'عرض جميع التنبيهات' : 'Show All Alerts'}
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {showOverdueSection && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-black text-rose-600 dark:text-rose-400 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                      <span>{isAr ? `مهام متأخرة عن الموعد (${myOverdueOrders.length})` : `Past-Due Tasks (${myOverdueOrders.length})`}</span>
                    </h3>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                      {myOverdueOrders.map((order) => renderOverdueOrUrgentCard(order, 'overdue'))}
                    </div>
                  </div>
                )}

                {showUrgentSection && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-black text-amber-600 dark:text-amber-400 flex items-center gap-2">
                      <Flame size={14} />
                      <span>{isAr ? `مهام بأولوية قصوى (${urgentNotOverdueOrders.length})` : `High-Priority Urgent Tasks (${urgentNotOverdueOrders.length})`}</span>
                    </h3>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                      {urgentNotOverdueOrders.map((order) => renderOverdueOrUrgentCard(order, 'urgent'))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* ===================================================================== */}
      {/* VIEW 4: COMPLETED TASKS & MAINTENANCE ARCHIVE (tech-completed)        */}
      {/* ===================================================================== */}
      {currentSection === 'tech-completed' && (
        <div className="space-y-5">
          {/* Brand Purple Gradient Header */}
          <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 p-4 sm:p-5 rounded-3xl text-white shadow-lg relative overflow-hidden space-y-4">
            <div className="absolute top-0 right-0 w-28 h-28 bg-white/5 rounded-full translate-x-10 -translate-y-10 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-20 h-20 bg-black/15 rounded-full -translate-x-6 translate-y-6 pointer-events-none" />

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-400/30 via-fuchsia-500/20 to-indigo-500/30 border border-white/25 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <History size={20} />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base sm:text-lg font-black text-white leading-snug">
                      {isAr ? 'المهام المنجزة وسجل الصيانة' : 'Completed Tasks & Maintenance Archive'}
                    </h2>
                    <ContextualHelp
                      id="tech-completed-help"
                      titleAr="دليل سجل الصيانة والأرشيف الكامل"
                      titleEn="Maintenance Archive Guide"
                      explanationAr="أرشيف شامل يوثق جميع أعمال الصيانة المكتملة مع ساعات العمل، القطع المصروفة، الصور الميدانية قبل وبعد، والتوقيع الرقمي."
                      explanationEn="A complete archive documenting every finished maintenance job with logged hours, issued parts, before/after photos, and sign-offs."
                      benefitsAr={[
                        'تصفية السجل حسب النص أو التصنيف أو نطاق التاريخ (من - إلى).',
                        'تصدير السجل المصفّى بصيغة CSV أو إعادة فتح أي صيانة عند الحاجة.',
                      ]}
                      benefitsEn={[
                        'Filter logs by keyword, maintenance category, or custom date range.',
                        'Export filtered archive logs as CSV or reopen a task if follow-up is required.',
                      ]}
                      language={language}
                    />
                  </div>
                  <p className="text-xs text-purple-100/90 font-medium leading-relaxed">
                    {isAr
                      ? 'الأرشيف الكامل لكافة الصيانات التي أنجزتها مع أوقات العمل والقطع المصروفة والتوثيق.'
                      : 'Complete searchable archive of your finished maintenance jobs, logged hours, parts, and sign-offs.'}
                  </p>
                </div>
              </div>

              <div className="relative z-10 flex items-center gap-2 flex-wrap shrink-0 self-start sm:self-center">
                {filteredCompletedOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const headers = [
                        isAr ? 'رقم الأمر' : 'Order #',
                        isAr ? 'التاريخ' : 'Date',
                        isAr ? 'المركبة' : 'Vehicle',
                        isAr ? 'اللوحة' : 'Plate',
                        isAr ? 'التصنيف' : 'Category',
                        isAr ? 'الوصف' : 'Description',
                        isAr ? 'الوقت المسجل' : 'Work Time',
                        isAr ? 'القطع المصروفة' : 'Parts Used',
                      ];
                      const escapeCsv = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
                      const rows = filteredCompletedOrders.map((o) => {
                        const veh = vehicles.find((v) => v.id === o.vehicleId);
                        return [
                          o.orderNumber,
                          o.lastUpdate || o.date,
                          veh ? veh.name : `#${o.vehicleId}`,
                          veh?.plateNumber || '',
                          getCategoryLabel(o.category),
                          formatTaskSummaryTitle(o.description),
                          o.actualWorkTime ? formatTime(o.actualWorkTime) : '00:00',
                          (o.partsUsed || []).join(' | '),
                        ]
                          .map(escapeCsv)
                          .join(',');
                      });
                      const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
                      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = `maintenance-archive-${DEMO_TODAY}.csv`;
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                      URL.revokeObjectURL(url);
                      triggerToast(isAr ? 'تم تصدير سجل الصيانة بنجاح!' : 'Maintenance archive exported!');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl text-xs font-black cursor-pointer transition-all whitespace-nowrap"
                  >
                    <Download size={14} />
                    <span>{isAr ? 'تصدير السجل' : 'Export CSV'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigateToSection('tech-in-progress')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white text-purple-950 hover:bg-purple-50 rounded-xl text-xs font-black cursor-pointer transition-all whitespace-nowrap shadow-xs"
                >
                  <Wrench size={13} />
                  <span>{isAr ? 'المهام قيد الإنجاز' : 'Active Tasks'}</span>
                </button>
              </div>
            </div>

            {/* Summary KPI Strip Inside Header */}
            <div className="relative z-10 pt-3 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10.5px] text-purple-100/85 font-bold block">
                  {isAr ? 'إجمالي المنجز' : 'Total Finished'}
                </span>
                <span className="text-lg font-black text-emerald-300 tabular-nums">{myCompletedOrders.length}</span>
              </div>
              <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10.5px] text-purple-100/85 font-bold block">
                  {isAr ? 'مركبات تم صيانتها' : 'Vehicles Serviced'}
                </span>
                <span className="text-lg font-black text-white tabular-nums">
                  {new Set(myCompletedOrders.map((o) => o.vehicleId)).size}
                </span>
              </div>
              <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10.5px] text-purple-100/85 font-bold block">
                  {isAr ? 'الوقت المسجل' : 'Total Work Time'}
                </span>
                <span className="text-base sm:text-lg font-black tabular-nums font-mono text-amber-300">
                  {totalCompletedSeconds > 0 ? formatTime(totalCompletedSeconds) : '00:00'}
                </span>
              </div>
              <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10.5px] text-purple-100/85 font-bold block">
                  {isAr ? 'موثقة بالتوقيع' : 'Signed Logs'}
                </span>
                <span className="text-lg font-black tabular-nums text-purple-200">
                  {myCompletedOrders.filter((o) => !!o.signature).length}
                </span>
              </div>
            </div>
          </div>

          {/* Search, Category & Date Range Toolbar */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-3">
            <div className="flex flex-col lg:flex-row gap-3">
              <div className="relative flex-1">
                <Search size={15} className={`absolute ${isAr ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-slate-400`} />
                <input
                  type="text"
                  value={completedSearchQuery}
                  onChange={(e) => setCompletedSearchQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث برقم الأمر، اسم المركبة، رقم اللوحة، أو وصف العطل...' : 'Search by order #, vehicle, plate, or description...'}
                  className={`w-full py-2.5 ${isAr ? 'pr-10 pl-3' : 'pl-10 pr-3'} bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-purple-500 transition-colors`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/70 dark:border-slate-800">
                {[
                  { id: 'all', ar: 'الكل', en: 'All' },
                  { id: 'mechanical', ar: 'ميكانيك', en: 'Mechanical' },
                  { id: 'electrical', ar: 'كهرباء', en: 'Electrical' },
                  { id: 'cooling', ar: 'تبريد', en: 'Cooling' },
                  { id: 'hydraulic', ar: 'هيدروليك', en: 'Hydraulic' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCompletedCategoryFilter(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                      completedCategoryFilter === cat.id
                        ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {isAr ? cat.ar : cat.en}
                  </button>
                ))}
              </div>
            </div>

            {/* Date Range Filter & Results Count */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 flex-1">
                <Calendar size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <label className="text-[11px] font-black text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {isAr ? 'من تاريخ' : 'From'}
                </label>
                <input
                  type="date"
                  value={completedDateFrom}
                  max={completedDateTo || undefined}
                  onChange={(e) => setCompletedDateFrom(e.target.value)}
                  className="w-full bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 outline-none tabular-nums"
                />
              </div>

              <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 flex-1">
                <Calendar size={14} className="text-purple-600 dark:text-purple-400 shrink-0" />
                <label className="text-[11px] font-black text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {isAr ? 'إلى تاريخ' : 'To'}
                </label>
                <input
                  type="date"
                  value={completedDateTo}
                  min={completedDateFrom || undefined}
                  onChange={(e) => setCompletedDateTo(e.target.value)}
                  className="w-full bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 outline-none tabular-nums"
                />
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2 sm:col-span-2 lg:col-span-1 shrink-0">
                <span className="px-3 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200 text-[11px] font-black tabular-nums border border-purple-200/60 dark:border-purple-900/40 whitespace-nowrap">
                  {hasCompletedFilters
                    ? isAr
                      ? `${filteredCompletedOrders.length} من ${myCompletedOrders.length} صيانة`
                      : `${filteredCompletedOrders.length} of ${myCompletedOrders.length} Logs`
                    : isAr
                      ? `${myCompletedOrders.length} صيانة في الأرشيف`
                      : `${myCompletedOrders.length} Archived Logs`}
                </span>

                {(completedDateFrom || completedDateTo || hasCompletedFilters) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCompletedSearchQuery('');
                      setCompletedCategoryFilter('all');
                      setCompletedDateFrom('');
                      setCompletedDateTo('');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 text-[11px] font-black transition-all cursor-pointer shrink-0"
                  >
                    <X size={13} />
                    <span>{isAr ? 'مسح الكل' : 'Reset'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {filteredCompletedOrders.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 p-10 rounded-3xl text-center border border-dashed border-slate-200 dark:border-slate-800 space-y-3">
              <Info size={28} className="text-slate-400 mx-auto" />
              <h3 className="text-xs font-black text-slate-800 dark:text-slate-200">
                {isAr ? 'لا توجد سجلات مطابقة لبحثك' : 'No completed logs match your query'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isAr
                  ? 'جرب تغيير كلمات البحث أو تصنيف الصيانة أو نطاق التاريخ.'
                  : 'Try adjusting your search, category filter, or date range.'}
              </p>
              {hasCompletedFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setCompletedSearchQuery('');
                    setCompletedCategoryFilter('all');
                    setCompletedDateFrom('');
                    setCompletedDateTo('');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-black hover:bg-slate-200 dark:hover:bg-slate-700 transition-all cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>{isAr ? 'إعادة ضبط الفلاتر' : 'Reset Filters'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {filteredCompletedOrders.map((order) => {
                const vehicle = vehicles.find((v) => v.id === order.vehicleId);
                const isExpanded = !!expandedTasks[order.id];
                const elapsed = order.actualWorkTime || 0;
                const summaryTitle = formatTaskSummaryTitle(order.description);
                const cleanDetails = cleanDiagnosticMarkdown(order.description);
                const hasExtraDetails = cleanDetails.length > summaryTitle.length + 12;
                const photosCount = (order.photoBeforeUrl ? 1 : 0) + (order.photoAfterUrl ? 1 : 0) + (order.photoUrl ? 1 : 0);

                return (
                  <div
                    key={order.id}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('button, a, input')) return;
                      setExpandedTasks((prev) => ({ ...prev, [order.id]: !prev[order.id] }));
                    }}
                    className={`p-4 sm:p-5 rounded-3xl border transition-all cursor-pointer select-none space-y-3 ${
                      isExpanded
                        ? 'bg-white dark:bg-slate-900 border-purple-400/70 dark:border-purple-700/60 shadow-md'
                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-purple-300 dark:hover:border-purple-800 shadow-soft'
                    }`}
                  >
                    {/* Card Top Metadata */}
                    <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-bold">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-black bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg text-slate-700 dark:text-slate-200 tabular-nums">
                          {order.orderNumber}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 font-black">
                          {getCategoryLabel(order.category)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-black">
                          <CheckCircle2 size={13} />
                          <span>{isAr ? 'مكتملة' : 'Completed'}</span>
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="text-slate-400 font-mono tabular-nums">{order.lastUpdate || order.date}</span>
                      </div>
                    </div>

                    {/* Clean 2-Line Task Title */}
                    <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
                      {summaryTitle}
                    </h4>

                    {/* Vehicle & Documentation Indicators */}
                    <div className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <VehicleThumbnail vehicle={vehicle} size="md" />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <span className="block text-xs font-black text-slate-900 dark:text-slate-100 truncate">
                            {vehicle ? vehicle.name : `#${order.vehicleId}`}
                          </span>
                          {vehicle?.plateNumber && (
                            <span className="inline-block text-[10.5px] font-mono font-bold text-slate-500 dark:text-slate-400">
                              {vehicle.plateNumber}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {elapsed > 0 && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-1 rounded-lg font-mono tabular-nums text-[10.5px] font-black">
                            <Clock size={11} />
                            <span>{formatTime(elapsed)}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bottom Meta Strip & Expand Action */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-bold">
                      <div className="flex items-center gap-2.5 flex-wrap text-slate-500 dark:text-slate-400">
                        {order.partsUsed && order.partsUsed.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-purple-700 dark:text-purple-300 font-black">
                            <Package size={12} />
                            <span>{isAr ? `${order.partsUsed.length} قطع` : `${order.partsUsed.length} parts`}</span>
                          </span>
                        )}
                        {photosCount > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Camera size={12} className="text-slate-400" />
                            <span>{isAr ? `${photosCount} صور` : `${photosCount} photos`}</span>
                          </span>
                        )}
                        {order.signature && (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 size={12} />
                            <span>{isAr ? 'موثقة بتوقيع' : 'Signed'}</span>
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedTasks((prev) => ({ ...prev, [order.id]: !prev[order.id] }))}
                        className="inline-flex items-center gap-1 text-[11px] font-black text-purple-700 dark:text-purple-300 hover:underline cursor-pointer shrink-0"
                      >
                        <span>{isExpanded ? (isAr ? 'إخفاء التفاصيل' : 'Hide Details') : (isAr ? 'عرض السجل الكامل' : 'View Full Record')}</span>
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                          className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-3 overflow-hidden"
                        >
                          {hasExtraDetails && (
                            <div className="space-y-1">
                              <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block font-black">
                                {isAr ? 'التفاصيل الفنية المسجلة:' : 'Recorded Technical Report:'}
                              </span>
                              <p className="text-xs text-slate-700 dark:text-slate-300 font-medium bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 whitespace-pre-line leading-relaxed max-h-44 overflow-y-auto">
                                {cleanDetails}
                              </p>
                            </div>
                          )}

                          {order.partsUsed && order.partsUsed.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-[10.5px] text-slate-500 dark:text-slate-400 font-black block">
                                {isAr ? 'قطع الغيار المستخدمة:' : 'Parts Used:'}
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {order.partsUsed.map((p, idx) => (
                                  <span
                                    key={idx}
                                    className="text-[10.5px] font-black bg-purple-50 dark:bg-purple-950/35 text-purple-800 dark:text-purple-200 px-2.5 py-1 rounded-lg border border-purple-200/70 dark:border-purple-900/50"
                                  >
                                    {p}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {order.techNotes && (
                            <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200/70 dark:border-slate-800 text-xs">
                              <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block font-black mb-1">
                                {isAr ? 'ملاحظات الفني:' : 'Technician Notes:'}
                              </span>
                              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">"{order.techNotes}"</p>
                            </div>
                          )}

                          {order.milestones && order.milestones.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {order.milestones.map((milestone, mIdx) => (
                                <div
                                  key={mIdx}
                                  className="flex items-center gap-2 p-2 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200/70 dark:border-slate-800 text-[10.5px]"
                                >
                                  <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                                    <Check size={9} strokeWidth={3} />
                                  </div>
                                  <span className="text-slate-700 dark:text-slate-300 font-bold truncate">{milestone.title}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Before & After Photos */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                            <CameraCapture
                              photoUrl={order.photoBeforeUrl || ''}
                              onPhotoCaptured={(base64) => handleUpdateOrderPhotos(order.id, base64, undefined)}
                              onPhotoCleared={() => handleUpdateOrderPhotos(order.id, '', undefined)}
                              title={isAr ? 'صورة المركبة قبل الصيانة' : 'Before Maintenance'}
                              description={isAr ? 'توثيق حالة العطل قبل البدء' : 'Condition before repair'}
                              language={language}
                            />
                            <CameraCapture
                              photoUrl={order.photoAfterUrl || ''}
                              onPhotoCaptured={(base64) => handleUpdateOrderPhotos(order.id, undefined, base64)}
                              onPhotoCleared={() => handleUpdateOrderPhotos(order.id, undefined, '')}
                              title={isAr ? 'صورة المركبة بعد الصيانة' : 'After Maintenance'}
                              description={isAr ? 'توثيق حالة الآلية بعد الإنجاز' : 'Condition after repair'}
                              language={language}
                            />
                          </div>

                          {order.signature && (
                            <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200/70 dark:border-slate-800 flex flex-col items-center gap-1.5">
                              <span className="text-[10.5px] text-slate-500 dark:text-slate-400 font-black self-start">
                                {isAr ? 'التوقيع الرقمي للفني:' : 'Technician Signature:'}
                              </span>
                              <img src={order.signature} alt="Technician Signature" className="max-h-14 object-contain" referrerPolicy="no-referrer" />
                            </div>
                          )}

                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => handleReopenOrder(order.id)}
                              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-black text-[11px] rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                            >
                              <RotateCcw size={13} className="text-purple-600 dark:text-purple-400" />
                              <span>{isAr ? 'إعادة فتح الصيانة' : 'Reopen Task'}</span>
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 5: SMART DIAGNOSTIC (tech-diagnostic)                            */}
      {/* ===================================================================== */}
      {currentSection === 'tech-diagnostic' && (
        <div className="space-y-6">
          <SmartDiagnostic
            vehicles={vehicles}
            technicians={technicians}
            inventory={inventory}
            workshops={workshopsList}
            onAddOrder={handleSmartDiagnosticOrder}
            onCancel={() => onNavigateToSection('tech-in-progress')}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 5B: SMART MAINTENANCE CATALOGS (tech-catalogs)                   */}
      {/* ===================================================================== */}
      {currentSection === 'tech-catalogs' && (
        <div className="space-y-6">
          {/* Brand Purple Gradient Header with Quick Guide */}
          <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 p-4 sm:p-5 rounded-3xl text-white shadow-lg relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="absolute top-0 right-0 w-28 h-28 bg-white/5 rounded-full translate-x-10 -translate-y-10 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-20 h-20 bg-black/15 rounded-full -translate-x-6 translate-y-6 pointer-events-none" />

            <div className="relative z-10 flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-400/30 via-fuchsia-500/20 to-indigo-500/30 border border-white/25 text-white flex items-center justify-center shrink-0 shadow-sm">
                <BookOpen size={20} />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black text-white leading-snug">
                    {isAr ? 'مستشار كتالوجات الصيانة الذكي' : 'Smart Maintenance Catalogs Advisor'}
                  </h2>
                  <ContextualHelp
                    id="tech-ai-catalogs"
                    titleAr="دليل مستشار كتالوجات الصيانة الذكي"
                    titleEn="Smart Maintenance Catalogs Guide"
                    explanationAr="مرجع فوري مدعوم بكتالوجات الشركة القياسية يتيح لك استعراض خطوات الفحص والفك والتركيب وأدوات السلامة لأي عطل نشط أو قطعة غيار."
                    explanationEn="Instant corporate maintenance advisor generating verified diagnostic, disassembly, and installation steps for active tasks or custom queries."
                    benefitsAr={[
                      'استرجاع خطوات الفحص والتركيب المعتمدة لمركبات الأسطول.',
                      'تتبع تقدمك داخل أدلة العمل القياسية السريعة وحفظ الأدلة.',
                    ]}
                    benefitsEn={[
                      'Retrieve approved inspection & replacement procedures.',
                      'Track step-by-step progress across quick standard operating guides.',
                    ]}
                    tipsAr={[
                      'اختر "عطل نشط بالمركبة" لربط الدليل مباشرة بأمر العمل الحالي، أو استخدم "بحث حر مخصص" لأي قطعة.',
                    ]}
                    tipsEn={[
                      'Choose Active Task Fault for current orders, or Custom Search for any component.',
                    ]}
                    language={language}
                  />
                </div>
                <p className="text-xs text-purple-100/90 font-medium leading-relaxed">
                  {isAr
                    ? 'اختر أحد الأعطال النشطة أو ابحث عن أي قطعة لتوليد خطوات الفحص والفك والتركيب المعتمدة وأدلة العمل السريعة.'
                    : 'Select an active fault or search any part to generate approved inspection, replacement, and quick SOP manuals.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateToSection('dashboard')}
              className="relative z-10 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl text-xs font-black cursor-pointer transition-all whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <span>{isAr ? 'رجوع للملخص اليومي' : 'Back to Overview'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* AI Catalog Advisor */}
            <div id="tech-ai-catalog-card" className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cpu size={16} className="text-brand-blue-500" />
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    {isAr ? 'مستشار كتالوجات الصيانة الذكي' : 'AI Catalog & Manual Advisor'}
                  </h3>
                </div>
                <span className="text-[10px] bg-brand-blue-50 dark:bg-brand-blue-950 px-2 py-0.5 rounded-md text-brand-blue-600 dark:text-brand-blue-400 font-black">
                  {isAr ? 'كتالوجات الشركة' : 'Corporate Catalogs'}
                </span>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {isAr
                  ? 'اختر أحد الأعطال النشطة أو ابحث عن أي قطعة لتوليد خطوات الفحص والفك والتركيب المعتمدة.'
                  : 'Select an active fault or enter a custom query to retrieve step-by-step inspection & replacement manuals.'}
              </p>

              <div className="space-y-3 p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-2 gap-1 bg-slate-200/70 dark:bg-slate-900 p-1 rounded-xl text-[11px] font-black">
                  <button
                    type="button"
                    onClick={() => setAiCatalogSource('active_tasks')}
                    className={`py-2 rounded-lg text-center cursor-pointer transition-all ${
                      aiCatalogSource === 'active_tasks' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    {isAr ? 'عطل نشط بالمركبة' : 'Active Task Fault'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiCatalogSource('custom_query')}
                    className={`py-2 rounded-lg text-center cursor-pointer transition-all ${
                      aiCatalogSource === 'custom_query' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    {isAr ? 'بحث حر مخصص' : 'Custom Search'}
                  </button>
                </div>

                {aiCatalogSource === 'active_tasks' ? (
                  <div className="space-y-1.5">
                    <label className="text-[10.5px] font-bold text-slate-500 block">{isAr ? 'اختر العطل المعين لك:' : 'Select assigned fault:'}</label>
                    {techOrders.length === 0 ? (
                      <p className="text-xs text-amber-600 font-bold py-2 text-center">
                        {isAr ? 'لا توجد أعطال نشطة حالياً' : 'No active tasks assigned'}
                      </p>
                    ) : (
                      <select
                        value={selectedActiveOrderId}
                        onChange={(e) => setSelectedActiveOrderId(e.target.value)}
                        className="w-full text-xs p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-800 dark:text-slate-200"
                      >
                        {techOrders.map((o) => {
                          const v = vehicles.find((veh) => veh.id === o.vehicleId);
                          return (
                            <option key={o.id} value={o.id}>
                              {v ? `${v.name} (${v.plateNumber}) - ${o.description}` : o.description}
                            </option>
                          );
                        })}
                      </select>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="text-[10.5px] font-bold text-slate-500 block">
                      {isAr ? 'اسم القطعة أو العطل:' : 'Issue or component name:'}
                    </label>
                    <input
                      type="text"
                      value={aiCatalogCustomQuery}
                      onChange={(e) => setAiCatalogCustomQuery(e.target.value)}
                      placeholder={isAr ? 'مثال: تبديل تيل فرامل أكتروس...' : 'e.g. Mercedes Actros brake pads...'}
                      className="w-full text-xs p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-800 dark:text-slate-200"
                    />
                  </div>
                )}

                <button
                  type="button"
                  disabled={aiCatalogLoading}
                  onClick={handleConsultAiCatalog}
                  className="w-full py-2.5 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 disabled:opacity-60 text-white font-black text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  {aiCatalogLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>{isAr ? 'جاري استدعاء المعايير...' : 'Fetching guide...'}</span>
                    </>
                  ) : (
                    <>
                      <Cpu size={14} />
                      <span>{isAr ? 'استشارة كتالوج الشركة الفوري' : 'Consult Fleet Catalog'}</span>
                    </>
                  )}
                </button>

                {aiCatalogLoading && aiCatalogLoadingStep && (
                  <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold text-center">{aiCatalogLoadingStep}</p>
                )}

                {aiCatalogResult && !aiCatalogLoading && (
                  <button
                    type="button"
                    onClick={() => setIsAiCatalogModalOpen(true)}
                    className="w-full py-2 bg-white dark:bg-slate-900 hover:bg-slate-100 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-800 cursor-pointer"
                  >
                    <BookOpen size={13} />
                    <span>{isAr ? `فتح الدليل المحفوظ: ${aiCatalogResult.title}` : `Open Saved Guide: ${aiCatalogResult.title}`}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Standard Operations Quick Guides */}
            <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BookOpen size={16} className="text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    {isAr ? 'أدلة العمل القياسية السريعة' : 'Quick Standard Operating Guides'}
                  </h3>
                </div>
                <span className="text-[10px] font-black text-slate-400">{quickGuideOperations.length} {isAr ? 'أدلة' : 'Guides'}</span>
              </div>

              <div className="space-y-2.5">
                {quickGuideOperations.map((op) => {
                  const opProg = quickGuideStepsProgress[op.id] || {};
                  const doneCount = Object.values(opProg).filter(Boolean).length;
                  const total = op.stepsAr.length;
                  let Icon = Wrench;
                  if (op.id === 'op-oil') Icon = Droplets;
                  else if (op.id === 'op-brake') Icon = Shield;
                  else if (op.id === 'op-tire') Icon = Disc;
                  else if (op.id === 'op-filter') Icon = Wind;
                  else if (op.id === 'op-battery') Icon = Battery;

                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => setSelectedQuickGuideOpId(op.id)}
                      className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3 text-start transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                          <Icon size={17} />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-black text-slate-900 dark:text-white truncate">{isAr ? op.titleAr : op.titleEn}</h4>
                          <span className="text-[10px] text-slate-400 font-bold">
                            {isAr ? `${op.durationAr} • ${op.frequencyAr}` : `${op.durationEn} • ${op.frequencyEn}`}
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono font-black px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-indigo-600 dark:text-indigo-400 shrink-0 tabular-nums">
                        {doneCount}/{total}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 6: ELECTROMECHANICAL BAY TOOL CABINET (tech-parts)               */}
      {/* ===================================================================== */}
      {currentSection === 'tech-parts' && (() => {
        const totalTools = toolsAudit.length;
        const inBayCount = toolsAudit.filter((t) => t.checked).length;
        const checkedOutCount = totalTools - inBayCount;
        const documentedPhotosCount = toolsAudit.filter((t) => Boolean(t.image)).length;
        const cabinetPct = totalTools > 0 ? Math.round((inBayCount / totalTools) * 100) : 100;

        const filteredTools = toolsAudit.filter((tool) => {
          if (cabinetFilter === 'in-bay' && !tool.checked) return false;
          if (cabinetFilter === 'checked-out' && tool.checked) return false;
          if (cabinetSearchQuery.trim()) {
            const q = normalizeArabicText(cabinetSearchQuery);
            return (
              normalizeArabicText(tool.name).includes(q) ||
              normalizeArabicText(tool.serialNumber || '').includes(q) ||
              normalizeArabicText(tool.category || '').includes(q)
            );
          }
          return true;
        });

        return (
          <div className="space-y-5">
            {/* Brand Purple Gradient Header */}
            <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 p-4 sm:p-5 rounded-3xl text-white shadow-lg relative overflow-hidden space-y-4">
              <div className="absolute top-0 right-0 w-28 h-28 bg-white/5 rounded-full translate-x-10 -translate-y-10 pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-20 h-20 bg-black/15 rounded-full -translate-x-6 translate-y-6 pointer-events-none" />

              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-400/30 via-fuchsia-500/20 to-indigo-500/30 border border-white/25 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Wrench size={20} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-black text-white leading-snug">
                        {isAr ? 'عهدة الأدوات والمعدات' : 'Tools & Equipment Custody'}
                      </h2>
                      <ContextualHelp
                        id="tech-bay-cabinet-help"
                        titleAr="دليل عهدة الأدوات والمعدات"
                        titleEn="Tools & Equipment Custody Guide"
                        explanationAr="تخصيص متابعة وجرد العدد والأدوات الكهروميكانيكية وأجهزة الفحص المربوطة بممر العمل الخاص بك مع بيانات الصالة والمشرف."
                        explanationEn="Dedicated audit checklist for the electromechanical tools and diagnostic equipment assigned to your workshop bay."
                        benefitsAr={[
                          'تأكيد توفر المعدات داخل الممر أو رصد العهدة الخارجة لحظياً.',
                          'صرف وطلب قطع الغيار أصبح يتم مباشرة من داخل بطاقة عطل المركبة حسب نوع العطل.',
                        ]}
                        benefitsEn={[
                          'Track tools currently inside the bay versus checked out for repairs.',
                          'Spare parts are now requested directly inside each vehicle fault card for exact compatibility.',
                        ]}
                        language={language}
                      />
                    </div>
                    <p className="text-xs text-purple-100/90 font-medium leading-relaxed">
                      {isAr
                        ? `متابعة وجرد الأدوات الثقيلة وأجهزة التشخيص في ${assignedWorkshop.bay}.`
                        : `Verify electromechanical tools and diagnostic equipment in ${assignedWorkshop.bay}.`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateToSection('tech-in-progress')}
                  className="relative z-10 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl text-xs font-black cursor-pointer transition-all whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  <Flame size={14} />
                  <span>{isAr ? 'المهام قيد الإنجاز' : 'Active Fault Tasks'}</span>
                </button>
              </div>

              <div className="relative z-10 pt-3 border-t border-white/15 grid grid-cols-3 gap-2.5 text-center">
                <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                  <span className="text-[10.5px] text-purple-100/85 font-bold block">
                    {isAr ? 'إجمالي العهدة' : 'Total Tools'}
                  </span>
                  <span className="text-lg font-black text-white tabular-nums">{totalTools}</span>
                </div>
                <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                  <span className="text-[10.5px] text-purple-100/85 font-bold block">
                    {isAr ? 'متوفرة بالممر' : 'In Bay'}
                  </span>
                  <span className="text-lg font-black text-emerald-300 tabular-nums">{inBayCount}</span>
                </div>
                <div className="bg-white/10 rounded-2xl p-2.5 border border-white/10">
                  <span className="text-[10.5px] text-purple-100/85 font-bold block">
                    {isAr ? 'عهدة خارجية' : 'Checked Out'}
                  </span>
                  <span className="text-lg font-black text-amber-300 tabular-nums">{checkedOutCount}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
              {/* Electromechanical Cabinet Audit List (2/3) */}
              <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-4">
                {/* Cabinet Readiness Bar */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-slate-700 dark:text-slate-200">
                      {isAr ? 'نسبة جاهزية وجرد خزانة الممر:' : 'Bay Cabinet Verification:'}
                    </span>
                    <span className="text-purple-700 dark:text-purple-300 font-mono tabular-nums">{cabinetPct}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-purple-600 to-emerald-500 transition-all duration-300"
                      style={{ width: `${cabinetPct}%` }}
                    />
                  </div>
                </div>

                {/* Search & Availability Filter */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search size={14} className={`absolute ${isAr ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-slate-400`} />
                    <input
                      type="text"
                      value={cabinetSearchQuery}
                      onChange={(e) => setCabinetSearchQuery(e.target.value)}
                      placeholder={isAr ? 'ابحث عن أداة أو جهاز فحص في الخزانة...' : 'Search bay tool or diagnostic device...'}
                      className={`w-full py-2.5 ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'} bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-purple-500 transition-colors`}
                    />
                  </div>

                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/70 dark:border-slate-800 overflow-x-auto">
                    {(
                      [
                        { id: 'all', ar: `الكل (${totalTools})`, en: `All (${totalTools})` },
                        { id: 'in-bay', ar: `متوفرة (${inBayCount})`, en: `In Bay (${inBayCount})` },
                        { id: 'checked-out', ar: `خارجية (${checkedOutCount})`, en: `Out (${checkedOutCount})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCabinetFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                          cabinetFilter === tab.id
                            ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {isAr ? tab.ar : tab.en}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tools List */}
                {filteredTools.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400 font-bold border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                    {isAr ? 'لا توجد أدوات مطابقة لخيارات البحث الحالية.' : 'No tools match the current filter.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredTools.map((tool) => (
                      <div
                        key={tool.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleToggleTool(tool.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleToggleTool(tool.id);
                          }
                        }}
                        className={`w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl border text-start cursor-pointer transition-all ${
                          tool.checked
                            ? 'bg-white dark:bg-slate-900 border-emerald-200/80 dark:border-emerald-900/40 hover:border-emerald-400'
                            : 'bg-amber-50/40 dark:bg-amber-950/15 border-amber-200/80 dark:border-amber-900/40 hover:border-amber-400'
                        }`}
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                          {/* Management-Uploaded Tool Thumbnail */}
                          {tool.image ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewCustodyTool(tool);
                              }}
                              title={isAr ? 'معاينة صورة القطعة' : 'Preview tool photo'}
                              className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-purple-200 dark:border-purple-800/70 bg-slate-100 dark:bg-slate-800 shrink-0 group shadow-xs cursor-zoom-in"
                            >
                              <img
                                src={tool.image}
                                alt={tool.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                              />
                              <span className="absolute bottom-1 left-1 w-5 h-5 rounded-lg bg-slate-950/75 text-white flex items-center justify-center shadow-xs">
                                <ZoomIn size={11} />
                              </span>
                            </button>
                          ) : (
                            <div
                              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex flex-col items-center justify-center shrink-0 border ${
                                tool.checked
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-900/50'
                                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200/60 dark:border-amber-900/50'
                              }`}
                            >
                              <Wrench size={18} />
                              <span className="text-[8.5px] font-black mt-1 opacity-75">
                                {isAr ? 'بلا صورة' : 'No Photo'}
                              </span>
                            </div>
                          )}

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-snug">
                                {tool.name}
                              </span>
                              {tool.serialNumber && (
                                <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700">
                                  {tool.serialNumber}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 flex-wrap text-[10.5px] font-bold text-slate-500 dark:text-slate-400">
                              {tool.category && (
                                <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/35 text-purple-700 dark:text-purple-300 border border-purple-200/50 dark:border-purple-900/50">
                                  {tool.category}
                                </span>
                              )}
                              {tool.condition && (
                                <span className="text-slate-600 dark:text-slate-300">
                                  {isAr ? `الحالة: ${tool.condition}` : `Cond: ${tool.condition}`}
                                </span>
                              )}
                              {tool.quantity && tool.quantity > 1 && (
                                <span className="font-mono text-purple-700 dark:text-purple-300">
                                  ×{tool.quantity}
                                </span>
                              )}
                              {tool.handoverDate && (
                                <span className="inline-flex items-center gap-1 font-mono">
                                  <Calendar size={10} />
                                  {tool.handoverDate}
                                </span>
                              )}
                              {tool.handedOverBy && (
                                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                  <UserCheck size={10} />
                                  {isAr ? `تسليم: ${tool.handedOverBy}` : `By: ${tool.handedOverBy}`}
                                </span>
                              )}
                            </div>

                            {tool.notes && (
                              <p className="text-[10.5px] text-slate-400 font-semibold truncate">
                                {tool.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800/70">
                          <span className="text-[10px] font-bold text-slate-400 sm:hidden">
                            {isAr ? 'اضغط لتبديل الحالة' : 'Tap to toggle'}
                          </span>
                          <span
                            className={`text-[11px] font-black px-3 py-1.5 rounded-xl shrink-0 border inline-flex items-center gap-1.5 ${
                              tool.checked
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'
                            }`}
                          >
                            {tool.checked ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                            {tool.checked ? (isAr ? 'متوفرة في الممر' : 'In Bay') : isAr ? 'عهدة خارجية' : 'Checked Out'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/70">
                  <span>
                    {isAr
                      ? `القطع الموثقة بصورة مصغرة من الإدارة: ${documentedPhotosCount} من ${totalTools}`
                      : `Management-documented custody photos: ${documentedPhotosCount}/${totalTools}`}
                  </span>
                  <span>
                    {isAr ? 'انقر على الصورة لتكبيرها' : 'Tap thumbnail to zoom'}
                  </span>
                </div>
              </div>

              {/* Assigned Bay Location & Vehicle-Scoped Parts Shortcut (1/3) */}
              <div className="space-y-5">
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-3.5">
                  <div className="flex items-center gap-2">
                    <Building2 size={16} className="text-purple-700 dark:text-purple-400" />
                    <h3 className="text-xs font-black text-slate-900 dark:text-white">
                      {isAr ? 'معلومات الممر والصالة' : 'Assigned Bay Location'}
                    </h3>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 block">{isAr ? 'المنشأة المخصصة:' : 'Facility:'}</span>
                      <span className="font-black text-slate-800 dark:text-slate-100">{assignedWorkshop.name}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="p-2.5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">{isAr ? 'رقم الممر:' : 'Bay #:'}</span>
                        <span className="font-black text-purple-700 dark:text-purple-300">{assignedWorkshop.bay}</span>
                      </div>
                      <div className="p-2.5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">{isAr ? 'المشرف:' : 'Supervisor:'}</span>
                        <span className="font-black text-slate-800 dark:text-slate-200 truncate block">{assignedWorkshop.supervisor}</span>
                      </div>
                    </div>
                    <div className="p-2.5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 block">{isAr ? 'التخصص الفني:' : 'Specialization:'}</span>
                      <span className="font-black text-slate-800 dark:text-slate-200 block">{assignedWorkshop.specialization}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-1">
                      <MapPin size={12} className="shrink-0 text-purple-600 dark:text-purple-400" />
                      <span>{assignedWorkshop.location}</span>
                    </div>
                  </div>
                </div>

                {/* Contextual Vehicle Parts Guidance Card */}
                <div className="bg-purple-50/70 dark:bg-purple-950/25 p-5 rounded-3xl border border-purple-200/70 dark:border-purple-900/50 space-y-3">
                  <div className="flex items-center gap-2 text-purple-800 dark:text-purple-200">
                    <Package size={16} />
                    <h3 className="text-xs font-black">
                      {isAr ? 'صرف قطع الغيار حسب عطل المركبة' : 'Fault-Scoped Spare Parts'}
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                    {isAr
                      ? 'لطلب أو صرف قطع الغيار الخاصة بمركبة معينة (مثل قطع ميكانيك تويوتا بيك أب)، اضغط زر «طلب قطعة غيار» داخل بطاقة العطل لتظهر لك القطع المتوافقة في المخزن مباشرة.'
                      : 'Tap "Request Part" inside any vehicle fault card to view only the warehouse parts compatible with that vehicle and fault type.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateToSection('tech-in-progress')}
                    className="w-full py-2.5 px-3 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white text-xs font-black rounded-xl cursor-pointer flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Flame size={13} />
                    <span>{isAr ? 'الانتقال لبطاقات الأعطال' : 'Go to Active Faults'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ===================================================================== */}
      {/* SHARED MODALS (Always available across all technician sections)       */}
      {/* ===================================================================== */}

      {/* 1. Quick Guide Interactive Modal */}
      <AnimatePresence>
        {selectedQuickGuideOpId &&
          (() => {
            const op = quickGuideOperations.find((o) => o.id === selectedQuickGuideOpId);
            if (!op) return null;
            const opProgress = quickGuideStepsProgress[op.id] || {};
            const totalSteps = op.stepsAr.length;
            const completedStepsCount = Object.values(opProgress).filter(Boolean).length;
            const progressPct = Math.round((completedStepsCount / totalSteps) * 100);

            let OpIcon = Wrench;
            if (op.id === 'op-oil') OpIcon = Droplets;
            else if (op.id === 'op-brake') OpIcon = Shield;
            else if (op.id === 'op-tire') OpIcon = Disc;
            else if (op.id === 'op-filter') OpIcon = Wind;
            else if (op.id === 'op-battery') OpIcon = Battery;

            return (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/85 backdrop-blur-xs"
                onClick={() => setSelectedQuickGuideOpId(null)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 15 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 15 }}
                  className="bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 relative overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-l from-indigo-600 via-purple-600 to-violet-600" />
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
                        <OpIcon size={20} />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-mono font-bold block">{op.docRef}</span>
                        <h3 className="text-sm font-black text-slate-900 dark:text-white">{isAr ? op.titleAr : op.titleEn}</h3>
                      </div>
                    </div>
                    <button type="button" onClick={() => setSelectedQuickGuideOpId(null)} className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer">
                      <X size={15} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-slate-500">{isAr ? 'نسبة الإنجاز:' : 'Progress:'}</span>
                    <span className="text-indigo-600 font-mono tabular-nums">{progressPct}%</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-900 h-2 rounded-full overflow-hidden">
                    <div className="bg-indigo-600 h-full rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {(isAr ? op.stepsAr : op.stepsEn).map((stepText, idx) => {
                      const isDone = !!opProgress[idx];
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleQuickGuideStepToggle(op.id, idx)}
                          className={`w-full flex items-start gap-2.5 p-2.5 rounded-xl border text-start cursor-pointer ${
                            isDone ? 'bg-emerald-500/5 border-emerald-500/20 text-slate-500' : 'bg-slate-50 dark:bg-slate-950 border-slate-200/70 dark:border-slate-800'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${
                              isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'
                            }`}
                          >
                            {isDone && <Check size={10} strokeWidth={3} />}
                          </div>
                          <p className={`text-xs font-semibold ${isDone ? 'line-through opacity-70' : 'text-slate-700 dark:text-slate-200'}`}>{stepText}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleResetQuickGuideProgress(op.id)}
                      className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-black cursor-pointer"
                    >
                      {isAr ? 'إعادة تعيين' : 'Reset'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = { ...quickGuideStepsProgress };
                        updated[op.id] = {};
                        for (let i = 0; i < op.stepsAr.length; i++) updated[op.id][i] = true;
                        setQuickGuideStepsProgress(updated);
                        localStorage.setItem('saas_quick_guide_steps_progress', JSON.stringify(updated));
                        triggerToast(isAr ? 'تم تأكيد إنجاز كافة الخطوات!' : 'All steps completed!');
                      }}
                      className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black cursor-pointer"
                    >
                      {isAr ? 'إنجاز الكل' : 'Mark All Done'}
                    </button>
                  </div>
                </motion.div>
              </div>
            );
          })()}
      </AnimatePresence>

      {/* 2. AI Catalog Result Modal */}
      <AnimatePresence>
        {isAiCatalogModalOpen && aiCatalogResult && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/85 backdrop-blur-xs"
            onClick={() => setIsAiCatalogModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-2xl w-full shadow-2xl space-y-4 relative overflow-hidden flex flex-col max-h-[85vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-l from-indigo-950 via-purple-900 to-violet-950" />
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3 shrink-0">
                <div>
                  <span className="text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400 block">{aiCatalogResult.catalogRef}</span>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">{aiCatalogResult.title}</h3>
                </div>
                <button type="button" onClick={() => setIsAiCatalogModalOpen(false)} className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer">
                  <X size={16} />
                </button>
              </div>

              <div className="overflow-y-auto flex-1 space-y-4 pr-1">
                {aiCatalogResult.diagnoseSteps?.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-black text-indigo-700 dark:text-indigo-400">{isAr ? 'خطوات التشخيص والفحص:' : 'Diagnostic Steps:'}</h4>
                    {aiCatalogResult.diagnoseSteps.map((step, idx) => {
                      const key = `diagnose-${idx}`;
                      const checked = !!aiCatalogProgress[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleToggleCatalogProgress(key)}
                          className={`w-full flex items-start gap-2.5 p-2.5 rounded-xl border text-start cursor-pointer ${
                            checked ? 'bg-emerald-500/5 border-emerald-500/20 text-slate-400 line-through' : 'bg-slate-50 dark:bg-slate-950 border-slate-200/70 dark:border-slate-800'
                          }`}
                        >
                          <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${checked ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'}`}>
                            {checked && <Check size={10} strokeWidth={3} />}
                          </div>
                          <span className="text-xs font-semibold">{step}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {aiCatalogResult.replaceSteps?.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-black text-purple-700 dark:text-purple-400">{isAr ? 'خطوات الفك والتركيب:' : 'Replacement Steps:'}</h4>
                    {aiCatalogResult.replaceSteps.map((step, idx) => {
                      const key = `replace-${idx}`;
                      const checked = !!aiCatalogProgress[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleToggleCatalogProgress(key)}
                          className={`w-full flex items-start gap-2.5 p-2.5 rounded-xl border text-start cursor-pointer ${
                            checked ? 'bg-emerald-500/5 border-emerald-500/20 text-slate-400 line-through' : 'bg-slate-50 dark:bg-slate-950 border-slate-200/70 dark:border-slate-800'
                          }`}
                        >
                          <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${checked ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'}`}>
                            {checked && <Check size={10} strokeWidth={3} />}
                          </div>
                          <span className="text-xs font-semibold">{step}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {aiCatalogResult.requiredTools?.length > 0 && (
                  <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-1.5">
                    <span className="text-[11px] font-black text-slate-700 dark:text-slate-300 block">{isAr ? 'العدد والأدوات المطلوبة:' : 'Required Tools:'}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {aiCatalogResult.requiredTools.map((tool, i) => (
                        <span key={i} className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {aiCatalogResult.safetyNotes?.length > 0 && (
                  <div className="p-3 bg-amber-500/10 rounded-2xl border border-amber-500/20 space-y-1">
                    <span className="text-[11px] font-black text-amber-700 dark:text-amber-300 block">{isAr ? 'تنبيهات السلامة:' : 'Safety Notes:'}</span>
                    <ul className="list-disc list-inside text-xs font-semibold text-amber-800 dark:text-amber-200 space-y-1">
                      {aiCatalogResult.safetyNotes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 shrink-0">
                <button type="button" onClick={handleResetCatalogProgress} className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-black cursor-pointer">
                  {isAr ? 'إعادة التعيين' : 'Reset'}
                </button>
                <button type="button" onClick={handleMarkAllCatalogCompleted} className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black cursor-pointer">
                  {isAr ? 'تأكيد إنجاز الكل' : 'Mark All Completed'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3. Vehicle Spare Parts Catalog Modal */}
      <AnimatePresence>
        {isVehiclePartsCatalogOpen && selectedCatalogVehicle && (() => {
          const vehicleCompatibleItems = inventory.filter((p) =>
            isPartCompatibleWithVehicle(p, selectedCatalogVehicle)
          );
          const catalogSource = vehicleCompatibleItems.length > 0 ? vehicleCompatibleItems : inventory;
          const visibleCatalogParts = catalogSource.filter((p) => {
            if (!partsCatalogSearchQuery.trim()) return true;
            const q = normalizeArabicText(partsCatalogSearchQuery);
            return (
              normalizeArabicText(p.name).includes(q) ||
              p.partNumber.toLowerCase().includes(partsCatalogSearchQuery.toLowerCase()) ||
              normalizeArabicText(p.category).includes(q)
            );
          });

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/85 backdrop-blur-xs"
              onClick={() => {
                setIsVehiclePartsCatalogOpen(false);
                setSelectedCatalogVehicle(null);
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-slate-800 rounded-3xl p-5 max-w-xl w-full shadow-2xl space-y-4 relative overflow-hidden flex flex-col max-h-[85vh]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-l from-indigo-950 via-purple-900 to-violet-950" />
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3 shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <VehicleThumbnail vehicle={selectedCatalogVehicle} size="md" />
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 font-mono font-bold block">{selectedCatalogVehicle.plateNumber}</span>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
                        {isAr ? `كتالوج قطع غيار ${selectedCatalogVehicle.name}` : `${selectedCatalogVehicle.name} Spares Catalog`}
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsVehiclePartsCatalogOpen(false);
                      setSelectedCatalogVehicle(null);
                    }}
                    className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="relative shrink-0">
                  <Search size={14} className={`absolute ${isAr ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-slate-400`} />
                  <input
                    type="text"
                    value={partsCatalogSearchQuery}
                    onChange={(e) => setPartsCatalogSearchQuery(e.target.value)}
                    placeholder={isAr ? 'ابحث باسم القطعة أو الرقم الفني...' : 'Search by part name or number...'}
                    className={`w-full text-xs p-2.5 ${isAr ? 'pr-10 pl-3' : 'pl-10 pr-3'} bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold`}
                  />
                </div>

                <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-slate-800 pr-1">
                  {visibleCatalogParts.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400 font-bold">
                      {isAr ? 'لا توجد قطع متوافقة مع البحث.' : 'No matching parts found.'}
                    </div>
                  ) : (
                    visibleCatalogParts.map((item) => (
                      <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <PartThumbnail item={item} />
                          <div className="min-w-0 flex-1">
                            <span className="font-black text-xs text-slate-900 dark:text-white block truncate">{item.name}</span>
                            <span className="text-[10px] font-mono text-slate-400 block">
                              {item.partNumber} • {item.category} • {isAr ? `متوفر: ${item.quantity}` : `Stock: ${item.quantity}`}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={item.quantity <= 0}
                          onClick={() => {
                            const matchingOrder = techOrders.find((o) => o.vehicleId === selectedCatalogVehicle.id) || techOrders[0];
                            if (matchingOrder) {
                              handleIssuePartToOrder(matchingOrder.id, item);
                            } else {
                              triggerToast(isAr ? `تم طلب القطعة ${item.name} بنجاح` : `Requested ${item.name}`);
                            }
                            setIsVehiclePartsCatalogOpen(false);
                          }}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[10.5px] font-black rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {isAr ? 'صرف فوري' : 'Issue Now'}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* 3B. Contextual Vehicle & Fault Spare Parts Modal */}
      <AnimatePresence>
        {partsModalOrderId && (() => {
          const modalOrder = orders.find((o) => o.id === partsModalOrderId);
          if (!modalOrder) return null;
          const modalVehicle = vehicles.find((v) => v.id === modalOrder.vehicleId) || null;

          const vehicleParts = modalVehicle
            ? inventory.filter((item) => isPartCompatibleWithVehicle(item, modalVehicle))
            : inventory;
          const faultAndVehicleParts = vehicleParts.filter((item) =>
            isPartRelevantToOrderCategory(item, modalOrder.category)
          );

          const baseList =
            partsModalFilterMode === 'all-warehouse'
              ? inventory
              : partsModalFilterMode === 'vehicle-all'
                ? vehicleParts
                : faultAndVehicleParts;

          const searchedParts = baseList.filter((item) => {
            if (!partsSearchTerm.trim()) return true;
            const q = normalizeArabicText(partsSearchTerm);
            return (
              normalizeArabicText(item.name).includes(q) ||
              item.partNumber.toLowerCase().includes(partsSearchTerm.toLowerCase()) ||
              normalizeArabicText(item.category).includes(q)
            );
          });

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/65 dark:bg-black/85 backdrop-blur-xs"
              onClick={() => setPartsModalOrderId(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                className="bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Modal Brand Purple Header */}
                <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 p-4 sm:p-5 text-white shrink-0 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {modalVehicle ? (
                        <VehicleThumbnail vehicle={modalVehicle} size="md" />
                      ) : (
                        <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                          <Package size={20} />
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap text-[11px] font-bold text-purple-100">
                          <span className="font-mono font-black bg-white/15 px-2 py-0.5 rounded-md">
                            {modalOrder.orderNumber}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white/15 text-amber-200 font-black">
                            {isAr ? `عطل ${getCategoryLabel(modalOrder.category)}` : `${modalOrder.category} fault`}
                          </span>
                          {modalVehicle?.plateNumber && (
                            <span className="font-mono">{modalVehicle.plateNumber}</span>
                          )}
                        </div>
                        <h3 className="text-sm sm:text-base font-black text-white truncate">
                          {modalVehicle
                            ? isAr
                              ? `قطع المخزن المتوافقة مع ${modalVehicle.name}`
                              : `Warehouse Parts for ${modalVehicle.name}`
                            : isAr
                              ? 'قطع الغيار المتوافقة في المخزن'
                              : 'Compatible Warehouse Parts'}
                        </h3>
                        <p className="text-[11px] text-purple-100/90 line-clamp-1 font-medium">
                          {formatTaskSummaryTitle(modalOrder.description)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPartsModalOrderId(null)}
                      className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0 transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {/* Already Issued Parts Strip */}
                  {modalOrder.partsUsed && modalOrder.partsUsed.length > 0 && (
                    <div className="pt-2 border-t border-white/15 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10.5px] font-black text-purple-100">
                        {isAr ? 'مصروفة حالياً:' : 'Issued:'}
                      </span>
                      {modalOrder.partsUsed.map((part, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-black bg-emerald-400/20 text-emerald-100 border border-emerald-300/30 px-2 py-0.5 rounded-lg"
                        >
                          {part}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Scope Filter Tabs & Search */}
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3 shrink-0 bg-slate-50/70 dark:bg-slate-950/60">
                  <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setPartsModalFilterMode('fault-and-vehicle')}
                      className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer whitespace-nowrap ${
                        partsModalFilterMode === 'fault-and-vehicle'
                          ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {isAr
                        ? `قطع ${getCategoryLabel(modalOrder.category)} للمركبة (${faultAndVehicleParts.length})`
                        : `${modalOrder.category} (${faultAndVehicleParts.length})`}
                    </button>

                    {modalVehicle && (
                      <button
                        type="button"
                        onClick={() => setPartsModalFilterMode('vehicle-all')}
                        className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer whitespace-nowrap ${
                          partsModalFilterMode === 'vehicle-all'
                            ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {isAr ? `كل قطع المركبة (${vehicleParts.length})` : `All Vehicle (${vehicleParts.length})`}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setPartsModalFilterMode('all-warehouse')}
                      className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer whitespace-nowrap ${
                        partsModalFilterMode === 'all-warehouse'
                          ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {isAr ? `كامل المخزن (${inventory.length})` : `Warehouse (${inventory.length})`}
                    </button>
                  </div>

                  <div className="relative">
                    <Search size={14} className={`absolute ${isAr ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-slate-400`} />
                    <input
                      type="text"
                      value={partsSearchTerm}
                      onChange={(e) => setPartsSearchTerm(e.target.value)}
                      placeholder={isAr ? 'ابحث باسم القطعة أو الرقم الفني داخل المخزن...' : 'Search warehouse parts by name or number...'}
                      className={`w-full text-xs py-2.5 ${isAr ? 'pr-10 pl-3' : 'pl-10 pr-3'} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-800 dark:text-slate-100`}
                    />
                  </div>
                </div>

                {/* Filtered Warehouse Parts */}
                <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-slate-800 p-4">
                  {searchedParts.length === 0 ? (
                    <div className="py-10 text-center space-y-3">
                      <p className="text-xs font-black text-slate-600 dark:text-slate-300">
                        {isAr
                          ? 'لا توجد قطع مطابقة لتصنيف هذا العطل مباشرة في المخزن.'
                          : 'No warehouse parts match this fault category filter.'}
                      </p>
                      {partsModalFilterMode === 'fault-and-vehicle' && (
                        <div className="flex items-center justify-center gap-2 flex-wrap">
                          {modalVehicle && vehicleParts.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setPartsModalFilterMode('vehicle-all')}
                              className="px-3.5 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-200 text-xs font-black cursor-pointer"
                            >
                              {isAr ? `عرض كل قطع ${modalVehicle.name}` : `Show all ${modalVehicle.name} parts`}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPartsModalFilterMode('all-warehouse')}
                            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-black cursor-pointer"
                          >
                            {isAr ? 'عرض كامل المخزن' : 'Show Full Warehouse'}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    searchedParts.map((item) => {
                      const isOut = item.quantity <= 0;
                      const isLow = item.quantity > 0 && item.quantity <= item.minQuantity;
                      const qtyReq = supplyQuantities[item.id] || 1;
                      const label = `${item.name} (${item.partNumber})`;
                      const alreadyIssued = (modalOrder.partsUsed || []).includes(label);

                      return (
                        <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <PartThumbnail item={item} />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-snug">
                                  {item.name}
                                </span>
                                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                  {item.partNumber}
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/10 text-purple-700 dark:text-purple-300">
                                  {item.category}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold">
                                <span className={`tabular-nums ${isOut ? 'text-rose-600' : isLow ? 'text-amber-600' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                  {isAr ? `الرصيد المتاح: ${item.quantity}` : `Available: ${item.quantity}`}
                                </span>
                                {item.shelfLocation && (
                                  <span className="text-slate-400">
                                    {isAr ? `الموقع: ${item.shelfLocation}` : `Loc: ${item.shelfLocation}`}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {alreadyIssued ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
                                <CheckCircle2 size={13} />
                                <span>{isAr ? 'تم الصرف لهذا الأمر' : 'Already Issued'}</span>
                              </span>
                            ) : !isOut ? (
                              <button
                                type="button"
                                onClick={() => handleIssuePartToOrder(modalOrder.id, item)}
                                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black rounded-xl cursor-pointer flex items-center gap-1.5 whitespace-nowrap shadow-2xs"
                              >
                                <Check size={13} />
                                <span>{isAr ? 'صرف للأمر مباشرة' : 'Issue to Order'}</span>
                              </button>
                            ) : (
                              <span className="text-[11px] font-black text-rose-600 dark:text-rose-400">
                                {isAr ? 'نفدت الكمية بالمخزن' : 'Out of Stock'}
                              </span>
                            )}

                            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                              <input
                                type="number"
                                min={1}
                                max={20}
                                value={qtyReq}
                                onChange={(e) =>
                                  setSupplyQuantities((prev) => ({
                                    ...prev,
                                    [item.id]: Math.max(1, parseInt(e.target.value, 10) || 1),
                                  }))
                                }
                                className="w-10 text-center bg-transparent text-[11px] font-black tabular-nums outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  triggerToast(
                                    isAr
                                      ? `تم إرسال طلب تأمين (${qtyReq}) وحدة من ${item.name} لأمر العمل ${modalOrder.orderNumber}`
                                      : `Urgent supply request sent: ${qtyReq}x ${item.name} for ${modalOrder.orderNumber}`
                                  )
                                }
                                className="px-3 py-1.5 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white text-[10.5px] font-black rounded-lg cursor-pointer flex items-center gap-1 whitespace-nowrap"
                              >
                                <Send size={11} />
                                <span>{isAr ? 'طلب توريد' : 'Request'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* 4. Overdue Tasks Quick Modal (fallback trigger if opened) */}
      <AnimatePresence>
        {showOverdueModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/85 backdrop-blur-xs"
            onClick={() => setShowOverdueModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-slate-800 rounded-3xl p-5 max-w-lg w-full shadow-2xl space-y-4 relative overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <AlertTriangle size={18} className="text-rose-500" />
                  <span>{isAr ? 'المهام المتأخرة' : 'Overdue Tasks'}</span>
                </h3>
                <button type="button" onClick={() => setShowOverdueModal(false)} className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer">
                  <X size={15} />
                </button>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {myOverdueOrders.map((order) => (
                  <div key={order.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-black block truncate">{order.description}</span>
                      <span className="text-[10px] font-mono text-rose-500">{order.orderNumber} • {order.date}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowOverdueModal(false);
                        onNavigateToSection('tech-overdue');
                      }}
                      className="px-3 py-1.5 bg-rose-600 text-white text-[10px] font-black rounded-lg cursor-pointer shrink-0"
                    >
                      {isAr ? 'فتح' : 'Open'}
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* 5. Custody Tool Thumbnail Preview Lightbox */}
      <AnimatePresence>
        {previewCustodyTool && previewCustodyTool.image && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setPreviewCustodyTool(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              className="bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden max-w-md w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 p-4 text-white flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-black truncate">{previewCustodyTool.name}</h3>
                  <p className="text-[11px] text-purple-200 font-bold">
                    {previewCustodyTool.serialNumber || (isAr ? 'صورة توثيق العهدة من الإدارة' : 'Management Custody Photo')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewCustodyTool(null)}
                  className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
                <img
                  src={previewCustodyTool.image}
                  alt={previewCustodyTool.name}
                  className="max-h-[60vh] w-full object-contain rounded-2xl border border-slate-200 dark:border-slate-800 bg-white"
                />
              </div>
              <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>
                  {previewCustodyTool.handedOverBy
                    ? isAr
                      ? `تم التسليم بواسطة: ${previewCustodyTool.handedOverBy}`
                      : `Handed over by: ${previewCustodyTool.handedOverBy}`
                    : isAr
                      ? 'موثقة ضمن العهدة'
                      : 'Verified custody'}
                </span>
                {previewCustodyTool.handoverDate && (
                  <span className="font-mono">{previewCustodyTool.handoverDate}</span>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
