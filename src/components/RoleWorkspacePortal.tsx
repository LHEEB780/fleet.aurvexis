import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  ChevronDown,
  ChevronLeft,
  LogOut,
  Sun,
  Moon,
  Wrench,
  Eye,
  Menu,
  X,
  Globe,
  LayoutDashboard,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Package,
  Award,
  Navigation,
  Truck,
  Building2,
  ClipboardCheck,
  ClipboardList,
  BookOpen,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { User, UserRole, MaintenanceOrder } from '../types';
import { MENU_ITEMS } from '../constants';
import { maintenanceOrders as staticOrders } from '../data';
import { useLanguage } from '../services/LanguageContext';
import { MaintenanceAlertTriangleButton } from './MaintenancePushNotificationCorner';
import { FleetAurvexisVectorEmblem } from './FleetAurvexisLogo';
import { renderBrandInlineStyle } from '../services/themeEngine';

interface RoleWorkspacePortalProps {
  user: User;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onRoleChange: (role: UserRole) => void;
  onLogout: () => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  children: React.ReactNode;
}

type TechWorkStatus = 'available' | 'busy' | 'away';

interface TechSidebarItem {
  id: string;
  labelAr: string;
  labelEn: string;
  group: 'overview' | 'tasks' | 'tools';
  icon: React.ReactNode;
  badgeCount?: number;
  badgeTone?: 'rose' | 'amber' | 'emerald';
}

const VIEWER_ALLOWED_TABS = [
  'dashboard',
  'reports',
  'vehicles',
  'maintenance',
  'periodic-maintenance',
  'workshops',
  'driver-handover',
];

const VIEWER_TAB_LABELS: Record<string, { ar: string; en: string }> = {
  dashboard: { ar: 'بوابة المراقبة والتدقيق', en: 'Monitoring & Audit' },
  maintenance: { ar: 'أوامر الصيانة', en: 'Work Orders' },
  'periodic-maintenance': { ar: 'الصيانة الدورية', en: 'Periodic Checks' },
  workshops: { ar: 'الورش وممرات الفحص', en: 'Workshops & Bays' },
  'driver-handover': { ar: 'فحص واستلام الآليات', en: 'Vehicle Handover' },
  vehicles: { ar: 'سجل المعدات والمركبات', en: 'Fleet Registry' },
  reports: { ar: 'التقارير والإحصائيات', en: 'Reports & KPIs' },
};

const VIEWER_GROUP_ORDER = ['command', 'engineering', 'operations'] as const;
const TECH_GROUP_ORDER = ['overview', 'tasks', 'tools'] as const;
const DRIVER_GROUP_ORDER = ['overview', 'missions', 'support'] as const;

export default function RoleWorkspacePortal({
  user,
  activeTab,
  setActiveTab,
  onRoleChange,
  onLogout,
  isDarkMode,
  toggleDarkMode,
  children,
}: RoleWorkspacePortalProps) {
  const { language, setLanguage, t, dir } = useLanguage();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [hasAvatarError, setHasAvatarError] = useState(false);
  const [brandPrimaryColor, setBrandPrimaryColor] = useState(
    () => localStorage.getItem('saas_brand_primary_color') || '#5b21b6'
  );
  const [saasBrandName, setSaasBrandName] = useState(
    () => localStorage.getItem('saas_brand_name') || 'FleetAurvexis'
  );
  const [saasBrandLogo, setSaasBrandLogo] = useState(
    () => localStorage.getItem('saas_brand_logo') || ''
  );

  const [techWorkStatus, setTechWorkStatus] = useState<TechWorkStatus>(() => {
    const saved = localStorage.getItem('fleet_tech_work_status');
    return saved === 'busy' || saved === 'away' ? saved : 'available';
  });

  const computeTechCounts = useCallback(() => {
    let ordersList: MaintenanceOrder[] = staticOrders;
    try {
      const saved = localStorage.getItem('fleet_maintenance_orders_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          ordersList = parsed;
        }
      }
    } catch {
      ordersList = staticOrders;
    }

    const isMine = (o: MaintenanceOrder) =>
      o.technicianId === '201' || o.technicianId === user.id || o.technicianId === 'u2';

    const inProgress = ordersList.filter(
      (o) => o.technicianId === '201' && o.status !== 'completed'
    ).length;

    const overdue = ordersList.filter(
      (o) => (o.technicianId === '201' || o.technicianId === user.id) && o.status !== 'completed' && o.date < '2026-06-03'
    ).length;

    const completed = ordersList.filter(
      (o) => isMine(o) && o.status === 'completed'
    ).length;

    const dailyRemaining = inProgress;

    return { dailyRemaining, inProgress, overdue, completed };
  }, [user.id]);

  const [techCounts, setTechCounts] = useState(() => computeTechCounts());

  const computeDriverMetrics = useCallback(() => {
    let activeTripsCount = 2;
    let isDrivingNow = true;
    let projectsCount = 3;
    try {
      const tripsRaw = localStorage.getItem('fleet_driver_trips');
      if (tripsRaw) {
        const parsed = JSON.parse(tripsRaw);
        if (Array.isArray(parsed)) {
          activeTripsCount = parsed.filter((tr: any) => tr.status === 'in_progress' || tr.status === 'scheduled' || tr.status === 'paused').length;
          isDrivingNow = parsed.some((tr: any) => tr.status === 'in_progress');
        }
      }
    } catch {}
    try {
      const projectsRaw = localStorage.getItem('fleet_driver_projects');
      if (projectsRaw) {
        const parsed = JSON.parse(projectsRaw);
        if (Array.isArray(parsed)) {
          projectsCount = parsed.length;
        }
      }
    } catch {}
    return { activeTripsCount, isDrivingNow, projectsCount };
  }, []);

  const [driverMetrics, setDriverMetrics] = useState(() => computeDriverMetrics());

  const [enabledModuleIds, setEnabledModuleIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('saas_enabled_modules');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return MENU_ITEMS.map((item) => item.id);
  });

  const [customFeaturePermissions, setCustomFeaturePermissions] = useState<Record<
    string,
    Record<string, boolean>
  > | null>(() => {
    const saved = localStorage.getItem('saas_rbac_custom_features');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return null;
  });

  useEffect(() => {
    setHasAvatarError(false);
    setMobileSidebarOpen(false);
    setTechCounts(computeTechCounts());
  }, [user.id, user.avatar, user.role, computeTechCounts]);

  useEffect(() => {
    const handleStorageUpdate = () => {
      const savedRbac = localStorage.getItem('saas_rbac_custom_features');
      if (savedRbac) {
        try {
          setCustomFeaturePermissions(JSON.parse(savedRbac));
        } catch (e) {}
      } else {
        setCustomFeaturePermissions(null);
      }

      const savedModules = localStorage.getItem('saas_enabled_modules');
      if (savedModules) {
        try {
          setEnabledModuleIds(JSON.parse(savedModules));
        } catch (e) {}
      }

      const savedColor = localStorage.getItem('saas_brand_primary_color');
      if (savedColor) setBrandPrimaryColor(savedColor);

      const savedName = localStorage.getItem('saas_brand_name');
      if (savedName) setSaasBrandName(savedName);

      setSaasBrandLogo(localStorage.getItem('saas_brand_logo') || '');

      const savedStatus = localStorage.getItem('fleet_tech_work_status');
      if (savedStatus === 'available' || savedStatus === 'busy' || savedStatus === 'away') {
        setTechWorkStatus(savedStatus);
      }

      setTechCounts(computeTechCounts());
      setDriverMetrics(computeDriverMetrics());
    };

    window.addEventListener('storage', handleStorageUpdate);
    window.addEventListener('rbac-updated', handleStorageUpdate);
    window.addEventListener('tech-orders-updated', handleStorageUpdate);
    window.addEventListener('tech-status-updated', handleStorageUpdate);
    window.addEventListener('driver-portal-updated', handleStorageUpdate);
    return () => {
      window.removeEventListener('storage', handleStorageUpdate);
      window.removeEventListener('rbac-updated', handleStorageUpdate);
      window.removeEventListener('tech-orders-updated', handleStorageUpdate);
      window.removeEventListener('tech-status-updated', handleStorageUpdate);
      window.removeEventListener('driver-portal-updated', handleStorageUpdate);
    };
  }, [computeTechCounts, computeDriverMetrics]);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 768) setMobileSidebarOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [mobileSidebarOpen]);

  const isTech = user.role === 'technician';
  const isDriver = user.role === 'driver';

  const handleTechStatusSelect = (status: TechWorkStatus) => {
    setTechWorkStatus(status);
    localStorage.setItem('fleet_tech_work_status', status);
    window.dispatchEvent(new CustomEvent('tech-status-updated', { detail: { status } }));
  };

  const techSidebarItems: TechSidebarItem[] = [
    {
      id: 'dashboard',
      labelAr: 'ملخصي اليومي',
      labelEn: 'Daily Overview',
      group: 'overview',
      icon: <LayoutDashboard size={16} />,
    },
    {
      id: 'tech-daily-tasks',
      labelAr: 'قائمة المهام السريعة',
      labelEn: 'Quick Daily Tasks',
      group: 'tasks',
      icon: <ClipboardList size={16} />,
      badgeCount: techCounts.dailyRemaining,
      badgeTone: 'emerald',
    },
    {
      id: 'tech-in-progress',
      labelAr: 'المهام قيد الإنجاز',
      labelEn: 'In-Progress Tasks',
      group: 'tasks',
      icon: <Clock size={16} />,
      badgeCount: techCounts.inProgress,
      badgeTone: 'amber',
    },
    {
      id: 'tech-overdue',
      labelAr: 'المهام المتأخرة والعاجلة',
      labelEn: 'Overdue & Urgent',
      group: 'tasks',
      icon: <AlertTriangle size={16} />,
      badgeCount: techCounts.overdue,
      badgeTone: 'rose',
    },
    {
      id: 'tech-completed',
      labelAr: 'المهام المنجزة وسجل الصيانات',
      labelEn: 'Completed & Maint. Log',
      group: 'tasks',
      icon: <CheckCircle2 size={16} />,
      badgeCount: techCounts.completed,
      badgeTone: 'emerald',
    },
    {
      id: 'tech-diagnostic',
      labelAr: 'التشخيص الذكي للأعطال',
      labelEn: 'Smart AI Diagnostic',
      group: 'tools',
      icon: <Sparkles size={16} />,
    },
    {
      id: 'tech-catalogs',
      labelAr: 'كتالوجات الصيانة الذكي',
      labelEn: 'Smart Maint. Catalogs',
      group: 'tools',
      icon: <BookOpen size={16} />,
    },
    {
      id: 'tech-parts',
      labelAr: 'عهدة الأدوات والمعدات',
      labelEn: 'Tools & Equipment Custody',
      group: 'tools',
      icon: <Wrench size={16} />,
    },
  ];

  const driverSidebarItems: Array<{
    id: string;
    labelAr: string;
    labelEn: string;
    group: (typeof DRIVER_GROUP_ORDER)[number];
    icon: React.ReactNode;
    badgeCount?: number;
    badgeTone?: 'rose' | 'amber' | 'emerald';
  }> = [
    {
      id: 'dashboard',
      labelAr: 'لوحة القيادة',
      labelEn: 'Dashboard',
      group: 'overview',
      icon: <Award size={16} />,
    },
    {
      id: 'driver-map',
      labelAr: 'الخريطة والتتبع',
      labelEn: 'Live GPS Map',
      group: 'overview',
      icon: <Navigation size={16} />,
    },
    {
      id: 'driver-trips',
      labelAr: 'سجل الرحلات',
      labelEn: 'Trips Log',
      group: 'overview',
      icon: <Truck size={16} />,
      badgeCount: driverMetrics.activeTripsCount,
      badgeTone: 'amber',
    },
    {
      id: 'driver-projects',
      labelAr: 'المشاريع المسندة',
      labelEn: 'Assigned Projects',
      group: 'missions',
      icon: <Building2 size={16} />,
      badgeCount: driverMetrics.projectsCount,
      badgeTone: 'emerald',
    },
    {
      id: 'driver-checklist',
      labelAr: 'فحص واستلام الآلية',
      labelEn: 'Vehicle Inspection',
      group: 'missions',
      icon: <ClipboardCheck size={16} />,
    },
    {
      id: 'driver-report',
      labelAr: 'إبلاغ عن عطل',
      labelEn: 'Report Fault',
      group: 'support',
      icon: <Wrench size={16} />,
    },
    {
      id: 'driver-history',
      labelAr: 'سجل الأنشطة',
      labelEn: 'Activity History',
      group: 'support',
      icon: <FileText size={16} />,
    },
  ];

  const viewerTabs = MENU_ITEMS.filter((item) => {
    if (!VIEWER_ALLOWED_TABS.includes(item.id)) return false;
    if (customFeaturePermissions && customFeaturePermissions[item.id]) {
      if (!customFeaturePermissions[item.id][user.role]) return false;
    } else if (!item.roles.includes(user.role)) {
      return false;
    }
    return item.id === 'dashboard' || enabledModuleIds.includes(item.id);
  });

  const roleShortLabel = isTech
    ? language === 'ar'
      ? 'فني'
      : 'Tech'
    : isDriver
      ? language === 'ar'
        ? 'السائق'
        : 'Driver'
      : language === 'ar'
        ? 'مراقب'
        : 'Viewer';

  const compactBadgeText = isTech
    ? techWorkStatus === 'available'
      ? language === 'ar'
        ? 'متوفر للعمل'
        : 'Available'
      : techWorkStatus === 'busy'
        ? language === 'ar'
          ? 'في مهمة'
          : 'Busy'
        : language === 'ar'
          ? 'استراحة'
          : 'On Break'
    : isDriver
      ? driverMetrics.isDrivingNow
        ? language === 'ar'
          ? 'على الطريق'
          : 'On Route'
        : language === 'ar'
          ? 'سائق نقل ثقيل'
          : 'Heavy Driver'
      : language === 'ar'
        ? 'مراقب جودة'
        : 'Observer';

  const roleBadgeText = isTech
    ? techWorkStatus === 'available'
      ? language === 'ar'
        ? 'فني ميكانيك معتمد • متوفر للعمل'
        : 'Certified Technician • Available'
      : techWorkStatus === 'busy'
        ? language === 'ar'
          ? 'فني ميكانيك معتمد • مشغول بمهمة'
          : 'Certified Technician • Busy'
        : language === 'ar'
          ? 'فني ميكانيك معتمد • في استراحة'
          : 'Certified Technician • On Break'
    : isDriver
      ? driverMetrics.isDrivingNow
        ? language === 'ar'
          ? 'سائق نقل ثقيل معتمد • رحلة نشطة'
          : 'Certified Heavy Driver • On Route'
        : language === 'ar'
          ? 'سائق نقل ثقيل معتمد • بوابة الميدان'
          : 'Certified Heavy Driver • Field Portal'
      : language === 'ar'
        ? 'مراقب جودة ونظام • قراءة فقط'
        : 'Quality Observer • Read-Only';

  const portalSubtitle = isTech
    ? language === 'ar'
      ? 'بوابة الفني الميداني'
      : 'Technician Portal'
    : isDriver
      ? language === 'ar'
        ? 'بوابة السائق الميداني'
        : 'Driver Field Portal'
      : language === 'ar'
        ? 'بوابة المراقبة والتدقيق'
        : 'Observer Portal';

  const avatarFallbackChar = user.name
    ? user.name.startsWith('الفني ')
      ? user.name.substring(6, 7)
      : user.name.startsWith('المراقب ')
        ? user.name.substring(8, 9)
        : user.name.startsWith('السائق ')
          ? user.name.substring(7, 8)
          : user.name.charAt(0)
    : 'أ';

  const getViewerTabLabel = (id: string) => {
    const labelObj = VIEWER_TAB_LABELS[id];
    if (labelObj) {
      return language === 'ar' ? labelObj.ar : labelObj.en;
    }
    return t(`menu.${id}`);
  };

  const getTechGroupTitle = (group: (typeof TECH_GROUP_ORDER)[number]) => {
    if (group === 'overview') {
      return language === 'ar' ? 'لوحة الفني' : 'Technician Hub';
    }
    if (group === 'tasks') {
      return language === 'ar' ? 'مهام الصيانة وسجل العمل' : 'Tasks & Maint. Log';
    }
    return language === 'ar' ? 'التشخيص وقطع الغيار' : 'Diagnostics & Spares';
  };

  const getDriverGroupTitle = (group: (typeof DRIVER_GROUP_ORDER)[number]) => {
    if (group === 'overview') {
      return language === 'ar' ? 'القيادة والتتبع' : 'Driving & Tracking';
    }
    if (group === 'missions') {
      return language === 'ar' ? 'المشاريع والعهدة' : 'Projects & Custody';
    }
    return language === 'ar' ? 'الأعطال والسجل' : 'Faults & History';
  };

  const getViewerGroupTitle = (group: (typeof VIEWER_GROUP_ORDER)[number]) => {
    if (group === 'command') {
      return language === 'ar' ? 'المراقبة والتقارير' : 'Audit & Reports';
    }
    if (group === 'engineering') {
      return language === 'ar' ? 'الصيانة والورش' : 'Maintenance & Bays';
    }
    return language === 'ar' ? 'الأسطول والفحص' : 'Fleet & Handover';
  };

  const getBadgeStyle = (tone: TechSidebarItem['badgeTone'], isActive: boolean) => {
    if (isActive) {
      return 'bg-white/20 text-white border border-white/20';
    }
    if (tone === 'rose') {
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25';
    }
    if (tone === 'amber') {
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25';
    }
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25';
  };

  const renderSidebarNav = (isMobileDrawer: boolean) => (
    <>
      <nav className="flex-1 px-2.5 py-3 space-y-3 overflow-y-auto">
        {isTech ? (
          <>
            {/* Quick Field Status Switcher in Technician Sidebar */}
            {(!collapsed || isMobileDrawer) && (
              <div className="p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-black text-slate-500 dark:text-slate-400">
                  <span>{language === 'ar' ? 'الحالة الميدانية' : 'Field Availability'}</span>
                  <span
                    className={
                      techWorkStatus === 'available'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : techWorkStatus === 'busy'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                    }
                  >
                    {techWorkStatus === 'available'
                      ? language === 'ar'
                        ? 'متوفر'
                        : 'Available'
                      : techWorkStatus === 'busy'
                        ? language === 'ar'
                          ? 'في مهمة'
                          : 'Busy'
                        : language === 'ar'
                          ? 'استراحة'
                          : 'Break'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-950/70 border border-slate-200/60 dark:border-slate-800/70">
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
                      onClick={() => handleTechStatusSelect(st.id)}
                      className={`py-1.5 px-1 rounded-lg text-[10px] font-black transition-colors cursor-pointer whitespace-nowrap ${
                        techWorkStatus === st.id
                          ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {language === 'ar' ? st.ar : st.en}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {TECH_GROUP_ORDER.map((group, groupIdx) => {
              const items = techSidebarItems.filter((item) => item.group === group);
              if (items.length === 0) return null;

              return (
                <div key={group} className="space-y-1">
                  {!collapsed || isMobileDrawer ? (
                    <div className="px-2.5 pt-1 pb-0.5 text-[10.5px] font-black tracking-wide text-slate-500 dark:text-slate-400">
                      <span className="truncate block">{getTechGroupTitle(group)}</span>
                    </div>
                  ) : (
                    groupIdx > 0 && (
                      <div className="my-1.5 border-t border-slate-200/80 dark:border-slate-800/70" />
                    )
                  )}

                  <div className="space-y-1">
                    {items.map((item) => {
                      const isActive =
                        activeTab === item.id ||
                        (item.id === 'dashboard' && !techSidebarItems.some((i) => i.id === activeTab));
                      const label = language === 'ar' ? item.labelAr : item.labelEn;
                      return (
                        <button
                          key={`${isMobileDrawer ? 'mob' : 'desk'}-${item.id}`}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            if (isMobileDrawer) setMobileSidebarOpen(false);
                          }}
                          title={collapsed && !isMobileDrawer ? label : undefined}
                          className={`relative w-full min-h-[42px] flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            collapsed && !isMobileDrawer ? 'justify-center' : ''
                          } ${
                            isActive
                              ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-sm border border-purple-700/35 font-black'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-purple-500/10 dark:hover:bg-purple-950/30 hover:text-purple-800 dark:hover:text-purple-300'
                          }`}
                        >
                          <span
                            className={`shrink-0 ${
                              isActive ? 'text-purple-200' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.icon}
                          </span>
                          {(!collapsed || isMobileDrawer) && (
                            <>
                              <span className="truncate flex-1 text-start">{label}</span>
                              {typeof item.badgeCount === 'number' && (
                                <span
                                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums shrink-0 ${getBadgeStyle(
                                    item.badgeTone,
                                    isActive
                                  )}`}
                                >
                                  {item.badgeCount}
                                </span>
                              )}
                            </>
                          )}
                          {collapsed && !isMobileDrawer && typeof item.badgeCount === 'number' && item.badgeCount > 0 && item.badgeTone === 'rose' && (
                            <span className="absolute top-1.5 end-1.5 w-2 h-2 rounded-full bg-rose-500" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </>
        ) : isDriver ? (
          <>
            {/* Driver Live Status Summary in Sidebar */}
            {(!collapsed || isMobileDrawer) && (
              <div className="p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-black text-slate-500 dark:text-slate-400">
                  <span>{language === 'ar' ? 'الحالة الميدانية' : 'Field Status'}</span>
                  <span className={driverMetrics.isDrivingNow ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                    {driverMetrics.isDrivingNow
                      ? language === 'ar'
                        ? 'رحلة نشطة'
                        : 'On Route'
                      : language === 'ar'
                        ? 'متوقف'
                        : 'Standby'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-black text-slate-800 dark:text-slate-200">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${driverMetrics.isDrivingNow ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                  <span className="truncate">
                    {driverMetrics.isDrivingNow
                      ? language === 'ar'
                        ? 'القيادة جارية على المسار'
                        : 'Driving on Assigned Route'
                      : language === 'ar'
                        ? 'في وضع الاستراحة / التوقف'
                        : 'Parked / On Break'}
                  </span>
                </div>
              </div>
            )}

            {DRIVER_GROUP_ORDER.map((group, groupIdx) => {
              const items = driverSidebarItems.filter((item) => item.group === group);
              if (items.length === 0) return null;

              return (
                <div key={group} className="space-y-1">
                  {!collapsed || isMobileDrawer ? (
                    <div className="px-2.5 pt-1 pb-0.5 text-[10.5px] font-black tracking-wide text-slate-500 dark:text-slate-400">
                      <span className="truncate block">{getDriverGroupTitle(group)}</span>
                    </div>
                  ) : (
                    groupIdx > 0 && (
                      <div className="my-1.5 border-t border-slate-200/80 dark:border-slate-800/70" />
                    )
                  )}

                  <div className="space-y-1">
                    {items.map((item) => {
                      const isActive =
                        activeTab === item.id ||
                        (item.id === 'dashboard' && !driverSidebarItems.some((i) => i.id === activeTab));
                      const label = language === 'ar' ? item.labelAr : item.labelEn;
                      return (
                        <button
                          key={`${isMobileDrawer ? 'mob' : 'desk'}-${item.id}`}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            if (isMobileDrawer) setMobileSidebarOpen(false);
                          }}
                          title={collapsed && !isMobileDrawer ? label : undefined}
                          className={`relative w-full min-h-[42px] flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            collapsed && !isMobileDrawer ? 'justify-center' : ''
                          } ${
                            isActive
                              ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-sm border border-purple-700/35 font-black'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-purple-500/10 dark:hover:bg-purple-950/30 hover:text-purple-800 dark:hover:text-purple-300'
                          }`}
                        >
                          <span
                            className={`shrink-0 ${
                              isActive ? 'text-purple-200' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.icon}
                          </span>
                          {(!collapsed || isMobileDrawer) && (
                            <>
                              <span className="truncate flex-1 text-start">{label}</span>
                              {typeof item.badgeCount === 'number' && (
                                <span
                                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums shrink-0 ${getBadgeStyle(
                                    item.badgeTone,
                                    isActive
                                  )}`}
                                >
                                  {item.badgeCount}
                                </span>
                              )}
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </>
        ) : (
          VIEWER_GROUP_ORDER.map((group, groupIdx) => {
            const items = viewerTabs.filter((item) => item.group === group);
            if (items.length === 0) return null;

            return (
              <div key={group} className="space-y-1">
                {!collapsed || isMobileDrawer ? (
                  <div className="px-2.5 pt-1 pb-0.5 text-[10.5px] font-black tracking-wide text-slate-500 dark:text-slate-400">
                    <span className="truncate block">{getViewerGroupTitle(group)}</span>
                  </div>
                ) : (
                  groupIdx > 0 && (
                    <div className="my-1.5 border-t border-slate-200/80 dark:border-slate-800/70" />
                  )
                )}

                <div className="space-y-0.5">
                  {items.map((item) => {
                    const isActive = activeTab === item.id;
                    const label = getViewerTabLabel(item.id);
                    return (
                      <button
                        key={`${isMobileDrawer ? 'mob' : 'desk'}-${item.id}`}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id);
                          if (isMobileDrawer) setMobileSidebarOpen(false);
                        }}
                        title={collapsed && !isMobileDrawer ? label : undefined}
                        className={`w-full min-h-[42px] flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          collapsed && !isMobileDrawer ? 'justify-center' : ''
                        } ${
                          isActive
                            ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white shadow-sm border border-purple-700/35 font-black'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-purple-500/10 dark:hover:bg-purple-950/30 hover:text-purple-800 dark:hover:text-purple-300'
                        }`}
                      >
                        <span
                          className={`shrink-0 ${
                            isActive ? 'text-purple-200' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {item.icon}
                        </span>
                        {(!collapsed || isMobileDrawer) && (
                          <span className="truncate flex-1 text-start">{label}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </nav>

      {/* Sidebar Footer Controls */}
      <div className="p-2.5 border-t border-slate-200/80 dark:border-slate-800/80 space-y-1 shrink-0">
        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleDarkMode}
          className={`w-full min-h-[40px] flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition-colors cursor-pointer ${
            collapsed && !isMobileDrawer ? 'justify-center' : ''
          }`}
          title={
            isDarkMode
              ? language === 'ar'
                ? 'التبديل للوضع النهاري'
                : 'Switch to Light Mode'
              : language === 'ar'
                ? 'التبديل للوضع الليلي'
                : 'Switch to Dark Mode'
          }
        >
          {isDarkMode ? (
            <Sun size={16} className="text-amber-400 shrink-0" />
          ) : (
            <Moon size={16} className="text-violet-600 shrink-0" />
          )}
          {(!collapsed || isMobileDrawer) && (
            <span className="truncate">
              {isDarkMode
                ? language === 'ar'
                  ? 'الوضع النهاري'
                  : 'Light Mode'
                : language === 'ar'
                  ? 'الوضع الليلي'
                  : 'Dark Mode'}
            </span>
          )}
        </button>

        {/* Language Toggle */}
        <button
          type="button"
          onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
          className={`w-full min-h-[40px] flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition-colors cursor-pointer ${
            collapsed && !isMobileDrawer ? 'justify-center' : ''
          }`}
          title={language === 'ar' ? 'English' : 'العربية'}
        >
          <Globe size={16} className="text-purple-600 dark:text-purple-400 shrink-0" />
          {(!collapsed || isMobileDrawer) && (
            <span className="truncate">
              {language === 'ar' ? 'تبديل اللغة (EN)' : 'Language (عربي)'}
            </span>
          )}
        </button>

        {/* Logout */}
        <button
          type="button"
          onClick={onLogout}
          className={`w-full min-h-[40px] flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer ${
            collapsed && !isMobileDrawer ? 'justify-center' : ''
          }`}
          title={t('menu.logout')}
        >
          <LogOut size={16} className="shrink-0" />
          {(!collapsed || isMobileDrawer) && (
            <span className="truncate">{t('menu.logout')}</span>
          )}
        </button>
      </div>
    </>
  );

  return (
    <div
      className="flex h-screen bg-[#dfe5ef] dark:bg-[#050810] text-slate-900 dark:text-slate-100 font-sans overflow-hidden transition-colors duration-300"
      dir={dir}
    >
      <style>{renderBrandInlineStyle(brandPrimaryColor, isDarkMode)}</style>

      {/* Desktop Role Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-[#e9edf5] dark:bg-[#080c16] border-slate-300/80 dark:border-slate-800/80 transition-all duration-300 shrink-0 ${
          dir === 'rtl' ? 'border-l' : 'border-r'
        } ${collapsed ? 'w-16' : 'w-64'}`}
      >
        <div className="p-3.5 flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800/70 min-h-[64px]">
          {!collapsed ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9.5 h-9.5 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-md shadow-purple-950/25 overflow-hidden border border-purple-500/30 bg-[#090D16] p-0.5">
                {saasBrandLogo ? (
                  <img
                    src={saasBrandLogo}
                    alt="Logo"
                    className="w-full h-full object-cover rounded-xl"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <FleetAurvexisVectorEmblem className="w-full h-full" />
                )}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-black tracking-tight text-slate-900 dark:text-white truncate">
                  {saasBrandName || 'FleetAurvexis'}
                </span>
                <span className="text-[9.5px] font-bold text-purple-700 dark:text-purple-400 truncate">
                  {portalSubtitle}
                </span>
              </div>
            </div>
          ) : (
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm overflow-hidden border border-purple-500/30 bg-[#090D16] mx-auto p-0.5">
              {saasBrandLogo ? (
                <img
                  src={saasBrandLogo}
                  alt="Logo"
                  className="w-full h-full object-cover rounded-lg"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <FleetAurvexisVectorEmblem className="w-full h-full" />
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-800/70 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer shrink-0"
            title={collapsed ? (language === 'ar' ? 'توسيع القائمة' : 'Expand') : (language === 'ar' ? 'طي القائمة' : 'Collapse')}
          >
            {collapsed ? (
              <Menu size={16} />
            ) : (
              <ChevronLeft size={16} className={dir === 'ltr' ? 'rotate-180' : ''} />
            )}
          </button>
        </div>

        {renderSidebarNav(false)}
      </aside>

      {/* Mobile Slide-Out Role Sidebar Drawer */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: dir === 'rtl' ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: dir === 'rtl' ? '100%' : '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className={`relative z-10 w-72 max-w-[84vw] h-full bg-[#eef1f8] dark:bg-[#080c16] flex flex-col shadow-2xl border-slate-200 dark:border-slate-800 ${
                dir === 'rtl' ? 'ms-auto border-r' : 'me-auto border-r'
              }`}
              style={dir === 'rtl' ? { marginInlineStart: 0 } : undefined}
            >
              <div className="p-3.5 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 min-h-[60px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0 shadow-md overflow-hidden border border-purple-500/30 bg-[#090D16] p-0.5">
                    {saasBrandLogo ? (
                      <img
                        src={saasBrandLogo}
                        alt="Logo"
                        className="w-full h-full object-cover rounded-lg"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <FleetAurvexisVectorEmblem className="w-full h-full" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-black text-slate-900 dark:text-white block truncate">
                      {saasBrandName || 'FleetAurvexis'}
                    </span>
                    <span className="text-[10px] font-bold text-purple-700 dark:text-purple-400 block truncate">
                      {portalSubtitle}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer shrink-0"
                  aria-label="Close menu"
                >
                  <X size={18} />
                </button>
              </div>

              {renderSidebarNav(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Clean Single-Row Role Header */}
        <header className="bg-[#eef1f8]/95 dark:bg-[#0b101d]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 z-30 shrink-0 shadow-2xs">
          <div className="px-2.5 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-2">
            {/* Start Side: Mobile Sidebar Toggle + User Identity */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 overflow-hidden">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="md:hidden w-9 h-9 flex items-center justify-center rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 shadow-2xs cursor-pointer shrink-0 active:scale-95"
                title={language === 'ar' ? 'قائمة الأقسام' : 'Sections Menu'}
                aria-label="Open menu"
              >
                <Menu size={17} />
              </button>

              <div className="relative shrink-0">
                <div className="w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-xl overflow-hidden ring-2 ring-purple-500/30 shadow-xs bg-gradient-to-br from-indigo-950 via-purple-900 to-violet-950 flex items-center justify-center">
                  {!hasAvatarError && user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={() => setHasAvatarError(true)}
                    />
                  ) : (
                    <span className="text-white font-black text-xs sm:text-sm select-none">
                      {avatarFallbackChar}
                    </span>
                  )}
                </div>
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border-2 border-white dark:border-[#0b101d] ${
                    isTech
                      ? techWorkStatus === 'available'
                        ? 'bg-emerald-500'
                        : techWorkStatus === 'busy'
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                      : isDriver
                        ? driverMetrics.isDrivingNow
                          ? 'bg-emerald-500'
                          : 'bg-amber-500'
                        : 'bg-indigo-500'
                  }`}
                />
              </div>

              <div className={`min-w-0 flex-1 overflow-hidden ${dir === 'rtl' ? 'text-right' : 'text-left'}`}>
                <h1 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                  {user.name}
                </h1>
                <div className="flex items-center mt-0.5 min-w-0 max-w-full overflow-hidden">
                  <span
                    className={`inline-flex items-center gap-1 max-w-full px-1.5 py-0.5 rounded-md text-[9px] font-black border overflow-hidden ${
                      isTech
                        ? techWorkStatus === 'available'
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
                          : techWorkStatus === 'busy'
                            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20'
                            : 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20'
                        : isDriver
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
                          : 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20'
                    }`}
                  >
                    {isTech ? (
                      <Wrench size={9} className="shrink-0" />
                    ) : isDriver ? (
                      <Truck size={9} className="shrink-0" />
                    ) : (
                      <Eye size={9} className="shrink-0" />
                    )}
                    <span className="truncate sm:hidden">{compactBadgeText}</span>
                    <span className="hidden sm:inline truncate">{roleBadgeText}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* End Side: Compact Actions Cluster */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              {/* Maintenance Alerts Quick Button */}
              <MaintenanceAlertTriangleButton
                filterDriverVehicle={isDriver}
                onNavigateToTab={() => {
                  setActiveTab(isTech ? 'tech-overdue' : isDriver ? 'driver-history' : 'periodic-maintenance');
                }}
                className="h-8.5 sm:h-9 rounded-xl px-2 sm:px-2.5 text-xs font-bold"
              />

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleDarkMode}
                className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/70 dark:border-slate-700/80 text-slate-700 dark:text-amber-300 shadow-2xs transition-all cursor-pointer active:scale-95 shrink-0"
                title={
                  isDarkMode
                    ? language === 'ar'
                      ? 'الوضع النهاري'
                      : 'Light Mode'
                    : language === 'ar'
                      ? 'الوضع الليلي'
                      : 'Dark Mode'
                }
              >
                {isDarkMode ? <Sun size={15} /> : <Moon size={15} className="text-violet-600" />}
              </button>

              {/* Role Switcher Dropdown */}
              <div className="relative shrink-0">
                <button
                  id="portal-role-switcher-btn"
                  type="button"
                  onClick={() => setRoleDropdownOpen(!roleDropdownOpen)}
                  className="h-8.5 sm:h-9 flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/70 dark:border-slate-700/80 rounded-xl transition-all shadow-2xs cursor-pointer shrink-0 active:scale-95"
                  title={t('common.role')}
                >
                  <Shield size={13} className="text-purple-700 dark:text-purple-400 shrink-0" />
                  <span className="text-[10.5px] sm:text-[11px] font-black text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    {roleShortLabel}
                  </span>
                  <ChevronDown
                    size={11}
                    className={`text-slate-400 transition-transform shrink-0 ${
                      roleDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {roleDropdownOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setRoleDropdownOpen(false)}
                      />
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.96 }}
                        transition={{ duration: 0.15 }}
                        className={`absolute top-10.5 w-56 max-w-[calc(100vw-1.5rem)] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl z-50 p-2 overflow-hidden ${
                          dir === 'rtl' ? 'left-0' : 'right-0'
                        }`}
                      >
                        <p
                          className={`px-3 py-1.5 text-[10px] uppercase font-black text-slate-400 dark:text-slate-500 ${
                            dir === 'rtl' ? 'text-right' : 'text-left'
                          }`}
                        >
                          {language === 'ar' ? 'تبديل الصلاحيات الفورية' : 'Instant Role Simulation'}
                        </p>
                        {[
                          {
                            id: 'admin',
                            labelAr: '🔑 مدير الصيانة والأسطول',
                            labelEn: '🔑 Fleet Admin',
                          },
                          {
                            id: 'technician',
                            labelAr: '🔧 فني ميكانيك أول',
                            labelEn: '🔧 Lead Technician',
                          },
                          {
                            id: 'viewer',
                            labelAr: '👁️ مراقب جودة ونظام (معاينة)',
                            labelEn: '👁️ Quality Observer',
                          },
                          {
                            id: 'driver',
                            labelAr: '🚛 سائق نقل ثقيل',
                            labelEn: '🚛 Heavy Driver',
                          },
                        ].map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => {
                              onRoleChange(r.id as UserRole);
                              setRoleDropdownOpen(false);
                            }}
                            className={`w-full px-3.5 py-2 text-[11px] font-black rounded-xl transition-colors cursor-pointer ${
                              dir === 'rtl' ? 'text-right' : 'text-left'
                            } ${
                              user.role === r.id
                                ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 font-black'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {language === 'ar' ? r.labelAr : r.labelEn}
                          </button>
                        ))}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {/* Logout Button */}
              <button
                type="button"
                onClick={onLogout}
                className="h-8.5 sm:h-9 w-8.5 sm:w-auto sm:px-3 bg-rose-500/10 hover:bg-rose-500 text-rose-600 hover:text-white border border-rose-500/20 dark:border-rose-500/30 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 shadow-xs shrink-0"
                title={language === 'ar' ? 'تسجيل الخروج' : 'Logout'}
              >
                <LogOut size={14} className="shrink-0" />
                <span className="text-[11px] font-black hidden sm:inline">
                  {language === 'ar' ? 'خروج' : 'Exit'}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6">
          <div className="max-w-7xl mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${user.role}-${activeTab}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}
