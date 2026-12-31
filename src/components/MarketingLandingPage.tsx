import React, { useState, useEffect, useMemo } from 'react';
import { 
  ArrowRight, 
  Check, 
  Cpu, 
  Globe2, 
  Sparkles, 
  ChevronRight, 
  Users, 
  Activity, 
  Clock, 
  Download, 
  FileCheck, 
  Info, 
  Layers, 
  Shield, 
  Code, 
  Grid, 
  Terminal, 
  Sliders, 
  RefreshCw, 
  FileText, 
  ExternalLink,
  Lock,
  Bookmark,
  Share2,
  Copy,
  Zap,
  HardDrive,
  Truck,
  Smartphone,
  Wrench,
  Star,
  Menu,
  X,
  Building2,
  Phone,
  Mail,
  ChevronDown,
  ChevronLeft,
  BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useLanguage } from '../services/LanguageContext';
import { saveDocument } from '../services/firebase';
import FleetManagersShowcaseModal from './FleetManagersShowcaseModal';
import VideoTutorialsModal from './VideoTutorialsModal';
import SuccessStoriesCarousel from './CustomerSuccessStories';
import MarketingArticlesSection from './MarketingArticlesSection';
import MarketingPricingSection, { PricingPlanId, BillingCycle } from './MarketingPricingSection';
import MarketingFooter, { FooterColumnItem } from './MarketingFooter';
import FleetAurvexisLogo, { FleetAurvexisVectorEmblem } from './FleetAurvexisLogo';
import officialLogoImg from '../assets/images/fleet_aurvexis_brand_logo_1787051487788.jpg';
import { 
  EnterprisePartner, 
  DEFAULT_ENTERPRISE_PARTNERS, 
  migratePartners 
} from '../data/enterprisePartnersData';
import EnterprisePartnerModal from './EnterprisePartnerModal';
import { CookieConsentBanner } from './legal/CookieConsentBanner';
import { LegalDocument } from '../types/legal';
import { getStoredLegalDocuments } from '../data/legalDocumentsData';

import enterpriseFleetDepot from '../assets/images/enterprise_fleet_depot_1782935136613.jpg';
import highwayLogisticsTruck from '../assets/images/highway_logistics_truck_1782935190395.jpg';
import driverTruckInspection from '../assets/images/driver_truck_inspection_1786784371761.jpg';
import aiFleetDiagnostics from '../assets/images/ai_fleet_diagnostics_1786785439472.jpg';
import mechanicTruckWorkshop from '../assets/images/mechanic_truck_workshop_1782935168167.jpg';
import reviewAbdulrahmanImg from '../assets/images/review_abdulrahman_otaibi_1798749138877.jpg';
import reviewSalehImg from '../assets/images/review_saleh_khalidi_1798749139011.jpg';
import reviewFaisalImg from '../assets/images/review_faisal_sudairy_1798749138712.jpg';

interface MarketingLandingPageProps {
  onNavigateToCRM?: () => void;
  onNavigateToSaaS: (autoLogin?: boolean) => void;
  onNavigateToSuperAdmin?: () => void;
  onNavigateToLegal?: (docId?: string) => void;
  brandPrimaryColor?: string;
  brandName?: string;
  brandDesc?: string;
  isInsideApp?: boolean;
  onNavigateToTab?: (tab: string) => void;
  portalMode?: 'marketing' | 'saas' | 'super-admin' | 'legal';
}

// Reconstructed high-fidelity default lists from MarketingAdmin
const DEFAULT_FEATURES = [
  {
    id: 'f-1',
    icon: 'Truck',
    titleAr: 'إدارة أسطول النقل والسيارات',
    titleEn: 'Fleet Ledger Integrity',
    descAr: 'سجل متكامل لكل مركبة ومعدة، مع تحليلات الوقود وتواريخ الفحص الأسبوعي لمنع الأعطال المفاجئة.',
    descEn: 'Log technical properties, active drivers, and safety validation statuses cleanly across any layout.',
    badgeAr: 'أساسي',
    badgeEn: 'Core',
    image: highwayLogisticsTruck
  },
  {
    id: 'f-2',
    icon: 'Smartphone',
    titleAr: 'تلقي بلاغات السائقين والصوتيات',
    titleEn: 'Driver Feedback Channels',
    descAr: 'بوابة ويب متناسقة بالكامل للسائقين لإرسال بلاغات ميكانيكية فورية مع دعم رسائل الصوت والفحص بالباركود للسلامة.',
    descEn: 'Instant reporting desk that allows drivers to submit issues, including fast voice note capture.',
    badgeAr: 'تفاعلي',
    badgeEn: 'Interactive',
    image: driverTruckInspection
  },
  {
    id: 'f-3',
    icon: 'Cpu',
    titleAr: 'الذكاء الاصطناعي لتشخيص الأعطال ذاتياً',
    titleEn: 'Interactive AI Diagnostics',
    descAr: 'محرك ميكانيكي ذكي يقوم بالتدقيق والفحص التلقائي لرموز الأخطاء ويقترح مسار الإصلاح المثالي والقطع اللازمة.',
    descEn: 'Instantly query diagnostic codes and parse engine troubleshooting scripts natively using model integrations.',
    badgeAr: 'حصري',
    badgeEn: 'AI Powered',
    image: aiFleetDiagnostics
  },
  {
    id: 'f-4',
    icon: 'Wrench',
    titleAr: 'إدارة الورش والمواعيد الدورية',
    titleEn: 'Workshops & Preventative Triggers',
    descAr: 'تنظيم مهام الفنيين وصيانة المعدات وفق جداول زمنية دقيقة لتقليل مدة تعطل الأسطول التشغيلية.',
    descEn: 'Schedule service plans, dispatch workorders, and optimize technician workbench allocations dynamically.',
    badgeAr: 'جديد',
    badgeEn: 'New Update',
    image: mechanicTruckWorkshop
  }
];

const DEFAULT_CLIENTS = DEFAULT_ENTERPRISE_PARTNERS;

const DEFAULT_REVIEWS = [
  {
    id: 'r-1',
    authorNameAr: 'المهندس عبدالرحمن العتيبي',
    authorNameEn: 'Eng. Abdulrahman Al-Otaibi',
    roleAr: 'مدير العمليات اللوجستية',
    roleEn: 'VP of Fleet Logistics',
    companyAr: 'المسار المستدام للنقل اللوجستي',
    companyEn: 'Sustainable National Cargo',
    contentAr: 'ساعدتنا بوابة صيانة المعدات في دمج الفنيين مع تقارير السائقين الصوتية بشكل فوري. مستوى التحكم في استهلاك قطع الغيار فاق توقعاتنا بكثير!',
    contentEn: 'This platform transformed our maintenance response. Integrating driver voice reports directly with the mechanics desk has cut down repair cycle-times extensively.',
    rating: 5,
    avatar: reviewAbdulrahmanImg
  },
  {
    id: 'r-2',
    authorNameAr: 'المهندس صالح الخالدي',
    authorNameEn: 'Eng. Saleh Al-Khaldi',
    roleAr: 'رئيس وحدة صيانة المعدات الثقيلة',
    roleEn: 'Head of Heavy Equipment Maintenance',
    companyAr: 'فيوتشر تراك للخدمات البيئية',
    companyEn: 'FutureTrack Eco Services',
    contentAr: 'الذكاء الاصطناعي لفحص كود الأعطال يثير الإعجاب. نوفر الآن آلاف الريالات يومياً عبر استباق الأعطال وتصليح الحشوات قبل تضرر رأس المحرك.',
    contentEn: 'The AI diagnostics scanner is highly impressive. We prevent massive cylinder head damage by proactive component swaps triggered by sensor thresholds.',
    rating: 5,
    avatar: reviewSalehImg
  },
  {
    id: 'r-3',
    authorNameAr: 'د. فيصل السديري',
    authorNameEn: 'Dr. Faisal Al-Sudairy',
    roleAr: 'مشرف الخدمات البلدية والمعدات',
    roleEn: 'Municipal Services Supervisor',
    companyAr: 'أوربت ترانزيت للنقل الطاقي',
    companyEn: 'TransOrbit Hybrid Transit',
    contentAr: 'نظام إدارة الإطارات ومراقبة مستويات الضغط يعطينا رؤية أمان حقيقية وموثوقة على شبكتنا الميدانية. نوصي به بشدة لأي قطاع بلدي أو نقلي.',
    contentEn: 'The tire integrity desk and tire inventory audit tools give us reliable safety views on active vehicles. Highly recommended for municipal environments.',
    rating: 5,
    avatar: reviewFaisalImg
  }
];

const migrateReviews = (reviews: any[]) => {
  const legacyAvatarMap: Record<string, string> = {
    'r-1': reviewAbdulrahmanImg,
    'r-2': reviewSalehImg,
    'r-3': reviewFaisalImg,
  };
  return reviews.map((rev, idx) => {
    const avatar = String(rev?.avatar || '');
    const isLegacyStock =
      !avatar ||
      avatar.includes('unsplash.com') ||
      avatar.startsWith('/src/');
    if (isLegacyStock) {
      const fallbackById = legacyAvatarMap[rev?.id] || [reviewAbdulrahmanImg, reviewSalehImg, reviewFaisalImg][idx % 3];
      return { ...rev, avatar: fallbackById };
    }
    return rev;
  });
};

const DEFAULT_FOOTER_COLUMNS = [
  {
    id: "col-1",
    titleAr: "الحلول",
    titleEn: "Solutions",
    items: [
      { id: "item-1-1", labelAr: "الحل لمالكي الأساطيل", labelEn: "Fleet Owners" },
      { id: "item-1-2", labelAr: "الحل للأساطيل الكبيرة", labelEn: "Enterprise Fleets" },
      { id: "item-1-3", labelAr: "قطاع الإنشاءات والبناء", labelEn: "Construction Sector" },
      { id: "item-1-4", labelAr: "مقدمو الخدمات التشغيلية", labelEn: "Service Providers" },
      { id: "item-1-5", labelAr: "البلديات والجهات الحكومية", labelEn: "Municipalities & Government" },
      { id: "item-1-6", labelAr: "النقل اللوجستي والشاحنات", labelEn: "Logistics & Trucking" },
      { id: "item-1-7", labelAr: "قطاع المدارس والتعليم", labelEn: "Schools & Education" }
    ]
  },
  {
    id: "col-2",
    titleAr: "المنتج والمميزات",
    titleEn: "Product Features",
    items: [
      { id: "item-2-1", labelAr: "جدولة الصيانة الوقائية PM", labelEn: "Preventative Maintenance PM" },
      { id: "item-2-2", labelAr: "الفحوصات الرقمية والباركود", labelEn: "Digital Inspection & Barcode" },
      { id: "item-2-3", labelAr: "أوامر العمل وعقود الصيانة", labelEn: "Work Orders & Contracts" },
      { id: "item-2-4", labelAr: "قائمة مستودع وجرد قطع الغيار", labelEn: "Spare Parts Ledger" },
      { id: "item-2-5", labelAr: "إدارة أصول الأسطول الفني", labelEn: "Fleet Asset Management" },
      { id: "item-2-6", labelAr: "أتمتة العمليات وحوكمة الامتثال", labelEn: "Ecosystem Compliance Audit" }
    ]
  },
  {
    id: "col-3",
    titleAr: "أهم المصادر والأقسام",
    titleEn: "Key Resources",
    items: [
      { id: "item-3-1", labelAr: "قصص ودراسات نجاح العملاء", labelEn: "Validated Customer Case Stories" },
      { id: "item-3-2", labelAr: "مدونة FleetAurvexis للفنيين", labelEn: "FleetAurvexis Engineering Blog" },
      { id: "item-3-3", labelAr: "مكتبة الفيديوهات والشروحات", labelEn: "Platform Video Library" },
      { id: "item-3-4", labelAr: "أدلة وركائز الاستخدام التشغيلي", labelEn: "Operations Guides" },
      { id: "item-3-art-5", labelAr: "دليل حافلات المدارس والتعليم", labelEn: "School Bus Safety & Governance Guide" }
    ]
  },
  {
    id: "col-4",
    titleAr: "الشركة والدعم",
    titleEn: "Company & Support",
    items: [
      { id: "item-4-1", labelAr: "نبذة عن شركة FleetAurvexis", labelEn: "About FleetAurvexis" },
      { id: "item-4-2", labelAr: "غرفة المركز الإعلامي والأخبار", labelEn: "Corporate Press Room" },
      { id: "item-4-3", labelAr: "الشراكات اللوجستية والتحالفات", labelEn: "Strategic Supply Partnerships" },
      { id: "item-4-4", labelAr: "الاتصال المباشر بالدعم الفني", labelEn: "24/7 Engineers Helpdesk" },
      { id: "item-4-5", labelAr: "بوابة فنيي الصيانة وشركاء الخدمة", labelEn: "Service Providers Portal" },
      { id: "item-4-6", labelAr: "تنسيق وحجز عرض تقديمي ديمو للمنصة", labelEn: "Request a Dynamic Demo Run" }
    ]
  }
];

const sanitizeFooterColumns = (cols: any[], activeBrandName: string = 'FleetAurvexis') => {
  if (!Array.isArray(cols)) return DEFAULT_FOOTER_COLUMNS;
  const brand = activeBrandName || 'FleetAurvexis';
  return cols.map(col => {
    let items = Array.isArray(col.items) ? col.items.map((item: any) => {
      let labelAr = (item.labelAr || '')
        .replace(/ميكانيك 360/g, brand)
        .replace(/ميكانيك360/g, brand)
        .replace(/شعبة صيانة الآليات والمعدات/g, brand);
      let labelEn = (item.labelEn || '')
        .replace(/Mechanic 360/g, brand)
        .replace(/Mechanic360/g, brand);
      if (item.id === 'item-4-1') {
        labelAr = `نبذة عن شركة ${brand}`;
        labelEn = `About ${brand}`;
      }
      return {
        ...item,
        labelAr,
        labelEn
      };
    }) : [];

    // Ensure item-1-7 (قطاع المدارس والتعليم) is present in col-1
    if (col.id === 'col-1') {
      const hasEducation = items.some((it: any) => it.id === 'item-1-7');
      if (!hasEducation) {
        items.push({ id: "item-1-7", labelAr: "قطاع المدارس والتعليم", labelEn: "Schools & Education" });
      }
    }

    // Ensure item-3-art-5 (دليل حافلات المدارس والتعليم) is present in col-3 and remove unwanted items
    if (col.id === 'col-3') {
      // Filter out removed items (Fleetio, ROI Calculator, Daily log worksheets)
      items = items.filter((it: any) => 
        it.id !== 'item-3-5' && 
        it.id !== 'item-3-6' && 
        it.id !== 'item-3-7' && 
        !it.labelAr?.includes('فليتيو') && 
        !it.labelAr?.includes('العائد الاستثماري') && 
        !it.labelAr?.includes('سجلات الحركة')
      );

      const hasSchoolArticle = items.some((it: any) => it.id === 'item-3-art-5');
      if (!hasSchoolArticle) {
        items.push({ id: "item-3-art-5", labelAr: "دليل حافلات المدارس والتعليم", labelEn: "School Bus Safety & Governance Guide" });
      }
    }

    // Ensure item-4-2 and item-4-3 are present in col-4
    if (col.id === 'col-4') {
      const hasMediaCenter = items.some((it: any) => it.id === 'item-4-2' || it.labelAr?.includes('المركز الإعلامي'));
      if (!hasMediaCenter) {
        items.splice(1, 0, { id: "item-4-2", labelAr: "غرفة المركز الإعلامي والأخبار", labelEn: "Corporate Press Room" });
      }
      const hasPartnerships = items.some((it: any) => it.id === 'item-4-3' || it.labelAr?.includes('الشراكات اللوجستية'));
      if (!hasPartnerships) {
        items.splice(2, 0, { id: "item-4-3", labelAr: "الشراكات اللوجستية والتحالفات", labelEn: "Strategic Supply Partnerships" });
      }
    }

    return {
      ...col,
      items
    };
  });
};

const getReviewInitials = (name: string) => {
  if (!name) return '??';
  const clean = name.replace(/(المهندس|المهندسة|الدكتور|الدكتورة|الأستاذ|الأستاذة|الشيخ|م\.|د\.)/g, '').trim();
  const parts = clean.split(' ').filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`;
  }
  return parts[0] ? parts[0].substring(0, 2) : '??';
};

export default function MarketingLandingPage({
  onNavigateToSaaS,
  onNavigateToSuperAdmin,
  onNavigateToLegal,
  brandPrimaryColor = '#5b21b6',
  brandName = '',
  brandDesc = '',
  isInsideApp = false,
  onNavigateToTab,
  portalMode
}: MarketingLandingPageProps) {
  
  const { language, setLanguage, dir, t } = useLanguage();
  const isRtl = dir === 'rtl';

  const effectivePortalMode = portalMode || (localStorage.getItem('saas_portal_mode') as 'marketing' | 'saas') || 'marketing';

  // Helper to migrate legacy/broken feature image URLs to reliable local assets
  const migrateFeatures = (features: typeof DEFAULT_FEATURES) => {
    return features.map((feat) => {
      const featImg = feat?.image || '';
      if (feat.id === 'f-1' && (!featImg || featImg.includes('unsplash.com') || featImg.startsWith('/src/'))) {
        return { ...feat, image: highwayLogisticsTruck };
      }
      if (feat.id === 'f-2' && (!featImg || featImg.includes('unsplash.com') || featImg.startsWith('/src/'))) {
        return { ...feat, image: driverTruckInspection };
      }
      if (feat.id === 'f-3' && (!featImg || featImg.includes('unsplash.com') || featImg.includes('photo-1486006920555') || featImg.startsWith('/src/'))) {
        return { ...feat, image: aiFleetDiagnostics };
      }
      if (feat.id === 'f-4' && (!featImg || featImg.includes('unsplash.com') || featImg.startsWith('/src/'))) {
        return { ...feat, image: mechanicTruckWorkshop };
      }
      return feat;
    });
  };

  // Dynamic states initialized from localStorage with robust fallbacks
  const [featuresList, setFeaturesList] = useState(() => {
    const stored = localStorage.getItem('saas_marketing_features_v1');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return migrateFeatures(parsed);
        }
      } catch (e) {}
    }
    return DEFAULT_FEATURES;
  });

  const [clientsList, setClientsList] = useState<EnterprisePartner[]>(() => {
    const stored = localStorage.getItem('saas_marketing_clients_v2');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return migratePartners(parsed);
        }
      } catch (e) {}
    }
    return DEFAULT_ENTERPRISE_PARTNERS;
  });

  // Selected partner for viewing complete case study & operational article modal
  const [selectedPartnerForStory, setSelectedPartnerForStory] = useState<EnterprisePartner | null>(null);

  const [reviewsList, setReviewsList] = useState(() => {
    const stored = localStorage.getItem('saas_marketing_reviews_v1');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const migrated = migrateReviews(parsed);
          localStorage.setItem('saas_marketing_reviews_v1', JSON.stringify(migrated));
          return migrated;
        }
      } catch (e) {}
    }
    return DEFAULT_REVIEWS;
  });

  // Dynamic Legal Documents synchronized with Admin & Public Portal
  const [legalDocs, setLegalDocs] = useState<LegalDocument[]>(() => getStoredLegalDocuments());

  useEffect(() => {
    const handleLegalUpdate = () => {
      setLegalDocs(getStoredLegalDocuments());
    };
    window.addEventListener('fleet_legal_documents_updated', handleLegalUpdate);
    window.addEventListener('storage', handleLegalUpdate);
    return () => {
      window.removeEventListener('fleet_legal_documents_updated', handleLegalUpdate);
      window.removeEventListener('storage', handleLegalUpdate);
    };
  }, []);

  const footerLegalDocs = useMemo(() => {
    return legalDocs
      .filter(d => d.status === 'published' && d.showInFooter !== false)
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  }, [legalDocs]);

  const [footerColumnsList, setFooterColumnsList] = useState(() => {
    const activeBrand = brandName || 'FleetAurvexis';
    const stored = localStorage.getItem('saas_marketing_footer_columns_v2');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const sanitized = sanitizeFooterColumns(parsed, activeBrand);
        localStorage.setItem('saas_marketing_footer_columns_v2', JSON.stringify(sanitized));
        return sanitized;
      } catch (e) {}
    }
    const defaultSanitized = sanitizeFooterColumns(DEFAULT_FOOTER_COLUMNS, activeBrand);
    localStorage.setItem('saas_marketing_footer_columns_v2', JSON.stringify(defaultSanitized));
    return defaultSanitized;
  });

  // Keep states in sync with any modifications in the Admin panel
  useEffect(() => {
    const handleStorageChange = () => {
      const activeBrand = brandName || 'FleetAurvexis';
      const storedFeatures = localStorage.getItem('saas_marketing_features_v1');
      if (storedFeatures) {
        try { 
          const parsed = JSON.parse(storedFeatures);
          if (Array.isArray(parsed)) {
            setFeaturesList(migrateFeatures(parsed));
          }
        } catch (e) {}
      }
      const storedClients = localStorage.getItem('saas_marketing_clients_v2');
      if (storedClients) {
        try { 
          const parsed = JSON.parse(storedClients);
          if (Array.isArray(parsed)) {
            setClientsList(migratePartners(parsed));
          }
        } catch (e) {}
      }
      const storedReviews = localStorage.getItem('saas_marketing_reviews_v1');
      if (storedReviews) {
        try {
          const parsed = JSON.parse(storedReviews);
          if (Array.isArray(parsed)) {
            setReviewsList(migrateReviews(parsed));
          }
        } catch (e) {}
      }
      const storedFooter = localStorage.getItem('saas_marketing_footer_columns_v2');
      if (storedFooter) {
        try { 
          const parsed = JSON.parse(storedFooter);
          const sanitized = sanitizeFooterColumns(parsed, activeBrand);
          setFooterColumnsList(sanitized); 
        } catch (e) {}
      }
    };

    window.addEventListener('storage', handleStorageChange);
    // Custom trigger for same-window updates
    window.addEventListener('marketing-data-updated', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('marketing-data-updated', handleStorageChange);
    };
  }, [brandName]);

  // Helper to resolve high-fidelity default images if none are supplied customly
  const getFeatureImage = (id: string, customImage?: string) => {
    if (customImage && !customImage.includes('unsplash.com') && !customImage.startsWith('/src/')) return customImage;
    switch (id) {
      case 'f-1': return highwayLogisticsTruck;
      case 'f-2': return driverTruckInspection;
      case 'f-3': return aiFleetDiagnostics;
      case 'f-4': return mechanicTruckWorkshop;
      default: return aiFleetDiagnostics;
    }
  };

  // State elements
  const [isShowcaseOpen, setIsShowcaseOpen] = useState(false);
  const [selectedShowcaseTab, setSelectedShowcaseTab] = useState<string>('owners');
  const [isVideoLibraryOpen, setIsVideoLibraryOpen] = useState(false);
  const [selectedVideoId, setSelectedVideoId] = useState<string | undefined>(undefined);
  const [selectedReview, setSelectedReview] = useState(0);
  const [isReviewHovered, setIsReviewHovered] = useState(false);
  const [reviewImageError, setReviewImageError] = useState(false);

  // Auto play reviews slider
  useEffect(() => {
    if (isReviewHovered) return;
    const interval = setInterval(() => {
      setReviewsList(prevReviews => {
        if (prevReviews.length === 0) return prevReviews;
        setSelectedReview(prev => (prev + 1) % prevReviews.length);
        return prevReviews;
      });
    }, 6000);
    return () => clearInterval(interval);
  }, [isReviewHovered]);

  // Reset image error whenever selectedReview changes
  useEffect(() => {
    setReviewImageError(false);
  }, [selectedReview]);
  
  // Pricing/ROI Calculator states
  const [calcVehicles, setCalcVehicles] = useState(25);
  const [calcCostPerVehicle, setCalcCostPerVehicle] = useState(150); // monthly maintenance cost

  // Leads submission states
  const [showSignupModal, setShowSignupModal] = useState(false);
  const [signupForm, setSignupForm] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    fleetSize: '20-50'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [selectedPricingIntent, setSelectedPricingIntent] = useState<{
    plan: PricingPlanId;
    cycle: BillingCycle;
    isQuote?: boolean;
  } | null>(null);

  const openPricingModal = (plan: PricingPlanId, cycle: BillingCycle, isQuote = false) => {
    setSelectedPricingIntent({ plan, cycle, isQuote });
    setSignupForm((prev) => ({
      ...prev,
      fleetSize: plan === 'basic' ? '1-10' : plan === 'pro' ? '11-50' : '200+',
    }));
    setSubmitSuccess(false);
    setShowSignupModal(true);
  };

  // Dynamic branding computations with robust sanitization
  const getCleanBrandName = (val?: string) => {
    if (!val || val === 'شعبة صيانة الآليات والمعدات التخصصية' || val.includes('شعبة صيانة') || val.includes('المعدات التخصصية') || val.toLowerCase().includes('axoventra')) {
      return 'FleetAurvexis';
    }
    return val;
  };

  const getCleanBrandDesc = (val?: string, lang: string = 'ar') => {
    if (!val || val.includes('شعبة صيانة') || val.includes('المعدات التخصصية') || val.includes('حساب الكلف') || val.includes('للعجلات')) {
      return lang === 'ar' 
        ? 'المنظومة السحابية الذكية المتكاملة لحوكمة صيانة المركبات والمعدات الثقيلة للمؤسسات والشركات الكبرى.' 
        : 'The ultimate digital ecosystem for fleet vehicle maintenance, preventative PM tracking, and AI-enabled diagnostics.';
    }
    return val;
  };

  const effectiveBrandName = getCleanBrandName(brandName || localStorage.getItem('saas_brand_name') || '');
  const effectiveBrandDesc = getCleanBrandDesc(brandDesc || localStorage.getItem('saas_brand_desc') || '', language);

  // Simulated live automation logs for the landing sandbox
  const [logs, setLogs] = useState<Array<{ id: string; time: string; msgAr: string; msgEn: string; status: 'ok' | 'info' | 'warning' }>>([
    { id: '1', time: '11:45:02', msgAr: 'تأكيد سلامة اتصال الخادم السحابي بالمنطقة الشرقية', msgEn: 'SaaS Core connectivity established in Node-West-1', status: 'ok' },
    { id: '2', time: '11:45:15', msgAr: 'أتمتة: تسجيل فحص وقائي تلقائي للشاحنة رقم #0438', msgEn: 'Automation rule [fleet.pm_routine] registered for Truck #0438', status: 'info' },
    { id: '3', time: '11:45:30', msgAr: 'محرك الذكاء الاصطناعي: تم فحص وتحليل كود العطل P0301 بنجاح', msgEn: 'AI Diagnostics: Code P0301 misfire scanned & diagnostic recommended', status: 'ok' }
  ]);
  const [activeBayLoad, setActiveBayLoad] = useState(48);
  const [scannedQRsCount, setScannedQRsCount] = useState(142);
  const userTouchedSlider = React.useRef(false);

  // Maintain ref to activeBayLoad so background telemetry log generator always has latest user-adjusted values
  const activeBayLoadRef = React.useRef(activeBayLoad);
  useEffect(() => {
    activeBayLoadRef.current = activeBayLoad;
  }, [activeBayLoad]);

  // Background logging effect
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0];
      const currentLoad = activeBayLoadRef.current;

      const logTemplates = [
        { 
          msgAr: 'مزامنة مستشعرات الإطارات ومستوى ضغط الهواء للمقطورة #0992', 
          msgEn: 'Synced tire pressure telemetry for trailer asset #0992', 
          status: 'ok' as const 
        },
        { 
          msgAr: 'تنبيه: الكشف عن انخفاض في مستوى سائل تبريد المحرك للرافعة الكاتربيلر', 
          msgEn: 'Warning: Coolant levels near minimum safety threshold on CAT Forklift', 
          status: 'warning' as const 
        },
        { 
          msgAr: 'تسجيل طلب فحص دوري جديد وارد من هاتف السائق الفني شاكر', 
          msgEn: 'New driver inspection report received from field tech Shaker', 
          status: 'info' as const 
        },
        { 
          msgAr: 'توليد كود واستجابة QR Code لملصق المركبة رقم #0112 للطباعة', 
          msgEn: 'Generated system QR tag for high-speed printer sync on Asset #0112', 
          status: 'ok' as const 
        }
      ];
      
      let chosen;
      // If the workshop bay load is critically high, dynamically trigger warning logs reflecting that state!
      if (currentLoad > 80 && Math.random() > 0.3) {
        chosen = {
          msgAr: `تنبيه حرج: تجاوزت ورشة العمل نسبة إشغال آمنة بقيمة (${currentLoad}%)`,
          msgEn: `Critical warning: Workshop has exceeded safe capacity at (${currentLoad}%)`,
          status: 'warning' as const
        };
      } else {
        chosen = logTemplates[Math.floor(Math.random() * logTemplates.length)];
      }

      setLogs(prev => [
        { id: Date.now().toString(), time: timeStr, ...chosen },
        ...prev.slice(0, 5)
      ]);

      // Gently drift/fluctuate activeBayLoad around the current value (+/- 1) to simulate real-time live updates
      if (!userTouchedSlider.current) {
        setActiveBayLoad(prev => {
          const drift = Math.random() > 0.5 ? 1 : -1;
          const nextVal = prev + drift;
          return Math.max(10, Math.min(100, nextVal));
        });
      }

      setScannedQRsCount(prev => prev + 1);
    }, 8000);

    return () => clearInterval(timer);
  }, []);

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupForm.name || !signupForm.email || !signupForm.phone) {
      alert(language === 'ar' ? 'الرجاء تعبئة جميع الحقول المطلوبة' : 'Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    const newLeadId = `lead-${Date.now()}`;
    const leadPayload = {
      id: newLeadId,
      ...signupForm,
      selectedPlan: selectedPricingIntent?.plan || null,
      billingCycle: selectedPricingIntent?.cycle || null,
      requestType: selectedPricingIntent?.isQuote ? 'custom_quote' : 'free_trial',
      submittedAt: new Date().toISOString(),
      date: new Date().toISOString().split('T')[0],
      brand: effectiveBrandName,
      status: 'new'
    };

    try {
      await saveDocument('saas_leads', newLeadId, leadPayload);
      
      // Also update local storage for CRM
      try {
        const storedLeads = localStorage.getItem('saas_crm_leads_v1');
        const leadsList = storedLeads ? JSON.parse(storedLeads) : [];
        localStorage.setItem('saas_crm_leads_v1', JSON.stringify([leadPayload, ...leadsList]));
        window.dispatchEvent(new CustomEvent('marketing-data-updated'));
      } catch (e) {}

      setSubmitSuccess(true);
      setSignupForm({ name: '', email: '', phone: '', company: '', fleetSize: '20-50' });
    } catch (err) {
      console.error('Error saving lead:', err);
      // Fallback to localStorage
      try {
        const storedLeads = localStorage.getItem('saas_crm_leads_v1');
        const leadsList = storedLeads ? JSON.parse(storedLeads) : [];
        localStorage.setItem('saas_crm_leads_v1', JSON.stringify([leadPayload, ...leadsList]));
        window.dispatchEvent(new CustomEvent('marketing-data-updated'));
      } catch (e) {}

      const localLeads = JSON.parse(localStorage.getItem('saas_local_leads') || '[]');
      localLeads.push(leadPayload);
      localStorage.setItem('saas_local_leads', JSON.stringify(localLeads));
      setSubmitSuccess(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Re-sync brand to localStorage for consistent identity
  const syncLocalBranding = () => {
    localStorage.setItem('saas_brand_name', effectiveBrandName);
    localStorage.setItem('saas_brand_desc', effectiveBrandDesc);
    localStorage.setItem('saas_brand_primary_color', brandPrimaryColor);
    window.dispatchEvent(new Event('storage'));
  };

  useEffect(() => {
    syncLocalBranding();
  }, [effectiveBrandName, effectiveBrandDesc, brandPrimaryColor]);

  // Icons mapper for local features list
  const renderFeatureIcon = (iconName: string) => {
    switch (iconName) {
      case 'Truck': return <Truck className="w-5 h-5 text-white" />;
      case 'Smartphone': return <Smartphone className="w-5 h-5 text-white" />;
      case 'Cpu': return <Cpu className="w-5 h-5 text-white" />;
      case 'Wrench': return <Wrench className="w-5 h-5 text-white" />;
      default: return <Sparkles className="w-5 h-5 text-white" />;
    }
  };

  // ROI computations
  const estimatedSavings = Math.round(calcVehicles * calcCostPerVehicle * 12 * 0.28); // 28% typical efficiency saving
  const calculatedDowntimeDays = Math.round(calcVehicles * 4.5);

  return (
    <div className={`min-h-screen w-full max-w-full overflow-x-clip bg-[#e5eaf3] text-slate-900 font-sans antialiased flex flex-col selection:bg-brand-blue-500/15 selection:text-brand-blue-600 transition-colors duration-300`}>
      
      {/* Live Preview Banner if inside app */}
      {isInsideApp && (
        <div className="bg-amber-500 text-slate-950 font-bold text-xs px-6 py-2.5 flex items-center justify-between border-b border-amber-600 shadow-md">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-950 animate-pulse"></span>
            <span>
              {language === 'ar'
                ? 'معاينة حية للموقع التسويقي: جميع التعديلات في لوحة الإدارة تنعكس هنا مباشرة.'
                : 'Live Marketing Preview: All updates made in your Admin panel reflect here in real-time.'}
            </span>
          </div>
          <button
            onClick={() => onNavigateToTab?.('dashboard')}
            className="px-3 py-1 bg-slate-950 text-white font-bold text-[11px] rounded hover:bg-slate-800 transition cursor-pointer"
          >
            {language === 'ar' ? 'الرجوع للوحة التحكم ↩' : 'Back to Dashboard ↩'}
          </button>
        </div>
      )}
      
      {/* Main Responsive Unified Sticky Header in Brand Purple Gradient */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#120726] via-[#200c3d] to-[#310e5e] text-white backdrop-blur-xl border-b border-purple-400/20 shadow-lg shadow-purple-950/35 transition-all duration-300">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
          
          {/* Logo Brand with Official Emblem & Modal Trigger */}
          <div className="shrink min-w-0">
            <FleetAurvexisLogo 
              size="md" 
              isDarkBg={true}
              customText={effectiveBrandName}
              customSubtitle={language === 'ar' ? 'إدارة صيانة الأساطيل' : 'Connectivity & Maintenance Suite'}
              enableModalOnPress={true}
            />
          </div>

          {/* Nav Links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-1.5 font-sans">
            <button 
              onClick={() => {
                setSelectedShowcaseTab('about-company');
                setIsShowcaseOpen(true);
              }}
              className="text-xs font-bold text-purple-100 hover:text-white bg-white/10 hover:bg-white/20 border border-purple-300/30 transition-all cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl shadow-xs whitespace-nowrap shrink-0"
            >
              <Sparkles size={13} className="text-amber-300" />
              <span>{language === 'ar' ? 'نبذة عن الشركة' : 'About Us'}</span>
            </button>
            <a href="#features" className="text-xs font-semibold text-purple-200/90 hover:text-white hover:bg-white/10 px-2.5 py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0">
              {language === 'ar' ? 'الميزات' : 'Features'}
            </a>
            <a href="#simulator" className="text-xs font-semibold text-purple-200/90 hover:text-white hover:bg-white/10 px-2.5 py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0">
              {language === 'ar' ? 'المحاكي' : 'Sandbox'}
            </a>
            <a href="#clients" className="text-xs font-semibold text-purple-200/90 hover:text-white hover:bg-white/10 px-2.5 py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0">
              {language === 'ar' ? 'عملاؤنا' : 'Partners'}
            </a>
            <a href="#roi" className="text-xs font-semibold text-purple-200/90 hover:text-white hover:bg-white/10 px-2.5 py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0">
              {language === 'ar' ? 'حاسبة الوفورات' : 'ROI'}
            </a>
            <a href="#pricing" className="text-xs font-semibold text-purple-100 hover:text-white hover:bg-white/10 px-2.5 py-1.5 rounded-xl transition-all whitespace-nowrap shrink-0">
              {language === 'ar' ? 'الأسعار' : 'Pricing'}
            </a>
            <a 
              href="#articles-section" 
              className="text-xs font-bold text-purple-100 hover:text-white bg-purple-500/20 hover:bg-purple-500/30 border border-purple-300/30 px-2.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <BookOpen size={12} className="text-purple-300 shrink-0" />
              <span>{language === 'ar' ? 'المقالات' : 'Blog'}</span>
            </a>
          </nav>

          {/* Actions: Equal-Height Compact Buttons & Status */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Live Operational Status Indicator (Hidden on mobile) */}
            <div className="hidden md:flex items-center gap-1.5 px-2.5 h-8 bg-purple-900/60 border border-purple-400/30 rounded-lg text-[10px] font-bold text-purple-200 shadow-inner select-none">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399] animate-pulse shrink-0"></span>
              <span>{language === 'ar' ? 'متصل 2026' : 'Live Active'}</span>
            </div>

            {/* Arabic / English Language Switcher */}
            <button
              type="button"
              onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
              className="h-8 sm:h-9 px-2 sm:px-3 bg-purple-900/40 hover:bg-purple-800/60 active:bg-purple-800/80 text-white border border-purple-300/30 hover:border-purple-300/60 rounded-lg sm:rounded-xl text-[10.5px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer backdrop-blur-md shadow-xs shrink-0 whitespace-nowrap"
              title={language === 'ar' ? 'Switch to English' : 'التحويل للعربية'}
            >
              <Globe2 size={13} className="text-purple-300 shrink-0" />
              <span>{language === 'ar' ? 'English' : 'العربية'}</span>
            </button>

            {/* Single Primary Action: Launch Console / System */}
            <button
              type="button"
              onClick={() => {
                syncLocalBranding();
                onNavigateToSaaS(true);
              }}
              className="h-8 sm:h-9 px-2.5 sm:px-3.5 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 active:scale-[0.98] text-white text-[10.5px] sm:text-xs font-black rounded-lg sm:rounded-xl shadow-sm shadow-purple-950/50 border border-purple-700/40 transition-all duration-200 cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 hover:shadow-purple-900/35 shrink-0 whitespace-nowrap"
            >
              <span>{language === 'ar' ? 'دخول النظام' : 'Launch System'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#d8dfed] via-[#e2e7f2] to-[#e9edf6] py-16 md:py-24 border-b border-slate-300/70">
        {/* Ambient Purple Backdrop Glows */}
        <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-purple-400/6 rounded-full blur-3xl pointer-events-none -translate-y-1/2" />
        <div className="absolute bottom-0 left-1/4 w-[400px] h-[400px] bg-purple-300/8 rounded-full blur-3xl pointer-events-none translate-y-1/2" />

        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
          
          {/* Hero Left Info */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-right">
            <div 
              onClick={() => {
                setSelectedShowcaseTab('about-company');
                setIsShowcaseOpen(true);
              }}
              className="inline-flex items-center gap-2.5 px-3.5 py-1.5 bg-white/90 dark:bg-slate-900/90 border border-indigo-200/80 dark:border-indigo-500/30 rounded-2xl shadow-xs text-xs font-bold text-slate-800 dark:text-slate-200 mx-auto lg:mx-0 cursor-pointer hover:border-indigo-400 hover:shadow-md transition-all group"
            >
              <div className="w-5 h-5 rounded-lg overflow-hidden border border-indigo-400/50 bg-[#090D16] shrink-0 p-0.5 group-hover:scale-110 transition-transform">
                <FleetAurvexisVectorEmblem className="w-full h-full" />
              </div>
              <span className="text-indigo-600 dark:text-indigo-400 font-black">FleetAurvexis™</span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span className="text-slate-600 dark:text-slate-300 font-semibold">
                {language === 'ar' 
                  ? 'الهوية الرسمية المعتمدة + ذكاء اصطناعي للأساطيل' 
                  : 'Official Certified Brand & AI Diagnostics'}
              </span>
              <Sparkles size={13} className="text-amber-500 animate-pulse" />
            </div>

            <h1 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight leading-tight">
              {language === 'ar' 
                ? 'منظومة صيانة وحركة الأساطيل الرقمية بموثوقية فائقة'
                : 'Unified Telemetry & Intelligent Diagnostics for Modern Fleets'}
            </h1>

            <p className="text-slate-600 text-base md:text-lg max-w-2xl leading-relaxed">
              {effectiveBrandDesc}
            </p>

            <div className="flex flex-col sm:flex-row items-center gap-4 justify-center lg:justify-start pt-4">
              <button
                onClick={() => setShowSignupModal(true)}
                style={{ backgroundColor: brandPrimaryColor }}
                className="w-full sm:w-auto px-8 py-3.5 text-white font-bold rounded-xl shadow-md hover:brightness-110 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>{language === 'ar' ? 'ابدأ تجربة مجانية الآن' : 'Start Free Trial'}</span>
                <ArrowRight size={16} className={isRtl ? 'rotate-180' : ''} />
              </button>

              <button
                onClick={() => setIsShowcaseOpen(true)}
                className="w-full sm:w-auto px-8 py-3.5 bg-white border border-[#E8EAF1] text-slate-700 font-bold rounded-xl hover:bg-slate-50 hover:text-slate-950 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <FileCheck size={16} className="text-slate-500" />
                <span>{language === 'ar' ? 'تصفح الحلول والأقسام' : 'Browse Solutions Map'}</span>
              </button>
            </div>

            {/* Quick trust proofs */}
            <div className="pt-6 grid grid-cols-3 gap-4 border-t border-[#E8EAF1] max-w-lg mx-auto lg:mx-0">
              <div className="text-center lg:text-right">
                <span className="block text-xl font-bold text-slate-900 font-mono">1,840+</span>
                <span className="text-[11px] text-slate-500">{language === 'ar' ? 'مركبة تحت الإدارة' : 'Managed Vehicles'}</span>
              </div>
              <div className="text-center lg:text-right">
                <span className="block text-xl font-bold text-slate-900 font-mono">24.3K</span>
                <span className="text-[11px] text-slate-500">{language === 'ar' ? 'أمر صيانة مكتمل' : 'PM Tasks Processed'}</span>
              </div>
              <div className="text-center lg:text-right">
                <span className="block text-xl font-bold text-slate-900 font-mono">99.9%</span>
                <span className="text-[11px] text-slate-500">{language === 'ar' ? 'جاهزية تشغيلية' : 'System Uptime'}</span>
              </div>
            </div>
          </div>

          {/* Hero Right Visual Mockup with layered real-world photo & live dashboard */}
          <div className="lg:col-span-5 relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-brand-blue-500 to-brand-blue-300 rounded-3xl blur-xl opacity-20 transition duration-1000"></div>
            
            <div className="relative space-y-4">
              {/* Primary High-fidelity Work-field Image */}
              <div className="relative h-48 rounded-3xl overflow-hidden border border-slate-200/80 shadow-md group">
                <img 
                  src="https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&auto=format&fit=crop&q=80" 
                  alt="Modern Fleet Operations Depot"
                  className="w-full h-full object-cover transform group-hover:scale-105 transition-all duration-700"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent"></div>
                <div className="absolute bottom-4 right-4 left-4 flex justify-between items-center">
                  <span className="text-white text-[10px] font-bold bg-slate-950/75 px-2.5 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"></span>
                    {language === 'ar' ? 'التحليلات الميدانية النشطة' : 'Active Field Analytics'}
                  </span>
                </div>
              </div>

              {/* Live Telemetry Floating Terminal Card */}
              <div className="bg-slate-900 rounded-3xl p-4 shadow-xl border border-slate-800">
                {/* Header inside mockup */}
                <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-yellow-500"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-green-500"></span>
                  </div>
                  <span className="text-[9px] font-sans text-slate-400 tracking-wider">
                    {language === 'ar' ? 'بوابة FleetAurvexis التشخيصية' : 'FLEETAURVEXIS DIAGNOSTIC GATEWAY'}
                  </span>
                  <span className="px-1.5 py-0.5 bg-green-500/10 text-green-400 border border-green-500/20 rounded text-[9px] font-bold">SECURE SSL</span>
                </div>

                {/* Simulated parameters */}
                <div className="space-y-3 font-mono text-xs">
                  <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
                    <span className="text-[9px] text-slate-400 uppercase block">{language === 'ar' ? 'الآلية النشطة حالياً' : 'Active Live Telemetry'}</span>
                    <div className="flex justify-between items-center text-slate-200">
                      <span className="font-bold flex items-center gap-1 text-slate-200">
                        <Truck size={14} className="text-brand-blue-400" />
                        Toyota Hilux 4x4 [Plate #0932]
                      </span>
                      <span className="text-green-400 font-bold animate-pulse text-[11px]">● Connected</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-950 p-2 rounded-xl border border-slate-800/80">
                      <span className="text-[9px] text-slate-500 block">{language === 'ar' ? 'حرارة المحرك' : 'Coolant Temp'}</span>
                      <span className="text-xs font-bold text-emerald-400">89°C (Normal)</span>
                    </div>
                    <div className="bg-slate-950 p-2 rounded-xl border border-slate-800/80">
                      <span className="text-[9px] text-slate-500 block">{language === 'ar' ? 'عداد الكيلومترات' : 'Odometer Reading'}</span>
                      <span className="text-xs font-bold text-slate-200">142,390 km</span>
                    </div>
                  </div>

                  {/* Live running diagnostic visual bar */}
                  <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 space-y-1.5">
                    <div className="flex justify-between text-[9px]">
                      <span className="text-slate-400">{language === 'ar' ? 'ضغط الإطارات الإجمالي' : 'Aggregated Tire Pressure'}</span>
                      <span className="text-slate-300">32 PSI / 34 PSI</span>
                    </div>
                    <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-brand-blue-500 rounded-full w-[88%]"></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* Bento Grid Features Section */}
      <section id="features" className="py-20 bg-gradient-to-b from-slate-50/50 via-white to-purple-50/20 border-b border-slate-100 relative overflow-hidden">
        {/* Ambient Purple Blur */}
        <div className="absolute top-1/3 right-0 w-80 h-80 bg-purple-400/5 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-6 space-y-12 relative z-10">
          
          <div className="text-center space-y-4 max-w-3xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-widest text-purple-700 bg-purple-50/70 border border-purple-100/60 px-3 py-1 rounded-full">
              {language === 'ar' ? 'القدرات الهندسية للمنصة' : 'Engineered for Performance'}
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
              {language === 'ar' 
                ? 'الحلول الأربعة الكبرى للسيطرة على حركة وصيانة أسطولك'
                : 'Four Key Pillars to Completely Control Your Fleet Lifecycle'}
            </h2>
            <p className="text-slate-600">
              {language === 'ar' 
                ? 'توفر منصتنا بنية تحتية رقمية حية تمنح الفنيين والمدراء والمدراء التنفيذيين لوحة تحكم واحدة خالية من الفوضى.'
                : 'Our platform provides professional technicians and executives with absolute control over parts, diagnostics, and repairs.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
            {featuresList.map((feat) => (
              <div 
                key={feat.id}
                className="border border-slate-200/80 p-8 rounded-2xl hover:border-purple-200 hover:shadow-md transition-all duration-300 bg-white space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  {/* Feature Image */}
                  <div className="h-48 w-full rounded-xl overflow-hidden mb-4 relative group bg-slate-900 shadow-inner">
                    <img 
                      src={getFeatureImage(feat.id, feat.image)} 
                      alt={language === 'ar' ? feat.titleAr : feat.titleEn} 
                      className="w-full h-full object-cover transform hover:scale-105 transition-all duration-500"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = aiFleetDiagnostics;
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 to-transparent"></div>
                  </div>

                  {/* Icon and Title */}
                  <div className="flex items-center gap-3">
                    <div 
                      style={{ backgroundColor: brandPrimaryColor }}
                      className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm shrink-0"
                    >
                      {renderFeatureIcon(feat.icon)}
                    </div>
                    <div className="space-y-0.5">
                      <span className="px-1.5 py-0.5 bg-purple-50/80 text-purple-700 text-[9px] font-black rounded uppercase border border-purple-100/60">
                        {language === 'ar' ? feat.badgeAr : feat.badgeEn}
                      </span>
                      <h3 className="font-extrabold text-base text-slate-900 leading-tight">
                        {language === 'ar' ? feat.titleAr : feat.titleEn}
                      </h3>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {language === 'ar' ? feat.descAr : feat.descEn}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
                  <span className="text-[11px] font-mono text-slate-500">
                    CODE: {feat.id.toUpperCase()}
                  </span>
                  <button 
                    onClick={() => {
                      let mappedTab = "owners";
                      if (feat.id === "f-1") mappedTab = "item-2-5";
                      else if (feat.id === "f-2") mappedTab = "item-2-2";
                      else if (feat.id === "f-3") mappedTab = "item-2-6";
                      else if (feat.id === "f-4") mappedTab = "item-2-1";
                      setSelectedShowcaseTab(mappedTab);
                      setIsShowcaseOpen(true);
                    }}
                    className="text-xs font-bold text-purple-700 hover:text-purple-900 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>{language === 'ar' ? 'اقرأ المزيد' : 'Learn More'}</span>
                    <ChevronRight size={13} className={isRtl ? 'rotate-180' : ''} />
                  </button>
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* Interactive Telemetry & Operations Sandbox Simulator */}
      <section id="simulator" className="py-20 bg-gradient-to-b from-slate-50/40 via-white to-white border-b border-slate-100 relative overflow-hidden">
        {/* Ambient Purple Backdrop */}
        <div className="absolute top-1/2 left-0 w-96 h-96 bg-purple-400/6 rounded-full blur-3xl pointer-events-none -translate-y-1/2" />

        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
          
          {/* Simulator Left Intro */}
          <div className="lg:col-span-5 space-y-5">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-blue-500">
              {language === 'ar' ? 'محاكاة البيانات الحية' : 'Live Data Simulator'}
            </span>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
              {language === 'ar' ? 'فحص وصيانة افتراضية للأصول في الوقت الفعلي' : 'Interactive Telemetry & Operations Sandbox'}
            </h2>
            <p className="text-slate-600 text-xs leading-relaxed">
              {language === 'ar' 
                ? 'جرّب بنفسك طريقة تلقي بلاغات الحركة وصيانات الورش في السحابة. يتم إرسال إشارات التشخيص دورياً ومطابقتها بملصقات الباركود QR.'
                : 'See how our cloud architecture ingests live fleet status codes, processes driver feedback, and manages workshop bay congestion on the fly.'}
            </p>

            <div className="bg-white p-5 rounded-2xl border border-[#E8EAF1] space-y-4">
              <span className="text-xs font-bold text-slate-900 block">{language === 'ar' ? 'تعديل أحمال الصيانة الافتراضية' : 'Configure Sandbox Load'}</span>
              
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>{language === 'ar' ? 'نسبة إشغال مسارات الورش' : 'Workshop Bay Congestion'}</span>
                  <span className="font-mono">{activeBayLoad}%</span>
                </div>
                <input 
                  type="range" 
                  min="10" 
                  max="100" 
                  value={activeBayLoad}
                  onChange={(e) => {
                    userTouchedSlider.current = true;
                    const val = Number(e.target.value);
                    setActiveBayLoad(val);
                    
                    // Live manual telemetry trigger to make the simulator extremely immersive and reactive!
                    const now = new Date();
                    const timeStr = now.toTimeString().split(' ')[0];
                    const msgAr = val > 80 
                      ? `[تحذير الأحمال] تم ضبط نسبة إشغال المسارات يدوياً إلى مستوى حرج (${val}%)`
                      : `[تحديث السحابة] تم ضبط أحمال الصيانة الافتراضية للورش إلى (${val}%)`;
                    const msgEn = val > 80
                      ? `[LOAD ALERT] Workshop congestion level manually set to critical (${val}%)`
                      : `[CLOUD INTEGRATION] Sandbox maintenance loads updated to (${val}%)`;
                      
                    setLogs(prev => [
                      { id: Date.now().toString() + "-manual", time: timeStr, msgAr, msgEn, status: val > 80 ? 'warning' : 'info' },
                      ...prev.slice(0, 5)
                    ]);
                  }}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-brand-blue-500"
                />
              </div>

              <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E8EAF1]/70">
                <span className="text-slate-500">{language === 'ar' ? 'إجمالي ملصقات QR الممسوحة' : 'Simulated QR Scans'}</span>
                <span className="font-mono font-bold text-brand-blue-500">{scannedQRsCount} scans</span>
              </div>
            </div>
          </div>

          {/* Simulator Right Interactive Screen Mockup */}
          <div className="lg:col-span-7">
            <div className="bg-slate-950 text-slate-100 rounded-3xl p-6 shadow-xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-xs font-mono text-slate-200">{language === 'ar' ? 'سجل العمليات المركزي للـ SaaS' : 'SaaS Operation Telemetry Stream'}</span>
                </div>
                <button 
                  onClick={() => setScannedQRsCount(prev => prev + 10)}
                  className="px-2.5 py-1 bg-white/10 hover:bg-white/20 transition rounded text-[10px] font-mono text-slate-300"
                >
                  Force Trigger Scan
                </button>
              </div>

              {/* Logs Stream */}
              <div className="space-y-2.5 h-64 overflow-y-auto font-mono text-[11px] leading-relaxed pr-2">
                {logs.map((log) => (
                  <div key={log.id} className="flex gap-2.5 border-b border-slate-900/50 pb-2">
                    <span className="text-slate-500 shrink-0">{log.time}</span>
                    <span className={`px-1 rounded text-[9px] shrink-0 ${
                      log.status === 'ok' ? 'bg-green-500/10 text-green-400 border border-green-500/20' :
                      log.status === 'warning' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                      'bg-sky-500/10 text-sky-400 border border-sky-500/20'
                    }`}>
                      {log.status.toUpperCase()}
                    </span>
                    <span className="text-slate-300">
                      {language === 'ar' ? log.msgAr : log.msgEn}
                    </span>
                  </div>
                ))}
              </div>

              {/* Simulation indicators */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-3 border-t border-slate-900 font-mono text-center">
                <div className="bg-slate-900 p-2.5 rounded-xl">
                  <span className="text-[9px] text-slate-500 block uppercase">Ingress Buffer</span>
                  <span className="text-xs font-bold text-slate-200">12,401 msgs/sec</span>
                </div>
                <div className="bg-slate-900 p-2.5 rounded-xl">
                  <span className="text-[9px] text-slate-500 block uppercase">Error Ratio</span>
                  <span className="text-xs font-bold text-emerald-400">0.00%</span>
                </div>
                <div className="bg-slate-900 p-2.5 rounded-xl">
                  <span className="text-[9px] text-slate-500 block uppercase">DB Sync Status</span>
                  <span className="text-xs font-bold" style={{ color: brandPrimaryColor }}>100% Consistent</span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* Enterprise Partners Section */}
      <section id="clients" className="py-20 bg-gradient-to-b from-slate-50/40 via-white to-white border-b border-slate-100 relative overflow-hidden">
        {/* Ambient Purple Backdrop */}
        <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-purple-400/5 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-6 space-y-12 relative z-10">
          
          <div className="text-center space-y-4 max-w-3xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-widest text-purple-700 bg-purple-50/80 border border-purple-100/60 px-3 py-1.5 rounded-full select-none">
              {language === 'ar' ? 'العملاء والشركاء المعتمدين' : 'Enterprise & Trust Network'}
            </span>
            <h2 className="text-3xl font-black text-slate-900 tracking-tight leading-tight">
              {language === 'ar' ? 'مؤسسات وشركات كبرى تدير أعمالها اليومية معنا' : 'SaaS Infrastructure Powering Leading Logistical Units'}
            </h2>
            <p className="text-slate-550 text-xs max-w-2xl mx-auto leading-relaxed">
              {language === 'ar' 
                ? 'ندير باعتزاز تماسك وأمان صيانة الأساطيل لأكبر الكيانات التجارية والحكومية بمرونة فائقة وحوكمة تشغيلية ١٠٠٪.'
                : 'From environmental services to high-capacity energy transit, our multi-tenant SaaS guarantees uncompromised reliability.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
            {clientsList.map((client) => {
              // Determine elegant color matching based on client seed or color class
              const isIndigo = client.colorClass?.includes('brand-blue') || client.colorClass?.includes('indigo') || client.id === 'c-1';
              const isEmerald = client.colorClass?.includes('emerald') || client.id === 'c-2';
              const isSky = client.colorClass?.includes('sky') || client.id === 'c-3';
              const isAmber = client.colorClass?.includes('amber') || client.id === 'c-4';
              const isPurple = client.colorClass?.includes('purple') || client.id === 'c-5';

              let barBg = 'bg-brand-blue-500';
              let badgeBg = 'bg-brand-blue-500/10 text-brand-blue-700 border-brand-blue-500/20';
              let shadowAccent = 'hover:shadow-brand-blue-500/10 hover:border-brand-blue-200';

              if (isEmerald) {
                barBg = 'bg-emerald-500';
                badgeBg = 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20';
                shadowAccent = 'hover:shadow-emerald-500/10 hover:border-emerald-200';
              } else if (isSky) {
                barBg = 'bg-sky-500';
                badgeBg = 'bg-sky-500/10 text-sky-700 border-sky-500/20';
                shadowAccent = 'hover:shadow-sky-500/10 hover:border-sky-200';
              } else if (isAmber) {
                barBg = 'bg-amber-500';
                badgeBg = 'bg-amber-500/10 text-amber-700 border-amber-500/20';
                shadowAccent = 'hover:shadow-amber-500/10 hover:border-amber-200';
              } else if (isPurple) {
                barBg = 'bg-purple-500';
                badgeBg = 'bg-purple-500/10 text-purple-700 border-purple-500/20';
                shadowAccent = 'hover:shadow-purple-500/10 hover:border-purple-200';
              }

              const articleHeadline = language === 'ar' 
                ? (client.articleTitleAr || client.articleSummaryAr || 'قصة نجاح وحوكمة الصيانة الوقائية') 
                : (client.articleTitleEn || client.articleSummaryEn || 'Maintenance Governance Case Study');

              const primaryMetric = client.metrics && client.metrics.length > 0 
                ? client.metrics[0] 
                : null;

              return (
                <div 
                  key={client.id}
                  onClick={() => setSelectedPartnerForStory(client)}
                  className={`group relative border border-slate-200 rounded-2xl bg-white hover:shadow-xl transition-all duration-300 hover:-translate-y-1.5 flex flex-col justify-between overflow-hidden cursor-pointer ${shadowAccent}`}
                >
                  {/* Decorative top colored border line */}
                  <div className={`absolute top-0 left-0 right-0 h-1.5 ${barBg} opacity-90 group-hover:opacity-100 transition-opacity z-10`} />

                  {/* Partner Fleet Photo Header */}
                  <div className="relative h-36 w-full overflow-hidden bg-slate-900">
                    <img 
                      src={client.image} 
                      alt={language === 'ar' ? client.nameAr : client.nameEn}
                      className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />

                    {/* Floating Badges over Photo */}
                    <div className="absolute top-3 right-3 left-3 flex items-center justify-between pointer-events-none">
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-white bg-slate-900/80 backdrop-blur-md border border-white/20 px-2 py-0.5 rounded-full shadow-xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        {language === 'ar' ? 'معتمد' : 'Verified'}
                      </span>

                      <div className="flex items-center gap-1 text-[9.5px] font-black text-amber-300 bg-slate-900/80 backdrop-blur-md border border-amber-400/30 px-2 py-0.5 rounded-full shadow-xs">
                        <Star size={9} fill="currentColor" className="text-amber-400" />
                        <span>{client.rating}</span>
                      </div>
                    </div>

                    {/* Fleet Size Tag on Photo */}
                    <div className="absolute bottom-2.5 right-3 left-3 flex items-center justify-between text-white pointer-events-none">
                      <div className="flex items-center gap-2">
                        <div className={`w-8 h-8 rounded-xl font-black flex items-center justify-center text-[11px] shadow-md border border-white/40 backdrop-blur-md ${client.colorClass || 'bg-purple-600 text-white'}`}>
                          {client.logoSeed}
                        </div>
                        <span className="font-mono text-[10.5px] font-extrabold bg-slate-900/70 px-2 py-0.5 rounded-lg border border-white/10 backdrop-blur-xs">
                          {client.activeVehicles} {language === 'ar' ? 'آلية' : 'Assets'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Content & Article Preview */}
                  <div className="p-4 space-y-3 flex-grow flex flex-col justify-between text-right">
                    <div className="space-y-1.5">
                      <h4 className="font-extrabold text-[13px] text-slate-900 group-hover:text-purple-700 transition-colors line-clamp-1">
                        {language === 'ar' ? client.nameAr : client.nameEn}
                      </h4>
                      <p className="text-[10px] text-slate-500 font-semibold block truncate">
                        {language === 'ar' ? client.industryAr : client.industryEn} • {language === 'ar' ? `منذ ${client.yearJoint}` : `Since ${client.yearJoint}`}
                      </p>

                      {/* Article Excerpt Box */}
                      <div className="p-2.5 bg-slate-50 group-hover:bg-purple-50/50 rounded-xl border border-slate-100 group-hover:border-purple-100 transition-colors space-y-1 text-right">
                        <div className="flex items-center gap-1 text-[9.5px] font-bold text-purple-700">
                          <BookOpen size={11} className="text-purple-600" />
                          <span>{language === 'ar' ? 'مقال وقصة الشراكة:' : 'Case Study & Story:'}</span>
                        </div>
                        <p className="text-[10.5px] text-slate-700 font-medium line-clamp-2 leading-relaxed">
                          {articleHeadline}
                        </p>
                      </div>

                      {/* Primary Achievement Metric */}
                      {primaryMetric && (
                        <div className="flex items-center justify-between text-[10px] bg-emerald-50/70 border border-emerald-150 px-2 py-1 rounded-lg text-emerald-800 font-bold">
                          <span className="truncate">{language === 'ar' ? primaryMetric.labelAr : primaryMetric.labelEn}:</span>
                          <span className="font-mono font-black text-emerald-700 shrink-0 mr-1">{primaryMetric.value}</span>
                        </div>
                      )}
                    </div>

                    {/* Action Button: Open Partner Story */}
                    <div className="pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPartnerForStory(client);
                        }}
                        className="w-full py-2 px-3 bg-purple-50 hover:bg-purple-600 text-purple-700 hover:text-white border border-purple-200/70 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs group/btn"
                      >
                        <FileText size={12} className="text-purple-600 group-hover/btn:text-white" />
                        <span>{language === 'ar' ? 'قراءة قصة الشراكة والمقال' : 'Read Case Study & Story'}</span>
                        {language === 'ar' ? <ChevronLeft size={12} /> : <ChevronRight size={12} />}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

        </div>
      </section>

      {/* ROI & Price Calculator Section */}
      <section id="roi" className="py-20 bg-gradient-to-b from-slate-50/50 via-white to-white border-b border-slate-100 relative overflow-hidden">
        {/* Ambient Purple Backdrop */}
        <div className="absolute top-1/3 left-1/4 w-96 h-96 bg-purple-400/5 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
          
          {/* Calculator Left Description */}
          <div className="lg:col-span-5 space-y-5">
            <span className="text-xs font-bold uppercase tracking-widest text-purple-700 bg-purple-50/80 border border-purple-100/60 px-2.5 py-1 rounded-full">
              {language === 'ar' ? 'تقدير العائد المالي' : 'ROI Estimation Calculator'}
            </span>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
              {language === 'ar' ? 'حاسبة التوفير المباشرة من FleetAurvexis' : 'Predict Your Fleet Savings & ROI with FleetAurvexis'}
            </h2>
            <p className="text-slate-600 text-xs leading-relaxed">
              {language === 'ar' 
                ? 'قم بتحريك المؤشرات لحساب إجمالي الوفورات المالية المتوقعة سنوياً بناءً على حجم أسطولك والحد من الأعطال الطارئة بنسبة 28%.'
                : 'Adjust your vehicle volume and monthly maintenance spend parameters to see how much preventative care can save your company annually.'}
            </p>

            {/* Slider Inputs */}
            <div className="space-y-4 pt-2">
              <div className="space-y-2 bg-white p-4.5 rounded-xl border border-slate-200/80 shadow-2xs">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{language === 'ar' ? 'عدد مركبات الأسطول' : 'Total Vehicles'}</span>
                  <span className="font-mono text-purple-700 font-bold">{calcVehicles} {language === 'ar' ? 'مركبة' : 'Assets'}</span>
                </div>
                <input 
                  type="range" 
                  min="5" 
                  max="500" 
                  value={calcVehicles}
                  onChange={(e) => setCalcVehicles(Number(e.target.value))}
                  className="w-full h-1.5 bg-purple-50 rounded-lg appearance-none cursor-pointer accent-purple-600"
                />
              </div>

              <div className="space-y-2 bg-white p-4.5 rounded-xl border border-slate-200/80 shadow-2xs">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{language === 'ar' ? 'متوسط تكلفة الصيانة شهرياً للمركبة' : 'Monthly Maintenance Cost / Asset'}</span>
                  <span className="font-mono text-purple-700 font-bold">${calcCostPerVehicle}</span>
                </div>
                <input 
                  type="range" 
                  min="50" 
                  max="1000" 
                  step="50"
                  value={calcCostPerVehicle}
                  onChange={(e) => setCalcCostPerVehicle(Number(e.target.value))}
                  className="w-full h-1.5 bg-purple-50 rounded-lg appearance-none cursor-pointer accent-purple-600"
                />
              </div>
            </div>
          </div>

          {/* Calculator Right Visual Result */}
          <div className="lg:col-span-7">
            <div className="bg-gradient-to-br from-slate-950 via-[#1e0e33] to-[#110720] text-white rounded-3xl p-8 shadow-xl border border-purple-900/30 space-y-6">
              <div className="space-y-1 text-center lg:text-right">
                <span className="text-[11px] font-mono uppercase tracking-widest text-purple-300/90">{language === 'ar' ? 'الوفورات المالية السنوية التقديرية' : 'Estimated Annual Financial Savings'}</span>
                <h3 className="text-4xl md:text-5xl font-black text-white font-mono">
                  ${estimatedSavings.toLocaleString()}
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-purple-900/40">
                <div className="text-center lg:text-right space-y-1">
                  <span className="text-[10px] text-purple-200/70 block uppercase">{language === 'ar' ? 'معدل تقليص أيام التعطل' : 'Downtime Days Reduced'}</span>
                  <span className="text-xl font-bold font-mono text-emerald-400">-{calculatedDowntimeDays} {language === 'ar' ? 'يوم/سنة' : 'Days/Year'}</span>
                </div>
                <div className="text-center lg:text-right space-y-1">
                  <span className="text-[10px] text-purple-200/70 block uppercase">{language === 'ar' ? 'معدل الكفاءة التشغيلية' : 'Expected ROI Efficiency Factor'}</span>
                  <span className="text-xl font-bold font-mono text-purple-300">28% Growth</span>
                </div>
              </div>

              <div className="p-4 bg-white/5 border border-purple-400/15 rounded-2xl flex items-start gap-3 text-xs leading-relaxed text-purple-100/90">
                <Info size={16} className="shrink-0 mt-0.5 text-purple-300" />
                <p>
                  {language === 'ar'
                    ? 'يتم تقدير هذه الحسابات بناءً على معدلات الفحص الوقائي والباركود ومحرك تشخيص الأعطال لتفادي تلف المحركات المكلف.'
                    : 'ROI estimates are calculated using active telemetric warning parameters, reducing overall repair cycles and component failures.'}
                </p>
              </div>

              <button
                onClick={() => setShowSignupModal(true)}
                className="w-full py-4 bg-white text-slate-950 hover:bg-purple-50 font-bold rounded-2xl transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{language === 'ar' ? 'احجز عرضاً تجريبياً واحمِ أسطولك' : 'Lock In Your Free Evaluation'}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

        </div>
      </section>

      {/* Plans, Pricing & Quick Billing FAQ Section */}
      <MarketingPricingSection
        language={language}
        onStartTrial={(plan, cycle) => openPricingModal(plan, cycle, false)}
        onRequestCustomQuote={() => openPricingModal('enterprise', 'yearly', true)}
      />

      {/* Verified Reviews Section */}
      <section id="reviews-section" className="py-20 bg-white border-b border-slate-100 relative overflow-hidden">
        {/* Ambient Purple Backdrop */}
        <div className="absolute top-1/2 right-10 w-72 h-72 bg-purple-400/5 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-5xl mx-auto px-6 space-y-10 relative z-10">
          
          <div className="text-center space-y-3">
            <span id="reviews-badge" className="text-xs font-bold uppercase tracking-widest text-purple-700 bg-purple-50/80 border border-purple-100/60 px-3 py-1 rounded-full">
              {language === 'ar' ? 'شهادات وقصص النجاح' : 'SaaS Customer Reviews'}
            </span>
            <h2 id="reviews-title" className="text-3xl font-bold text-slate-900 tracking-tight">
              {language === 'ar' ? 'ماذا يقول مدراء الأساطيل والمهندسون عنا؟' : 'Endorsed by Top Industry Operations Leaders'}
            </h2>
          </div>

          <div 
            id="reviews-slider-card"
            className="bg-slate-50/50 border border-slate-200/80 rounded-3xl p-8 relative space-y-6 transition-all duration-300 hover:shadow-md hover:border-purple-200 group"
            onMouseEnter={() => setIsReviewHovered(true)}
            onMouseLeave={() => setIsReviewHovered(false)}
          >
            {/* Quote marks */}
            <span id="quote-decorator" className="absolute top-4 right-6 text-slate-200 text-7xl font-serif select-none pointer-events-none">“</span>

            <div className="min-h-[140px] md:min-h-[100px] flex items-center">
              <AnimatePresence mode="wait">
                {reviewsList[selectedReview] && (
                  <motion.p
                    key={`review-text-${selectedReview}`}
                    initial={{ opacity: 0, x: language === 'ar' ? 15 : -15 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: language === 'ar' ? -15 : 15 }}
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                    className="text-slate-700 text-sm md:text-base leading-relaxed italic relative z-10 text-right w-full"
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                  >
                    {language === 'ar' 
                      ? (reviewsList[selectedReview].contentAr || reviewsList[selectedReview].contentEn)
                      : (reviewsList[selectedReview].contentEn || reviewsList[selectedReview].contentAr)}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center justify-between border-t border-[#E8EAF1] pt-6 flex-wrap gap-4">
              <AnimatePresence mode="wait">
                {reviewsList[selectedReview] && (() => {
                  const r = reviewsList[selectedReview];
                  const authorName = language === 'ar'
                    ? (r.authorNameAr || r.authorName)
                    : (r.authorNameEn || r.authorName || r.authorNameAr);
                  
                  const companyName = language === 'ar'
                    ? (r.companyAr || r.company)
                    : (r.companyEn || r.company || r.companyAr);

                  const roleName = language === 'ar' ? r.roleAr : r.roleEn;

                  return (
                    <motion.div 
                      key={`review-meta-${selectedReview}`}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      transition={{ duration: 0.25 }}
                      className="flex items-center gap-3 text-right"
                      dir={language === 'ar' ? 'rtl' : 'ltr'}
                    >
                      <div id="review-avatar-container" className="relative w-12 h-12 rounded-full shrink-0 overflow-hidden border border-[#E8EAF1] shadow-3xs bg-slate-100">
                        {!reviewImageError && r.avatar ? (
                          <img 
                            id="review-avatar-img"
                            src={r.avatar} 
                            alt={authorName} 
                            className="w-full h-full object-cover"
                            onError={() => setReviewImageError(true)}
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div 
                            id="review-fallback-avatar"
                            className="w-full h-full bg-gradient-to-tr from-brand-blue-500 to-brand-blue-700 text-white font-extrabold flex items-center justify-center text-xs select-none"
                          >
                            {getReviewInitials(authorName)}
                          </div>
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <h4 id="review-author-name" className="font-bold text-sm text-slate-900">
                          {authorName}
                        </h4>
                        <span id="review-author-role" className="text-[10px] text-slate-500 block">
                          {language === 'ar' 
                            ? `${roleName} - ${companyName}` 
                            : `${roleName} at ${companyName}`}
                        </span>
                      </div>
                    </motion.div>
                  );
                })()}
              </AnimatePresence>

              {/* Slider Controls (Arrow Buttons & Dots) */}
              <div id="reviews-controls" className="flex items-center gap-4" dir="ltr">
                {/* Previous Slide Button */}
                <button
                  id="review-prev-btn"
                  onClick={() => setSelectedReview(prev => (prev - 1 + reviewsList.length) % reviewsList.length)}
                  className="w-8 h-8 rounded-full border border-[#E8EAF1] bg-white hover:bg-slate-50 hover:border-slate-300 flex items-center justify-center text-slate-600 hover:text-slate-900 transition active:scale-95 cursor-pointer shadow-3xs"
                  aria-label="Previous Review"
                >
                  <ChevronLeft size={16} className={language === 'ar' ? 'rotate-180' : ''} />
                </button>

                {/* Navigation Dots */}
                <div id="review-dots" className="flex gap-2">
                  {reviewsList.map((review, idx) => (
                    <button
                      id={`review-dot-${idx}`}
                      key={review.id || idx}
                      onClick={() => setSelectedReview(idx)}
                      className={`w-3 h-3 rounded-full transition-all duration-300 ${selectedReview === idx ? 'bg-brand-blue-500 scale-110 w-4' : 'bg-slate-200 hover:bg-slate-350'}`}
                      aria-label={`Go to slide ${idx + 1}`}
                    ></button>
                  ))}
                </div>

                {/* Next Slide Button */}
                <button
                  id="review-next-btn"
                  onClick={() => setSelectedReview(prev => (prev + 1) % reviewsList.length)}
                  className="w-8 h-8 rounded-full border border-[#E8EAF1] bg-white hover:bg-slate-50 hover:border-slate-300 flex items-center justify-center text-slate-600 hover:text-slate-900 transition active:scale-95 cursor-pointer shadow-3xs"
                  aria-label="Next Review"
                >
                  <ChevronRight size={16} className={language === 'ar' ? 'rotate-180' : ''} />
                </button>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* Trial Signup Modal */}
      <AnimatePresence>
        {showSignupModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white rounded-3xl p-8 max-w-lg w-full border border-[#E8EAF1] shadow-2xl relative space-y-6"
            >
              <button 
                onClick={() => {
                  setShowSignupModal(false);
                  setSubmitSuccess(false);
                  setSelectedPricingIntent(null);
                }}
                className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={18} />
              </button>

              {!submitSuccess ? (
                <div className="space-y-4">
                  <div className="space-y-1 text-center lg:text-right">
                    <h3 className="font-bold text-xl text-slate-900">
                      {selectedPricingIntent?.isQuote
                        ? language === 'ar'
                          ? 'اطلب عرض سعر مخصص للمؤسسات'
                          : 'Request a Custom Enterprise Quote'
                        : language === 'ar'
                        ? 'ابدأ تجربتك المجانية لمدة 14 يوماً'
                        : 'Start Your 14-Day Free Evaluation'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {selectedPricingIntent
                        ? language === 'ar'
                          ? `الباقة المختارة: ${
                              selectedPricingIntent.plan === 'basic'
                                ? 'الباقة الأساسية'
                                : selectedPricingIntent.plan === 'pro'
                                ? 'الباقة المتقدمة (Pro)'
                                : 'المؤسسات والبلديات'
                            }${
                              selectedPricingIntent.isQuote
                                ? ' · اتفاقية SLA/NDA مخصصة'
                                : selectedPricingIntent.cycle === 'yearly'
                                ? ' · دفع سنوي'
                                : ' · دفع شهري'
                            }`
                          : `Selected plan: ${
                              selectedPricingIntent.plan === 'basic'
                                ? 'Basic'
                                : selectedPricingIntent.plan === 'pro'
                                ? 'Pro'
                                : 'Enterprise & Municipalities'
                            }${
                              selectedPricingIntent.isQuote
                                ? ' · Custom SLA/NDA'
                                : selectedPricingIntent.cycle === 'yearly'
                                ? ' · Annual billing'
                                : ' · Monthly billing'
                            }`
                        : language === 'ar'
                        ? 'احصل على وصول فوري للوحة الإدارة ومحاكي البث الميداني بلا قيود.'
                        : 'Instant access to active dashboards, fleet ledger tools, and reporting.'}
                    </p>
                  </div>

                  <form onSubmit={handleSignupSubmit} className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500 uppercase block">{language === 'ar' ? 'الاسم الكريم' : 'Full Name'}</label>
                      <input 
                        type="text" 
                        required
                        value={signupForm.name}
                        onChange={(e) => setSignupForm({...signupForm, name: e.target.value})}
                        placeholder={language === 'ar' ? 'الاسم الثنائي...' : 'Your full name...'}
                        className="w-full px-4 py-3 bg-slate-50 border border-[#E8EAF1] rounded-xl text-xs focus:ring-1 focus:ring-brand-blue-500 outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase block">{language === 'ar' ? 'البريد الإلكتروني المهني' : 'Work Email'}</label>
                        <input 
                          type="email" 
                          required
                          value={signupForm.email}
                          onChange={(e) => setSignupForm({...signupForm, email: e.target.value})}
                          placeholder="name@company.com"
                          className="w-full px-4 py-3 bg-slate-50 border border-[#E8EAF1] rounded-xl text-xs focus:ring-1 focus:ring-brand-blue-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase block">{language === 'ar' ? 'رقم الجوال للاتصال' : 'Phone Number'}</label>
                        <input 
                          type="tel" 
                          required
                          value={signupForm.phone}
                          onChange={(e) => setSignupForm({...signupForm, phone: e.target.value})}
                          placeholder="+966 50 000 0000"
                          className="w-full px-4 py-3 bg-slate-50 border border-[#E8EAF1] rounded-xl text-xs focus:ring-1 focus:ring-brand-blue-500 outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase block">{language === 'ar' ? 'اسم المؤسسة/الشركة' : 'Company Name'}</label>
                        <input 
                          type="text" 
                          value={signupForm.company}
                          onChange={(e) => setSignupForm({...signupForm, company: e.target.value})}
                          placeholder={language === 'ar' ? 'اسم شركة الشحن/المقاولات...' : 'Cargo Corp...'}
                          className="w-full px-4 py-3 bg-slate-50 border border-[#E8EAF1] rounded-xl text-xs focus:ring-1 focus:ring-brand-blue-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase block">{language === 'ar' ? 'حجم أسطول المركبات' : 'Fleet Size'}</label>
                        <select 
                          value={signupForm.fleetSize}
                          onChange={(e) => setSignupForm({...signupForm, fleetSize: e.target.value})}
                          className="w-full px-4 py-3 bg-slate-50 border border-[#E8EAF1] rounded-xl text-xs focus:ring-1 focus:ring-brand-blue-500 outline-none"
                        >
                          <option value="1-10">1 - 10 {language === 'ar' ? 'مركبات' : 'Vehicles'}</option>
                          <option value="11-50">11 - 50 {language === 'ar' ? 'مركبة' : 'Vehicles'}</option>
                          <option value="51-200">51 - 200 {language === 'ar' ? 'مركبة' : 'Vehicles'}</option>
                          <option value="200+">200+ {language === 'ar' ? 'مركبة' : 'Vehicles'}</option>
                        </select>
                      </div>
                    </div>

                    <button 
                      type="submit"
                      disabled={isSubmitting}
                      style={{ backgroundColor: brandPrimaryColor }}
                      className="w-full py-4 text-white font-bold rounded-xl shadow-md hover:brightness-110 transition disabled:opacity-50 cursor-pointer"
                    >
                      {isSubmitting 
                        ? (language === 'ar' ? 'جاري إعداد حسابك...' : 'Registering...')
                        : (language === 'ar' ? 'احصل على الباقة التجريبية مجاناً' : 'Get Started Now')}
                    </button>
                  </form>
                </div>
              ) : (
                <div className="text-center py-6 space-y-4">
                  <div className="w-16 h-16 bg-green-50 text-green-500 rounded-full flex items-center justify-center mx-auto border border-green-100 shadow-sm">
                    <Check size={30} />
                  </div>
                  <h3 className="font-bold text-xl text-slate-900">
                    {language === 'ar' ? 'تهانينا! تم تفعيل اشتراكك التجريبي بنجاح' : 'Success! Free Trial Instantiated'}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                    {language === 'ar' 
                      ? 'تم تسجيل طلبك وحجز لوحة التحكم المؤقتة. سيتواصل معك أحد مستشاري صيانة الأساطيل لإرشادك.' 
                      : 'We registered your lead. Launch the system console anytime to configure diagnostic sensors.'}
                  </p>
                  <button
                    onClick={() => {
                      setShowSignupModal(false);
                      setSubmitSuccess(false);
                      onNavigateToSaaS(true);
                    }}
                    style={{ backgroundColor: brandPrimaryColor }}
                    className="px-6 py-2.5 text-white font-bold rounded-xl shadow-xs hover:brightness-110 transition cursor-pointer"
                  >
                    {language === 'ar' ? 'التوجه إلى لوحة الساس' : 'Launch Console'}
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Standard Showcase Modal from System */}
      {isShowcaseOpen && (
        <FleetManagersShowcaseModal 
          isOpen={isShowcaseOpen}
          onClose={() => setIsShowcaseOpen(false)}
          language={language}
          initialTab={selectedShowcaseTab}
          brandName={effectiveBrandName}
          onStartTrial={() => {
            setIsShowcaseOpen(false);
            setShowSignupModal(true);
          }}
        />
      )}

      {/* Video & Tutorial Academy Library Modal */}
      {isVideoLibraryOpen && (
        <VideoTutorialsModal
          isOpen={isVideoLibraryOpen}
          onClose={() => setIsVideoLibraryOpen(false)}
          language={language}
          onNavigateToSaaS={onNavigateToSaaS}
          brandName={effectiveBrandName}
          initialVideoId={selectedVideoId}
        />
      )}

      {/* Technical Articles & Engineering Blog Section */}
      <MarketingArticlesSection 
        onStartTrial={() => setShowSignupModal(true)} 
        brandPrimaryColor={brandPrimaryColor} 
      />

      {/* Customer Success Stories Horizontal Carousel */}
      <SuccessStoriesCarousel />

      {/* Enterprise Strategic Partner Case Study & Article Modal */}
      {selectedPartnerForStory && (
        <EnterprisePartnerModal
          partner={selectedPartnerForStory}
          onClose={() => setSelectedPartnerForStory(null)}
          language={language}
          onBookDemo={() => {
            setSelectedPartnerForStory(null);
            setShowSignupModal(true);
          }}
        />
      )}

      {/* Comprehensive Standard Footer with Categorized Legal Columns & Mobile Accordion */}
      <MarketingFooter
        footerColumnsList={footerColumnsList}
        language={language}
        effectiveBrandName={effectiveBrandName}
        brandName={brandName}
        footerLegalDocs={footerLegalDocs}
        onNavigateToLegal={onNavigateToLegal}
        onNavigateToSuperAdmin={onNavigateToSuperAdmin}
        onShowSignup={() => setShowSignupModal(true)}
        onItemClick={(e, item) => {
          e.preventDefault();
          if (item.id === "item-3-1") {
            const elem = document.getElementById('success-stories-section');
            if (elem) {
              elem.scrollIntoView({ behavior: 'smooth' });
              return;
            }
          }

          if (item.id === "item-3-2") {
            const elem = document.getElementById('articles-section');
            if (elem) {
              elem.scrollIntoView({ behavior: 'smooth' });
              return;
            }
          }

          if (item.id === "item-3-3") {
            setIsVideoLibraryOpen(true);
            return;
          }

          if (item.id === "item-3-art-5" || item.id === "art-5") {
            const elem = document.getElementById('articles-section');
            if (elem) {
              elem.scrollIntoView({ behavior: 'smooth' });
            }
            window.dispatchEvent(new CustomEvent('open-article', { detail: { articleId: 'art-5', category: 'النقل المدرسي والتعليم' } }));
            return;
          }

          if (item.id === "item-3-4" || item.id === "art-6" || item.labelAr?.includes('الاستخدام التشغيلي')) {
            const elem = document.getElementById('articles-section');
            if (elem) {
              elem.scrollIntoView({ behavior: 'smooth' });
            }
            window.dispatchEvent(new CustomEvent('open-article', { detail: { articleId: 'art-6', category: 'أدلة وركائز الاستخدام التشغيلي' } }));
            return;
          }

          if (item.id === "item-4-2" || item.id === "art-7" || item.labelAr?.includes('المركز الإعلامي')) {
            const elem = document.getElementById('articles-section');
            if (elem) {
              elem.scrollIntoView({ behavior: 'smooth' });
            }
            window.dispatchEvent(new CustomEvent('open-article', { detail: { articleId: 'art-7', category: 'المركز الإعلامي والأخبار' } }));
            return;
          }

          if (item.id === "item-4-3" || item.id === "art-8" || item.labelAr?.includes('الشراكات اللوجستية')) {
            const elem = document.getElementById('articles-section');
            if (elem) {
              elem.scrollIntoView({ behavior: 'smooth' });
            }
            window.dispatchEvent(new CustomEvent('open-article', { detail: { articleId: 'art-8', category: 'الشراكات والتحالفات اللوجستية' } }));
            return;
          }

          // Map footer item IDs to activeTab inside FleetManagersShowcaseModal
          let mappedTab: string | null = null;
          if (item?.id === "item-1-1") mappedTab = "owners";
          else if (item?.id === "item-1-2") mappedTab = "large-fleets";
          else if (item?.id === "item-1-3") mappedTab = "construction";
          else if (item?.id === "item-1-4") mappedTab = "service-providers";
          else if (item?.id === "item-1-5") mappedTab = "municipalities";
          else if (item?.id === "item-1-6") mappedTab = "logistics";
          else if (item?.id === "item-1-7") mappedTab = "education";
          else if (item?.id && item.id.startsWith("item-2-")) mappedTab = item.id;
          else if (item?.id === "item-3-1") mappedTab = "large-fleets";
          else if (item?.id === "item-3-2") mappedTab = "item-2-6";
          else if (item?.id === "item-4-1") mappedTab = "about-company";
          else if (item?.id === "item-4-2") mappedTab = "item-2-6";
          else if (item?.id === "item-4-3") mappedTab = "item-2-5";
          else if (item?.id === "item-4-4") mappedTab = "item-2-8";
          
          if (mappedTab) {
            setSelectedShowcaseTab(mappedTab);
            setIsShowcaseOpen(true);
          } else {
            setShowSignupModal(true);
          }
        }}
      />

      {/* Global Enterprise Cookie Consent Banner */}
      <CookieConsentBanner
        brandPrimaryColor={brandPrimaryColor}
        onOpenPrivacyPolicy={() => {
          if (onNavigateToLegal) onNavigateToLegal('privacy-policy');
          else window.dispatchEvent(new CustomEvent('open-legal-portal', { detail: { docId: 'privacy-policy' } }));
        }}
        onOpenCookiePolicy={() => {
          if (onNavigateToLegal) onNavigateToLegal('cookie-policy');
          else window.dispatchEvent(new CustomEvent('open-legal-portal', { detail: { docId: 'cookie-policy' } }));
        }}
      />

    </div>
  );
}
