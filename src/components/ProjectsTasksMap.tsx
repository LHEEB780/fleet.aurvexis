import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  Route,
  Repeat,
  Clock,
  CheckCircle2,
  Play,
  Plus,
  Layers,
  Undo2,
  Trash2,
  Save,
  X,
  Crosshair,
  Maximize2,
  Radio,
  Truck,
  Users,
  Calendar,
  Filter,
  AlertCircle,
  Navigation,
  Edit3,
} from 'lucide-react';
import { useLanguage } from '../services/LanguageContext';
import { Vehicle, Driver } from '../types';
import {
  LatLngPoint,
  LiveCrewLocation,
  ProjectTaskData,
  TaskRecurrencePattern,
  TaskRouteMode,
  WEEKDAYS_AR,
  WEEKDAYS_EN,
  computeRouteDistanceKm,
  formatDistanceLabel,
  formatRelativeTime,
  getDefaultRouteColor,
  getLiveCrewLocations,
  getRecurrenceLabel,
  getTaskStatusForDate,
  getTodayDateStr,
  isTaskScheduledForDate,
} from '../utils/projectMapUtils';

export interface MapProjectSummary {
  id: string;
  name: string;
  nameEn: string;
  client: string;
  status: 'pending' | 'active' | 'completed' | 'paused';
  allocatedVehicleIds: string[];
  allocatedDriverIds: string[];
  tasks: ProjectTaskData[];
}

interface ProjectsTasksMapProps {
  projects: MapProjectSummary[];
  availableVehicles: Vehicle[];
  availableDrivers: Driver[];
  isReadOnly?: boolean;
  initialDrawTarget?: { projectId: string; taskId: string } | null;
  onClearInitialDrawTarget?: () => void;
  onUpdateTask: (projectId: string, updatedTask: ProjectTaskData) => void;
  onAddTask: (projectId: string, newTask: ProjectTaskData) => void;
  onToggleTaskStatus: (
    projectId: string,
    taskId: string,
    nextStatus: 'todo' | 'in_progress' | 'completed',
    dateStr: string
  ) => void;
  onOpenProjectDetails?: (projectId: string) => void;
}

const TILE_LAYERS = {
  osm: {
    nameAr: 'الشوارع',
    nameEn: 'Streets',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  satellite: {
    nameAr: 'قمر صناعي',
    nameEn: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
  transport: {
    nameAr: 'طرق النقل',
    nameEn: 'Roads',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; CartoDB &copy; OpenStreetMap',
  },
  dark: {
    nameAr: 'ليلي',
    nameEn: 'Dark',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; CartoDB &copy; OpenStreetMap',
  },
};

const STATUS_STYLE = {
  todo: {
    color: '#d97706',
    labelAr: 'مجدولة',
    labelEn: 'Scheduled',
    badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
  },
  in_progress: {
    color: '#6d28d9',
    labelAr: 'جاري التنفيذ',
    labelEn: 'In Progress',
    badgeClass: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25',
  },
  completed: {
    color: '#059669',
    labelAr: 'منجزة',
    labelEn: 'Completed',
    badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  },
};

export default function ProjectsTasksMap({
  projects,
  availableVehicles,
  availableDrivers,
  isReadOnly = false,
  initialDrawTarget,
  onClearInitialDrawTarget,
  onUpdateTask,
  onAddTask,
  onToggleTaskStatus,
}: ProjectsTasksMapProps) {
  const { language } = useLanguage();
  const isRtl = language === 'ar';

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const tasksLayerRef = useRef<L.LayerGroup | null>(null);
  const drawLayerRef = useRef<L.LayerGroup | null>(null);
  const crewLayerRef = useRef<L.LayerGroup | null>(null);

  // Filters
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr());
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | 'scheduled_date' | 'recurring' | 'one_time'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'in_progress' | 'completed'>('all');
  const [layerKey, setLayerKey] = useState<keyof typeof TILE_LAYERS>('osm');
  const [sidebarTab, setSidebarTab] = useState<'tasks' | 'crews'>('tasks');

  // Selection & drawing state
  const [selectedTaskRef, setSelectedTaskRef] = useState<{ projectId: string; taskId: string } | null>(null);
  const [drawingTarget, setDrawingTarget] = useState<{ projectId: string; taskId: string } | null>(null);
  const [draftMode, setDraftMode] = useState<TaskRouteMode>('route');
  const [draftPoints, setDraftPoints] = useState<LatLngPoint[]>([]);
  const draftModeRef = useRef<TaskRouteMode>('route');
  const drawingTargetRef = useRef<{ projectId: string; taskId: string } | null>(null);

  // Live mobile GPS crew positions
  const [crewLocations, setCrewLocations] = useState<LiveCrewLocation[]>(() => getLiveCrewLocations());

  // Inline Create / Edit Task modal (inside map tab)
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [modalProjectId, setModalProjectId] = useState<string>(projects[0]?.id || '');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formLocationLabel, setFormLocationLabel] = useState('');
  const [formAssigneeType, setFormAssigneeType] = useState<'driver' | 'technician' | 'other'>('driver');
  const [formAssigneeId, setFormAssigneeId] = useState('');
  const [formVehicleId, setFormVehicleId] = useState('');
  const [formPriority, setFormPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [formTaskType, setFormTaskType] = useState<'one_time' | 'recurring'>('recurring');
  const [formRecurrencePattern, setFormRecurrencePattern] = useState<TaskRecurrencePattern>('daily');
  const [formRecurrenceDays, setFormRecurrenceDays] = useState<number[]>([6, 0, 1, 2, 3]); // Sat-Wed
  const [formDueDate, setFormDueDate] = useState(getTodayDateStr());
  const [formStartTime, setFormStartTime] = useState('06:00');
  const [formRouteMode, setFormRouteMode] = useState<TaskRouteMode>('route');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    draftModeRef.current = draftMode;
  }, [draftMode]);

  useEffect(() => {
    drawingTargetRef.current = drawingTarget;
  }, [drawingTarget]);

  // Listen to live mobile GPS updates from driver/technician portals or other tabs
  useEffect(() => {
    const syncCrews = () => setCrewLocations(getLiveCrewLocations());
    window.addEventListener('live-crew-gps-updated', syncCrews);
    window.addEventListener('storage', syncCrews);
    const timer = window.setInterval(syncCrews, 15000);
    return () => {
      window.removeEventListener('live-crew-gps-updated', syncCrews);
      window.removeEventListener('storage', syncCrews);
      window.clearInterval(timer);
    };
  }, []);

  // Flattened tasks with project metadata
  const allTasks = useMemo(() => {
    const items: Array<{
      project: MapProjectSummary;
      task: ProjectTaskData;
      effectiveStatus: 'todo' | 'in_progress' | 'completed';
      scheduledToday: boolean;
      colorIndex: number;
    }> = [];
    let colorIdx = 0;
    for (const proj of projects) {
      for (const task of proj.tasks || []) {
        items.push({
          project: proj,
          task,
          effectiveStatus: getTaskStatusForDate(task, selectedDate),
          scheduledToday: isTaskScheduledForDate(task, selectedDate),
          colorIndex: colorIdx++,
        });
      }
    }
    return items;
  }, [projects, selectedDate]);

  const filteredTasks = useMemo(() => {
    return allTasks.filter((item) => {
      if (projectFilter !== 'all' && item.project.id !== projectFilter) return false;
      if (scheduleFilter === 'scheduled_date' && !item.scheduledToday) return false;
      if (scheduleFilter === 'recurring' && item.task.taskType !== 'recurring') return false;
      if (scheduleFilter === 'one_time' && item.task.taskType === 'recurring') return false;
      if (statusFilter !== 'all' && item.effectiveStatus !== statusFilter) return false;
      return true;
    });
  }, [allTasks, projectFilter, scheduleFilter, statusFilter]);

  const filteredCrews = useMemo(() => {
    if (projectFilter === 'all') return crewLocations;
    const proj = projects.find((p) => p.id === projectFilter);
    if (!proj) return crewLocations;
    const taskIds = new Set((proj.tasks || []).map((t) => t.id));
    return crewLocations.filter(
      (c) =>
        (c.vehicleId && proj.allocatedVehicleIds?.includes(c.vehicleId)) ||
        proj.allocatedDriverIds?.includes(c.id) ||
        (c.activeTaskId && taskIds.has(c.activeTaskId)) ||
        true
    );
  }, [crewLocations, projectFilter, projects]);

  // Morning Operations KPIs
  const kpis = useMemo(() => {
    const scope = projectFilter === 'all' ? allTasks : allTasks.filter((i) => i.project.id === projectFilter);
    const scheduled = scope.filter((i) => i.scheduledToday);
    const inProgress = scheduled.filter((i) => i.effectiveStatus === 'in_progress');
    const completed = scheduled.filter((i) => i.effectiveStatus === 'completed');
    const mappedRoutes = scope.filter((i) => i.task.routePoints && i.task.routePoints.length > 0);
    return {
      scheduledCount: scheduled.length,
      inProgressCount: inProgress.length,
      completedCount: completed.length,
      mappedCount: mappedRoutes.length,
      liveCrewCount: crewLocations.length,
    };
  }, [allTasks, projectFilter, crewLocations.length]);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 3200);
  };

  // Start drawing mode for a specific task
  const startDrawingForTask = (projectId: string, task: ProjectTaskData) => {
    if (isReadOnly) return;
    setSelectedTaskRef({ projectId, taskId: task.id });
    setDrawingTarget({ projectId, taskId: task.id });
    const mode: TaskRouteMode = task.routeMode || (task.routePoints && task.routePoints.length === 1 ? 'point' : 'route');
    setDraftMode(mode);
    setDraftPoints(task.routePoints ? task.routePoints.map((pt) => ({ ...pt })) : []);
    if (task.routePoints && task.routePoints.length > 0 && mapRef.current) {
      if (task.routePoints.length === 1) {
        mapRef.current.flyTo([task.routePoints[0].lat, task.routePoints[0].lng], 15, { duration: 0.7 });
      } else {
        const bounds = L.latLngBounds(task.routePoints.map((p) => [p.lat, p.lng] as [number, number]));
        mapRef.current.fitBounds(bounds, { padding: [60, 60] });
      }
    }
  };

  // Handle initialDrawTarget passed from Projects panel ("Save & draw route on map")
  useEffect(() => {
    if (!initialDrawTarget || isReadOnly) return;
    const proj = projects.find((p) => p.id === initialDrawTarget.projectId);
    const task = proj?.tasks?.find((t) => t.id === initialDrawTarget.taskId);
    if (proj && task) {
      setProjectFilter(proj.id);
      startDrawingForTask(proj.id, task);
    }
    onClearInitialDrawTarget?.();
  }, [initialDrawTarget, projects, isReadOnly]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [24.7136, 46.6753], // Riyadh center default
      zoom: 12,
      zoomControl: true,
    });

    const initialLayer = TILE_LAYERS.osm;
    tileLayerRef.current = L.tileLayer(initialLayer.url, {
      attribution: initialLayer.attribution,
      maxZoom: 19,
    }).addTo(map);

    tasksLayerRef.current = L.layerGroup().addTo(map);
    crewLayerRef.current = L.layerGroup().addTo(map);
    drawLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!drawingTargetRef.current) return;
      const newPt: LatLngPoint = {
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      };
      if (draftModeRef.current === 'point') {
        setDraftPoints([newPt]);
      } else {
        setDraftPoints((prev) => [...prev, newPt]);
      }
    });

    mapRef.current = map;

    const resizeTimeout = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimeout);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const layer = TILE_LAYERS[layerKey];
    tileLayerRef.current = L.tileLayer(layer.url, {
      attribution: layer.attribution,
      maxZoom: 19,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [layerKey]);

  // Update cursor style during route drawing
  useEffect(() => {
    const container = mapRef.current?.getContainer();
    if (!container) return;
    container.style.cursor = drawingTarget ? 'crosshair' : '';
  }, [drawingTarget]);

  // Render filtered task routes & site pins
  useEffect(() => {
    const layer = tasksLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const item of filteredTasks) {
      const { project, task, effectiveStatus, colorIndex } = item;
      if (drawingTarget && drawingTarget.projectId === project.id && drawingTarget.taskId === task.id) {
        continue; // Rendered in interactive drawLayer instead
      }
      const pts = task.routePoints || [];
      if (pts.length === 0) continue;

      const isSelected = selectedTaskRef?.projectId === project.id && selectedTaskRef?.taskId === task.id;
      const statusMeta = STATUS_STYLE[effectiveStatus];
      const strokeColor =
        effectiveStatus === 'completed'
          ? '#059669'
          : task.routeColor || getDefaultRouteColor(colorIndex);
      const distKm = task.distanceKm ?? computeRouteDistanceKm(pts);
      const popupHtml = `
        <div dir="${isRtl ? 'rtl' : 'ltr'}" style="min-width:190px;font-family:inherit;line-height:1.5;">
          <div style="font-size:10px;font-weight:800;color:${strokeColor};margin-bottom:2px;">${
            isRtl ? project.name : project.nameEn
          }</div>
          <div style="font-size:12px;font-weight:900;color:#0f172a;margin-bottom:4px;">${task.title}</div>
          <div style="font-size:10px;color:#475569;margin-bottom:2px;">
            <strong>${isRtl ? 'الحالة:' : 'Status:'}</strong> ${isRtl ? statusMeta.labelAr : statusMeta.labelEn}
          </div>
          <div style="font-size:10px;color:#475569;margin-bottom:2px;">
            <strong>${isRtl ? 'الجدولة:' : 'Schedule:'}</strong> ${getRecurrenceLabel(task, isRtl)}
          </div>
          <div style="font-size:10px;color:#475569;margin-bottom:2px;">
            <strong>${isRtl ? 'المنفذ:' : 'Crew:'}</strong> ${task.assigneeName}
          </div>
          ${
            pts.length > 1
              ? `<div style="font-size:10px;color:#475569;"><strong>${
                  isRtl ? 'طول المسار:' : 'Distance:'
                }</strong> ${formatDistanceLabel(distKm, isRtl)} (${pts.length} ${isRtl ? 'نقاط' : 'pts'})</div>`
              : ''
          }
        </div>
      `;

      if (pts.length === 1 || task.routeMode === 'point') {
        const pt = pts[0];
        const markerIcon = L.divIcon({
          className: 'custom-task-pin',
          html: `<div style="width:${isSelected ? 34 : 28}px;height:${
            isSelected ? 34 : 28
          }px;border-radius:9999px;background:${strokeColor};border:3px solid #fff;box-shadow:0 4px 12px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:900;">${
            effectiveStatus === 'completed' ? '✓' : '●'
          }</div>`,
          iconSize: [isSelected ? 34 : 28, isSelected ? 34 : 28],
          iconAnchor: [isSelected ? 17 : 14, isSelected ? 17 : 14],
        });
        L.marker([pt.lat, pt.lng], { icon: markerIcon })
          .bindPopup(popupHtml)
          .on('click', () => setSelectedTaskRef({ projectId: project.id, taskId: task.id }))
          .addTo(layer);
      } else {
        const latLngs = pts.map((p) => [p.lat, p.lng] as [number, number]);
        // Halo line when selected
        if (isSelected) {
          L.polyline(latLngs, {
            color: '#ffffff',
            weight: 10,
            opacity: 0.9,
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(layer);
        }
        L.polyline(latLngs, {
          color: strokeColor,
          weight: isSelected ? 6 : 4,
          opacity: effectiveStatus === 'completed' ? 0.75 : 0.92,
          dashArray: effectiveStatus === 'todo' ? '8 8' : undefined,
          lineCap: 'round',
          lineJoin: 'round',
        })
          .bindPopup(popupHtml)
          .on('click', () => setSelectedTaskRef({ projectId: project.id, taskId: task.id }))
          .addTo(layer);

        // Start marker
        const startIcon = L.divIcon({
          className: 'custom-route-start',
          html: `<div style="width:24px;height:24px;border-radius:9999px;background:${strokeColor};border:2.5px solid #fff;color:#fff;font-size:10px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.3);">1</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });
        L.marker(latLngs[0], { icon: startIcon })
          .bindPopup(popupHtml)
          .on('click', () => setSelectedTaskRef({ projectId: project.id, taskId: task.id }))
          .addTo(layer);

        // End marker
        const endIcon = L.divIcon({
          className: 'custom-route-end',
          html: `<div style="width:22px;height:22px;border-radius:6px;background:${
            effectiveStatus === 'completed' ? '#059669' : '#0f172a'
          };border:2px solid #fff;color:#fff;font-size:10px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.3);">${
            effectiveStatus === 'completed' ? '✓' : '⚑'
          }</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        L.marker(latLngs[latLngs.length - 1], { icon: endIcon })
          .bindPopup(popupHtml)
          .on('click', () => setSelectedTaskRef({ projectId: project.id, taskId: task.id }))
          .addTo(layer);
      }
    }
  }, [filteredTasks, selectedTaskRef, drawingTarget, isRtl]);

  // Render interactive route drawing layer with draggable points
  useEffect(() => {
    const layer = drawLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!drawingTarget) return;

    if (draftMode === 'route' && draftPoints.length >= 2) {
      const latLngs = draftPoints.map((p) => [p.lat, p.lng] as [number, number]);
      L.polyline(latLngs, {
        color: '#7c3aed',
        weight: 5,
        opacity: 0.95,
        dashArray: '10 6',
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(layer);
    }

    draftPoints.forEach((pt, idx) => {
      const icon = L.divIcon({
        className: 'custom-draw-point',
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:#7c3aed;border:2.5px solid #fff;color:#fff;font-size:10px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(124,58,237,0.45);cursor:grab;">${
          draftMode === 'point' ? '★' : idx + 1
        }</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      const marker = L.marker([pt.lat, pt.lng], { icon, draggable: true }).addTo(layer);
      marker.on('dragend', () => {
        const nextLatLng = marker.getLatLng();
        setDraftPoints((prev) =>
          prev.map((p, i) =>
            i === idx
              ? { lat: Number(nextLatLng.lat.toFixed(6)), lng: Number(nextLatLng.lng.toFixed(6)) }
              : p
          )
        );
      });
    });
  }, [drawingTarget, draftPoints, draftMode]);

  // Render live mobile GPS crew markers
  useEffect(() => {
    const layer = crewLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const crew of filteredCrews) {
      const bg = crew.role === 'driver' ? '#2563eb' : '#0d9488';
      const icon = L.divIcon({
        className: 'custom-live-crew-pin',
        html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;width:38px;height:38px;border-radius:9999px;background:${bg};opacity:0.25;animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
          <div style="position:relative;width:30px;height:30px;border-radius:9999px;background:${bg};border:3px solid #fff;box-shadow:0 4px 14px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;">${
            crew.role === 'driver' ? '🚚' : '🔧'
          }</div>
        </div>`,
        iconSize: [38, 38],
        iconAnchor: [19, 19],
      });

      const popup = `
        <div dir="${isRtl ? 'rtl' : 'ltr'}" style="min-width:170px;font-family:inherit;line-height:1.5;">
          <div style="font-size:12px;font-weight:900;color:#0f172a;">${crew.name}</div>
          <div style="font-size:10px;color:${bg};font-weight:800;margin-bottom:4px;">${
            crew.role === 'driver' ? (isRtl ? 'سائق • بث GPS مباشر' : 'Driver • Live GPS') : isRtl ? 'فني • بث GPS مباشر' : 'Technician • Live GPS'
          }</div>
          ${crew.vehicleLabel ? `<div style="font-size:10px;color:#475569;">${crew.vehicleLabel}</div>` : ''}
          ${
            crew.activeTaskTitle
              ? `<div style="font-size:10px;color:#6d28d9;font-weight:700;margin-top:2px;">${
                  isRtl ? 'المهمة:' : 'Task:'
                } ${crew.activeTaskTitle}</div>`
              : ''
          }
          <div style="font-size:9.5px;color:#64748b;margin-top:3px;">
            ${typeof crew.speedKmh === 'number' ? `${crew.speedKmh} ${isRtl ? 'كم/س' : 'km/h'} • ` : ''}${formatRelativeTime(
              crew.updatedAt,
              isRtl
            )}
          </div>
        </div>
      `;

      L.marker([crew.lat, crew.lng], { icon }).bindPopup(popup).addTo(layer);
    }
  }, [filteredCrews, isRtl]);

  const handleFitAllBounds = () => {
    const map = mapRef.current;
    if (!map) return;
    const coords: [number, number][] = [];
    for (const item of filteredTasks) {
      for (const pt of item.task.routePoints || []) {
        coords.push([pt.lat, pt.lng]);
      }
    }
    for (const crew of filteredCrews) {
      coords.push([crew.lat, crew.lng]);
    }
    if (coords.length === 0) {
      map.flyTo([24.7136, 46.6753], 12);
      return;
    }
    const bounds = L.latLngBounds(coords);
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
  };

  const handleLocateSupervisor = () => {
    if (!mapRef.current || typeof navigator === 'undefined' || !navigator.geolocation) {
      showNotice(isRtl ? 'المتصفح لا يدعم GPS.' : 'Geolocation unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        mapRef.current?.flyTo([pos.coords.latitude, pos.coords.longitude], 15, { duration: 0.7 });
      },
      () => {
        showNotice(isRtl ? 'تعذر تحديد موقعك الحالي.' : 'Could not fetch current location.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleFocusTask = (projectId: string, task: ProjectTaskData) => {
    setSelectedTaskRef({ projectId, taskId: task.id });
    const pts = task.routePoints || [];
    if (pts.length === 0 || !mapRef.current) return;
    if (pts.length === 1) {
      mapRef.current.flyTo([pts[0].lat, pts[0].lng], 15, { duration: 0.7 });
    } else {
      const bounds = L.latLngBounds(pts.map((p) => [p.lat, p.lng] as [number, number]));
      mapRef.current.fitBounds(bounds, { padding: [60, 60] });
    }
  };

  const handleSaveDrawing = () => {
    if (!drawingTarget) return;
    const proj = projects.find((p) => p.id === drawingTarget.projectId);
    const task = proj?.tasks?.find((t) => t.id === drawingTarget.taskId);
    if (!proj || !task) return;
    if (draftPoints.length === 0) {
      showNotice(isRtl ? 'انقر على الخريطة لإضافة نقطة واحدة على الأقل.' : 'Click on the map to add at least one point.');
      return;
    }
    const finalMode: TaskRouteMode = draftPoints.length === 1 ? 'point' : draftMode;
    const dist = finalMode === 'route' ? computeRouteDistanceKm(draftPoints) : 0;
    onUpdateTask(proj.id, {
      ...task,
      routeMode: finalMode,
      routePoints: draftPoints,
      distanceKm: dist,
    });
    setDrawingTarget(null);
    setDraftPoints([]);
    showNotice(
      finalMode === 'route'
        ? isRtl
          ? `تم حفظ المسار (${formatDistanceLabel(dist, true)}) بنجاح`
          : `Route saved (${formatDistanceLabel(dist, false)})`
        : isRtl
          ? 'تم حفظ موقع المهمة بنجاح'
          : 'Task site pin saved'
    );
  };

  const openNewTaskModal = () => {
    if (isReadOnly) return;
    const defaultProjId = projectFilter !== 'all' ? projectFilter : projects[0]?.id || '';
    setModalProjectId(defaultProjId);
    setEditingTaskId(null);
    setFormTitle('');
    setFormLocationLabel('');
    setFormAssigneeType('driver');
    setFormAssigneeId('');
    setFormVehicleId('');
    setFormPriority('medium');
    setFormTaskType('recurring');
    setFormRecurrencePattern('daily');
    setFormRecurrenceDays([6, 0, 1, 2, 3]);
    setFormDueDate(selectedDate);
    setFormStartTime('06:00');
    setFormRouteMode('route');
    setIsTaskModalOpen(true);
  };

  const openEditTaskModal = (projectId: string, task: ProjectTaskData) => {
    if (isReadOnly) return;
    setModalProjectId(projectId);
    setEditingTaskId(task.id);
    setFormTitle(task.title);
    setFormLocationLabel(task.locationLabel || '');
    setFormAssigneeType(task.assigneeType || 'driver');
    setFormAssigneeId(task.assigneeId || '');
    setFormVehicleId(task.vehicleId || '');
    setFormPriority(task.priority || 'medium');
    setFormTaskType(task.taskType || 'one_time');
    setFormRecurrencePattern(task.recurrencePattern || 'daily');
    setFormRecurrenceDays(task.recurrenceDays || [6, 0, 1, 2, 3]);
    setFormDueDate(task.dueDate || selectedDate);
    setFormStartTime(task.startTime || '06:00');
    setFormRouteMode(task.routeMode || 'route');
    setIsTaskModalOpen(true);
  };

  const handleSubmitTaskModal = (e: React.FormEvent, drawImmediately = false) => {
    e.preventDefault();
    if (isReadOnly || !formTitle.trim() || !modalProjectId) return;

    let assigneeName = isRtl ? 'غير معين' : 'Unassigned';
    if (formAssigneeType === 'driver') {
      const drv = availableDrivers.find((d) => d.id === formAssigneeId);
      assigneeName = drv ? drv.name : isRtl ? 'سائق الأسطول' : 'Fleet Driver';
    } else if (formAssigneeType === 'technician') {
      assigneeName = isRtl ? 'فني ميداني' : 'Field Technician';
    } else {
      assigneeName = isRtl ? 'مشرف / كادر ميداني' : 'Field Supervisor';
    }

    if (editingTaskId) {
      const proj = projects.find((p) => p.id === modalProjectId);
      const existing = proj?.tasks?.find((t) => t.id === editingTaskId);
      if (!existing) return;
      const updatedTask: ProjectTaskData = {
        ...existing,
        title: formTitle.trim(),
        locationLabel: formLocationLabel.trim() || undefined,
        assigneeType: formAssigneeType,
        assigneeId: formAssigneeId,
        assigneeName,
        vehicleId: formVehicleId || undefined,
        priority: formPriority,
        taskType: formTaskType,
        recurrencePattern: formTaskType === 'recurring' ? formRecurrencePattern : undefined,
        recurrenceDays:
          formTaskType === 'recurring' && formRecurrencePattern === 'custom_days'
            ? formRecurrenceDays
            : undefined,
        dueDate: formDueDate,
        startTime: formStartTime || undefined,
        routeMode: formRouteMode,
      };
      onUpdateTask(modalProjectId, updatedTask);
      setIsTaskModalOpen(false);
      if (drawImmediately) startDrawingForTask(modalProjectId, updatedTask);
      else showNotice(isRtl ? 'تم تحديث بيانات وجدولة المهمة' : 'Task schedule updated');
    } else {
      const newTask: ProjectTaskData = {
        id: `task-${Date.now()}`,
        title: formTitle.trim(),
        locationLabel: formLocationLabel.trim() || undefined,
        assigneeType: formAssigneeType,
        assigneeId: formAssigneeId,
        assigneeName,
        vehicleId: formVehicleId || undefined,
        priority: formPriority,
        status: 'todo',
        taskType: formTaskType,
        recurrencePattern: formTaskType === 'recurring' ? formRecurrencePattern : undefined,
        recurrenceDays:
          formTaskType === 'recurring' && formRecurrencePattern === 'custom_days'
            ? formRecurrenceDays
            : undefined,
        dueDate: formDueDate,
        startTime: formStartTime || undefined,
        routeMode: formRouteMode,
        routeColor: getDefaultRouteColor(allTasks.length),
        routePoints: [],
        distanceKm: 0,
      };
      onAddTask(modalProjectId, newTask);
      setIsTaskModalOpen(false);
      if (drawImmediately) {
        startDrawingForTask(modalProjectId, newTask);
      } else {
        showNotice(isRtl ? 'تمت إضافة المهمة بنجاح' : 'Task added successfully');
      }
    }
  };

  const toggleWeekday = (dayVal: number) => {
    setFormRecurrenceDays((prev) =>
      prev.includes(dayVal) ? prev.filter((d) => d !== dayVal) : [...prev, dayVal]
    );
  };

  const draftDistanceKm = draftMode === 'route' ? computeRouteDistanceKm(draftPoints) : 0;
  const weekdays = isRtl ? WEEKDAYS_AR : WEEKDAYS_EN;
  const activeDrawTask = drawingTarget
    ? projects.find((p) => p.id === drawingTarget.projectId)?.tasks?.find((t) => t.id === drawingTarget.taskId)
    : null;

  return (
    <div className="space-y-4">
      {/* Compact Morning Operations KPI Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#0f1422] border border-slate-100 dark:border-slate-800/80 rounded-2xl p-3.5 flex items-center gap-3 shadow-3xs">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Calendar size={18} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 block">
              {isRtl ? 'مهام اليوم المجدولة' : "Today's Tasks"}
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white">{kpis.scheduledCount}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0f1422] border border-slate-100 dark:border-slate-800/80 rounded-2xl p-3.5 flex items-center gap-3 shadow-3xs">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Route size={18} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 block">
              {isRtl ? 'جاري التنفيذ الآن' : 'Active Now'}
            </span>
            <span className="text-lg font-black text-indigo-600 dark:text-indigo-400">{kpis.inProgressCount}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0f1422] border border-slate-100 dark:border-slate-800/80 rounded-2xl p-3.5 flex items-center gap-3 shadow-3xs">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 block">
              {isRtl ? 'منجزة في هذا اليوم' : 'Completed'}
            </span>
            <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">{kpis.completedCount}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0f1422] border border-slate-100 dark:border-slate-800/80 rounded-2xl p-3.5 flex items-center gap-3 shadow-3xs">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Radio size={18} className={kpis.liveCrewCount > 0 ? 'animate-pulse' : ''} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 block">
              {isRtl ? 'كوادر تبث GPS الآن' : 'Live Mobile GPS'}
            </span>
            <span className="text-lg font-black text-blue-600 dark:text-blue-400">{kpis.liveCrewCount}</span>
          </div>
        </div>
      </div>

      {/* Filters & Controls Toolbar */}
      <div className="bg-white dark:bg-[#0f1422] border border-slate-100 dark:border-slate-800/80 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-bold shrink-0">
            <Filter size={13} />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500 max-w-[240px]"
          >
            <option value="all">{isRtl ? 'جميع المشاريع' : 'All Projects'}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {isRtl ? p.name : p.nameEn}
              </option>
            ))}
          </select>

          <select
            value={scheduleFilter}
            onChange={(e) => setScheduleFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500"
          >
            <option value="all">{isRtl ? 'كل الجداول' : 'All Schedules'}</option>
            <option value="scheduled_date">{isRtl ? 'مجدولة لهذا اليوم' : 'Due on Date'}</option>
            <option value="recurring">{isRtl ? 'مهام متكررة' : 'Recurring'}</option>
            <option value="one_time">{isRtl ? 'مرة واحدة' : 'One-time'}</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500"
          >
            <option value="all">{isRtl ? 'كل الحالات' : 'All Statuses'}</option>
            <option value="todo">{isRtl ? 'مجدولة' : 'Scheduled'}</option>
            <option value="in_progress">{isRtl ? 'جاري التنفيذ' : 'In Progress'}</option>
            <option value="completed">{isRtl ? 'منجزة' : 'Completed'}</option>
          </select>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500"
          />
        </div>

        <div className="flex items-center gap-2">
          {!isReadOnly && projects.length > 0 && (
            <button
              type="button"
              onClick={openNewTaskModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white text-xs font-black shadow-sm cursor-pointer transition-all"
            >
              <Plus size={14} />
              <span>{isRtl ? 'مهمة / مسار جديد' : 'New Task / Route'}</span>
            </button>
          )}
        </div>
      </div>

      {statusNotice && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
          <CheckCircle2 size={14} />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Main Split Workspace: Interactive Map + Tasks/Crews Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Map Container */}
        <div className="lg:col-span-8 bg-white dark:bg-[#0f1422] border border-slate-100 dark:border-slate-800/80 rounded-3xl overflow-hidden shadow-md relative">
          {/* Top-right Layer & Map Tools Overlay */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/50">
            <div className="flex items-center gap-1 bg-white dark:bg-slate-950 p-1 rounded-xl border border-slate-200/70 dark:border-slate-800">
              <Layers size={13} className="text-slate-400 mx-1" />
              {(Object.keys(TILE_LAYERS) as Array<keyof typeof TILE_LAYERS>).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLayerKey(key)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                    layerKey === key
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {isRtl ? TILE_LAYERS[key].nameAr : TILE_LAYERS[key].nameEn}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleLocateSupervisor}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800 text-[10px] font-black text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                title={isRtl ? 'الانتقال لموقعي الحالي' : 'Locate Me'}
              >
                <Crosshair size={12} className="text-blue-500" />
                <span>{isRtl ? 'موقعي' : 'Me'}</span>
              </button>
              <button
                type="button"
                onClick={handleFitAllBounds}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800 text-[10px] font-black text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
              >
                <Maximize2 size={12} className="text-purple-500" />
                <span>{isRtl ? 'عرض الكل' : 'Fit All'}</span>
              </button>
            </div>
          </div>

          {/* Active Drawing Toolbar Banner */}
          {drawingTarget && !isReadOnly && (
            <div className="bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="space-y-0.5 min-w-0">
                <div className="font-black flex items-center gap-1.5">
                  <Route size={14} className="text-purple-300" />
                  <span className="truncate">
                    {isRtl ? 'وضع الرسم:' : 'Drawing:'} {activeDrawTask?.title || ''}
                  </span>
                </div>
                <p className="text-[10px] text-purple-200 font-semibold">
                  {draftMode === 'route'
                    ? isRtl
                      ? `انقر على الشوارع لإضافة نقاط المسار (${draftPoints.length} نقاط • ${formatDistanceLabel(
                          draftDistanceKm,
                          true
                        )}) — يمكنك سحب النقاط للتعديل`
                      : `Click along streets to add route points (${draftPoints.length} pts • ${formatDistanceLabel(
                          draftDistanceKm,
                          false
                        )}) — drag points to adjust`
                    : isRtl
                      ? 'انقر على الخريطة لتحديد نقطة موقع المهمة'
                      : 'Click on the map to place the task pin'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <div className="flex items-center bg-white/10 rounded-xl p-0.5 border border-white/15">
                  <button
                    type="button"
                    onClick={() => setDraftMode('route')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                      draftMode === 'route' ? 'bg-white text-purple-900' : 'text-purple-100'
                    }`}
                  >
                    {isRtl ? 'مسار خطي' : 'Route'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftMode('point');
                      if (draftPoints.length > 1) setDraftPoints([draftPoints[0]]);
                    }}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                      draftMode === 'point' ? 'bg-white text-purple-900' : 'text-purple-100'
                    }`}
                  >
                    {isRtl ? 'نقطة' : 'Pin'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setDraftPoints((prev) => prev.slice(0, -1))}
                  disabled={draftPoints.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-[10px] font-black cursor-pointer disabled:opacity-40"
                >
                  <Undo2 size={12} />
                  <span>{isRtl ? 'تراجع' : 'Undo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDraftPoints([])}
                  disabled={draftPoints.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-rose-500/80 text-[10px] font-black cursor-pointer disabled:opacity-40"
                >
                  <Trash2 size={12} />
                  <span>{isRtl ? 'مسح' : 'Clear'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveDrawing}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black cursor-pointer shadow-xs"
                >
                  <Save size={12} />
                  <span>{isRtl ? 'حفظ' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawingTarget(null);
                    setDraftPoints([]);
                  }}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          )}

          {/* Actual Leaflet Map */}
          <div ref={mapContainerRef} className="w-full h-[460px] lg:h-[560px] z-0" />

          {/* Bottom Legend */}
          <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-slate-500">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-0.5 border-t-2 border-dashed border-amber-500 inline-block" />
                {isRtl ? 'مجدولة' : 'Scheduled'}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-1 rounded-full bg-purple-600 inline-block" />
                {isRtl ? 'جاري التنفيذ' : 'In Progress'}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-1 rounded-full bg-emerald-500 inline-block" />
                {isRtl ? 'منجزة' : 'Completed'}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block ring-2 ring-blue-300" />
                {isRtl ? 'بث جوال سائق/فني' : 'Live Mobile GPS'}
              </span>
            </div>
            <span className="text-slate-400">
              {kpis.mappedCount} {isRtl ? 'مسار/موقع مرسوم على الخريطة' : 'mapped tasks'}
            </span>
          </div>
        </div>

        {/* Sidebar: Tasks List & Live Mobile Crews */}
        <div className="lg:col-span-4 bg-white dark:bg-[#0f1422] border border-slate-100 dark:border-slate-800/80 rounded-3xl p-4 shadow-md space-y-3 lg:max-h-[660px] flex flex-col">
          {/* Sidebar Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl shrink-0">
            <button
              type="button"
              onClick={() => setSidebarTab('tasks')}
              className={`py-2 px-3 rounded-xl text-[11px] font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                sidebarTab === 'tasks'
                  ? 'bg-white dark:bg-slate-800 text-purple-600 dark:text-purple-300 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <Route size={13} />
              <span>
                {isRtl ? 'المهام والمسارات' : 'Tasks'} ({filteredTasks.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('crews')}
              className={`py-2 px-3 rounded-xl text-[11px] font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                sidebarTab === 'crews'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-300 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <Radio size={13} className={crewLocations.length > 0 ? 'animate-pulse text-emerald-500' : ''} />
              <span>
                {isRtl ? 'الكوادر الحية' : 'Live GPS'} ({filteredCrews.length})
              </span>
            </button>
          </div>

          {sidebarTab === 'tasks' ? (
            <div className="space-y-2.5 overflow-y-auto pr-0.5 flex-1 max-h-[540px]">
              {filteredTasks.length === 0 ? (
                <div className="p-8 text-center space-y-2 text-slate-400">
                  <MapPin size={28} className="mx-auto opacity-40" />
                  <p className="text-xs font-bold">
                    {isRtl ? 'لا توجد مهام مطابقة للفلاتر الحالية.' : 'No tasks match current filters.'}
                  </p>
                </div>
              ) : (
                filteredTasks.map(({ project, task, effectiveStatus, colorIndex }) => {
                  const isSelected =
                    selectedTaskRef?.projectId === project.id && selectedTaskRef?.taskId === task.id;
                  const statusMeta = STATUS_STYLE[effectiveStatus];
                  const hasRoute = task.routePoints && task.routePoints.length > 0;
                  const distKm = task.distanceKm ?? computeRouteDistanceKm(task.routePoints);
                  const accent = task.routeColor || getDefaultRouteColor(colorIndex);
                  const nextStatus: 'todo' | 'in_progress' | 'completed' =
                    effectiveStatus === 'todo'
                      ? 'in_progress'
                      : effectiveStatus === 'in_progress'
                        ? 'completed'
                        : 'todo';
                  const veh = task.vehicleId
                    ? availableVehicles.find((v) => v.id === task.vehicleId)
                    : undefined;

                  return (
                    <div
                      key={`${project.id}::${task.id}`}
                      onClick={() => handleFocusTask(project.id, task)}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                        isSelected
                          ? 'bg-purple-50/70 dark:bg-purple-950/30 border-purple-400 dark:border-purple-600 shadow-xs'
                          : 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-100 dark:border-slate-800/80 hover:border-purple-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: accent }}
                            />
                            <span className="text-[9.5px] font-bold text-slate-400 truncate">
                              {isRtl ? project.name : project.nameEn}
                            </span>
                          </div>
                          <h4 className="text-xs font-black text-slate-900 dark:text-white leading-snug">
                            {task.title}
                          </h4>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[9px] font-black border shrink-0 ${statusMeta.badgeClass}`}
                        >
                          {isRtl ? statusMeta.labelAr : statusMeta.labelEn}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400 font-bold">
                        <span className="inline-flex items-center gap-1">
                          {task.taskType === 'recurring' ? (
                            <Repeat size={11} className="text-purple-500" />
                          ) : (
                            <Clock size={11} className="text-amber-500" />
                          )}
                          {getRecurrenceLabel(task, isRtl)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users size={11} className="text-slate-400" />
                          {task.assigneeName}
                        </span>
                        {veh && (
                          <span className="inline-flex items-center gap-1">
                            <Truck size={11} className="text-indigo-500" />
                            {veh.name}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/80">
                        <div className="text-[10px] font-bold">
                          {hasRoute ? (
                            <span className="inline-flex items-center gap-1 text-purple-700 dark:text-purple-300">
                              {task.routePoints!.length > 1 ? <Route size={11} /> : <MapPin size={11} />}
                              {task.routePoints!.length > 1
                                ? `${formatDistanceLabel(distKm, isRtl)} • ${task.routePoints!.length} ${
                                    isRtl ? 'نقاط' : 'pts'
                                  }`
                                : isRtl
                                  ? 'موقع محدد على الخريطة'
                                  : 'Pinned on map'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                              <AlertCircle size={11} />
                              {isRtl ? 'لم يُرسم المسار بعد' : 'No route drawn'}
                            </span>
                          )}
                        </div>

                        {!isReadOnly && (
                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => startDrawingForTask(project.id, task)}
                              className="px-2 py-1 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 text-[9.5px] font-black cursor-pointer flex items-center gap-1"
                              title={isRtl ? 'رسم أو تعديل المسار' : 'Draw / Edit Route'}
                            >
                              <Route size={10} />
                              <span>{hasRoute ? (isRtl ? 'المسار' : 'Route') : isRtl ? 'رسم' : 'Draw'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditTaskModal(project.id, task)}
                              className="p-1 rounded-lg bg-slate-200/70 hover:bg-slate-300/70 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                              title={isRtl ? 'تعديل الجدولة' : 'Edit Schedule'}
                            >
                              <Edit3 size={10} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleTaskStatus(project.id, task.id, nextStatus, selectedDate)}
                              className="p-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 cursor-pointer"
                              title={
                                effectiveStatus === 'todo'
                                  ? isRtl
                                    ? 'بدء التنفيذ'
                                    : 'Start'
                                  : effectiveStatus === 'in_progress'
                                    ? isRtl
                                      ? 'تحديد كمنجزة'
                                      : 'Complete'
                                    : isRtl
                                      ? 'إعادة جدولة'
                                      : 'Reset'
                              }
                            >
                              {effectiveStatus === 'todo' ? (
                                <Play size={10} />
                              ) : (
                                <CheckCircle2 size={10} />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-2.5 overflow-y-auto pr-0.5 flex-1 max-h-[540px]">
              {filteredCrews.length === 0 ? (
                <div className="p-6 text-center space-y-2.5 text-slate-400">
                  <Navigation size={28} className="mx-auto opacity-40" />
                  <p className="text-xs font-bold leading-relaxed">
                    {isRtl
                      ? 'لا توجد أجهزة جوال تبث موقعها حالياً. عندما يفعّل السائق أو الفني "البث الحي GPS" من بوابته سيظهر هنا فوراً على الخريطة.'
                      : 'No mobile crews broadcasting right now. When drivers or technicians enable Live GPS from their portal, they appear here.'}
                  </p>
                </div>
              ) : (
                filteredCrews.map((crew) => (
                  <div
                    key={crew.id}
                    onClick={() => {
                      mapRef.current?.flyTo([crew.lat, crew.lng], 16, { duration: 0.7 });
                    }}
                    className="p-3 rounded-2xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40 hover:border-blue-400 transition-all cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                        <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {crew.name}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-blue-500/10 text-blue-600 dark:text-blue-300 shrink-0">
                        {crew.role === 'driver' ? (isRtl ? 'سائق' : 'Driver') : isRtl ? 'فني' : 'Tech'}
                      </span>
                    </div>
                    {crew.vehicleLabel && (
                      <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                        <Truck size={11} />
                        <span>{crew.vehicleLabel}</span>
                      </div>
                    )}
                    {crew.activeTaskTitle && (
                      <div className="text-[10px] font-bold text-purple-600 dark:text-purple-400 truncate">
                        {crew.activeTaskTitle}
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[9.5px] font-mono text-slate-400 pt-1">
                      <span>
                        {crew.lat.toFixed(4)}, {crew.lng.toFixed(4)}
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-sans font-bold">
                        {formatRelativeTime(crew.updatedAt, isRtl)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Task Modal (with recurrence & route mode) */}
      {isTaskModalOpen && !isReadOnly && (
        <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0f1422] w-full max-w-lg rounded-3xl border border-slate-100 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Route size={17} className="text-purple-600" />
                <span>
                  {editingTaskId
                    ? isRtl
                      ? 'تعديل المهمة والجدولة'
                      : 'Edit Task & Schedule'
                    : isRtl
                      ? 'إضافة مهمة / مسار جديد'
                      : 'Add New Task / Route'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setIsTaskModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={(e) => handleSubmitTaskModal(e, false)} className="space-y-3.5">
              {!editingTaskId && (
                <div className="space-y-1">
                  <label className="text-[10.5px] font-black text-slate-400">
                    {isRtl ? 'المشروع' : 'Project'}
                  </label>
                  <select
                    required
                    value={modalProjectId}
                    onChange={(e) => setModalProjectId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-purple-500"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {isRtl ? p.name : p.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[10.5px] font-black text-slate-400">
                  {isRtl ? 'عنوان المهمة' : 'Task Title'}
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={isRtl ? 'مثال: جمع نفايات حي النرجس - المسار الصباحي' : 'e.g. Morning waste collection route'}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10.5px] font-black text-slate-400">
                    {isRtl ? 'نوع التكرار' : 'Schedule Type'}
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setFormTaskType('one_time')}
                      className={`py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${
                        formTaskType === 'one_time'
                          ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      {isRtl ? 'مرة واحدة' : 'One-time'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormTaskType('recurring')}
                      className={`py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${
                        formTaskType === 'recurring'
                          ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      {isRtl ? 'متكررة' : 'Recurring'}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10.5px] font-black text-slate-400">
                    {isRtl ? 'شكل الموقع' : 'Location Shape'}
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setFormRouteMode('route')}
                      className={`py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${
                        formRouteMode === 'route'
                          ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      {isRtl ? 'مسار خطي' : 'Route'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormRouteMode('point')}
                      className={`py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${
                        formRouteMode === 'point'
                          ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      {isRtl ? 'نقطة' : 'Pin'}
                    </button>
                  </div>
                </div>
              </div>

              {formTaskType === 'recurring' && (
                <div className="p-3 rounded-2xl bg-purple-50/60 dark:bg-purple-950/25 border border-purple-200/70 dark:border-purple-800/40 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-purple-800 dark:text-purple-300">
                        {isRtl ? 'نمط التكرار' : 'Recurrence'}
                      </label>
                      <select
                        value={formRecurrencePattern}
                        onChange={(e) => setFormRecurrencePattern(e.target.value as TaskRecurrencePattern)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-950 border border-purple-200 dark:border-purple-800/60 text-xs font-bold"
                      >
                        <option value="daily">{isRtl ? 'يومياً (كل صباح)' : 'Daily'}</option>
                        <option value="custom_days">{isRtl ? 'أيام محددة بالأسبوع' : 'Specific weekdays'}</option>
                        <option value="weekly">{isRtl ? 'أسبوعياً' : 'Weekly'}</option>
                        <option value="monthly">{isRtl ? 'شهرياً' : 'Monthly'}</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-purple-800 dark:text-purple-300">
                        {isRtl ? 'وقت الانطلاق الصباحي' : 'Start Time'}
                      </label>
                      <input
                        type="time"
                        value={formStartTime}
                        onChange={(e) => setFormStartTime(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-950 border border-purple-200 dark:border-purple-800/60 text-xs font-bold"
                      />
                    </div>
                  </div>

                  {formRecurrencePattern === 'custom_days' && (
                    <div className="flex flex-wrap gap-1.5">
                      {weekdays.map((day) => {
                        const active = formRecurrenceDays.includes(day.value);
                        return (
                          <button
                            key={day.value}
                            type="button"
                            onClick={() => toggleWeekday(day.value)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer transition-all border ${
                              active
                                ? 'bg-purple-600 text-white border-purple-600'
                                : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            {day.short}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10.5px] font-black text-slate-400">
                    {isRtl ? 'نوع الكادر' : 'Assignee Type'}
                  </label>
                  <select
                    value={formAssigneeType}
                    onChange={(e) => setFormAssigneeType(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                  >
                    <option value="driver">{isRtl ? 'سائق' : 'Driver'}</option>
                    <option value="technician">{isRtl ? 'فني' : 'Technician'}</option>
                    <option value="other">{isRtl ? 'مشرف آخر' : 'Other'}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10.5px] font-black text-slate-400">
                    {isRtl ? 'الأولوية' : 'Priority'}
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                  >
                    <option value="high">{isRtl ? 'عالية' : 'High'}</option>
                    <option value="medium">{isRtl ? 'متوسطة' : 'Medium'}</option>
                    <option value="low">{isRtl ? 'عادية' : 'Low'}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {formAssigneeType === 'driver' ? (
                  <div className="space-y-1">
                    <label className="text-[10.5px] font-black text-slate-400">
                      {isRtl ? 'تعيين السائق' : 'Driver'}
                    </label>
                    <select
                      value={formAssigneeId}
                      onChange={(e) => setFormAssigneeId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                    >
                      <option value="">{isRtl ? 'اختر السائق...' : 'Select driver...'}</option>
                      {availableDrivers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="text-[10.5px] font-black text-slate-400">
                      {isRtl ? 'تاريخ البداية' : 'Start Date'}
                    </label>
                    <input
                      type="date"
                      value={formDueDate}
                      onChange={(e) => setFormDueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10.5px] font-black text-slate-400">
                    {isRtl ? 'الآلية / المعدة' : 'Vehicle / Equipment'}
                  </label>
                  <select
                    value={formVehicleId}
                    onChange={(e) => setFormVehicleId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                  >
                    <option value="">{isRtl ? 'بدون تخصيص' : 'None'}</option>
                    {availableVehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} {v.plateNumber ? `(${v.plateNumber})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formAssigneeType === 'driver' && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10.5px] font-black text-slate-400">
                      {formTaskType === 'recurring'
                        ? isRtl
                          ? 'تاريخ بدء التكرار'
                          : 'Start Date'
                        : isRtl
                          ? 'تاريخ التنفيذ'
                          : 'Due Date'}
                    </label>
                    <input
                      type="date"
                      value={formDueDate}
                      onChange={(e) => setFormDueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10.5px] font-black text-slate-400">
                      {isRtl ? 'الحي / الموقع' : 'Area / Street'}
                    </label>
                    <input
                      type="text"
                      value={formLocationLabel}
                      onChange={(e) => setFormLocationLabel(e.target.value)}
                      placeholder={isRtl ? 'مثال: حي العليا' : 'e.g. North Zone'}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
                >
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 hover:brightness-110 text-white text-xs font-black cursor-pointer"
                >
                  {isRtl ? 'حفظ المهمة' : 'Save Task'}
                </button>
                <button
                  type="button"
                  onClick={(e) => handleSubmitTaskModal(e as any, true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-950 via-purple-900 to-violet-950 hover:brightness-110 text-white text-xs font-black cursor-pointer shadow-sm"
                >
                  <Route size={13} />
                  <span>{isRtl ? 'حفظ ورسم المسار الآن' : 'Save & Draw Route'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
