import React, { useState, useEffect, useRef } from 'react';
import { Radio, MapPin, Navigation, Square, RefreshCw, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { useLanguage } from '../services/LanguageContext';
import {
  PROJECTS_STORAGE_KEY,
  LiveCrewLocation,
  ProjectTaskData,
  saveLiveCrewLocation,
  removeLiveCrewLocation,
  getLiveCrewLocations,
  formatRelativeTime,
  notifyProjectsUpdated,
  getTodayDateStr,
  isTaskScheduledForDate,
  applyTaskStatusForDate,
} from '../utils/projectMapUtils';

interface MobileGpsBeaconProps {
  crewId: string;
  crewName: string;
  role: 'driver' | 'technician';
  vehicleId?: string;
  vehicleLabel?: string;
  compact?: boolean;
}

interface StoredProjectLike {
  id: string;
  name: string;
  nameEn?: string;
  status?: string;
  tasks?: ProjectTaskData[];
}

export default function MobileGpsBeacon({
  crewId,
  crewName,
  role,
  vehicleId,
  vehicleLabel,
  compact = false,
}: MobileGpsBeaconProps) {
  const { language } = useLanguage();
  const isRtl = language === 'ar';

  const watchIdRef = useRef<number | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastLoc, setLastLoc] = useState<LiveCrewLocation | null>(() => {
    return getLiveCrewLocations().find((item) => item.id === crewId) || null;
  });
  const [selectedTaskKey, setSelectedTaskKey] = useState<string>('');
  const [todayTasks, setTodayTasks] = useState<
    Array<{ projectId: string; projectName: string; task: ProjectTaskData }>
  >([]);
  const [checkInMessage, setCheckInMessage] = useState<string | null>(null);

  const loadAvailableTasks = () => {
    try {
      const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (!raw) {
        setTodayTasks([]);
        return;
      }
      const projects = JSON.parse(raw) as StoredProjectLike[];
      const today = getTodayDateStr();
      const collected: Array<{ projectId: string; projectName: string; task: ProjectTaskData }> = [];
      for (const proj of projects) {
        if (!Array.isArray(proj.tasks)) continue;
        for (const task of proj.tasks) {
          if (isTaskScheduledForDate(task, today) || task.status !== 'completed') {
            collected.push({
              projectId: proj.id,
              projectName: isRtl ? proj.name : proj.nameEn || proj.name,
              task,
            });
          }
        }
      }
      setTodayTasks(collected);
    } catch {
      setTodayTasks([]);
    }
  };

  useEffect(() => {
    loadAvailableTasks();
    const onProjectsUpdated = () => loadAvailableTasks();
    window.addEventListener('fleet-projects-updated', onProjectsUpdated);
    window.addEventListener('storage', onProjectsUpdated);
    return () => {
      window.removeEventListener('fleet-projects-updated', onProjectsUpdated);
      window.removeEventListener('storage', onProjectsUpdated);
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [isRtl]);

  const publishPosition = (pos: GeolocationPosition) => {
    const selectedObj = todayTasks.find(
      (entry) => `${entry.projectId}::${entry.task.id}` === selectedTaskKey
    );
    const speedKmh =
      pos.coords.speed != null && !Number.isNaN(pos.coords.speed) && pos.coords.speed >= 0
        ? Math.round(pos.coords.speed * 3.6)
        : 0;
    const payload: LiveCrewLocation = {
      id: crewId,
      name: crewName,
      role,
      vehicleId,
      vehicleLabel,
      lat: Number(pos.coords.latitude.toFixed(6)),
      lng: Number(pos.coords.longitude.toFixed(6)),
      accuracy: Math.round(pos.coords.accuracy || 0),
      speedKmh,
      heading: pos.coords.heading,
      updatedAt: new Date().toISOString(),
      source: 'mobile_gps',
      activeTaskId: selectedObj?.task.id,
      activeTaskTitle: selectedObj?.task.title,
    };
    saveLiveCrewLocation(payload);
    setLastLoc(payload);
    setErrorMsg(null);
    setIsLocating(false);
  };

  const handleGeoError = (err: GeolocationPositionError) => {
    setIsLocating(false);
    setIsSharing(false);
    if (err.code === err.PERMISSION_DENIED) {
      setErrorMsg(
        isRtl
          ? 'تم رفض إذن الموقع GPS من المتصفح. يرجى السماح بالوصول للموقع من إعدادات المتصفح.'
          : 'GPS permission was denied. Please enable location access in browser settings.'
      );
    } else if (err.code === err.POSITION_UNAVAILABLE) {
      setErrorMsg(
        isRtl
          ? 'تعذر تحديد إشارة GPS حالياً. تأكد من تفعيل الموقع في الجهاز.'
          : 'Location signal is currently unavailable. Please enable GPS on your device.'
      );
    } else {
      setErrorMsg(
        isRtl
          ? 'انتهت مهلة الحصول على الموقع، حاول مرة أخرى.'
          : 'Location request timed out. Please try again.'
      );
    }
  };

  const startLiveSharing = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg(
        isRtl
          ? 'هذا المتصفح لا يدعم تحديد الموقع الجغرافي (GPS).'
          : 'This browser does not support Geolocation.'
      );
      return;
    }
    setErrorMsg(null);
    setIsLocating(true);
    setIsSharing(true);
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = navigator.geolocation.watchPosition(publishPosition, handleGeoError, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 5000,
    });
  };

  const stopLiveSharing = () => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsSharing(false);
    setIsLocating(false);
    removeLiveCrewLocation(crewId);
    setLastLoc(null);
  };

  const sendSinglePing = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg(
        isRtl ? 'المتصفح لا يدعم تحديد الموقع GPS.' : 'Browser does not support GPS.'
      );
      return;
    }
    setErrorMsg(null);
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(publishPosition, handleGeoError, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  };

  const handleTaskCheckIn = (nextStatus: 'in_progress' | 'completed') => {
    if (!selectedTaskKey) return;
    const [projectId, taskId] = selectedTaskKey.split('::');
    try {
      const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (!raw) return;
      const projects = JSON.parse(raw) as StoredProjectLike[];
      const today = getTodayDateStr();
      const updated = projects.map((proj) => {
        if (proj.id !== projectId || !Array.isArray(proj.tasks)) return proj;
        return {
          ...proj,
          tasks: proj.tasks.map((task) => {
            if (task.id !== taskId) return task;
            const nextTask = applyTaskStatusForDate(task, nextStatus, today);
            return {
              ...nextTask,
              lastCheckInAt: new Date().toISOString(),
              lastCheckInLat: lastLoc?.lat,
              lastCheckInLng: lastLoc?.lng,
            };
          }),
        };
      });
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(updated));
      notifyProjectsUpdated();
      setCheckInMessage(
        nextStatus === 'in_progress'
          ? isRtl
            ? 'تم تسجيل بدء تنفيذ المهمة وتحديث خريطة المشاريع'
            : 'Task started and synced to Projects Map'
          : isRtl
            ? 'تم توثيق إنجاز المهمة بنجاح'
            : 'Task completion recorded'
      );
      setTimeout(() => setCheckInMessage(null), 3500);
    } catch {
      // ignore error
    }
  };

  return (
    <div
      className={`bg-white dark:bg-[#0f1422] border rounded-3xl transition-all ${
        isSharing
          ? 'border-emerald-400/70 dark:border-emerald-500/50 shadow-md shadow-emerald-500/10'
          : 'border-slate-200/80 dark:border-slate-800 shadow-2xs'
      } ${compact ? 'p-3.5 space-y-2.5' : 'p-5 space-y-4'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
              isSharing
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
            }`}
          >
            <Radio size={17} className={isSharing ? 'animate-pulse' : ''} />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>{isRtl ? 'بث الموقع المباشر (GPS الجوال)' : 'Live Mobile GPS Sharing'}</span>
              {isSharing && (
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              )}
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold truncate">
              {isSharing
                ? isRtl
                  ? 'موقعك يظهر الآن على خريطة المهام في صفحة المشاريع'
                  : 'Your location is live on the Projects Tasks Map'
                : isRtl
                  ? 'شارك موقعك من الجوال ليراقب المشرف تنفيذ المهام'
                  : 'Share phone GPS so supervisors can track task execution'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isSharing ? (
            <button
              type="button"
              onClick={startLiveSharing}
              disabled={isLocating}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white text-[11px] font-black cursor-pointer transition-all shadow-sm disabled:opacity-60"
            >
              <Navigation size={13} />
              <span>{isLocating ? (isRtl ? 'جاري التحديد...' : 'Locating...') : isRtl ? 'تفعيل البث الحي' : 'Start GPS'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopLiveSharing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black cursor-pointer transition-all shadow-sm"
            >
              <Square size={12} />
              <span>{isRtl ? 'إيقاف البث' : 'Stop'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={sendSinglePing}
            disabled={isLocating}
            title={isRtl ? 'إرسال الموقع الآن' : 'Send Location Once'}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer transition-colors disabled:opacity-50"
          >
            <RefreshCw size={13} className={isLocating ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Active Task Linking */}
      {todayTasks.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <select
            value={selectedTaskKey}
            onChange={(e) => setSelectedTaskKey(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500"
          >
            <option value="">
              {isRtl ? 'ربط البث بمهمة مشروع (اختياري)...' : 'Link to a project task (optional)...'}
            </option>
            {todayTasks.map(({ projectId, projectName, task }) => (
              <option key={`${projectId}::${task.id}`} value={`${projectId}::${task.id}`}>
                {projectName} — {task.title}
              </option>
            ))}
          </select>
          {selectedTaskKey && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleTaskCheckIn('in_progress')}
                className="px-2.5 py-2 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[10px] font-black cursor-pointer transition-colors"
              >
                {isRtl ? 'بدء المهمة' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => handleTaskCheckIn('completed')}
                className="px-2.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-black cursor-pointer transition-colors"
              >
                {isRtl ? 'تم الإنجاز' : 'Done'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Last Position Info */}
      {lastLoc && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 rounded-2xl px-3 py-2 border border-slate-100 dark:border-slate-800/80">
          <span className="flex items-center gap-1 font-mono text-slate-700 dark:text-slate-200">
            <MapPin size={12} className="text-emerald-500" />
            {lastLoc.lat.toFixed(5)}, {lastLoc.lng.toFixed(5)}
          </span>
          <span className="flex items-center gap-2">
            {lastLoc.accuracy ? (
              <span>±{lastLoc.accuracy} {isRtl ? 'م' : 'm'}</span>
            ) : null}
            {typeof lastLoc.speedKmh === 'number' && (
              <span>{lastLoc.speedKmh} {isRtl ? 'كم/س' : 'km/h'}</span>
            )}
            <span className="flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
              <Clock size={10} />
              {formatRelativeTime(lastLoc.updatedAt, isRtl)}
            </span>
          </span>
        </div>
      )}

      {checkInMessage && (
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 rounded-xl border border-emerald-200/70 dark:border-emerald-800/50">
          <CheckCircle2 size={13} />
          <span>{checkInMessage}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-xl border border-rose-200/70 dark:border-rose-800/50">
          <AlertCircle size={13} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
