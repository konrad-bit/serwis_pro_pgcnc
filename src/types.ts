export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type TicketStatus = 'NEW' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export type ServiceType = 'WARRANTY' | 'POST_WARRANTY' | 'PERIODIC_INSPECTION' | 'SERVICE_COMMISSION' | 'RMA_CLAIM';

export type WarrantyStatus = 'VALID' | 'EXPIRED' | 'CLAIM_PENDING' | 'CLAIM_ACCEPTED' | 'CLAIM_REJECTED';

export interface TicketHistoryItem {
  id: string;
  timestamp: string;
  status: TicketStatus;
  note: string;
  actor: string;
}

export interface TechnicalDrawing {
  id: string;
  fileName: string;
  fileDataUrl: string; // Base64 PDF data URL or blob URL
  fileSize?: string;
  uploadedAt: string;
  uploadedBy?: string;
  notes?: string;
}

export type PartFulfillmentStatus = 
  | 'PENDING'
  | 'IN_PRODUCTION'
  | 'QUALITY_CHECK'
  | 'READY'
  | 'IN_TRANSIT'
  | 'DELIVERED_ON_SITE'
  | 'ORDERED'
  | 'CANCELLED';

export type PartPurpose = 'PODMIANA' | 'MODERNIZACJA' | 'NOWY_MONTAŻ';

export interface RequiredPartItem {
  id: string;
  name: string;
  sku?: string;
  quantity: number;
  unit?: string;
  notes?: string;
  status?: PartFulfillmentStatus;
  partPurpose?: PartPurpose;
  productionOrderNo?: string; // Nr zlecenia produkcyjnego ZP-2026/...
  drawingNumber?: string; // Nr rysunku technicznego / dokumentacji PGCNC
  machineModel?: string; // Model maszyny klienta
  machineSerialNo?: string; // Numer seryjny maszyny
  qcPassed?: boolean; // Kontrola Jakości (KJ) zaliczona
  qcInspector?: string; // Osoba dokonująca kontroli KJ
  qcNotes?: string; // Uwagi z kontroli jakości
  statusDescription?: string;
  estimatedCompletionDate?: string;
  updatedAt?: string;
  assignedCoordinator?: string;
  
  // RMA & Reservation Fields (Point 5)
  reservationStatus?: 'NOT_RESERVED' | 'RESERVED_IN_STOCK' | 'ORDERED_SUPPLIER' | 'PICKED_UP';
  rmaStatus?: 'NONE' | 'FAULTY_TO_RETURN' | 'RMA_CREATED' | 'RMA_COMPLETED';
  rmaNumber?: string;
  faultyPartSerialNo?: string;
}

export interface InspectionChecklistItem {
  id: string;
  title: string;
  category: 'GEOMETRY' | 'LUBRICATION' | 'SPINDLE' | 'ELECTRICAL' | 'FILTERS' | 'SAFETY' | 'TEST_CUT';
  passed: boolean;
  valueRecorded?: string; // np. "0.02 mm"
  notes?: string;
}

export interface MachineSeriesPricing {
  id: string;
  seriesCode: string; // e.g. 'SERIES-ATC', 'SERIES-STD', 'SERIES-NEST', 'SERIES-LASER', 'SERIES-COBRA'
  seriesName: string; // e.g. 'Centrum Obróbcze ATC / Pro'
  defaultInspectionPriceNetto: number; // PLN Netto opłaty za coroczny przegląd
  description?: string;
}

export interface WarrantyClaimInfo {
  claimNumber: string; // np. REK/2026/08/001
  warrantyStartDate?: string;
  warrantyPeriodMonths?: number; // 24 (2 lata) lub 36 (3 lata)
  warrantyEndDate?: string;
  warrantyStatus: WarrantyStatus;
  claimReason: string;
  qaDecision?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CONDITIONAL';
  qaInspector?: string;
  qaNotes?: string;
  decisionDate?: string;
  faultyPartName?: string;
  faultyPartSerialNo?: string;

  // Coroczny płatny przegląd jako warunek gwarancji
  annualInspectionRequired?: boolean;
  annualInspectionStatus?: 'COMPLETED_ON_TIME' | 'DUE_SOON' | 'OVERDUE_VOID_RISK';
  annualInspectionDate?: string;
  annualInspectionPriceNetto?: number;
  machineSeries?: string;
}

export interface Ticket {
  id: string;
  companyName: string;
  nip: string;
  address: string;
  contactPhone: string;
  contactEmail?: string;
  description: string;
  priority: Priority;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  assignedTechnicianId: string | null;
  assignedTechnicianIds?: string[];
  attachments: string[]; // Base64 data URLs
  history: TicketHistoryItem[];
  solution: string | null;
  signature: string | null; // Base64 signature path or data URL
  workTimeMinutes: number;
  materialsCost: number;
  billingStatus: 'PENDING' | 'BILLED';
  rating: number | null;
  clientFeedback: string | null;
  serviceType?: ServiceType;
  paymentStatus?: 'PAID' | 'UNPAID' | 'N/A';
  machineProductionYear?: number;
  machineModel?: string; // Model maszyny CNC
  machineSerialNumber?: string;
  lat?: number;
  lng?: number;
  coordinatorNotes?: string;
  techNotes?: string;
  hasAssignmentRequest?: boolean;
  assignmentRequestMessage?: string;
  assignmentRequestTechId?: string | null;
  assignmentRequestTechName?: string;
  isRemoteHelp?: boolean;
  remoteHelpType?: 'PHONE' | 'REMOTE_CONNECTION' | 'NONE';
  remoteHelpDetails?: string;

  // Custom SLA override by coordinator
  customSlaHours?: number; // e.g. 12, 24, 72 hours
  customSlaDeadline?: string; // ISO timestamp or YYYY-MM-DDTHH:mm
  
  // Required parts to replace / perform at client site
  requiredPartsDescription?: string;
  requiredPartsList?: RequiredPartItem[];

  // Technical drawings (Rysunki techniczne PDF) for technician & coordinator
  technicalDrawings?: TechnicalDrawing[];

  // Point 1: Dedicated Warranty & Claims (RMA) Info
  warrantyClaim?: WarrantyClaimInfo;

  // Point 2: Periodic Inspection Checklist
  inspectionChecklist?: InspectionChecklistItem[];

  // Service Protocol Fields (Protokół Serwisowy)
  usedParts?: UsedPart[];
  travelDistance?: number; // in km
  customServiceCost?: number; // for SERVICE_COMMISSION
  protocolDate?: string;
  protocolLocation?: string;
  isOptimistic?: boolean;
}

export interface SparePart {
  id: string;
  name: string;
  sku: string;
  priceNetto: number; // PLN netto (cena sprzedaży)
  purchasePriceNetto?: number; // PLN netto (cena zakupu - widoczna tylko dla admina)
  unit: string; // e.g. 'szt.', 'm', 'kg', 'kpl.'
  stock: number;
  reservedStock?: number;
  locationInWarehouse?: string; // np. "Regał A2, Półka 4"
  supplierName?: string;
}

export interface UsedPart {
  partId: string;
  name: string;
  sku: string;
  priceNetto: number;
  purchasePriceNetto?: number;
  quantity: number;
  unit: string;
  reservationStatus?: 'RESERVED_IN_STOCK' | 'ORDERED_SUPPLIER' | 'PICKED_UP';
  rmaStatus?: 'NONE' | 'FAULTY_TO_RETURN' | 'RMA_CREATED';
  faultyPartSerialNo?: string;
}

export interface MaintenanceSchedule {
  id: string;
  companyName: string;
  nip?: string;
  address: string;
  contactPhone: string;
  contactEmail?: string;
  machineModel: string;
  machineSerialNumber: string;
  contractNumber?: string; // np. UM/PGCNC/2026/04
  intervalMonths: number; // np. 12 miesięcy (coroczny przegląd)
  lastInspectionDate?: string;
  nextInspectionDate: string;
  status: 'PLANNED' | 'DUE' | 'OVERDUE' | 'COMPLETED' | 'INACTIVE';
  autoCreateTicket: boolean;
  assignedTechnicianId?: string;
  notes?: string;

  // Stawki i warunek gwarancji dla serii maszyny
  machineSeries?: string; // np. 'SERIES-ATC', 'SERIES-STD', itp.
  inspectionPriceNetto?: number; // Opłata za coroczny przegląd w PLN Netto
  warrantyPeriodMonths?: number; // 24 (2 lata) lub 36 (3 lata)
  warrantyConditionMet?: boolean; // Czy warunek corocznego przeglądu jest zachowany
}

export interface RmaClaim {
  id: string;
  rmaNumber: string; // np. RMA/PG/2026/089
  ticketId?: string;
  companyName: string;
  partName: string;
  partSku: string;
  faultySerialNo?: string;
  supplierName: string; // np. Yaskawa, HSD Spindles, Syntec, Hiwin, Delta
  issueDescription: string;
  status: 'CREATED' | 'SENT_TO_SUPPLIER' | 'ACCEPTED_REPLACED' | 'REJECTED' | 'CLOSED';
  createdAt: string;
  updatedAt: string;
  shippedDate?: string;
  resolutionNotes?: string;
}

export interface Technician {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: 'AVAILABLE' | 'ON_SITE' | 'OFFLINE';
  hourlyRate: number; // PLN per hour
  currentLocation: {
    lat: number;
    lng: number;
    address: string;
    lastGpsUpdate?: string;
  };
  activeTicketId: string | null;
}

export interface NotificationLog {
  id: string;
  ticketId: string;
  recipient: string;
  type: 'EMAIL' | 'SMS' | 'PUSH';
  title: string;
  content: string;
  sentAt: string;
  status: 'SENT' | 'DELIVERED';
}

export type UserRole = 'COORDINATOR' | 'TECHNICIAN' | 'ADMINISTRATOR' | 'CLIENT';

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  capabilities: string[]; // e.g. ['EDIT_TICKET', 'ASSIGN_TECH', 'VIEW_FINANCES', 'EXPORT_REPORTS', 'GPS_RADAR']
  password?: string;
  technicianId?: string;
  resetCode?: string;
  resetCodeExpires?: string;
}

export interface AppConfig {
  allowAutomaticAssignment: boolean;
  enableSmsNotifications: boolean;
  enableEmailNotifications: boolean;
  require2FAForAdmin: boolean;
  defaultHourlyRate: number;
  maintenanceMode: boolean;

  // IMAP / SMTP E-mail Server Configuration
  imapHost?: string;
  imapPort?: string;
  smtpHost?: string;
  smtpPort?: string;
  emailEncryption?: 'SSL_TLS' | 'STARTTLS' | 'NONE';
  emailUser?: string;
  emailPassword?: string;
  emailSenderName?: string;
  emailSenderAddress?: string;

  // Automatic Email Triggers Toggle
  notifyOnTicketCreated?: boolean;
  notifyOnTechAssigned?: boolean;
  notifyOnStatusChanged?: boolean;
  notifyOnProtocolGenerated?: boolean;

  oneDriveClientId?: string;
  oneDriveFolder?: string;
  oneDriveBackupFrequency?: 'MANUAL' | 'DAILY' | 'WEEKLY';
  oneDriveConnected?: boolean;
  dbType?: 'SQLITE' | 'POSTGRESQL' | 'MYSQL' | 'LOCAL_JSON';
  dbHost?: string;
  dbPort?: string;
  dbName?: string;
  dbUser?: string;
  dbPassword?: string;
  appName?: string;
  appDescription?: string;
  primaryColor?: string;
  themeStyle?: 'modern' | 'classic' | 'neo-brutalism' | 'slate-dark';
  appLogoUrl?: string;
  headerTicketsText?: string;
  headerTechniciansText?: string;
  headerClientText?: string;
  headerAdminText?: string;
  smsApiKey?: string;
  emailApiKey?: string;
  // WAPRO ERP API Configuration
  waproServerAddress?: string;
  waproDatabaseName?: string;
  waproApiKey?: string;
  waproApiUser?: string;
  waproApiPassword?: string;
  waproDefaultWarehouseId?: string;
  waproCompanyNip?: string;
  waproVatRateDefault?: number;
  waproAutoSyncInvoices?: boolean;
  waproAutoCreateDraftInvoice?: boolean;
  waproSyncFrequency?: 'REALTIME' | 'EVERY_15M' | 'HOURLY' | 'MANUAL';
  waproIsConnected?: boolean;
  waproLastSyncTimestamp?: string | null;

  // Cennik przeglądów dla serii maszyn CNC
  machineSeriesPricingList?: MachineSeriesPricing[];
}

export interface UserSession {
  role: UserRole;
  technicianId?: string; // set if role is TECHNICIAN
  name: string;
  email: string;
  isAuthenticated: boolean;
  needs2FA: boolean;
  twoFactorCode?: string;
}

export interface WaproInvoice {
  id: string;
  invoiceNumber: string; // e.g. 'FV/2026/07/0089'
  ticketId?: string; // linked ticket ID
  companyName: string;
  nip: string;
  issueDate: string;
  dueDate: string;
  amountNetto: number;
  amountBrutto: number;
  vatAmount: number;
  status: 'PAID' | 'UNPAID' | 'OVERDUE' | 'PROCESSING' | 'CANCELLED';
  waproDocId: string; // e.g. 'WAPRO-MAG-10492'
  paymentMethod: 'TRANSFER_14D' | 'TRANSFER_7D' | 'CASH' | 'SPLIT_PAYMENT';
  paidDate?: string;
  downloadUrl?: string;
}

export interface WaproConfig {
  serverAddress: string;
  databaseName: string;
  apiKey: string;
  isConnected: boolean;
  lastSyncTimestamp: string | null;
  autoSyncInvoices: boolean;
  defaultWarehouseId: string;
}

export interface PreliminaryQuote {
  id: string;
  ticketId?: string;
  companyName: string;
  nip?: string;
  travelDistanceKm: number;
  travelRatePerKm: number;
  travelTotalNetto: number;
  technicianCount: number;
  workHours: number;
  hourlyRatePerTech: number;
  laborTotalNetto: number;
  selectedParts: UsedPart[];
  partsTotalNetto: number;
  additionalLaborFee: number;
  customDescription?: string;
  totalNetto: number;
  vatRatePercent: number;
  vatAmount: number;
  totalBrutto: number;
  consolidatedItemTitle: string; // "Usługa serwisowa z dojazdem"
  createdAt: string;
  createdBy: string;
}

export interface LocalDB {
  tickets: Ticket[];
  technicians: Technician[];
  notifications: NotificationLog[];
  backupStatus: {
    lastAutoBackup: string;
    lastOneDriveSync: string;
    oneDriveConnected: boolean;
    backupFiles: string[];
  };
  users: AppUser[];
  config: AppConfig;
  spareParts: SparePart[];
  maintenanceSchedules?: MaintenanceSchedule[];
  rmaClaims?: RmaClaim[];
}

export function getTicketTechnicianIds(ticket: { assignedTechnicianId?: string | null; assignedTechnicianIds?: string[] }): string[] {
  if (ticket.assignedTechnicianIds && Array.isArray(ticket.assignedTechnicianIds) && ticket.assignedTechnicianIds.length > 0) {
    return ticket.assignedTechnicianIds;
  }
  if (ticket.assignedTechnicianId) {
    return [ticket.assignedTechnicianId];
  }
  return [];
}

export function isTicketAssignedTo(ticket: { assignedTechnicianId?: string | null; assignedTechnicianIds?: string[] }, techId: string): boolean {
  if (ticket.assignedTechnicianIds && Array.isArray(ticket.assignedTechnicianIds) && ticket.assignedTechnicianIds.length > 0) {
    return ticket.assignedTechnicianIds.includes(techId);
  }
  return ticket.assignedTechnicianId === techId;
}

