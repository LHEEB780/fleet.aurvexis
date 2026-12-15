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
  Send
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { User, MaintenanceOrder, Vehicle, Technician, InventoryItem } from '../types';
import ContextualHelp from './ContextualHelp';
import LanguageSwitcher from './LanguageSwitcher';
import { SignaturePad } from './SignaturePad';
import CameraCapture from './CameraCapture';
import SmartDiagnostic from './SmartDiagnostic';
import VoiceNoteField from './VoiceNoteField';
import { getPartImage } from './Inventory';
import { safeSetItem } from '../utils/storage';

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

export interface ToolAuditItem {
  id: string;
  name: string;
  checked: boolean;
}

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
  const [inProgressStatusFilter, setInProgressStatusFilter] = useState<'all' | 'in-progress' | 'pending'>('all');
  const [inProgressPriorityFilter, setInProgressPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [completedSearchQuery, setCompletedSearchQuery] = useState('');
  const [completedCategoryFilter, setCompletedCategoryFilter] = useState<string>('all');
  const [completedDateFrom, setCompletedDateFrom] = useState('');
  const [completedDateTo, setCompletedDateTo] = useState('');
  const [partsSearchTerm, setPartsSearchTerm] = useState('');
  const [partsCategoryFilter, setPartsCategoryFilter] = useState<string>('all');
  const [partsVehicleScope, setPartsVehicleScope] = useState<'tech-vehicles' | 'selected-order'>('tech-vehicles');
  const [targetOrderForPartId, setTargetOrderForPartId] = useState<string>('');
  const [supplyQuantities, setSupplyQuantities] = useState<Record<string, number>>({});

  // Normalize active section fallback
  const validSections = [
    'dashboard',
    'tech-daily-tasks',
    'tech-in-progress',
    'tech-overdue',
    'tech-completed',
    'tech-diagnostic',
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

  // Vehicles assigned to the technician's account
  const techAssignedVehicles = useMemo(() => {
    const sourceOrders =
      techOrders.length > 0
        ? techOrders
        : orders.filter(
            (o) => o.technicianId === '201' || o.technicianId === user.id || o.technicianId === 'u2'
          );
    const vehicleIds = Array.from(new Set(sourceOrders.map((o) => o.vehicleId).filter(Boolean)));
    return vehicleIds
      .map((id) => vehicles.find((v) => v.id === id))
      .filter((v): v is Vehicle => Boolean(v));
  }, [techOrders, orders, user.id, vehicles]);

  const activeOrderForParts = useMemo(
    () => techOrders.find((o) => o.id === (targetOrderForPartId || techOrders[0]?.id)) || null,
    [techOrders, targetOrderForPartId]
  );

  const selectedOrderVehicle = useMemo(
    () => (activeOrderForParts ? vehicles.find((v) => v.id === activeOrderForParts.vehicleId) || null : null),
    [activeOrderForParts, vehicles]
  );

  const vehicleScopedInventory = useMemo(() => {
    if (partsVehicleScope === 'selected-order' && selectedOrderVehicle) {
      return inventory.filter((item) => isPartCompatibleWithVehicle(item, selectedOrderVehicle));
    }
    if (techAssignedVehicles.length > 0) {
      return inventory.filter((item) =>
        techAssignedVehicles.some((veh) => isPartCompatibleWithVehicle(item, veh))
      );
    }
    return inventory;
  }, [inventory, partsVehicleScope, selectedOrderVehicle, techAssignedVehicles]);

  // Filtered Inventory for tech-parts
  const filteredInventory = useMemo(() => {
    return vehicleScopedInventory.filter((item) => {
      if (partsCategoryFilter !== 'all' && item.category !== partsCategoryFilter) return false;
      if (partsSearchTerm.trim()) {
        const q = partsSearchTerm.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.partNumber.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [vehicleScopedInventory, partsCategoryFilter, partsSearchTerm]);

  const inventoryCategories = useMemo(
    () => Array.from(new Set(vehicleScopedInventory.map((i) => i.category))),
    [vehicleScopedInventory]
  );

  // Reusable Quick Daily To-Do List renderer (used in dashboard overview & in-progress)
  const renderQuickDailyTodoCard = () => {
    const completedToday = todayTasks.filter((o) => o.status === 'completed').length;
    const totalToday = todayTasks.length;
    const remainingCount = totalToday - completedToday;
    const progressPct = totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : 100;
    const isFullyCompleted = progressPct === 100;

    return (
      <div className="bg-gradient-to-br from-emerald-50/40 via-white to-slate-50/50 dark:from-slate-900 dark:via-slate-900/90 dark:to-slate-950 p-5 rounded-3xl border border-emerald-100/60 dark:border-emerald-950/20 shadow-soft space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="p-1.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg shrink-0">
                <ClipboardList size={15} />
              </span>
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 leading-none">
                {tQuickDailyList.title}
              </h3>
              <ContextualHelp
                id="tech-daily-todo"
                titleAr="دليل قائمة المهام اليومية السريعة"
                titleEn="Quick Daily To-Do List Guide"
                explanationAr="لوحة مبسطة تمكن الفني من الاطلاع الفوري على المهام الموكلة إليه لليوم المحدد وتسجيل المؤقت والصور والتوقيع الرقمي."
                explanationEn="A focused list that lets technicians track today's tasks, log timer hours, attach inspection photos, and sign off completions."
                benefitsAr={[
                  'عرض مركز لمهام اليوم والمهام المفتوحة دون تشتيت.',
                  'مؤقت عمل حي وملاحظات صوتية ومصادقة رقمية.',
                ]}
                benefitsEn={[
                  'Focused view of today’s active tasks.',
                  'Live timer, voice notes, and digital signature.',
                ]}
                language={language}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {tQuickDailyList.subtitle}
            </p>
          </div>

          {totalToday > 0 && (
            <div className="flex items-center gap-4 bg-white dark:bg-slate-950 p-3 px-4 rounded-2xl border border-emerald-100/70 dark:border-slate-800 shrink-0 shadow-xs">
              <div className="text-start space-y-0.5">
                <span className="text-[10px] text-slate-400 block font-bold">{tQuickDailyList.completedLabel}</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-slate-900 dark:text-slate-100 tabular-nums">
                    {completedToday} / {totalToday}
                  </span>
                  <span
                    className={`text-[10px] font-black tabular-nums px-2 py-0.5 rounded-md ${
                      isFullyCompleted
                        ? 'text-emerald-700 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'text-emerald-600 bg-emerald-50/80 dark:bg-emerald-500/20 dark:text-emerald-300'
                    }`}
                  >
                    {progressPct}%
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1 shrink-0">
                <div className="w-28 md:w-36 h-2.5 bg-slate-100 dark:bg-slate-900 rounded-full overflow-hidden border border-slate-200/40 dark:border-slate-800/60">
                  <div
                    className="h-full rounded-full transition-all duration-700 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="text-[9px] font-bold text-slate-400">
                  {isFullyCompleted
                    ? isAr
                      ? 'إنجاز مكتمل لليوم'
                      : 'All caught up!'
                    : isAr
                      ? 'مستمرون بالإنجاز...'
                      : 'Keep going...'}
                </span>
              </div>
            </div>
          )}
        </div>

        {totalToday > 0 && (
          <div className="grid grid-cols-3 gap-3 bg-slate-50/70 dark:bg-slate-950/40 p-2.5 rounded-2xl border border-slate-100 dark:border-slate-800/80">
            <div className="text-center p-2 rounded-xl bg-white dark:bg-[#121829] border border-slate-100 dark:border-slate-800/60 space-y-0.5">
              <span className="text-[10px] text-slate-400 block font-bold">{isAr ? 'إجمالي مهام اليوم' : 'Total Tasks'}</span>
              <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums block">{totalToday}</span>
            </div>
            <div className="text-center p-2 rounded-xl bg-white dark:bg-[#121829] border border-slate-100 dark:border-slate-800/60 space-y-0.5">
              <span className="text-[10px] text-slate-400 block font-bold">{isAr ? 'المنجزة اليوم' : 'Completed'}</span>
              <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums block">{completedToday}</span>
            </div>
            <div className="text-center p-2 rounded-xl bg-white dark:bg-[#121829] border border-slate-100 dark:border-slate-800/60 space-y-0.5">
              <span className="text-[10px] text-slate-400 block font-bold">{isAr ? 'المتبقية للعمل' : 'Remaining'}</span>
              <span className={`text-sm font-black tabular-nums block ${remainingCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'}`}>
                {remainingCount}
              </span>
            </div>
          </div>
        )}

        {todayTasks.length === 0 ? (
          <div className="text-center py-6 space-y-2.5 bg-slate-50/50 dark:bg-slate-950/20 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
            <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto">
              <CheckCircle2 size={18} />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-black text-slate-800 dark:text-slate-200">{tQuickDailyList.noTasksTitle}</p>
              <p className="text-[10px] text-slate-400 max-w-[260px] mx-auto leading-normal">{tQuickDailyList.noTasksDesc}</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {todayTasks.map((order) => {
              const vehicle = vehicles.find((v) => v.id === order.vehicleId);
              const isCompleted = order.status === 'completed';
              const isExpanded = !!expandedTasks[order.id];

              let priBg = 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
              let priText = isAr ? 'أولوية اعتيادية' : 'Low Priority';
              if (order.priority === 'high') {
                priBg = 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/15';
                priText = isAr ? 'أولوية قصوى 🚨' : 'High Priority 🚨';
              } else if (order.priority === 'medium') {
                priBg = 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/15';
                priText = isAr ? 'أولوية متوسطة ⚠️' : 'Medium Priority ⚠️';
              }

              return (
                <div
                  key={order.id}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest('button, a, select, canvas, input, textarea')) return;
                    setExpandedTasks((prev) => ({ ...prev, [order.id]: !prev[order.id] }));
                  }}
                  className={`group relative p-4 rounded-2xl border transition-all duration-200 flex flex-col justify-between gap-3 cursor-pointer select-none ${
                    isCompleted
                      ? 'bg-emerald-500/[0.02] border-emerald-500/20 opacity-80'
                      : isExpanded
                        ? 'bg-emerald-50/15 dark:bg-[#0f211d] border-emerald-300 dark:border-slate-700 shadow-sm'
                        : 'bg-white dark:bg-[#111c19] border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 shadow-xs'
                  }`}
                >
                  <div className={`absolute top-0 ${isAr ? 'right-0 rounded-r-2xl' : 'left-0 rounded-l-2xl'} w-1.5 h-full ${isCompleted ? 'bg-emerald-600' : 'bg-emerald-400'}`} />

                  <div className={`space-y-2 ${isAr ? 'pr-2' : 'pl-2'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black text-slate-400 font-mono tracking-wider">{order.orderNumber}</span>
                      <span className={`px-2 py-0.5 rounded-md text-[9px] font-black ${priBg}`}>{priText}</span>
                    </div>

                    <h4 className={`text-xs font-black text-slate-900 dark:text-slate-100 leading-snug ${isCompleted ? 'line-through text-slate-400 dark:text-slate-500' : ''}`}>
                      {order.description}
                    </h4>

                    <div className="flex flex-wrap gap-2 items-center pt-1">
                      {vehicle && (
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 font-bold bg-slate-50 dark:bg-slate-900/60 px-2 py-1 rounded-xl border border-slate-100 dark:border-slate-800">
                          <VehicleThumbnail vehicle={vehicle} size="sm" />
                          <span className="text-slate-700 dark:text-slate-200">{vehicle.name}</span>
                        </div>
                      )}

                      <div className="flex items-center gap-1 text-[10px] text-amber-700 dark:text-amber-300 bg-amber-500/5 px-2 py-1 rounded-lg border border-amber-500/15 font-bold shrink-0">
                        <Clock size={11} className="text-amber-500 shrink-0" />
                        <span className="font-black">{getEstimatedDuration(order)}</span>
                      </div>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="mt-2 pt-3 border-t border-dashed border-slate-200 dark:border-slate-800 space-y-3 overflow-hidden"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50/70 dark:bg-slate-900/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-[11px]">
                          <div className="space-y-1 sm:col-span-2">
                            <span className="text-slate-400 font-bold block">{isAr ? 'وصف العطل التفصيلي:' : 'Failure Description:'}</span>
                            <p className="text-slate-700 dark:text-slate-300 font-medium bg-white dark:bg-slate-950 p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                              {order.description}
                            </p>
                          </div>

                          {/* Work Timer */}
                          {(() => {
                            const isRunning = runningOrderId === order.id;
                            const elapsed = isRunning ? activeSeconds : order.actualWorkTime || 0;
                            return (
                              <div
                                className={`sm:col-span-2 p-3 rounded-xl border transition-all ${
                                  isRunning
                                    ? 'bg-emerald-500/[0.04] border-emerald-500/25 ring-1 ring-emerald-500/10'
                                    : 'bg-white dark:bg-slate-950 border-slate-100 dark:border-slate-800'
                                }`}
                              >
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                                  <div className="flex items-center gap-2.5">
                                    <div
                                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                        isRunning ? 'bg-emerald-500 text-white animate-pulse' : 'bg-slate-100 dark:bg-slate-900 text-slate-500'
                                      }`}
                                    >
                                      <Clock size={15} />
                                    </div>
                                    <div>
                                      <span className="text-[10px] text-slate-400 font-black block">
                                        {isAr ? 'الوقت المستغرق فعلياً:' : 'Actual Work Time:'}
                                      </span>
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-xs font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                                          {formatTime(elapsed)}
                                        </span>
                                        {isRunning && (
                                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold animate-pulse">
                                            {isAr ? 'جاري الحساب...' : 'Ticking...'}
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
                                            className="py-1.5 px-3 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white font-black text-[10px] rounded-lg transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                          >
                                            <Pause size={11} />
                                            <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => handleStartTimer(order.id, order.actualWorkTime || 0)}
                                            className="py-1.5 px-3 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white font-black text-[10px] rounded-lg transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                          >
                                            <Play size={11} fill="currentColor" />
                                            <span>{isAr ? 'ابدأ العمل' : 'Start/Resume'}</span>
                                          </button>
                                        )}

                                        {(order.actualWorkTime || 0) > 0 && !isRunning && (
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
                                            <RotateCcw size={12} />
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
                            );
                          })()}

                          {vehicle && (
                            <div className="space-y-1">
                              <span className="text-slate-400 font-bold block">{isAr ? 'رقم اللوحة:' : 'Plate Number:'}</span>
                              <span className="font-mono font-bold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-950 p-1.5 px-2 rounded-lg border border-slate-100 dark:border-slate-800 block text-center">
                                {vehicle.plateNumber}
                              </span>
                            </div>
                          )}

                          <div className="space-y-1">
                            <span className="text-slate-400 font-bold block">{isAr ? 'تاريخ البدء:' : 'Start Date:'}</span>
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-950 p-1.5 px-2 rounded-lg border border-slate-100 dark:border-slate-800 block text-center">
                              {order.date}
                            </span>
                          </div>

                          <div className="space-y-1 sm:col-span-2">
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
                          </div>

                          {/* Inspection Photo */}
                          <div className="space-y-1.5 sm:col-span-2 bg-white dark:bg-[#121829]/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                            <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                              <Camera size={12} className="text-emerald-500" />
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
                              className="border border-dashed border-slate-200 dark:border-slate-800 hover:border-emerald-500 rounded-xl p-3 text-center transition-all cursor-pointer bg-slate-50/50 dark:bg-slate-950/20"
                            >
                              {order.photoUrl ? (
                                <div className="space-y-2">
                                  <img src={order.photoUrl} alt="Inspection preview" className="max-h-24 mx-auto rounded-lg border border-slate-200 dark:border-slate-800" referrerPolicy="no-referrer" />
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const updated = orders.map((o) => (o.id === order.id ? { ...o, photoUrl: undefined } : o));
                                      saveOrdersToLocalStorage(updated);
                                      triggerToast(isAr ? 'تم حذف الصورة.' : 'Photo removed.');
                                    }}
                                    className="text-rose-500 font-black text-[9px] px-2 py-0.5 bg-rose-50 dark:bg-rose-950/40 rounded-md"
                                  >
                                    {isAr ? 'حذف الصورة' : 'Delete Photo'}
                                  </button>
                                </div>
                              ) : (
                                <div className="py-1.5 space-y-1">
                                  <UploadCloud size={18} className="mx-auto text-slate-400" />
                                  <p className="text-[10px] font-bold text-slate-500">{isAr ? 'انقر أو اسحب لإرفاق صورة' : 'Click or drag image'}</p>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Inline Part Issue */}
                          <div className="space-y-1.5 sm:col-span-2 bg-white dark:bg-[#121829]/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                            <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                              <Package size={12} className="text-emerald-500" />
                              <span>{isAr ? 'صرف قطعة غيار لهذه المهمة:' : 'Issue Part to Task:'}</span>
                            </span>
                            {order.partsUsed && order.partsUsed.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-2">
                                {order.partsUsed.map((partName, idx) => (
                                  <span key={idx} className="inline-flex items-center gap-1 text-[9px] font-black bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-lg border border-emerald-500/15">
                                    <span>{partName}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const updatedParts = (order.partsUsed || []).filter((_, pIdx) => pIdx !== idx);
                                        saveOrdersToLocalStorage(orders.map((o) => (o.id === order.id ? { ...o, partsUsed: updatedParts } : o)));
                                      }}
                                      className="hover:text-rose-500 font-bold"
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
                              className="w-full text-[10px] font-bold p-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg outline-none text-slate-700 dark:text-slate-300 cursor-pointer"
                            >
                              <option value="">{isAr ? '-- اختر قطعة لصرفها فوراً --' : '-- Select part to issue --'}</option>
                              {inventory.map((item) => (
                                <option key={item.id} value={item.id} disabled={item.quantity <= 0}>
                                  {item.name} ({item.partNumber}) - {isAr ? 'متوفر' : 'Stock'}: {item.quantity}
                                </option>
                              ))}
                            </select>
                          </div>

                          {!isCompleted && (
                            <div className="sm:col-span-2">
                              <SignaturePad
                                savedSignature={order.signature}
                                language={language}
                                onSave={(sig) => saveOrdersToLocalStorage(orders.map((o) => (o.id === order.id ? { ...o, signature: sig } : o)))}
                                onClear={() => saveOrdersToLocalStorage(orders.map((o) => (o.id === order.id ? { ...o, signature: undefined } : o)))}
                              />
                            </div>
                          )}

                          <div className="flex justify-end gap-2 pt-1 sm:col-span-2">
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
                              className={`px-3.5 py-2 rounded-xl text-[10.5px] font-black transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                                isCompleted
                                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                              }`}
                            >
                              {isCompleted ? (
                                <>
                                  <RotateCcw size={12} />
                                  <span>{tQuickDailyList.reopenTask}</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 size={12} />
                                  <span>{tQuickDailyList.completeTask}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className={`flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/60 ${isAr ? 'pr-2' : 'pl-2'}`}>
                    <div className="flex items-center gap-1.5">
                      {isCompleted ? (
                        <span className="flex items-center gap-1 text-[10px] font-black text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 size={12} />
                          <span>{tQuickDailyList.statusCompleted}</span>
                        </span>
                      ) : order.status === 'in-progress' ? (
                        <span className="flex items-center gap-1 text-[10px] font-black text-amber-600 dark:text-amber-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                          <span>{tQuickDailyList.statusInProgress}</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] font-black text-slate-500">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                          <span>{tQuickDailyList.statusPending}</span>
                        </span>
                      )}

                      {(() => {
                        const isRunning = runningOrderId === order.id;
                        const elapsed = isRunning ? activeSeconds : order.actualWorkTime || 0;
                        if (elapsed <= 0) return null;
                        return (
                          <span
                            className={`inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-md font-mono tabular-nums font-bold ${
                              isRunning
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            <Clock size={10} />
                            <span>{formatTime(elapsed)}</span>
                          </span>
                        );
                      })()}
                    </div>

                    <div className="flex items-center gap-1 text-[10px] font-black text-slate-400 group-hover:text-emerald-600 transition-colors">
                      <span>{isExpanded ? (isAr ? 'إخفاء التفاصيل' : 'Hide Details') : (isAr ? 'التفاصيل والتحكم' : 'Details')}</span>
                      {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </div>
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

    let colorClass = 'from-rose-500 via-orange-500 to-amber-500';
    let progressLabel = isAr ? 'متأخر / قيد التشخيص' : 'Delayed / Diagnosing';
    let textClass = 'text-rose-600 dark:text-rose-400';
    let bgClass = 'bg-rose-500/10';
    if (progressVal === 100) {
      colorClass = 'from-emerald-500 to-teal-400';
      progressLabel = isAr ? 'مكتمل وجاهز للتسليم المعياري' : 'Completed & Ready';
      textClass = 'text-emerald-600 dark:text-emerald-400';
      bgClass = 'bg-emerald-500/10';
    } else if (progressVal >= 35) {
      colorClass = 'from-amber-400 via-brand-blue-500 to-indigo-500';
      progressLabel = isAr ? 'عمل جاري ومستمر (جيد)' : 'In Progress (On Track)';
      textClass = 'text-brand-blue-600 dark:text-brand-blue-400';
      bgClass = 'bg-brand-blue-500/10';
    }

    return (
      <div
        key={order.id}
        className="p-4 sm:p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 shadow-soft space-y-4"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-black bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-md text-slate-600 dark:text-slate-300">
              {order.orderNumber}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                order.status === 'in-progress'
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {order.status === 'in-progress' ? (isAr ? 'قيد الإنجاز' : 'In Progress') : isAr ? 'بانتظار البدء' : 'Pending'}
            </span>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-md text-[10px] font-black ${
              order.priority === 'high'
                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                : order.priority === 'medium'
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {order.priority === 'high'
              ? isAr
                ? 'أولوية قصوى 🚨'
                : 'High Priority 🚨'
              : order.priority === 'medium'
                ? isAr
                  ? 'أولوية متوسطة ⚠️'
                  : 'Medium Priority ⚠️'
                : isAr
                  ? 'أولوية اعتيادية'
                  : 'Low Priority'}
          </span>
        </div>

        {/* Vehicle Bar */}
        {vehicle && (
          <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div
              onClick={() => setExpandedVehicleOrderId(expandedVehicleOrderId === order.id ? null : order.id)}
              className="flex items-center justify-between gap-3 p-3 bg-slate-50 dark:bg-slate-950 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/25 transition-all cursor-pointer select-none"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <VehicleThumbnail vehicle={vehicle} size="md" />
                <div className="space-y-0.5 min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 block leading-none">
                    {isAr ? 'المركبة المكلفة:' : 'Assigned Vehicle:'}
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">{vehicle.name}</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black">
                      {vehicle.type || (isAr ? 'آلية نقل' : 'Fleet Asset')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="flex items-stretch border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 text-[10px] overflow-hidden leading-none h-7">
                  <div className="px-2.5 flex items-center justify-center font-black text-slate-800 dark:text-slate-100 font-mono">
                    {vehicle.plateNumber}
                  </div>
                  <div className="px-1.5 flex flex-col justify-center items-center bg-emerald-600 text-[7px] text-white font-black">
                    <span>KSA</span>
                  </div>
                </div>

                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all border ${
                    expandedVehicleOrderId === order.id
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-emerald-50 dark:bg-emerald-950/45 border-emerald-200/60 dark:border-emerald-900/40 text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {expandedVehicleOrderId === order.id ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </div>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {expandedVehicleOrderId === order.id && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="overflow-hidden bg-slate-50/60 dark:bg-slate-950/30 border-t border-slate-100 dark:border-slate-800"
                >
                  <div className="p-3.5 space-y-3 text-xs">
                    {(() => {
                      const assignedDriver = drivers.find((d) => d.assignedVehicleId === vehicle.id || d.id === vehicle.assignedDriverId);
                      return assignedDriver ? (
                        <div className="flex items-center gap-3 p-2.5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl">
                          <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 font-black flex items-center justify-center shrink-0 overflow-hidden">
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
                      <div className="p-2 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl space-y-0.5">
                        <span className="text-[9.5px] text-slate-400 font-bold flex items-center gap-1">
                          <Calendar size={10} className="text-indigo-500" />
                          <span>{isAr ? 'آخر صيانة:' : 'Last Maint:'}</span>
                        </span>
                        <span className="font-black text-slate-700 dark:text-slate-200 font-mono block">
                          {vehicle.lastMaintenance || '2026-05-01'}
                        </span>
                      </div>
                      <div className="p-2 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl space-y-0.5">
                        <span className="text-[9.5px] text-slate-400 font-bold flex items-center gap-1">
                          <MapPin size={10} className="text-indigo-500" />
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
                      className="w-full py-2 px-3 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/35 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 font-black rounded-xl border border-indigo-200/60 dark:border-indigo-900/40 flex items-center justify-center gap-1.5 cursor-pointer text-[11px] whitespace-nowrap"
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

        <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 leading-relaxed">{order.description}</h4>

        {/* Work Timer */}
        <div
          className={`p-3 rounded-2xl border transition-all ${
            isRunning
              ? 'bg-emerald-500/[0.04] border-emerald-500/25 ring-1 ring-emerald-500/10'
              : 'bg-slate-50 dark:bg-slate-950 border-slate-200/70 dark:border-slate-800'
          }`}
        >
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  isRunning ? 'bg-emerald-500 text-white animate-pulse' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Clock size={16} />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold block">
                  {isAr ? 'الوقت المستغرق فعلياً في الصيانة:' : 'Actual Maintenance Work Time:'}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatTime(elapsed)}
                  </span>
                  {isRunning && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold animate-pulse">
                      {isAr ? 'جاري الحساب...' : 'Ticking...'}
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
                      className="py-1.5 px-3 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white font-black text-[10px] rounded-lg transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Pause size={11} />
                      <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartTimer(order.id, order.actualWorkTime || 0)}
                      className="py-1.5 px-3 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white font-black text-[10px] rounded-lg transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Play size={11} fill="currentColor" />
                      <span>{isAr ? 'ابدأ العمل' : 'Start/Resume'}</span>
                    </button>
                  )}

                  {(order.actualWorkTime || 0) > 0 && !isRunning && (
                    <button
                      type="button"
                      onClick={() => {
                        saveOrdersToLocalStorage(orders.map((o) => (o.id === order.id ? { ...o, actualWorkTime: 0 } : o)));
                        triggerToast(isAr ? 'تم تصفير مؤقت المهمة' : 'Task timer reset');
                      }}
                      className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-500 rounded-lg cursor-pointer"
                      title={isAr ? 'تصفير المؤقت' : 'Reset Timer'}
                    >
                      <RotateCcw size={12} />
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
          <span className="text-[10px] text-slate-400 block font-bold">
            {isAr ? 'مراحل ومحطات الصيانة الإلزامية:' : 'Required Maintenance Milestones:'}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              order.milestones || [
                { title: 'التشخيص الأولي وفحص الدوائر', checked: false },
                { title: 'فك الأجزاء المتأثرة والتصوير', checked: false },
                { title: 'تركيب قطع الغيار المستلمة', checked: false },
                { title: 'اختبار السلامة الفنية والمعايرة', checked: false },
              ]
            ).map((milestone, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  const baseMilestones = order.milestones || [
                    { title: 'التشخيص الأولي وفحص الدوائر', checked: false },
                    { title: 'فك الأجزاء المتأثرة والتصوير', checked: false },
                    { title: 'تركيب قطع الغيار المستلمة', checked: false },
                    { title: 'اختبار السلامة الفنية والمعايرة', checked: false },
                  ];
                  const updatedMilestones = baseMilestones.map((m, mIdx) => (mIdx === idx ? { ...m, checked: !m.checked } : m));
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
                className={`flex items-center gap-2 p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                  milestone.checked
                    ? 'bg-emerald-500/5 border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-extrabold'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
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
                <span className="text-[10.5px] font-bold leading-tight">{milestone.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Progress Slider */}
        <div className="space-y-2 bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200/60 dark:border-slate-800">
          <div className="flex items-center justify-between text-[10.5px] font-black">
            <span className="text-slate-500 dark:text-slate-400">{isAr ? 'نسبة تقدم الإصلاح والجاهزية:' : 'Repair Progress:'}</span>
            <span className="text-brand-blue-600 dark:text-brand-blue-400 font-mono tabular-nums text-xs">{progressVal}%</span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div className={`h-full bg-gradient-to-l ${colorClass} transition-all duration-300`} style={{ width: `${progressVal}%` }} />
          </div>
          <div className={`px-2 py-0.5 rounded-md text-[9.5px] font-black ${textClass} ${bgClass} text-center`}>{progressLabel}</div>
          <div className="flex items-center gap-3 pt-1">
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={progressVal}
              onChange={(e) => handleProgressChange(order.id, parseInt(e.target.value, 10))}
              className="flex-1 accent-brand-blue-500 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg cursor-pointer"
            />
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => handleProgressChange(order.id, Math.max(0, progressVal - 10))}
                className="w-6 h-6 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black hover:bg-slate-50 flex items-center justify-center cursor-pointer"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => handleProgressChange(order.id, Math.min(100, progressVal + 10))}
                className="w-6 h-6 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black hover:bg-slate-50 flex items-center justify-center cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Parts Issued & Footer */}
        <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[10px] text-slate-400 font-bold">
            {isAr ? `آخر تحديث: ${order.lastUpdate || order.date}` : `Last update: ${order.lastUpdate || order.date}`}
          </span>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setTargetOrderForPartId(order.id);
                onNavigateToSection('tech-parts');
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-black text-[10px] cursor-pointer flex items-center gap-1 whitespace-nowrap"
            >
              <Package size={12} />
              <span>{isAr ? 'طلب قطعة غيار' : 'Request Part'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleCompleteOrder(order.id)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10.5px] px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-sm whitespace-nowrap"
            >
              <CheckCircle2 size={13} />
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

            {/* 4. Assigned Bay & Parts */}
            <button
              type="button"
              onClick={() => onNavigateToSection('tech-parts')}
              className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft flex items-center justify-between text-start hover:shadow-md hover:border-purple-500/35 transition-all cursor-pointer group"
            >
              <div className="space-y-1.5 min-w-0">
                <span className="text-[11px] text-purple-700 dark:text-purple-400 font-black block">
                  {isAr ? 'الممر وقطع الغيار' : 'Bay & Spare Parts'}
                </span>
                <span className="text-base font-black text-slate-900 dark:text-slate-100 block truncate max-w-[170px]">
                  {assignedWorkshop.bay}
                </span>
                <span className="text-[10px] text-slate-400 font-bold">
                  {isAr ? `${inventory.filter((i) => i.quantity > 0).length} صنف جاهز للصرف` : `${inventory.filter((i) => i.quantity > 0).length} parts in stock`}
                </span>
              </div>
              <div className="p-3.5 bg-purple-50 dark:bg-purple-950/45 text-purple-700 dark:text-purple-400 rounded-2xl group-hover:bg-purple-700 group-hover:text-white transition-all shrink-0">
                <Package size={22} />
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
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Flame size={18} />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    {isAr ? 'المهام قيد الإنجاز والعمل الميداني' : 'Active & In-Progress Tasks'}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                    {isAr
                      ? `${techOrders.length} أوامر صيانة نشطة موكلة إليك حالياً في ${assignedWorkshop.bay}`
                      : `${techOrders.length} active work orders currently assigned to you`}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Status Filter */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/70 dark:border-slate-800">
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
                    className={`px-3 py-1.5 rounded-lg text-[10.5px] font-black transition-all cursor-pointer whitespace-nowrap ${
                      inProgressStatusFilter === tab.id
                        ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {isAr ? tab.ar : tab.en}
                  </button>
                ))}
              </div>

              {/* Priority Filter */}
              <select
                value={inProgressPriorityFilter}
                onChange={(e) => setInProgressPriorityFilter(e.target.value as any)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-[11px] font-black text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
              >
                <option value="all">{isAr ? 'كل الأولويات' : 'All Priorities'}</option>
                <option value="high">{isAr ? 'أولوية قصوى' : 'High Priority'}</option>
                <option value="medium">{isAr ? 'أولوية متوسطة' : 'Medium Priority'}</option>
                <option value="low">{isAr ? 'أولوية عادية' : 'Low Priority'}</option>
              </select>
            </div>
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

          {renderQuickDailyTodoCard()}
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 3: OVERDUE & URGENT TASKS (tech-overdue)                         */}
      {/* ===================================================================== */}
      {currentSection === 'tech-overdue' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-rose-200/70 dark:border-rose-900/40 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white">
                  {isAr ? 'المهام المتأخرة والعاجلة' : 'Overdue & Urgent Maintenance Tasks'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                  {isAr
                    ? 'الأعمال التي تجاوزت موعد التنفيذ المحدد أو المصنفة بأولوية قصوى لسرعة إعادة المركبة للخدمة.'
                    : 'Tickets past scheduled date or marked high priority requiring rapid turnaround.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="px-3 py-2 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-900/40 text-center">
                <span className="text-[9.5px] text-rose-600 dark:text-rose-400 font-bold block">{isAr ? 'متأخرة' : 'Overdue'}</span>
                <span className="text-lg font-black tabular-nums text-rose-700 dark:text-rose-300 leading-none">{myOverdueOrders.length}</span>
              </div>
              <div className="px-3 py-2 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/40 text-center">
                <span className="text-[9.5px] text-amber-600 dark:text-amber-400 font-bold block">{isAr ? 'عاجلة اليوم' : 'Urgent'}</span>
                <span className="text-lg font-black tabular-nums text-amber-700 dark:text-amber-300 leading-none">{urgentNotOverdueOrders.length}</span>
              </div>
            </div>
          </div>

          {myOverdueOrders.length === 0 && urgentNotOverdueOrders.length === 0 ? (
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
          ) : (
            <div className="space-y-6">
              {myOverdueOrders.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-black text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    <span>{isAr ? `مهام متأخرة عن الموعد (${myOverdueOrders.length})` : `Past-Due Tasks (${myOverdueOrders.length})`}</span>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {myOverdueOrders.map((order) => {
                      const vehicle = vehicles.find((v) => v.id === order.vehicleId);
                      const daysLate = getDaysOverdue(order.date);
                      return (
                        <div
                          key={order.id}
                          className="p-4 sm:p-5 bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900/50 shadow-soft space-y-3 relative overflow-hidden"
                        >
                          <div className={`absolute top-0 ${isAr ? 'right-0' : 'left-0'} w-1.5 h-full bg-rose-600`} />
                          <div className={`space-y-2.5 ${isAr ? 'pr-2' : 'pl-2'}`}>
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[11px] font-mono font-black bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300">
                                {order.orderNumber}
                              </span>
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-rose-500/15 text-rose-700 dark:text-rose-300">
                                {isAr ? `متأخرة منذ ${daysLate} يوم` : `${daysLate}d overdue`}
                              </span>
                            </div>

                            <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-snug">{order.description}</h4>

                            {vehicle && (
                              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <VehicleThumbnail vehicle={vehicle} size="sm" />
                                  <span className="text-xs font-black text-slate-800 dark:text-slate-200 truncate">{vehicle.name}</span>
                                </div>
                                <span className="text-[10.5px] font-mono font-black text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                                  {vehicle.plateNumber}
                                </span>
                              </div>
                            )}

                            <div className="flex items-center justify-between text-[10.5px] text-slate-500 font-bold">
                              <span>{isAr ? `تاريخ الموعد: ${order.date}` : `Scheduled: ${order.date}`}</span>
                              <span className="tabular-nums text-rose-600 dark:text-rose-400">{isAr ? `الإنجاز: ${order.progress || 0}%` : `Progress: ${order.progress || 0}%`}</span>
                            </div>

                            <div className="flex items-center gap-2 pt-1 flex-wrap">
                              <button
                                type="button"
                                onClick={() => {
                                  handleStartTimer(order.id, order.actualWorkTime || 0);
                                  onNavigateToSection('tech-in-progress');
                                  triggerToast(isAr ? `تم بدء العمل على المهمة المتأخرة ${order.orderNumber}` : `Started overdue task ${order.orderNumber}`);
                                }}
                                className="flex-1 py-2 px-3 bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] rounded-xl cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
                              >
                                <Play size={12} fill="currentColor" />
                                <span>{isAr ? 'بدء العمل الفوري' : 'Start Work Now'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedActiveOrderId(order.id);
                                  onNavigateToSection('tech-diagnostic');
                                }}
                                className="py-2 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-black text-[11px] rounded-xl cursor-pointer flex items-center gap-1 whitespace-nowrap"
                              >
                                <Cpu size={12} />
                                <span>{isAr ? 'دليل الفحص' : 'AI Guide'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {urgentNotOverdueOrders.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-black text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                    <Flame size={14} />
                    <span>{isAr ? `مهام بأولوية قصوى (${urgentNotOverdueOrders.length})` : `High-Priority Urgent Tasks (${urgentNotOverdueOrders.length})`}</span>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {urgentNotOverdueOrders.map((order) => {
                      const vehicle = vehicles.find((v) => v.id === order.vehicleId);
                      return (
                        <div
                          key={order.id}
                          className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-amber-200/80 dark:border-amber-900/50 shadow-soft space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono font-black bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300">
                              {order.orderNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              {isAr ? 'أولوية قصوى' : 'High Priority'}
                            </span>
                          </div>
                          <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">{order.description}</h4>
                          {vehicle && (
                            <p className="text-[11px] text-slate-500 font-bold">
                              {vehicle.name} • <span className="font-mono">{vehicle.plateNumber}</span>
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              handleStartTimer(order.id, order.actualWorkTime || 0);
                              onNavigateToSection('tech-in-progress');
                            }}
                            className="w-full py-2 px-3 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white font-black text-[11px] rounded-xl cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
                          >
                            <Play size={12} fill="currentColor" />
                            <span>{isAr ? 'فتح وتنفيذ المهمة' : 'Open & Execute'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 4: COMPLETED TASKS & MAINTENANCE ARCHIVE (tech-completed)        */}
      {/* ===================================================================== */}
      {currentSection === 'tech-completed' && (
        <div className="space-y-6">
          {/* Header + Summary Metrics */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <History size={22} />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    {isAr ? 'المهام المنجزة وسجل الصيانات' : 'Completed Tasks & Maintenance Log'}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                    {isAr
                      ? 'الأرشيف الكامل لكافة الصيانات التي أنجزتها مع أوقات العمل والقطع المصروفة والتوثيق.'
                      : 'Complete searchable archive of your finished maintenance jobs, logged hours, parts, and sign-offs.'}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-black tabular-nums self-start sm:self-auto">
                {hasCompletedFilters
                  ? isAr
                    ? `${filteredCompletedOrders.length} من ${myCompletedOrders.length} صيانة`
                    : `${filteredCompletedOrders.length} of ${myCompletedOrders.length} Completed`
                  : isAr
                    ? `${myCompletedOrders.length} صيانة منجزة`
                    : `${myCompletedOrders.length} Completed`}
              </span>
            </div>

            {/* Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 font-bold block">{isAr ? 'إجمالي المنجز' : 'Total Finished'}</span>
                <span className="text-xl font-black tabular-nums text-emerald-600 dark:text-emerald-400">{myCompletedOrders.length}</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 font-bold block">{isAr ? 'مركبات تم صيانتها' : 'Vehicles Serviced'}</span>
                <span className="text-xl font-black tabular-nums text-slate-900 dark:text-white">
                  {new Set(myCompletedOrders.map((o) => o.vehicleId)).size}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 font-bold block">{isAr ? 'الوقت المسجل' : 'Total Work Time'}</span>
                <span className="text-lg font-black tabular-nums font-mono text-indigo-600 dark:text-indigo-400">
                  {totalCompletedSeconds > 0 ? formatTime(totalCompletedSeconds) : '00:00'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 font-bold block">{isAr ? 'موثقة بالتوقيع' : 'Signed Logs'}</span>
                <span className="text-xl font-black tabular-nums text-purple-700 dark:text-purple-400">
                  {myCompletedOrders.filter((o) => !!o.signature).length}
                </span>
              </div>
            </div>

            {/* Search & Category Filter */}
            <div className="flex flex-col md:flex-row gap-3 pt-1">
              <div className="relative flex-1">
                <Search size={15} className={`absolute ${isAr ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-slate-400`} />
                <input
                  type="text"
                  value={completedSearchQuery}
                  onChange={(e) => setCompletedSearchQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث برقم الأمر، اسم المركبة، رقم اللوحة، أو وصف العطل...' : 'Search by order #, vehicle, plate, or description...'}
                  className={`w-full py-2.5 ${isAr ? 'pr-10 pl-3' : 'pl-10 pr-3'} bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500`}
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
                    className={`px-3 py-1.5 rounded-lg text-[10.5px] font-black transition-all cursor-pointer whitespace-nowrap ${
                      completedCategoryFilter === cat.id
                        ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {isAr ? cat.ar : cat.en}
                  </button>
                ))}
              </div>
            </div>

            {/* Date Range Filter */}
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

              {(completedDateFrom || completedDateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setCompletedDateFrom('');
                    setCompletedDateTo('');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 text-[11px] font-black transition-all cursor-pointer sm:col-span-2 lg:col-span-1 shrink-0"
                >
                  <X size={13} />
                  <span>{isAr ? 'مسح التاريخ' : 'Clear Dates'}</span>
                </button>
              )}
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
            <div className="space-y-3">
              {filteredCompletedOrders.map((order) => {
                const vehicle = vehicles.find((v) => v.id === order.vehicleId);
                const isExpanded = !!expandedTasks[order.id];
                const elapsed = order.actualWorkTime || 0;

                return (
                  <div
                    key={order.id}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('button, a, input')) return;
                      setExpandedTasks((prev) => ({ ...prev, [order.id]: !prev[order.id] }));
                    }}
                    className={`p-4 rounded-2xl border transition-all relative cursor-pointer select-none ${
                      isExpanded
                        ? 'bg-slate-50/70 dark:bg-slate-950 border-emerald-500/40 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-emerald-400/50'
                    }`}
                  >
                    <div className={`absolute top-0 ${isAr ? 'right-0 rounded-r-2xl' : 'left-0 rounded-l-2xl'} w-1.5 h-full bg-emerald-500`} />

                    <div className={`${isAr ? 'pr-2' : 'pl-2'} space-y-2`}>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10.5px] font-mono font-black bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300">
                            {order.orderNumber}
                          </span>
                          <span className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded font-black">
                            {isAr ? '✓ مكتملة وموثقة' : '✓ Completed'}
                          </span>
                          <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded font-bold">
                            {getCategoryLabel(order.category)}
                          </span>
                        </div>
                        <span className="text-[10.5px] text-slate-400 font-bold font-mono">{order.lastUpdate || order.date}</span>
                      </div>

                      <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100">{order.description}</h4>

                      <div className="flex items-center justify-between gap-2.5 flex-wrap text-[11px] text-slate-500 font-bold pt-1">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <VehicleThumbnail vehicle={vehicle} size="md" />
                          <div className="min-w-0">
                            <span className="block text-xs font-black text-slate-800 dark:text-slate-200 truncate">
                              {vehicle ? vehicle.name : `#${order.vehicleId}`}
                            </span>
                            {vehicle?.plateNumber && (
                              <span className="inline-block text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
                                {vehicle.plateNumber}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {elapsed > 0 && (
                            <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded font-mono tabular-nums text-[10px]">
                              <Clock size={10} />
                              <span>{formatTime(elapsed)}</span>
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                            <span>{isExpanded ? (isAr ? 'طي' : 'Hide') : (isAr ? 'التفاصيل' : 'Details')}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className={`mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-800 space-y-3 overflow-hidden ${isAr ? 'pr-2' : 'pl-2'}`}
                        >
                          {order.partsUsed && order.partsUsed.length > 0 && (
                            <div className="space-y-1">
                              <span className="text-[10px] text-slate-400 font-bold block">{isAr ? 'قطع الغيار المستخدمة:' : 'Parts Used:'}</span>
                              <div className="flex flex-wrap gap-1.5">
                                {order.partsUsed.map((p, idx) => (
                                  <span key={idx} className="text-[10px] font-black bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-lg">
                                    {p}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {order.techNotes && (
                            <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/70 dark:border-slate-800 text-[11px]">
                              <span className="text-[10px] text-slate-400 block font-bold mb-1">{isAr ? 'ملاحظات الفني:' : 'Technician Notes:'}</span>
                              <p className="text-slate-700 dark:text-slate-300">"{order.techNotes}"</p>
                            </div>
                          )}

                          {order.milestones && order.milestones.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {order.milestones.map((milestone, mIdx) => (
                                <div
                                  key={mIdx}
                                  className="flex items-center gap-1.5 p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800 text-[10px]"
                                >
                                  <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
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
                            <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/70 dark:border-slate-800 flex flex-col items-center gap-1">
                              <span className="text-[10px] text-slate-400 font-bold self-start">{isAr ? 'التوقيع الرقمي للفني:' : 'Technician Signature:'}</span>
                              <img src={order.signature} alt="Technician Signature" className="max-h-12 object-contain" referrerPolicy="no-referrer" />
                            </div>
                          )}

                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => handleReopenOrder(order.id)}
                              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-black text-[10.5px] rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <RotateCcw size={12} className="text-indigo-500" />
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
      {/* VIEW 5: SMART DIAGNOSTIC & CATALOGS (tech-diagnostic)                 */}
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
      {/* VIEW 6: PARTS & BAY TOOLS (tech-parts)                                */}
      {/* ===================================================================== */}
      {currentSection === 'tech-parts' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Parts Issuance & Lookup (2/3) */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-700 dark:text-purple-400 flex items-center justify-center shrink-0">
                    <Package size={20} />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-slate-900 dark:text-white">
                      {isAr ? 'صرف وطلب قطع الغيار لأوامر العمل' : 'Technician Parts Issue & Request'}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                      {isAr ? 'اختر أمر العمل ثم اصرف القطعة المتوفرة مباشرة أو ارفع طلب تأمين عاجل.' : 'Select a work order to issue available bay stock or request urgent replenishment.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Target Active Work Order Selector */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-2">
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 block">
                  {isAr ? 'أمر العمل المستلم للقطع:' : 'Target Active Work Order:'}
                </label>
                {techOrders.length === 0 ? (
                  <p className="text-xs text-amber-600 font-bold">{isAr ? 'لا توجد أوامر عمل نشطة حالياً لصرف القطع عليها.' : 'No active work orders available.'}</p>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={targetOrderForPartId || techOrders[0]?.id || ''}
                      onChange={(e) => setTargetOrderForPartId(e.target.value)}
                      className="flex-1 text-xs p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-800 dark:text-slate-100 outline-none"
                    >
                      {techOrders.map((o) => {
                        const v = vehicles.find((veh) => veh.id === o.vehicleId);
                        return (
                          <option key={o.id} value={o.id}>
                            {o.orderNumber} — {v ? `${v.name} (${v.plateNumber})` : o.vehicleId} — {o.description}
                          </option>
                        );
                      })}
                    </select>
                    {(() => {
                      const activeOrder = techOrders.find((o) => o.id === (targetOrderForPartId || techOrders[0]?.id));
                      const veh = activeOrder ? vehicles.find((v) => v.id === activeOrder.vehicleId) : null;
                      if (!veh) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCatalogVehicle(veh);
                            setPartsCatalogSearchQuery('');
                            setIsVehiclePartsCatalogOpen(true);
                          }}
                          className="px-3.5 py-2 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 font-black text-[11px] rounded-xl border border-indigo-200/70 dark:border-indigo-800 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <BookOpen size={13} />
                          <span>{isAr ? 'كتالوج المركبة' : 'Vehicle Catalog'}</span>
                        </button>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Vehicle Scope & Compatibility Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/60 dark:border-purple-900/40">
                <div className="min-w-0 space-y-0.5">
                  <span className="text-[11px] font-black text-purple-900 dark:text-purple-200 block">
                    {isAr ? 'القطع المرتبطة بمركبات حسابك:' : 'Parts filtered for your assigned vehicles:'}
                  </span>
                  <p className="text-[10.5px] font-bold text-slate-600 dark:text-slate-400 truncate">
                    {partsVehicleScope === 'selected-order' && selectedOrderVehicle
                      ? selectedOrderVehicle.name
                      : techAssignedVehicles.length > 0
                        ? techAssignedVehicles.map((v) => v.name).join(' · ')
                        : isAr
                          ? 'لا توجد مركبات مسندة حالياً'
                          : 'No assigned vehicles'}
                  </p>
                </div>

                <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-purple-200/60 dark:border-slate-800 shrink-0 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => {
                      setPartsVehicleScope('tech-vehicles');
                      setPartsCategoryFilter('all');
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-black transition-all cursor-pointer whitespace-nowrap ${
                      partsVehicleScope === 'tech-vehicles'
                        ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {isAr ? `مركبات حسابي (${techAssignedVehicles.length})` : `My Vehicles (${techAssignedVehicles.length})`}
                  </button>
                  {selectedOrderVehicle && (
                    <button
                      type="button"
                      onClick={() => {
                        setPartsVehicleScope('selected-order');
                        setPartsCategoryFilter('all');
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-black transition-all cursor-pointer whitespace-nowrap ${
                        partsVehicleScope === 'selected-order'
                          ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      {isAr ? 'مركبة الأمر المختار' : 'Order Vehicle'}
                    </button>
                  )}
                </div>
              </div>

              {/* Search & Category Filter */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search size={14} className={`absolute ${isAr ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-slate-400`} />
                  <input
                    type="text"
                    value={partsSearchTerm}
                    onChange={(e) => setPartsSearchTerm(e.target.value)}
                    placeholder={isAr ? 'ابحث باسم القطعة أو الرقم الفني...' : 'Search by part name or code...'}
                    className={`w-full py-2.5 ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'} bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none`}
                  />
                </div>
                <select
                  value={partsCategoryFilter}
                  onChange={(e) => setPartsCategoryFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-black text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
                >
                  <option value="all">{isAr ? 'جميع الفئات' : 'All Categories'}</option>
                  {inventoryCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Parts List */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[560px] overflow-y-auto">
                {filteredInventory.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400 font-bold">
                    {isAr ? 'لا توجد قطع متوافقة مع المركبات المحددة أو بحثك' : 'No matching vehicle parts found'}
                  </div>
                ) : (
                  filteredInventory.map((item) => {
                    const isOut = item.quantity <= 0;
                    const isLow = item.quantity > 0 && item.quantity <= item.minQuantity;
                    const activeOrderId = targetOrderForPartId || techOrders[0]?.id || '';
                    const qtyReq = supplyQuantities[item.id] || 1;
                    const matchedVehicles = techAssignedVehicles.filter((v) =>
                      isPartCompatibleWithVehicle(item, v)
                    );

                    return (
                      <div key={item.id} className="py-3.5 flex flex-col gap-3 min-w-0">
                        <div className="flex items-start gap-3 min-w-0">
                          <PartThumbnail item={item} />

                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-black text-slate-900 dark:text-white leading-snug break-words">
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

                            {matchedVehicles.length > 0 && (
                              <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-indigo-700 dark:text-indigo-300">
                                <Truck size={11} className="shrink-0" />
                                <span className="truncate">
                                  {isAr
                                    ? `متوافق مع: ${matchedVehicles.map((v) => v.name).join('، ')}`
                                    : `Fits: ${matchedVehicles.map((v) => v.name).join(', ')}`}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                          {!isOut && activeOrderId ? (
                            <button
                              type="button"
                              onClick={() => handleIssuePartToOrder(activeOrderId, item)}
                              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black rounded-xl cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Check size={13} />
                              <span>{isAr ? 'صرف للأمر' : 'Issue Part'}</span>
                            </button>
                          ) : null}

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
                                    ? `تم إرسال طلب تأمين عاجل (${qtyReq}) وحدة من ${item.name} إلى المستودع المركزي`
                                    : `Urgent supply request sent: ${qtyReq}x ${item.name}`
                                )
                              }
                              className="px-2.5 py-1.5 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white text-[10px] font-black rounded-lg cursor-pointer flex items-center gap-1 whitespace-nowrap"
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
            </div>

            {/* Bay Info + Tool Cabinet Audit (1/3) */}
            <div className="space-y-5">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-3.5">
                <div className="flex items-center gap-2">
                  <Building2 size={16} className="text-brand-blue-500" />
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
                      <span className="font-black text-blue-600 dark:text-blue-400">{assignedWorkshop.bay}</span>
                    </div>
                    <div className="p-2.5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 block">{isAr ? 'المشرف:' : 'Supervisor:'}</span>
                      <span className="font-black text-slate-800 dark:text-slate-200 truncate block">{assignedWorkshop.supervisor}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <MapPin size={12} className="shrink-0" />
                    <span>{assignedWorkshop.location}</span>
                  </div>
                </div>
              </div>

              {/* Tool Cabinet Audit */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wrench size={15} className="text-amber-500" />
                    <h3 className="text-xs font-black text-slate-900 dark:text-white">
                      {isAr ? 'خزانة الممر الكهروميكانيكية' : 'Bay Tool Cabinet Audit'}
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono font-black tabular-nums bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300">
                    {toolsAudit.filter((t) => t.checked).length}/{toolsAudit.length}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {isAr
                    ? 'برجاء تأكيد وتدقيق الأدوات الثقيلة المعارة إليك للحفاظ على الجرد اليومي.'
                    : 'Verify heavy tools checked in/out of your assigned bay cabinet.'}
                </p>

                <div className="space-y-2">
                  {toolsAudit.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => handleToggleTool(tool.id)}
                      className="w-full flex items-center justify-between gap-2 p-2.5 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-800 text-start cursor-pointer text-[11px] transition-all"
                    >
                      <span className={`font-bold ${tool.checked ? 'text-slate-500 line-through' : 'text-slate-800 dark:text-slate-100'}`}>
                        {tool.name}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-md shrink-0 ${
                          tool.checked ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'
                        }`}
                      >
                        {tool.checked ? (isAr ? 'متوفرة' : 'In Bay') : isAr ? 'عهدة خارجية' : 'Checked Out'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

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
        {isVehiclePartsCatalogOpen && selectedCatalogVehicle && (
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
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
                    <BookOpen size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-mono font-bold block">{selectedCatalogVehicle.plateNumber}</span>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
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
                  className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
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
                {inventory
                  .filter((p) => {
                    if (!partsCatalogSearchQuery.trim()) return true;
                    const q = partsCatalogSearchQuery.toLowerCase();
                    return p.name.toLowerCase().includes(q) || p.partNumber.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
                  })
                  .map((item) => (
                    <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <span className="font-black text-xs text-slate-900 dark:text-white block">{item.name}</span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {item.partNumber} • {item.category} • {isAr ? `متوفر: ${item.quantity}` : `Stock: ${item.quantity}`}
                        </span>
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
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[10.5px] font-black rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        {isAr ? 'صرف فوري' : 'Issue Now'}
                      </button>
                    </div>
                  ))}
              </div>
            </motion.div>
          </div>
        )}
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
    </div>
  );
}
