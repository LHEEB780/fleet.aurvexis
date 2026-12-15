import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  Camera,
  Upload,
  Check,
  AlertTriangle,
  Package,
  ArrowLeft,
  RefreshCw,
  Wrench,
  CheckCircle2,
  RotateCcw,
  FileSearch,
  ShieldAlert,
  ClipboardCheck,
  Trash2,
} from 'lucide-react';
import { Vehicle, Technician, MaintenanceOrder, InventoryItem } from '../types';

import oilLeakImg from '../assets/images/diag_oil_leak_1797235873056.jpg';
import batteryCorrosionImg from '../assets/images/diag_battery_corrosion_1797235875186.jpg';
import brakeWearImg from '../assets/images/diag_brake_wear_1797235875750.jpg';
import hydraulicHoseImg from '../assets/images/diag_hydraulic_hose_1797235876384.jpg';

const CATEGORY_LABELS: Record<string, string> = {
  mechanical: 'ميكانيك',
  electrical: 'كهرباء',
  hydraulic: 'هيدروليك',
  cooling: 'تبريد',
  bodywork: 'هيكل وسمكرة',
};

const PRESET_FAILURES = [
  {
    id: 'oil_leak',
    title: 'تسريب زيت أسفل كتلة المحرك',
    category: 'mechanical' as const,
    systemLabel: 'ميكانيك · المحرك',
    image: oilLeakImg,
    notes: 'تراكم بقع زيت محرك لزجة وسوداء داكنة على كتلة المحرك والأرضية أسفل المركبة مع انخفاض طفيف في منسوب الزيت الدوري.',
    description: 'تسريب في حشوة غطاء الصمامات أو كرتير الزيت.',
  },
  {
    id: 'battery_corrosion',
    title: 'تأكسد وتملح أقطاب البطارية',
    category: 'electrical' as const,
    systemLabel: 'كهرباء · نظام البدء',
    image: batteryCorrosionImg,
    notes: 'تكون مادة كبريتية باللون الأبيض والتركوازي على أطراف الكابلات، مما يتسبب بضعف التوصيل وصعوبة بدء التشغيل صباحاً.',
    description: 'تأكسد أقطاب البطارية وتملح الموصلات النحاسية.',
  },
  {
    id: 'brake_wear',
    title: 'تآكل شديد في بطانات الفرامل',
    category: 'mechanical' as const,
    systemLabel: 'ميكانيك · المكابح',
    image: brakeWearImg,
    notes: 'صرير معدني حاد عند الضغط على الفرامل مع انخفاض مستوى سائل الفرامل في الخزان الدليلي وتجريح خفيف على سطح الهوب.',
    description: 'تلف واهتراء فحمات المكابح وتجريح القرص.',
  },
  {
    id: 'hydraulic_hose',
    title: 'تصدع وتلف خرطوم الضغط الهيدروليكي',
    category: 'hydraulic' as const,
    systemLabel: 'هيدروليك · ذراع الرفع',
    image: hydraulicHoseImg,
    notes: 'وجود تشققات عميقة في الغلاف المطاطي لخرطوم الهيدروليك المغذي لذراع الرفع مع آثار ترشيح طفيفة للسائل قرب الوصلة.',
    description: 'تصدع الغلاف الخارجي وظهور الضفيرة المعدنية للخرطوم.',
  },
];

interface SmartDiagnosticProps {
  vehicles: Vehicle[];
  technicians: Technician[];
  inventory: InventoryItem[];
  workshops: any[];
  onAddOrder: (order: Partial<MaintenanceOrder>) => void;
  onCancel: () => void;
}

const fileOrUrlToBase64 = async (src: string): Promise<string> => {
  if (!src) return '';
  if (src.startsWith('data:')) return src;
  try {
    const res = await fetch(src);
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
};

export default function SmartDiagnostic({
  vehicles,
  technicians,
  inventory,
  workshops,
  onAddOrder,
  onCancel,
}: SmartDiagnosticProps) {
  // Inspection source & inputs
  const [selectedPreset, setSelectedPreset] = useState<string | null>('oil_leak');
  const [customImage, setCustomImage] = useState<string | null>(null);
  const [notes, setNotes] = useState<string>(PRESET_FAILURES[0].notes);
  const [category, setCategory] = useState<string>('mechanical');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // API and analysis state
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [diagnosticResult, setDiagnosticResult] = useState<{
    analysis: string;
    steps: string[];
    suggestedParts: string[];
  } | null>(null);

  // Work order parameters state
  const [showOrderForm, setShowOrderForm] = useState<boolean>(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [assignedTechnicianId, setAssignedTechnicianId] = useState<string>('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [orderCost, setOrderCost] = useState<number>(350);
  const [selectedWorkshopId, setSelectedWorkshopId] = useState<string>('');

  // File & camera input refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const activePreset = PRESET_FAILURES.find((p) => p.id === selectedPreset) || null;
  const activePreviewImage = customImage || activePreset?.image || null;
  const activePreviewTitle = customImage
    ? 'صورة فحص ميدانية مخصصة'
    : activePreset?.title || 'لم يتم تحديد عينة';

  const handlePresetSelect = (presetId: string) => {
    setSelectedPreset(presetId);
    setCustomImage(null);
    const preset = PRESET_FAILURES.find((p) => p.id === presetId);
    if (preset) {
      setNotes(preset.notes);
      setCategory(preset.category);
    }
    setError(null);
  };

  const readImageFile = (file?: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setCustomImage(reader.result as string);
      setSelectedPreset(null);
      setNotes((prev) => prev || 'صورة مخصصة مرفوعة للمعاينة الهندسية.');
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    readImageFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    readImageFile(e.dataTransfer.files?.[0]);
  };

  const handleResetDiagnostic = () => {
    setDiagnosticResult(null);
    setError(null);
    setShowOrderForm(false);
  };

  // Execute diagnostic API request
  const runDiagnosis = async () => {
    setIsAnalyzing(true);
    setError(null);
    setDiagnosticResult(null);
    setShowOrderForm(false);

    const rawSource = customImage || activePreset?.image || '';
    const imagePayload = await fileOrUrlToBase64(rawSource);

    try {
      const response = await fetch('/api/ai/smart-diagnostic', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          image: imagePayload,
          notes,
          category,
        }),
      });

      if (!response.ok) {
        throw new Error('فشل الخادم في معالجة طلب التشخيص الذكي.');
      }

      const data = await response.json();
      setDiagnosticResult(data);

      if (vehicles.length > 0 && !selectedVehicleId) {
        setSelectedVehicleId(vehicles[0].id);
      }
      const matchingTechs = technicians.filter((t) => t.specialization === category);
      if (matchingTechs.length > 0) {
        setAssignedTechnicianId(matchingTechs[0].id);
      } else if (technicians.length > 0 && !assignedTechnicianId) {
        setAssignedTechnicianId(technicians[0].id);
      }
      if (workshops.length > 0 && !selectedWorkshopId) {
        setSelectedWorkshopId(workshops[0].id);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'حدث خطأ أثناء الاتصال بخدمة التشخيص الذكي.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Convert diagnostic data into a real maintenance order in the parent component
  const handleCreateWorkOrder = () => {
    if (!diagnosticResult || !selectedVehicleId) return;

    const matchedMilestones = (diagnosticResult.steps || []).map((stepText, idx) => ({
      title: stepText,
      checked: idx === 0,
    }));

    const newOrderPayload: Partial<MaintenanceOrder> = {
      vehicleId: selectedVehicleId,
      description: `تشخيص ذكي (${CATEGORY_LABELS[category] || category}): ${notes}\n\n[ملخص الفحص الهندسي]:\n${diagnosticResult.analysis.substring(0, 500)}`,
      category: category as any,
      technicianId: assignedTechnicianId || undefined,
      priority,
      cost: orderCost,
      workshopId: selectedWorkshopId || undefined,
      milestones: matchedMilestones,
      progress: 20,
      partsUsed: diagnosticResult.suggestedParts || [],
      techNotes: 'تم إنشاء أمر العمل مباشرة من وحدة التشخيص الذكي للأعطال.',
    };

    onAddOrder(newOrderPayload);
  };

  // Clean Markdown-like renderer with high legibility and zero thick left borders
  const renderDiagnosticAnalysis = (text: string) => {
    if (!text) return null;
    const lines = text.split('\n');

    return (
      <div className="space-y-2.5 text-right leading-relaxed text-slate-700 dark:text-slate-200">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={idx} className="h-1.5" />;

          if (trimmed.startsWith('###')) {
            return (
              <h4
                key={idx}
                className="text-[13px] font-black text-slate-900 dark:text-white pt-3 pb-1 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5"
              >
                <Sparkles size={13} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>{trimmed.replace(/^###\s*/, '')}</span>
              </h4>
            );
          }

          if (trimmed.startsWith('##') || trimmed.startsWith('#')) {
            return (
              <h3 key={idx} className="text-sm font-black text-indigo-700 dark:text-indigo-300 pt-3">
                {trimmed.replace(/^##?\s*/, '')}
              </h3>
            );
          }

          if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
            const innerText = trimmed.replace(/^[-*]\s*/, '');
            const parts = innerText.split('**');
            return (
              <div key={idx} className="flex items-start gap-2 pr-1 text-[12.5px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                <span className="text-indigo-500 font-black mt-0.5 shrink-0">•</span>
                <span>
                  {parts.map((part, pIdx) =>
                    pIdx % 2 === 1 ? (
                      <strong key={pIdx} className="text-slate-950 dark:text-white font-black">
                        {part}
                      </strong>
                    ) : (
                      part
                    )
                  )}
                </span>
              </div>
            );
          }

          if (trimmed.includes('تنبيه') || trimmed.includes('خطر') || trimmed.includes('تحذير')) {
            return (
              <div
                key={idx}
                className="p-3 bg-rose-50 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/50 rounded-xl text-xs font-bold text-rose-800 dark:text-rose-300 flex items-start gap-2 my-2"
              >
                <ShieldAlert size={15} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <span>{trimmed}</span>
              </div>
            );
          }

          if (trimmed.includes('**')) {
            const parts = trimmed.split('**');
            return (
              <p key={idx} className="text-[12.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
                {parts.map((part, pIdx) =>
                  pIdx % 2 === 1 ? (
                    <strong key={pIdx} className="text-slate-900 dark:text-white font-black">
                      {part}
                    </strong>
                  ) : (
                    part
                  )
                )}
              </p>
            );
          }

          return (
            <p key={idx} className="text-[12.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
              {trimmed}
            </p>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* Brand Purple Gradient Header Card */}
      <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 p-4 sm:p-5 rounded-3xl text-white shadow-lg relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="absolute top-0 right-0 w-28 h-28 bg-white/5 rounded-full translate-x-10 -translate-y-10 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-20 h-20 bg-black/15 rounded-full -translate-x-6 translate-y-6 pointer-events-none" />

        <div className="relative z-10 flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-400/30 via-fuchsia-500/20 to-indigo-500/30 border border-white/25 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles size={20} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-white leading-snug">
              التشخيص الذكي بالذكاء الاصطناعي
            </h2>
            <p className="text-xs text-purple-100/90 font-medium leading-relaxed mt-0.5">
              اختر عينة فحص أو ارفع صورة للعطل لتحليل السبب الجذري وتوليد خطة الإصلاح وقطع الغيار اللازمة.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="relative z-10 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl text-xs font-black cursor-pointer transition-all whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <ArrowLeft size={14} />
          <span>رجوع للوحة المتابعة</span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* RIGHT COLUMN (RTL): Inspection Source & Inputs */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Camera size={16} className="text-purple-700 dark:text-purple-400" />
              <span>01. مصدر المعاينة والتوثيق الميداني</span>
            </h3>
            <span className="text-[11px] font-bold text-slate-400">
              {CATEGORY_LABELS[category] || category}
            </span>
          </div>

          {/* Preset Failure Samples */}
          <div className="space-y-2.5">
            <span className="text-xs font-black text-slate-600 dark:text-slate-300 block">
              اختر من العينات الجاهزة للفحص السريع:
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {PRESET_FAILURES.map((preset) => {
                const isSelected = selectedPreset === preset.id && !customImage;
                const imgBroken = !!brokenImages[preset.id];

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePresetSelect(preset.id)}
                    className={`p-2 rounded-2xl border text-right transition-all cursor-pointer group flex flex-col justify-between ${
                      isSelected
                        ? 'border-purple-700 ring-2 ring-purple-700/20 bg-purple-50/40 dark:bg-purple-950/25'
                        : 'border-slate-200/80 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40'
                    }`}
                  >
                    <div>
                      <div className="aspect-[4/3] w-full rounded-xl overflow-hidden mb-2 relative bg-slate-100 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
                        {!imgBroken ? (
                          <img
                            src={preset.image}
                            alt={preset.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({ ...prev, [preset.id]: true }))
                            }
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 text-slate-500 p-2 text-center">
                            <Wrench size={20} className="text-purple-600" />
                            <span className="text-[10px] font-black leading-tight">{preset.systemLabel}</span>
                          </div>
                        )}

                        {isSelected && (
                          <span className="absolute top-2 left-2 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white rounded-full p-1 shadow-md border border-white/25">
                            <Check size={11} strokeWidth={3.5} />
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] font-bold text-slate-400 block mb-0.5">
                        {preset.systemLabel}
                      </span>
                      <span className="text-xs font-black text-slate-900 dark:text-white leading-snug line-clamp-2 block">
                        {preset.title}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Upload / Live Camera Zone */}
          <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs font-black text-slate-600 dark:text-slate-300 block">
              أو ارفع صورة مخصصة من جهازك / الكاميرا:
            </span>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              className="hidden"
            />
            <input
              type="file"
              ref={cameraInputRef}
              onChange={handleFileChange}
              accept="image/*"
              capture="environment"
              className="hidden"
            />

            {customImage ? (
              <div className="rounded-2xl border-2 border-emerald-500/70 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 space-y-2.5">
                <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-emerald-200/70 dark:border-emerald-800/50">
                  <img
                    src={customImage}
                    alt="صورة الفحص المخصصة"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 size={14} />
                    <span>تم إرفاق صورة الفحص بنجاح</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomImage(null);
                      setSelectedPreset('oil_leak');
                      setNotes(PRESET_FAILURES[0].notes);
                      setCategory(PRESET_FAILURES[0].category);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 text-[11px] font-black cursor-pointer transition-colors"
                  >
                    <Trash2 size={12} />
                    <span>إزالة</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all space-y-3 ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400 bg-slate-50/60 dark:bg-slate-950/40'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center mx-auto text-indigo-600 dark:text-indigo-400">
                  <Upload size={18} />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-black text-slate-800 dark:text-slate-200">
                    اسحب وأفلت صورة العطل هنا أو اضغط لاختيار ملف
                  </p>
                  <p className="text-[11px] text-slate-400">
                    يدعم صور المحرك، الإطارات، المكابح، والوصلات الهيدروليكية
                  </p>
                </div>
                <div
                  className="flex items-center justify-center gap-2 pt-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Upload size={13} />
                    <span>من المعرض</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600/10 border border-indigo-500/20 text-xs font-black text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600/15 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Camera size={13} />
                    <span>التقاط بالكاميرا</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Symptom description textarea */}
          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-black text-slate-700 dark:text-slate-300 block">
              02. الملاحظات الحية ووصف الأعراض
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="صف الأصوات أو الروائح أو مكان التسريب الذي تلاحظه أثناء الفحص..."
              rows={3}
              className="w-full text-xs sm:text-[13px] font-medium p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none text-slate-800 dark:text-white leading-relaxed"
            />
          </div>

          {/* Category selection */}
          <div className="space-y-2">
            <label className="text-xs font-black text-slate-700 dark:text-slate-300 block">
              03. تصنيف منظومة الخلل المتوقع
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: 'mechanical', title: 'ميكانيكي' },
                { id: 'electrical', title: 'كهربائي' },
                { id: 'hydraulic', title: 'هيدروليك' },
                { id: 'cooling', title: 'تبريد' },
                { id: 'bodywork', title: 'هيكل وسمكرة' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`py-2 px-3 rounded-xl text-xs font-black border cursor-pointer transition-all whitespace-nowrap ${
                    category === cat.id
                      ? 'bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white border-transparent shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 text-slate-600 dark:text-slate-300 bg-slate-50/70 dark:bg-slate-950/40'
                  }`}
                >
                  {cat.title}
                </button>
              ))}
            </div>
          </div>

          {/* Diagnostic Action Button */}
          <button
            type="button"
            onClick={runDiagnosis}
            disabled={isAnalyzing || (!notes.trim() && !customImage && !selectedPreset)}
            className="w-full py-3 px-4 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black text-xs sm:text-[13px] rounded-2xl flex items-center justify-center gap-2 shadow-md shadow-purple-950/20 transition-all cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw size={15} className="animate-spin" />
                <span>جاري تحليل الصورة والمعطيات الهندسية...</span>
              </>
            ) : (
              <>
                <Sparkles size={15} />
                <span>بدء التشخيص الفوري بالذكاء الاصطناعي</span>
              </>
            )}
          </button>
        </div>

        {/* LEFT COLUMN (RTL): Preview, Diagnostic Report & Work Order */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Inspection Preview Strip */}
          {activePreviewImage && (
            <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft flex items-center gap-3.5">
              <div className="w-20 h-16 sm:w-24 sm:h-18 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 shrink-0">
                <img
                  src={activePreviewImage}
                  alt={activePreviewTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400">
                  <span>العينة النشطة للفحص</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-indigo-600 dark:text-indigo-400">
                    {CATEGORY_LABELS[category] || category}
                  </span>
                </div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                  {activePreviewTitle}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  {notes || 'بانتظار إضافة وصف للأعراض...'}
                </p>
              </div>
            </div>
          )}

          <AnimatePresence mode="wait">
            {!diagnosticResult && !isAnalyzing && !error && (
              <motion.div
                key="idle"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-6"
              >
                <div className="flex flex-col items-center text-center space-y-3 pt-2">
                  <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <FileSearch size={26} />
                  </div>
                  <div className="space-y-1.5 max-w-md">
                    <h4 className="text-base font-black text-slate-900 dark:text-white">
                      جاهز لإجراء الفحص الهندسي الذكي
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      بعد اختيار العينة أو رفع صورة العطل ومراجعة الملاحظات، ابدأ التحليل للحصول على تقرير هندسي متكامل.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                    <span className="text-[11px] font-mono font-black text-indigo-600 dark:text-indigo-400">01</span>
                    <h5 className="text-xs font-black text-slate-900 dark:text-white">تحليل بصري دقيق</h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      رصد مواضع التآكل أو التسريب وتحديد السبب الجذري للعطل.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                    <span className="text-[11px] font-mono font-black text-purple-600 dark:text-purple-400">02</span>
                    <h5 className="text-xs font-black text-slate-900 dark:text-white">خطة إصلاح مرحلية</h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      توليد 5 خطوات تنفيذية متسلسلة مع إجراءات السلامة المهنية.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                    <span className="text-[11px] font-mono font-black text-emerald-600 dark:text-emerald-400">03</span>
                    <h5 className="text-xs font-black text-slate-900 dark:text-white">مطابقة المخزون</h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      اقتراح القطع البديلة وربطها بأمر عمل مباشر في الورشة.
                    </p>
                  </div>
                </div>

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={runDiagnosis}
                    disabled={!notes.trim() && !customImage && !selectedPreset}
                    className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black cursor-pointer transition-colors"
                  >
                    <Sparkles size={14} />
                    <span>تشخيص الحالة المحددة الآن</span>
                  </button>
                </div>
              </motion.div>
            )}

            {isAnalyzing && (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="bg-white dark:bg-slate-900 p-10 text-center rounded-3xl border border-slate-200/70 dark:border-slate-800 flex flex-col items-center justify-center min-h-[340px] space-y-4 shadow-soft"
              >
                <div className="relative">
                  <div className="w-16 h-16 rounded-full border-4 border-indigo-100 dark:border-indigo-950 border-t-indigo-600 animate-spin" />
                  <div className="absolute inset-0 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                    <Sparkles size={18} />
                  </div>
                </div>
                <div className="space-y-1.5 max-w-sm">
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">
                    جاري تحليل الصورة والمعطيات الهندسية
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    يتم الآن فحص أنماط العطل الظاهرة ومطابقة الأعراض مع إجراءات الصيانة المعتمدة وتوافر القطع في المستودع...
                  </p>
                </div>
              </motion.div>
            )}

            {error && (
              <motion.div
                key="error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="bg-white dark:bg-slate-900 p-8 text-center rounded-3xl border border-rose-200 dark:border-rose-900/40 flex flex-col items-center justify-center min-h-[320px] space-y-3 shadow-soft"
              >
                <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <AlertTriangle size={22} />
                </div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  تعذر إتمام التشخيص الذكي
                </h4>
                <p className="text-xs text-rose-700 dark:text-rose-300 max-w-md leading-relaxed bg-rose-50/70 dark:bg-rose-950/20 px-4 py-2.5 rounded-xl border border-rose-200/70 dark:border-rose-900/40">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={runDiagnosis}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-black rounded-xl transition-colors cursor-pointer"
                >
                  <RefreshCw size={13} />
                  <span>إعادة المحاولة</span>
                </button>
              </motion.div>
            )}

            {diagnosticResult && (
              <motion.div
                key="result"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="space-y-5"
              >
                {/* 1. Analysis Report Panel */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 size={16} />
                      <span className="text-sm font-black">تقرير التشخيص البصري والهندسي</span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        {CATEGORY_LABELS[category] || category}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleResetDiagnostic}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-black cursor-pointer transition-colors"
                    >
                      <RotateCcw size={12} />
                      <span>فحص جديد</span>
                    </button>
                  </div>

                  <div className="max-h-[380px] overflow-y-auto scrollbar-thin pl-1">
                    {renderDiagnosticAnalysis(diagnosticResult.analysis)}
                  </div>
                </div>

                {/* 2. Repair Plan & Spare Parts & Work Order Creator */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-soft space-y-5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <ClipboardCheck size={16} className="text-indigo-600 dark:text-indigo-400" />
                      <span>خطة الإصلاح التنفيذية وقطع الغيار</span>
                    </h4>
                    <span className="text-xs font-bold text-slate-400 tabular-nums">
                      {(diagnosticResult.steps || []).length} خطوات
                    </span>
                  </div>

                  {/* Step-by-step Plan */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50/70 dark:bg-slate-950 rounded-2xl border border-slate-200/60 dark:border-slate-800 px-3.5">
                    {(diagnosticResult.steps || []).map((step, sIdx) => (
                      <div key={sIdx} className="flex items-start gap-2.5 py-3">
                        <span className="w-6 h-6 rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-[11px] font-mono font-black shrink-0 tabular-nums">
                          {String(sIdx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-relaxed pt-0.5">
                          {step}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Spare Parts Inventory Match */}
                  <div className="space-y-2.5">
                    <span className="text-xs font-black text-slate-600 dark:text-slate-300 block">
                      قطع الغيار المقترحة ومطابقتها مع المستودع:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(diagnosticResult.suggestedParts || []).map((part, pIdx) => {
                        const matchInInv = inventory.find(
                          (item) =>
                            item.name.toLowerCase().includes(part.toLowerCase()) ||
                            part.toLowerCase().includes(item.name.toLowerCase())
                        );

                        return (
                          <div
                            key={pIdx}
                            className="p-3 bg-slate-50/70 dark:bg-slate-950 rounded-2xl border border-slate-200/60 dark:border-slate-800 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 flex items-center justify-center shrink-0">
                                <Package size={14} className="text-slate-500" />
                              </div>
                              <div className="min-w-0">
                                <span
                                  className="text-xs font-black block truncate text-slate-900 dark:text-white"
                                  title={part}
                                >
                                  {part}
                                </span>
                                {matchInInv ? (
                                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block truncate">
                                    الرف {matchInInv.shelfLocation || 'غير محدد'} · الكمية {matchInInv.quantity}
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-medium text-slate-400 block">
                                    مقترح للتوريد (غير مدرج)
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {(!diagnosticResult.suggestedParts ||
                        diagnosticResult.suggestedParts.length === 0) && (
                        <div className="sm:col-span-2 text-center py-3 bg-slate-50 dark:bg-slate-950 rounded-2xl text-xs text-slate-400">
                          لم يتم اقتراح قطع غيار محددة لهذه الحالة.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Work Order Creation */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                    {!showOrderForm ? (
                      <button
                        type="button"
                        onClick={() => setShowOrderForm(true)}
                        className="w-full py-3 px-4 bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white text-xs sm:text-[13px] font-black rounded-2xl flex items-center justify-center gap-2 shadow-md shadow-purple-950/20 transition-all cursor-pointer"
                      >
                        <Wrench size={15} />
                        <span>اعتماد التشخيص وإنشاء أمر عمل مباشر</span>
                      </button>
                    ) : (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-4 bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 text-right"
                      >
                        <h5 className="text-xs font-black text-indigo-700 dark:text-indigo-300">
                          تفاصيل أمر العمل الجديد:
                        </h5>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 block">
                              المركبة / الآلية
                            </label>
                            <select
                              value={selectedVehicleId}
                              onChange={(e) => setSelectedVehicleId(e.target.value)}
                              className="w-full text-xs font-bold p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none dark:text-white"
                            >
                              <option value="">-- اختر آلية من الأسطول --</option>
                              {vehicles.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.name} ({v.plateNumber})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 block">
                              الفني المسؤول
                            </label>
                            <select
                              value={assignedTechnicianId}
                              onChange={(e) => setAssignedTechnicianId(e.target.value)}
                              className="w-full text-xs font-bold p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none dark:text-white"
                            >
                              <option value="">-- اختر الفني المناسب --</option>
                              {technicians.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name} ({CATEGORY_LABELS[t.specialization] || t.specialization})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 block">
                              أولوية الصيانة
                            </label>
                            <select
                              value={priority}
                              onChange={(e) => setPriority(e.target.value as any)}
                              className="w-full text-xs font-bold p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none dark:text-white"
                            >
                              <option value="low">منخفضة</option>
                              <option value="medium">متوسطة</option>
                              <option value="high">طارئة / حرجة</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 block">
                              الورشة الفنية
                            </label>
                            <select
                              value={selectedWorkshopId}
                              onChange={(e) => setSelectedWorkshopId(e.target.value)}
                              className="w-full text-xs font-bold p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none dark:text-white"
                            >
                              <option value="">-- اختر الورشة والموقع --</option>
                              {workshops.map((w) => (
                                <option key={w.id} value={w.id}>
                                  {w.name} ({w.location || 'مقر الورشة الرئيسي'})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1 sm:col-span-2">
                            <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 block">
                              التكلفة التقديرية (ر.س)
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                value={orderCost}
                                onChange={(e) => setOrderCost(parseInt(e.target.value, 10) || 0)}
                                className="w-full text-xs font-bold p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none dark:text-white pl-12 pr-3 tabular-nums"
                              />
                              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 text-xs font-black">
                                ر.س
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setShowOrderForm(false)}
                            className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-black rounded-xl cursor-pointer hover:bg-slate-300/70 dark:hover:bg-slate-700 transition-colors"
                          >
                            إلغاء
                          </button>
                          <button
                            type="button"
                            onClick={handleCreateWorkOrder}
                            disabled={!selectedVehicleId}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 disabled:cursor-not-allowed text-xs font-black rounded-xl cursor-pointer transition-colors shadow-sm inline-flex items-center gap-1.5"
                          >
                            <Check size={14} strokeWidth={3} />
                            <span>تسجيل وجدولة أمر العمل</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
