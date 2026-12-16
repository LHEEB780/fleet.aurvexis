export type VehicleStatus = 'active' | 'maintenance' | 'stopped';

export interface Vehicle {
  id: string;
  name: string;
  type: string;
  classification?: string; // e.g. 'truck' | 'heavy_equipment' | 'service_car' | 'light_vehicle' | 'public_transport'
  plateNumber: string;
  department: string;
  subDepartment: string;
  status: VehicleStatus;
  lastMaintenance: string;
  image?: string;
  iconName?: string;
  chassisNumber?: string;
  modelYear?: string;
  fuelType?: 'diesel' | 'gasoline' | 'electric' | 'hybrid';
  loadingCapacity?: string;
  engineNumber?: string;
  insuranceExpiry?: string;
  // Tire details
  tireCount?: number;
  tireSize?: string;
  tirePressure?: string;
  tireStatus?: string;
  tireBrand?: string;
  assignedDriverId?: string;
  lat?: number;
  lng?: number;
}

export interface Driver {
  id: string;
  name: string;
  identityNumber: string; // National ID or Iqama
  licenseNumber: string;
  licenseType: string; // 'خفيف' | 'ثقيل' | 'عمومي' | 'إنشائي'
  licenseExpiry: string;
  phone: string;
  department: string;
  status: 'active' | 'suspended' | 'vacation';
  avatar: string;
  assignedVehicleId?: string;
  joinDate?: string;
  driverRole?: 'driver' | 'dispatcher' | 'both'; // 'driver' | 'dispatcher' | 'both'
  movementAuthNumber?: string; // رقم قرار التفويض بالحركة
  movementAuthExpiry?: string; // تاريخ انتهاء قرار التفويض بالحركة
}

export interface MaintenanceOrder {
  id: string;
  vehicleId: string;
  orderNumber: string;
  date: string;
  description: string;
  category: 'mechanical' | 'electrical' | 'cooling' | 'hydraulic' | 'bodywork' | 'tires' | 'brakes';
  status: 'pending' | 'in-progress' | 'completed';
  technicianId?: string;
  priority: 'low' | 'medium' | 'high';
  cost?: number;
  partsUsed?: string[];
  isArchived?: boolean;
  workshopId?: string;
  progress?: number;
  milestones?: { title: string; checked: boolean }[];
  lastUpdate?: string;
  techNotes?: string;
  photoUrl?: string;
  estimatedDuration?: string;
  signature?: string;
  obdCode?: string;
  symptom?: string;
  externalInvoiceNo?: string;
  externalInvoiceStatus?: 'pending_invoice' | 'received_unpaid' | 'paid';
  externalInvoiceImage?: string;
  externalInvoiceImages?: string[];
  photoBeforeUrl?: string;
  photoAfterUrl?: string;
  actualWorkTime?: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  partNumber: string;
  quantity: number;
  minQuantity: number;
  category: string;
  price?: number;
  shelfLocation?: string;
  compatibleVehicles?: string[];
  supplier?: string;
  image?: string;
  brand?: string;
  sku?: string;
  condition?: 'new' | 'used' | 'refurbished';
  boxQuantity?: number;
  weight?: string;
  lastOrderedDate?: string;
  managerNotes?: string;
}

export interface Vendor {
  id: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  reliability: number; // 1 - 5 stars
  categories: string[];
  status: 'active' | 'suspended';
  type?: 'supplier' | 'external_workshop' | 'both';
}

export interface SupplyOrder {
  id: string;
  vendorId: string;
  vendorName: string;
  partId: string;
  partName: string;
  partNumber: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  orderDate: string;
  expectedDeliveryDate: string;
  actualDeliveryDate?: string;
  status: 'pending' | 'delivered' | 'cancelled' | 'delayed';
  deliveryNote?: string;
}

export interface Technician {
  id: string;
  name: string;
  role: string;
  specialization: 'mechanical' | 'electrical' | 'cooling' | 'hydraulic' | 'bodywork';
  activeTasks: number;
  status: 'available' | 'busy' | 'away';
  avatar: string;
  joinDate: string;
  phone: string;
  workLogs?: { date: string; hours: number }[];
  skills?: string[];
}

export interface ToolCustodyItem {
  id: string;
  technicianId: string;
  name: string;
  serialNumber?: string;
  category?: string;
  quantity?: number;
  condition?: string;
  image?: string;
  handoverDate?: string;
  handedOverBy?: string;
  notes?: string;
  checked: boolean;
}

export type UserRole = 'admin' | 'super_admin' | 'technician' | 'viewer' | 'driver';

export interface User {
  id: string;
  name: string;
  title: string;
  role: UserRole;
  avatar: string;
  uid?: string;
  email?: string;
  companyId?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  companyDetails?: any;
}

export interface FirestoreUserDoc {
  uid: string;
  email: string;
  name: string;
  title?: string;
  role: UserRole;
  companyId: string;
  status: string;
  avatar?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Company {
  id: string;
  companyAr: string;
  companyEn: string;
  cr: string;
  email: string;
  phone: string;
  city?: string;
  fleetSize?: string;
  plan?: string;
  cycle?: string;
  adminName?: string;
  adminUid?: string;
  subscriptionId?: string;
  registeredAt?: string;
  subscriptionStatus?: string;
  activeStarts?: string;
  isCommercialSaaS?: boolean;
}

export type SafetyCheckStatus = 'pass' | 'warning' | 'fail' | 'na';

export interface SafetyCheckItem {
  id: string;
  nameAr: string;
  nameEn: string;
  status: SafetyCheckStatus;
  notes?: string;
  category: 'brakes' | 'fluids' | 'engine' | 'tires' | 'lights' | 'body' | 'safety' | 'electronics' | 'cabin' | 'other';
}

export interface SafetyInspection {
  id: string;
  orderId: string;
  orderNumber: string;
  vehicleId: string;
  vehicleName: string;
  checkedBy: string;
  timestamp: string;
  type: 'before' | 'after'; // before or after maintenance
  items: SafetyCheckItem[];
  overallStatus: 'safe' | 'warning' | 'unsafe';
  notes?: string;
  signature?: string;
}

export interface DriverWaypoint {
  id: string;
  name: string;
  nameEn: string;
  type: 'origin' | 'checkpoint' | 'rest' | 'station' | 'workshop' | 'destination';
  status: 'pending' | 'reached' | 'skipped';
  time?: string;
  lat: number;
  lng: number;
  notes?: string;
}

export interface DriverTrip {
  id: string;
  tripCode: string;
  projectId: string;
  projectName: string;
  projectNameEn: string;
  origin: string;
  originEn: string;
  destination: string;
  destinationEn: string;
  cargoType: string;
  cargoTypeEn?: string;
  cargoWeightTons: number;
  vehiclePlate: string;
  vehicleModel: string;
  status: 'scheduled' | 'in_progress' | 'paused' | 'at_destination' | 'delivered' | 'completed' | 'cancelled';
  departureTime: string;
  estimatedArrival: string;
  completedTime?: string;
  startOdometer: number;
  endOdometer?: number;
  totalDistanceKm: number;
  fuelConsumedLiters?: number;
  driverNotes?: string;
  clientSignature?: string;
  recipientName?: string;
  waypoints: DriverWaypoint[];
  urgency?: 'normal' | 'express' | 'hazardous';
  assignedDriverId?: string;
  assignedDriverName?: string;
  dispatchedBy?: string;
  dispatchDate?: string;
}

export interface DriverAssignedProject {
  id: string;
  code: string;
  name: string;
  nameEn: string;
  client: string;
  clientEn: string;
  location: string;
  locationEn: string;
  priority: 'high' | 'medium' | 'normal';
  status: 'active' | 'upcoming' | 'completed';
  description: string;
  descriptionEn: string;
  startDate: string;
  endDate: string;
  allocatedVehicle: string;
  projectManagerName: string;
  projectManagerPhone: string;
  tasks: {
    id: string;
    title: string;
    titleEn: string;
    completed: boolean;
    dueDate: string;
  }[];
}

export interface DriverFuelLog {
  id: string;
  date: string;
  vehiclePlate: string;
  liters: number;
  cost: number;
  odometer: number;
  stationName: string;
  receiptPhoto?: string;
  notes?: string;
}

export function hasGranularPermission(permissionId: string, userRole: string): boolean {
  try {
    // If Read-only mode is active, prevent all administrative and modifying actions
    if (localStorage.getItem('saas_read_only_mode') === 'true') {
      return false;
    }

    const saved = localStorage.getItem('saas_granular_permissions');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const perm = parsed.find((p: any) => p.id === permissionId);
        if (perm && perm.roles) {
          return !!perm.roles[userRole];
        }
      }
    }
  } catch (e) {
    console.error(e);
  }
  
  // Default fallbacks
  const defaults: Record<string, Record<string, boolean>> = {
    'delete-maintenance-record': { admin: true, fleet_manager: false, technician: false, viewer: false },
    'edit-vehicle-data': { admin: true, fleet_manager: true, technician: false, viewer: false },
    'issue-financial-report': { admin: true, fleet_manager: true, technician: false, viewer: false },
    'bypass-safety-checklist': { admin: true, fleet_manager: false, technician: false, viewer: false },
    'approve-parts-issuance': { admin: true, fleet_manager: true, technician: false, viewer: false },
    'edit-completed-orders': { admin: true, fleet_manager: false, technician: false, viewer: false },
    'force-reset-password': { admin: true, fleet_manager: false, technician: false, viewer: false },
    'legal.view': { admin: true, super_admin: true, fleet_manager: true, technician: false, viewer: true },
    'legal.create': { admin: true, super_admin: true, fleet_manager: false, technician: false, viewer: false },
    'legal.edit': { admin: true, super_admin: true, fleet_manager: false, technician: false, viewer: false },
    'legal.publish': { admin: true, super_admin: true, fleet_manager: false, technician: false, viewer: false },
    'legal.unpublish': { admin: true, super_admin: true, fleet_manager: false, technician: false, viewer: false },
    'legal.archive': { admin: true, super_admin: true, fleet_manager: false, technician: false, viewer: false },
    'legal.restore': { admin: true, super_admin: true, fleet_manager: false, technician: false, viewer: false },
    'legal.manage_settings': { admin: true, super_admin: true, fleet_manager: false, technician: false, viewer: false },
    'legal.manage_cookies': { admin: true, super_admin: true, fleet_manager: false, technician: false, viewer: false },
    'legal.view_history': { admin: true, super_admin: true, fleet_manager: true, technician: false, viewer: true }
  };
  
  const permDefault = defaults[permissionId];
  if (permDefault) {
    return !!permDefault[userRole];
  }
  return false;
}


