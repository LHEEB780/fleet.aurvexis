export interface LatLngPoint {
  lat: number;
  lng: number;
}

export type TaskRecurrencePattern = 'daily' | 'weekly' | 'custom_days' | 'monthly';
export type TaskRouteMode = 'route' | 'point';

export interface ProjectTaskData {
  id: string;
  title: string;
  assigneeType: 'driver' | 'technician' | 'other';
  assigneeId: string;
  assigneeName: string;
  dueDate: string;
  priority: 'high' | 'medium' | 'low';
  status: 'todo' | 'in_progress' | 'completed';
  // Scheduling & recurring municipal tasks
  taskType?: 'one_time' | 'recurring';
  recurrencePattern?: TaskRecurrencePattern;
  recurrenceDays?: number[]; // 0 = Sun ... 6 = Sat
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  completedDates?: string[]; // YYYY-MM-DD entries completed for recurring tasks
  inProgressDates?: string[]; // YYYY-MM-DD entries started for recurring tasks
  // Geographic route / pin data
  routeMode?: TaskRouteMode;
  routePoints?: LatLngPoint[];
  routeColor?: string;
  distanceKm?: number;
  locationLabel?: string;
  vehicleId?: string;
  lastCheckInAt?: string;
  lastCheckInLat?: number;
  lastCheckInLng?: number;
}

export interface LiveCrewLocation {
  id: string;
  name: string;
  role: 'driver' | 'technician';
  vehicleId?: string;
  vehicleLabel?: string;
  lat: number;
  lng: number;
  accuracy?: number;
  speedKmh?: number;
  heading?: number | null;
  updatedAt: string; // ISO string
  source: 'mobile_gps' | 'manual';
  activeTaskId?: string;
  activeTaskTitle?: string;
}

export const PROJECTS_STORAGE_KEY = 'fleet_projects_v1';
export const LIVE_CREW_GPS_STORAGE_KEY = 'fleet_live_crew_gps_v1';

export const ROUTE_COLORS = [
  '#7c3aed', // violet
  '#2563eb', // blue
  '#059669', // emerald
  '#d97706', // amber
  '#e11d48', // rose
  '#0891b2', // cyan
  '#4f46e5', // indigo
];

export const WEEKDAYS_AR = [
  { value: 6, short: 'سبت', label: 'السبت' },
  { value: 0, short: 'أحد', label: 'الأحد' },
  { value: 1, short: 'إثنين', label: 'الإثنين' },
  { value: 2, short: 'ثلاثاء', label: 'الثلاثاء' },
  { value: 3, short: 'أربعاء', label: 'الأربعاء' },
  { value: 4, short: 'خميس', label: 'الخميس' },
  { value: 5, short: 'جمعة', label: 'الجمعة' },
];

export const WEEKDAYS_EN = [
  { value: 0, short: 'Sun', label: 'Sunday' },
  { value: 1, short: 'Mon', label: 'Monday' },
  { value: 2, short: 'Tue', label: 'Tuesday' },
  { value: 3, short: 'Wed', label: 'Wednesday' },
  { value: 4, short: 'Thu', label: 'Thursday' },
  { value: 5, short: 'Fri', label: 'Friday' },
  { value: 6, short: 'Sat', label: 'Saturday' },
];

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDefaultRouteColor(index: number): string {
  return ROUTE_COLORS[Math.abs(index) % ROUTE_COLORS.length];
}

// Haversine formula to compute total length of a polyline in kilometers
export function computeRouteDistanceKm(points: LatLngPoint[] | undefined): number {
  if (!points || points.length < 2) return 0;
  const R = 6371;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const p1 = points[i - 1];
    const p2 = points[i];
    const dLat = ((p2.lat - p1.lat) * Math.PI) / 180;
    const dLng = ((p2.lng - p1.lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((p1.lat * Math.PI) / 180) *
        Math.cos((p2.lat * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    total += R * c;
  }
  return Number(total.toFixed(2));
}

export function formatDistanceLabel(km: number, isRtl: boolean): string {
  if (!km || km <= 0) return isRtl ? '0 م' : '0 m';
  if (km < 1) {
    return `${Math.round(km * 1000)} ${isRtl ? 'م' : 'm'}`;
  }
  return `${km.toFixed(2)} ${isRtl ? 'كم' : 'km'}`;
}

export function isTaskScheduledForDate(task: ProjectTaskData, dateStr: string): boolean {
  if (!dateStr) return true;
  if (task.taskType === 'recurring') {
    const pattern = task.recurrencePattern || 'daily';
    const targetDate = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(targetDate.getTime())) return true;
    if (pattern === 'daily') return true;
    if (pattern === 'custom_days') {
      const days = task.recurrenceDays || [];
      return days.length === 0 ? true : days.includes(targetDate.getDay());
    }
    if (pattern === 'weekly') {
      const base = task.dueDate ? new Date(`${task.dueDate}T00:00:00`) : targetDate;
      return !Number.isNaN(base.getTime()) ? targetDate.getDay() === base.getDay() : true;
    }
    if (pattern === 'monthly') {
      const base = task.dueDate ? new Date(`${task.dueDate}T00:00:00`) : targetDate;
      return !Number.isNaN(base.getTime()) ? targetDate.getDate() === base.getDate() : true;
    }
    return true;
  }
  return !task.dueDate || task.dueDate === dateStr;
}

export function getTaskStatusForDate(
  task: ProjectTaskData,
  dateStr: string
): 'todo' | 'in_progress' | 'completed' {
  if (task.taskType === 'recurring') {
    if (task.completedDates?.includes(dateStr)) return 'completed';
    if (task.inProgressDates?.includes(dateStr)) return 'in_progress';
    return 'todo';
  }
  return task.status;
}

export function applyTaskStatusForDate(
  task: ProjectTaskData,
  nextStatus: 'todo' | 'in_progress' | 'completed',
  dateStr: string
): ProjectTaskData {
  if (task.taskType === 'recurring') {
    const completedDates = new Set(task.completedDates || []);
    const inProgressDates = new Set(task.inProgressDates || []);
    completedDates.delete(dateStr);
    inProgressDates.delete(dateStr);
    if (nextStatus === 'completed') completedDates.add(dateStr);
    if (nextStatus === 'in_progress') inProgressDates.add(dateStr);
    return {
      ...task,
      status: nextStatus,
      completedDates: Array.from(completedDates),
      inProgressDates: Array.from(inProgressDates),
    };
  }
  return { ...task, status: nextStatus };
}

export function getRecurrenceLabel(task: ProjectTaskData, isRtl: boolean): string {
  if (task.taskType !== 'recurring') {
    return isRtl ? 'مرة واحدة' : 'One-time';
  }
  const timeSuffix = task.startTime ? ` • ${task.startTime}` : '';
  const pattern = task.recurrencePattern || 'daily';
  if (pattern === 'daily') {
    return `${isRtl ? 'يومياً' : 'Daily'}${timeSuffix}`;
  }
  if (pattern === 'weekly') {
    return `${isRtl ? 'أسبوعياً' : 'Weekly'}${timeSuffix}`;
  }
  if (pattern === 'monthly') {
    return `${isRtl ? 'شهرياً' : 'Monthly'}${timeSuffix}`;
  }
  if (pattern === 'custom_days') {
    const dayMap = isRtl ? WEEKDAYS_AR : WEEKDAYS_EN;
    const labels = (task.recurrenceDays || [])
      .map((d) => dayMap.find((w) => w.value === d)?.short)
      .filter(Boolean);
    const prefix = labels.length > 0 ? labels.join('، ') : isRtl ? 'أيام محددة' : 'Custom days';
    return `${prefix}${timeSuffix}`;
  }
  return isRtl ? 'متكررة' : 'Recurring';
}

export function notifyProjectsUpdated(): void {
  window.dispatchEvent(new CustomEvent('fleet-projects-updated'));
}

export function getLiveCrewLocations(): LiveCrewLocation[] {
  try {
    const raw = localStorage.getItem(LIVE_CREW_GPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLiveCrewLocation(loc: LiveCrewLocation): LiveCrewLocation[] {
  const existing = getLiveCrewLocations();
  const idx = existing.findIndex((item) => item.id === loc.id);
  const next = idx >= 0
    ? existing.map((item, i) => (i === idx ? loc : item))
    : [loc, ...existing];
  try {
    localStorage.setItem(LIVE_CREW_GPS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent('live-crew-gps-updated', { detail: next }));
  return next;
}

export function removeLiveCrewLocation(id: string): LiveCrewLocation[] {
  const next = getLiveCrewLocations().filter((item) => item.id !== id);
  try {
    localStorage.setItem(LIVE_CREW_GPS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent('live-crew-gps-updated', { detail: next }));
  return next;
}

export function formatRelativeTime(isoDate: string, isRtl: boolean): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 15) return isRtl ? 'الآن' : 'Just now';
  if (diffSec < 60) return isRtl ? `منذ ${diffSec} ث` : `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return isRtl ? `منذ ${diffMin} د` : `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  return isRtl ? `منذ ${diffHr} س` : `${diffHr}h ago`;
}
