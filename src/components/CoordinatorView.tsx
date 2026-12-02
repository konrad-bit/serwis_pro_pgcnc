import React, { useState } from 'react';
import { 
  Briefcase, 
  UserPlus, 
  PhoneCall, 
  RefreshCw, 
  Send, 
  ListTodo, 
  BellRing, 
  CloudLightning, 
  HardDriveDownload,
  Download,
  AlertTriangle,
  AlertCircle,
  Building,
  CheckCircle,
  Truck,
  Users,
  MapPin,
  Map,
  Table,
  List,
  ArrowUpDown,
  Edit2,
  X,
  Image,
  Calendar,
  Paperclip,
  Search,
  Archive,
  Inbox,
  Package,
  Plus,
  Trash2,
  Settings,
  Wrench,
  FileText,
  Lock,
  Clock,
  Calculator,
  Database,
  CreditCard,
  Sliders,
  BarChart2,
  Maximize2,
  Activity,
  TrendingUp,
  PieChart,
  FileSpreadsheet
} from 'lucide-react';
import { Ticket, Technician, NotificationLog, Priority, TicketStatus, SparePart, UsedPart, AppConfig, WaproInvoice, WaproConfig, PreliminaryQuote, RequiredPartItem, TechnicalDrawing, MaintenanceSchedule, RmaClaim, WarrantyClaimInfo, InspectionChecklistItem, getTicketTechnicianIds } from '../types';
import MapPlanner from './MapPlanner';
import ServiceProtocolModal from './ServiceProtocolModal';
import TicketStatsWidget from './TicketStatsWidget';
import AnalyticsDashboard from './AnalyticsDashboard';
import WaproInvoicePanel from './WaproInvoicePanel';
import QuoteCalculatorPanel from './QuoteCalculatorPanel';
import ExcelPartsImportModal from './ExcelPartsImportModal';
import RequiredPartsEditor from './RequiredPartsEditor';
import RequiredPartsDashboard from './RequiredPartsDashboard';
import TechnicalDrawingsManager from './TechnicalDrawingsManager';
import TechnicalDrawingModal from './TechnicalDrawingModal';
import TechnicianMultiSelect from './TechnicianMultiSelect';
import WarrantyClaimModal from './WarrantyClaimModal';
import MaintenanceSchedulesPanel from './MaintenanceSchedulesPanel';
import InspectionChecklistEditor from './InspectionChecklistEditor';
import RmaModulePanel from './RmaModulePanel';
import { ShieldCheck, RotateCcw } from 'lucide-react';
import { INITIAL_WAPRO_INVOICES, INITIAL_WAPRO_CONFIG } from '../data/mockWapro';

export interface SLAInfo {
  status: 'EXCEEDED' | 'WARNING' | 'OK' | 'MET';
  limitHours: number;
  elapsedHours: number;
  remainingHours: number;
  badgeLabel: string;
  isAlert: boolean;
  isCustomSla?: boolean;
  customDeadlineFormatted?: string;
}

export function getTicketSLA(ticket: Ticket): SLAInfo {
  const isResolvedOrClosed = ['RESOLVED', 'CLOSED'].includes(ticket.status);
  const slaHoursByPriority: Record<Priority, number> = {
    CRITICAL: 4,
    HIGH: 24,
    MEDIUM: 48,
    LOW: 72
  };

  const createdTime = new Date(ticket.createdAt).getTime();
  let limitHours = slaHoursByPriority[ticket.priority] || 48;
  let isCustomSla = false;
  let customDeadlineFormatted: string | undefined = undefined;

  if (ticket.customSlaDeadline) {
    const customDeadlineTime = new Date(ticket.customSlaDeadline).getTime();
    if (!isNaN(customDeadlineTime) && customDeadlineTime > createdTime) {
      limitHours = Math.max(0.1, (customDeadlineTime - createdTime) / (1000 * 3600));
      limitHours = Math.round(limitHours * 10) / 10;
      isCustomSla = true;
      customDeadlineFormatted = new Date(ticket.customSlaDeadline).toLocaleString('pl-PL', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }
  } else if (ticket.customSlaHours !== undefined && ticket.customSlaHours > 0) {
    limitHours = ticket.customSlaHours;
    isCustomSla = true;
  }

  if (isResolvedOrClosed) {
    const resolvedTime = new Date(ticket.updatedAt || ticket.createdAt).getTime();
    const actualHours = (resolvedTime - createdTime) / (1000 * 3600);
    const met = actualHours <= limitHours;
    return {
      status: 'MET',
      limitHours,
      elapsedHours: Math.round(actualHours * 10) / 10,
      remainingHours: 0,
      badgeLabel: met ? 'SLA Dotrzymane' : 'SLA Przekroczone',
      isAlert: false,
      isCustomSla,
      customDeadlineFormatted
    };
  }

  const now = Date.now();
  const elapsedHours = (now - createdTime) / (1000 * 3600);
  const remainingHours = limitHours - elapsedHours;

  if (remainingHours <= 0) {
    const overdueHours = Math.abs(Math.round(remainingHours * 10) / 10);
    return {
      status: 'EXCEEDED',
      limitHours,
      elapsedHours: Math.round(elapsedHours * 10) / 10,
      remainingHours: Math.round(remainingHours * 10) / 10,
      badgeLabel: `🚨 PRZEKROCZONY SLA (-${overdueHours}h)${isCustomSla ? ' [Dedykowane]' : ''}`,
      isAlert: true,
      isCustomSla,
      customDeadlineFormatted
    };
  } else if (remainingHours <= Math.max(2, limitHours * 0.25)) {
    const remHours = Math.round(remainingHours * 10) / 10;
    return {
      status: 'WARNING',
      limitHours,
      elapsedHours: Math.round(elapsedHours * 10) / 10,
      remainingHours: remHours,
      badgeLabel: `⚠️ ZAGROŻONY SLA (${remHours}h)${isCustomSla ? ' [Dedykowane]' : ''}`,
      isAlert: true,
      isCustomSla,
      customDeadlineFormatted
    };
  } else {
    const remHours = Math.round(remainingHours * 10) / 10;
    return {
      status: 'OK',
      limitHours,
      elapsedHours: Math.round(elapsedHours * 10) / 10,
      remainingHours: remHours,
      badgeLabel: `SLA OK (${remHours}h)${isCustomSla ? ' [Dedykowane]' : ''}`,
      isAlert: false,
      isCustomSla,
      customDeadlineFormatted
    };
  }
}

interface CoordinatorViewProps {
  tickets: Ticket[];
  technicians: Technician[];
  notifications: NotificationLog[];
  spareParts: SparePart[];
  maintenanceSchedules?: MaintenanceSchedule[];
  rmaClaims?: RmaClaim[];
  onRefreshSpareParts: () => void;
  onBulkImportSpareParts?: (parts: any[]) => Promise<any>;
  onAssignTicket: (ticketId: string, technicianIdOrIds: string | string[]) => Promise<any>;
  onRegisterPhoneTicket: (ticketData: any) => Promise<any>;
  onSyncOneDrive: () => Promise<any>;
  backupInfo: {
    lastAutoBackup: string;
    lastOneDriveSync: string;
    oneDriveConnected: boolean;
    backupFiles: string[];
  };
  onLogOut: () => void;
  sessionName: string;
  onUpdateTicket: (ticketId: string, statusData: any) => Promise<any>;
  config?: AppConfig;
  onAddSchedule?: (schedule: Omit<MaintenanceSchedule, 'id'>) => Promise<void>;
  onUpdateSchedule?: (schedule: MaintenanceSchedule) => Promise<void>;
  onCreateInspectionTicket?: (schedule: MaintenanceSchedule) => Promise<void>;
  onAddRmaClaim?: (rma: Omit<RmaClaim, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateRmaStatus?: (rmaId: string, status: RmaClaim['status'], notes?: string) => Promise<void>;
  onSaveWarrantyClaim?: (ticketId: string, claimData: WarrantyClaimInfo) => Promise<void>;
  onSaveInspectionChecklist?: (ticketId: string, checklist: InspectionChecklistItem[]) => Promise<void>;
}

export default function CoordinatorView({
  tickets,
  technicians,
  notifications,
  spareParts,
  maintenanceSchedules = [],
  rmaClaims = [],
  onRefreshSpareParts,
  onBulkImportSpareParts,
  onAssignTicket,
  onRegisterPhoneTicket,
  onSyncOneDrive,
  backupInfo,
  onLogOut,
  sessionName,
  onUpdateTicket,
  config,
  onAddSchedule,
  onUpdateSchedule,
  onCreateInspectionTicket,
  onAddRmaClaim,
  onUpdateRmaStatus,
  onSaveWarrantyClaim,
  onSaveInspectionChecklist
}: CoordinatorViewProps) {
  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<'DASHBOARD' | 'STATISTICS' | 'PHONE_INTAKE' | 'MAP_PLANNER' | 'BACKUPS_NOTIFICATIONS' | 'PARTS_DATABASE' | 'WAPRO_ERP' | 'QUOTE_CALCULATOR' | 'REQUIRED_PARTS_DASHBOARD' | 'MAINTENANCE_SCHEDULES' | 'RMA_MODULE'>('DASHBOARD');
  const [warrantyTicketModal, setWarrantyTicketModal] = useState<Ticket | null>(null);

  // WAPRO ERP & Invoices State
  const [waproInvoices, setWaproInvoices] = useState<WaproInvoice[]>(INITIAL_WAPRO_INVOICES);
  const [waproConfig, setWaproConfig] = useState<WaproConfig>(INITIAL_WAPRO_CONFIG);
  const [waproSelectedTicketFilterId, setWaproSelectedTicketFilterId] = useState<string>('');

  // WAPRO ERP handlers
  const handleSyncWapro = async () => {
    setWaproConfig(prev => ({ ...prev, lastSyncTimestamp: new Date().toISOString() }));
  };

  const handleLinkInvoiceToTicket = (invoiceId: string, ticketId: string) => {
    const targetTicket = tickets.find(t => t.id === ticketId);
    setWaproInvoices(prev => prev.map(inv => inv.id === invoiceId ? {
      ...inv,
      ticketId: ticketId || undefined,
      companyName: targetTicket?.companyName || inv.companyName,
      nip: targetTicket?.nip || inv.nip
    } : inv));
  };

  const handleUpdateInvoiceStatus = (invoiceId: string, newStatus: WaproInvoice['status']) => {
    setWaproInvoices(prev => prev.map(inv => inv.id === invoiceId ? {
      ...inv,
      status: newStatus,
      paidDate: newStatus === 'PAID' ? new Date().toISOString().split('T')[0] : undefined
    } : inv));
  };

  const handleCreateWaproDraftInvoice = (ticketId: string, amountNetto: number, notes?: string) => {
    const ticket = tickets.find(t => t.id === ticketId);
    const newInvNum = `FV/2026/07/00${Math.floor(Math.random() * 90 + 10)}`;
    const newInvoice: WaproInvoice = {
      id: `wapro-inv-${Date.now()}`,
      invoiceNumber: newInvNum,
      ticketId,
      companyName: ticket?.companyName || 'Klient',
      nip: ticket?.nip || '0000000000',
      issueDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      amountNetto,
      amountBrutto: Math.round(amountNetto * 1.23 * 100) / 100,
      vatAmount: Math.round(amountNetto * 0.23 * 100) / 100,
      status: 'PROCESSING',
      waproDocId: `WAPRO-DOC-${Math.floor(Math.random() * 90000 + 10000)}`,
      paymentMethod: 'TRANSFER_14D'
    };

    setWaproInvoices(prev => [newInvoice, ...prev]);

    // Update ticket coordinator notes with WAPRO invoice signature
    if (ticket) {
      onUpdateTicket(ticketId, {
        coordinatorNotes: `${ticket.coordinatorNotes || ''}\n[WAPRO ERP]: Utworzono wersję roboczą faktury ${newInvNum} (${newInvoice.amountBrutto} PLN brutto) w bazie ${waproConfig.databaseName}.`.trim(),
        actorName: sessionName || 'Koordynator'
      });
    }
  };

  const handleUpdateWaproConfig = (newConfig: Partial<WaproConfig>) => {
    setWaproConfig(prev => ({ ...prev, ...newConfig }));
  };

  const handleSendPaymentReminder = (invoice: WaproInvoice) => {
    alert(`Wysłano przypomnienie SMS/Email o płatności faktury ${invoice.invoiceNumber} do klienta ${invoice.companyName} (NIP: ${invoice.nip}).`);
  };

  const handleSaveQuoteToTicket = (ticketId: string, quote: PreliminaryQuote) => {
    const ticket = tickets.find(t => t.id === ticketId);
    if (!ticket) return;

    const formattedQuoteNote = `[WYCENA WSTĘPNA SERWISU]:
Pozycja zbiorcza: ${quote.consolidatedItemTitle}
• Dojazd (${quote.travelDistanceKm} km): ${quote.travelTotalNetto.toFixed(2)} PLN netto
• Praca (${quote.technicianCount} techników, ${quote.workHours}h): ${quote.laborTotalNetto.toFixed(2)} PLN netto
• Części (${quote.selectedParts.length} poz.): ${quote.partsTotalNetto.toFixed(2)} PLN netto
• Robocizna dodatkowa: ${quote.additionalLaborFee.toFixed(2)} PLN netto
-----------------------------------------
Suma Netto: ${quote.totalNetto.toFixed(2)} PLN
Suma Brutto (+23% VAT): ${quote.totalBrutto.toFixed(2)} PLN
Opis: ${quote.customDescription || 'Brak'}`;

    onUpdateTicket(ticketId, {
      coordinatorNotes: `${ticket.coordinatorNotes || ''}\n\n${formattedQuoteNote}`.trim(),
      customServiceCost: quote.totalNetto,
      travelDistance: quote.travelDistanceKm,
      actorName: sessionName || 'Koordynator'
    });
  };

  const handleSendQuoteToWapro = (quote: PreliminaryQuote) => {
    const newInvNum = `FV-PROF/2026/07/00${Math.floor(Math.random() * 90 + 10)}`;
    const newInvoice: WaproInvoice = {
      id: `wapro-prof-${Date.now()}`,
      invoiceNumber: newInvNum,
      ticketId: quote.ticketId,
      companyName: quote.companyName,
      nip: quote.nip || '5213894012',
      issueDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      amountNetto: quote.totalNetto,
      amountBrutto: quote.totalBrutto,
      vatAmount: quote.vatAmount,
      status: 'PROCESSING',
      waproDocId: `WAPRO-PROF-${Math.floor(Math.random() * 90000 + 10000)}`,
      paymentMethod: 'TRANSFER_14D'
    };

    setWaproInvoices(prev => [newInvoice, ...prev]);

    if (quote.ticketId) {
      handleSaveQuoteToTicket(quote.ticketId, quote);
    }
  };

  // Assign form state
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [selectedTechId, setSelectedTechId] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignSuccess, setAssignSuccess] = useState(false);

  // Phone Intake Form State
  const [companyName, setCompanyName] = useState('');
  const [nip, setNip] = useState('');
  const [address, setAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [machineProductionYear, setMachineProductionYear] = useState('2025');
  const [machineSerialNumber, setMachineSerialNumber] = useState('');
  const [serialNumberError, setSerialNumberError] = useState('');
  const [phoneRequiredPartsDescription, setPhoneRequiredPartsDescription] = useState('');
  const [phoneRequiredPartsList, setPhoneRequiredPartsList] = useState<RequiredPartItem[]>([]);
  const [phoneTechnicalDrawings, setPhoneTechnicalDrawings] = useState<TechnicalDrawing[]>([]);
  const [phoneSuccess, setPhoneSuccess] = useState<string | null>(null);
  const [phoneLoading, setPhoneLoading] = useState(false);

  // OneDrive sync state & 24h backup reminder prompt
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [isSyncPromptDismissed, setIsSyncPromptDismissed] = useState(false);

  const lastSyncDate = backupInfo?.lastOneDriveSync ? new Date(backupInfo.lastOneDriveSync) : null;
  const lastSyncTime = lastSyncDate && !isNaN(lastSyncDate.getTime()) ? lastSyncDate.getTime() : 0;
  const hoursSinceSync = lastSyncTime ? (Date.now() - lastSyncTime) / (1000 * 3600) : 999;
  const isOneDriveSyncOverdue = hoursSinceSync >= 24;

  // Registered Tickets list settings (view mode, sorting, tabs, SLA filter and search)
  const [viewMode, setViewMode] = useState<'LIST' | 'TABLE'>('LIST');
  const [sortBy, setSortBy] = useState<'CREATED_AT' | 'PRIORITY' | 'TYPE' | 'SLA_URGENCY'>('SLA_URGENCY');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [slaFilter, setSlaFilter] = useState<'ALL' | 'ALERT_ONLY' | 'EXCEEDED' | 'WARNING'>('ALL');
  const [dashboardSubTab, setDashboardSubTab] = useState<'ACTIVE' | 'ARCHIVE'>('ACTIVE');
  const [searchText, setSearchText] = useState('');
  const [viewingProtocolTicket, setViewingProtocolTicket] = useState<Ticket | null>(null);

  // SLA alert statistics
  const { exceededCount, warningCount, slaAlertTicketsCount } = React.useMemo(() => {
    let exceeded = 0;
    let warning = 0;
    tickets.forEach(t => {
      if (['RESOLVED', 'CLOSED'].includes(t.status)) return;
      const sla = getTicketSLA(t);
      if (sla.status === 'EXCEEDED') exceeded++;
      if (sla.status === 'WARNING') warning++;
    });
    return {
      exceededCount: exceeded,
      warningCount: warning,
      slaAlertTicketsCount: exceeded + warning
    };
  }, [tickets]);

  // Editing state for ticket
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null);

  // Spare parts database CRUD state variables
  const [partFormName, setPartFormName] = useState('');
  const [partFormSku, setPartFormSku] = useState('');
  const [partFormPriceNetto, setPartFormPriceNetto] = useState('');
  const [partFormPurchasePriceNetto, setPartFormPurchasePriceNetto] = useState('');
  const [partFormUnit, setPartFormUnit] = useState('szt.');
  const [partFormStock, setPartFormStock] = useState('0');
  const [editingPart, setEditingPart] = useState<SparePart | null>(null);
  const [partsSearch, setPartsSearch] = useState('');
  const [partsLoading, setPartsLoading] = useState(false);
  const [partsError, setPartsError] = useState('');
  const [isExcelImportModalOpen, setIsExcelImportModalOpen] = useState(false);
  
  // Edit ticket form fields
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editNip, setEditNip] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editContactPhone, setEditContactPhone] = useState('');
  const [editContactEmail, setEditContactEmail] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPriority, setEditPriority] = useState<Priority>('MEDIUM');
  const [editStatus, setEditStatus] = useState<TicketStatus>('NEW');
  const [editCoordinatorNotes, setEditCoordinatorNotes] = useState('');
  const [editTechNotes, setEditTechNotes] = useState('');
  const [editAttachments, setEditAttachments] = useState<string[]>([]);
  const [editIsRemoteHelp, setEditIsRemoteHelp] = useState(false);
  const [editRemoteHelpType, setEditRemoteHelpType] = useState<'PHONE' | 'REMOTE_CONNECTION' | 'NONE'>('NONE');
  const [editRemoteHelpDetails, setEditRemoteHelpDetails] = useState('');
  const [editRequiredPartsDescription, setEditRequiredPartsDescription] = useState('');
  const [editRequiredPartsList, setEditRequiredPartsList] = useState<RequiredPartItem[]>([]);
  const [editTechnicalDrawings, setEditTechnicalDrawings] = useState<TechnicalDrawing[]>([]);
  const [editCustomSlaType, setEditCustomSlaType] = useState<'PRIORITY' | 'HOURS' | 'DEADLINE'>('PRIORITY');
  const [editCustomSlaHours, setEditCustomSlaHours] = useState('');
  const [editCustomSlaDeadline, setEditCustomSlaDeadline] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editSuccess, setEditSuccess] = useState(false);
  const [viewingDrawingTicket, setViewingDrawingTicket] = useState<Ticket | null>(null);

  // Dedicated Quick SLA Adjustment Modal State
  const [slaEditingTicket, setSlaEditingTicket] = useState<Ticket | null>(null);
  const [slaEditType, setSlaEditType] = useState<'PRIORITY' | 'HOURS' | 'DEADLINE'>('PRIORITY');
  const [slaHoursVal, setSlaHoursVal] = useState<string>('24');
  const [slaDeadlineVal, setSlaDeadlineVal] = useState<string>('');
  const [slaReasonVal, setSlaReasonVal] = useState<string>('');
  const [isSavingSlaModal, setIsSavingSlaModal] = useState(false);

  // Priority order for sorting
  const priorityOrder: Record<Priority, number> = {
    'LOW': 1,
    'MEDIUM': 2,
    'HIGH': 3,
    'CRITICAL': 4
  };

  const getServiceTypeLabel = (st?: string) => {
    switch (st) {
      case 'WARRANTY': return 'Gwarancja';
      case 'POST_WARRANTY': return 'Pogwarancyjny';
      case 'PERIODIC_INSPECTION': return 'Przegląd okresowy';
      default: return 'Zwykłe';
    }
  };

  const filteredTickets = React.useMemo(() => {
    return tickets.filter(t => {
      const isArchived = ['RESOLVED', 'CLOSED'].includes(t.status);
      const matchesTab = dashboardSubTab === 'ACTIVE' ? !isArchived : isArchived;
      
      if (!matchesTab) return false;

      // SLA filter
      if (slaFilter !== 'ALL') {
        const sla = getTicketSLA(t);
        if (slaFilter === 'ALERT_ONLY' && !sla.isAlert) return false;
        if (slaFilter === 'EXCEEDED' && sla.status !== 'EXCEEDED') return false;
        if (slaFilter === 'WARNING' && sla.status !== 'WARNING') return false;
      }
      
      if (searchText.trim() !== '') {
        const query = searchText.toLowerCase();
        const matchesCompany = (t.companyName || '').toLowerCase().includes(query);
        const matchesNip = (t.nip || '').toLowerCase().includes(query);
        const matchesId = (t.id || '').toLowerCase().includes(query);
        const matchesDesc = (t.description || '').toLowerCase().includes(query);
        
        // Find technician details
        const tech = technicians.find(tc => tc.id === t.assignedTechnicianId);
        const matchesTech = tech ? tech.name.toLowerCase().includes(query) : false;
        
        return matchesCompany || matchesNip || matchesId || matchesDesc || matchesTech;
      }
      return true;
    });
  }, [tickets, dashboardSubTab, slaFilter, searchText, technicians]);

  const sortedTickets = React.useMemo(() => {
    return filteredTickets.slice().sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'CREATED_AT') {
        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortBy === 'PRIORITY') {
        const pA = priorityOrder[a.priority] || 0;
        const pB = priorityOrder[b.priority] || 0;
        comparison = pA - pB;
      } else if (sortBy === 'TYPE') {
        const tA = a.serviceType || '';
        const tB = b.serviceType || '';
        comparison = tA.localeCompare(tB);
      } else if (sortBy === 'SLA_URGENCY') {
        const slaA = getTicketSLA(a);
        const slaB = getTicketSLA(b);
        const statusRank: Record<string, number> = {
          'EXCEEDED': 1,
          'WARNING': 2,
          'OK': 3,
          'MET': 4
        };
        const rankA = statusRank[slaA.status] || 5;
        const rankB = statusRank[slaB.status] || 5;
        if (rankA !== rankB) {
          comparison = rankA - rankB;
        } else {
          comparison = slaA.remainingHours - slaB.remainingHours;
        }
      }

      return sortOrder === 'ASC' ? comparison : -comparison;
    });
  }, [filteredTickets, sortBy, sortOrder]);

  const handleStartEdit = (ticket: Ticket) => {
    setEditingTicket(ticket);
    setEditCompanyName(ticket.companyName || '');
    setEditNip(ticket.nip || '');
    setEditAddress(ticket.address || '');
    setEditContactPhone(ticket.contactPhone || '');
    setEditContactEmail(ticket.contactEmail || '');
    setEditDescription(ticket.description || '');
    setEditPriority(ticket.priority || 'MEDIUM');
    setEditStatus(ticket.status || 'NEW');
    setEditCoordinatorNotes(ticket.coordinatorNotes || '');
    setEditTechNotes(ticket.techNotes || '');
    setEditAttachments(ticket.attachments || []);
    setEditIsRemoteHelp(ticket.isRemoteHelp || false);
    setEditRemoteHelpType(ticket.remoteHelpType || 'NONE');
    setEditRemoteHelpDetails(ticket.remoteHelpDetails || '');
    setEditRequiredPartsDescription(ticket.requiredPartsDescription || '');
    setEditRequiredPartsList(ticket.requiredPartsList || []);
    setEditTechnicalDrawings(ticket.technicalDrawings || []);
    
    if (ticket.customSlaDeadline) {
      setEditCustomSlaType('DEADLINE');
      const d = new Date(ticket.customSlaDeadline);
      if (!isNaN(d.getTime())) {
        const pad = (n: number) => String(n).padStart(2, '0');
        setEditCustomSlaDeadline(`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
      } else {
        setEditCustomSlaDeadline('');
      }
      setEditCustomSlaHours('');
    } else if (ticket.customSlaHours !== undefined && ticket.customSlaHours > 0) {
      setEditCustomSlaType('HOURS');
      setEditCustomSlaHours(String(ticket.customSlaHours));
      setEditCustomSlaDeadline('');
    } else {
      setEditCustomSlaType('PRIORITY');
      setEditCustomSlaHours('');
      setEditCustomSlaDeadline('');
    }

    setEditSuccess(false);
  };

  const handleSaveEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTicket) return;
    setIsSavingEdit(true);

    let finalCustomHours: number | null = null;
    let finalCustomDeadline: string | null = null;

    if (editCustomSlaType === 'HOURS') {
      const h = Number(editCustomSlaHours);
      if (!isNaN(h) && h > 0) {
        finalCustomHours = h;
      }
    } else if (editCustomSlaType === 'DEADLINE') {
      if (editCustomSlaDeadline) {
        const d = new Date(editCustomSlaDeadline);
        if (!isNaN(d.getTime())) {
          finalCustomDeadline = d.toISOString();
        }
      }
    }

    try {
      await onUpdateTicket(editingTicket.id, {
        companyName: editCompanyName,
        nip: editNip,
        address: editAddress,
        contactPhone: editContactPhone,
        contactEmail: editContactEmail,
        description: editDescription,
        priority: editPriority,
        status: editStatus,
        coordinatorNotes: editCoordinatorNotes,
        techNotes: editTechNotes,
        attachments: editAttachments,
        isRemoteHelp: editIsRemoteHelp,
        remoteHelpType: editRemoteHelpType,
        remoteHelpDetails: editRemoteHelpDetails,
        requiredPartsDescription: editRequiredPartsDescription,
        requiredPartsList: editRequiredPartsList,
        technicalDrawings: editTechnicalDrawings,
        customSlaHours: finalCustomHours,
        customSlaDeadline: finalCustomDeadline,
        actorName: sessionName || 'Koordynator'
      });
      setEditSuccess(true);
      setTimeout(() => {
        setEditingTicket(null);
        setEditSuccess(false);
      }, 1000);
    } catch (err) {
      alert("Wystąpił błąd podczas zapisywania zmian.");
      console.error(err);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleOpenSlaModal = (t: Ticket) => {
    setSlaEditingTicket(t);
    setSlaReasonVal('');
    const slaHoursByPriority: Record<Priority, number> = { CRITICAL: 4, HIGH: 24, MEDIUM: 48, LOW: 72 };

    if (t.customSlaDeadline) {
      setSlaEditType('DEADLINE');
      const d = new Date(t.customSlaDeadline);
      if (!isNaN(d.getTime())) {
        const pad = (n: number) => String(n).padStart(2, '0');
        setSlaDeadlineVal(`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
      } else {
        setSlaDeadlineVal('');
      }
      setSlaHoursVal(String(slaHoursByPriority[t.priority] || 48));
    } else if (t.customSlaHours !== undefined && t.customSlaHours > 0) {
      setSlaEditType('HOURS');
      setSlaHoursVal(String(t.customSlaHours));
      setSlaDeadlineVal('');
    } else {
      setSlaEditType('PRIORITY');
      setSlaHoursVal(String(slaHoursByPriority[t.priority] || 48));
      setSlaDeadlineVal('');
    }
  };

  const handleSaveSlaModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slaEditingTicket) return;
    setIsSavingSlaModal(true);

    let newCustomHours: number | null = null;
    let newCustomDeadline: string | null = null;
    let slaNote = '';

    if (slaEditType === 'HOURS') {
      const parsed = Number(slaHoursVal);
      if (isNaN(parsed) || parsed <= 0) {
        alert("Proszę podać prawidłową dodatnią liczbę godzin SLA.");
        setIsSavingSlaModal(false);
        return;
      }
      newCustomHours = parsed;
      slaNote = `[ZMIANA SLA]: Ustalono indywidualny czas SLA: ${parsed} godzin.`;
    } else if (slaEditType === 'DEADLINE') {
      if (!slaDeadlineVal) {
        alert("Proszę wybrać konkretną datę i godzinę terminu SLA.");
        setIsSavingSlaModal(false);
        return;
      }
      const d = new Date(slaDeadlineVal);
      if (isNaN(d.getTime())) {
        alert("Nieprawidłowa data i godzina.");
        setIsSavingSlaModal(false);
        return;
      }
      newCustomDeadline = d.toISOString();
      const formatted = d.toLocaleString('pl-PL', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
      slaNote = `[ZMIANA SLA]: Ustalono dedykowany termin SLA: ${formatted}.`;
    } else {
      slaNote = `[ZMIANA SLA]: Przyvrócono domyślny czas SLA z priorytetu (${slaEditingTicket.priority}).`;
    }

    if (slaReasonVal.trim()) {
      slaNote += ` Powód: ${slaReasonVal.trim()}`;
    }

    try {
      const updatedNotes = slaEditingTicket.coordinatorNotes
        ? `${slaEditingTicket.coordinatorNotes}\n${slaNote}`.trim()
        : slaNote;

      await onUpdateTicket(slaEditingTicket.id, {
        customSlaHours: newCustomHours,
        customSlaDeadline: newCustomDeadline,
        coordinatorNotes: updatedNotes,
        actorName: sessionName || 'Koordynator'
      });

      setSlaEditingTicket(null);
    } catch (err) {
      console.error(err);
      alert("Błąd podczas zapisywania ustawień SLA.");
    } finally {
      setIsSavingSlaModal(false);
    }
  };

  // Handle start editing spare part or prep for adding
  const handleStartEditPart = (part: SparePart) => {
    setEditingPart(part);
    setPartFormName(part.name);
    setPartFormSku(part.sku);
    setPartFormPriceNetto(part.priceNetto.toString());
    setPartFormPurchasePriceNetto(part.purchasePriceNetto !== undefined ? part.purchasePriceNetto.toString() : part.priceNetto.toString());
    setPartFormUnit(part.unit || 'szt.');
    setPartFormStock(part.stock !== undefined ? part.stock.toString() : '0');
    setPartsError('');
  };

  const handleCancelEditPart = () => {
    setEditingPart(null);
    setPartFormName('');
    setPartFormSku('');
    setPartFormPriceNetto('');
    setPartFormPurchasePriceNetto('');
    setPartFormUnit('szt.');
    setPartFormStock('0');
    setPartsError('');
  };

  const handleSavePartSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partFormName || !partFormSku || !partFormPriceNetto) {
      setPartsError('Proszę wypełnić wszystkie pola (Nazwa, SKU, Cena netto)');
      return;
    }

    setPartsLoading(true);
    setPartsError('');
    try {
      const url = editingPart ? `/api/spare-parts/${editingPart.id}` : '/api/spare-parts';
      const method = editingPart ? 'PUT' : 'POST';
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: partFormName,
          sku: partFormSku,
          priceNetto: Number(partFormPriceNetto),
          purchasePriceNetto: Number(partFormPurchasePriceNetto || partFormPriceNetto),
          unit: partFormUnit,
          stock: Number(partFormStock)
        })
      });

      if (!response.ok) {
        throw new Error('Nie udało się zapisać części zamiennej');
      }

      onRefreshSpareParts();
      handleCancelEditPart();
    } catch (err: any) {
      setPartsError(err.message || 'Błąd zapisu części zamiennej');
    } finally {
      setPartsLoading(false);
    }
  };

  const handleDeletePart = async (partId: string) => {
    if (!window.confirm('Czy na pewno chcesz usunąć tę część z bazy?')) return;
    setPartsLoading(true);
    setPartsError('');
    try {
      const response = await fetch(`/api/spare-parts/${partId}`, {
        method: 'DELETE'
      });
      if (!response.ok) {
        throw new Error('Nie udało się usunąć części zamiennej');
      }
      onRefreshSpareParts();
    } catch (err: any) {
      setPartsError(err.message || 'Błąd usuwania części zamiennej');
    } finally {
      setPartsLoading(false);
    }
  };

  const handleAddEditAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    
    Array.from(files).forEach((file: any) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setEditAttachments(prev => [...prev, event.target!.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveEditAttachment = (indexToRemove: number) => {
    setEditAttachments(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  // Priority and Status Badge helpers
  const getPriorityBadge = (p: Priority) => {
    let classes = '';
    let text = '';
    switch (p) {
      case 'LOW':
        classes = 'bg-slate-100 text-slate-700 text-[10px] px-2 py-0.5 rounded font-bold';
        text = 'NISKI';
        break;
      case 'MEDIUM':
        classes = 'bg-blue-100 text-blue-800 text-[10px] px-2 py-0.5 rounded font-bold';
        text = 'ŚREDNI';
        break;
      case 'HIGH':
        classes = 'bg-orange-100 text-orange-800 text-[10px] px-2 py-0.5 rounded font-bold';
        text = 'WYSOKI';
        break;
      case 'CRITICAL':
        classes = 'bg-rose-500 text-white text-[10px] px-2 py-0.5 rounded font-bold animate-pulse';
        text = 'PILNY';
        break;
    }
    return <span className={classes}>{text}</span>;
  };

  const getStatusBadge = (s: TicketStatus) => {
    let classes = '';
    let text = '';
    switch (s) {
      case 'NEW':
        classes = 'bg-sky-100 text-sky-800 text-xs px-2.5 py-0.5 rounded-full border border-sky-200 font-semibold';
        text = 'NOWE';
        break;
      case 'ASSIGNED':
        classes = 'bg-purple-100 text-purple-800 text-xs px-2.5 py-0.5 rounded-full border border-purple-200 font-semibold';
        text = 'PRZYPISANE';
        break;
      case 'IN_PROGRESS':
        classes = 'bg-amber-100 text-amber-800 text-xs px-2.5 py-0.5 rounded-full border border-amber-200 font-semibold';
        text = 'W TOKU';
        break;
      case 'RESOLVED':
        classes = 'bg-emerald-100 text-emerald-800 text-xs px-2.5 py-0.5 rounded-full border border-emerald-200 font-semibold';
        text = 'ROZWIĄZANE';
        break;
      case 'CLOSED':
        classes = 'bg-slate-100 text-slate-800 text-xs px-2.5 py-0.5 rounded-full border border-slate-200 font-semibold';
        text = 'ZAMKNIĘTE';
        break;
    }
    return <span className={classes}>{text}</span>;
  };

  const getSLABadge = (ticket: Ticket) => {
    if (['RESOLVED', 'CLOSED'].includes(ticket.status)) return null;
    const sla = getTicketSLA(ticket);

    return (
      <div className="flex items-center gap-1 shrink-0">
        {sla.status === 'EXCEEDED' ? (
          <span 
            className="bg-rose-600 text-white font-black text-[10px] px-2.5 py-0.5 rounded-md border border-rose-700 shadow-sm animate-pulse flex items-center gap-1 shrink-0 uppercase tracking-wide cursor-pointer hover:bg-rose-700 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenSlaModal(ticket);
            }}
            title={`ALERT SLA: Limit (${sla.limitHours}h) przekroczony. Kliknij, aby zmienić czas SLA.`}
          >
            <Clock className="w-3 h-3 text-white shrink-0 animate-spin" />
            <span>{sla.badgeLabel}</span>
          </span>
        ) : sla.status === 'WARNING' ? (
          <span 
            className="bg-amber-500 text-white font-black text-[10px] px-2.5 py-0.5 rounded-md border border-amber-600 shadow-sm flex items-center gap-1 shrink-0 animate-bounce uppercase tracking-wide cursor-pointer hover:bg-amber-600 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenSlaModal(ticket);
            }}
            title={`OSTRZEŻENIE SLA: Pozostało ${sla.remainingHours}h. Kliknij, aby zmienić czas SLA.`}
          >
            <AlertTriangle className="w-3 h-3 text-white shrink-0" />
            <span>{sla.badgeLabel}</span>
          </span>
        ) : (
          <span 
            className="bg-slate-100 text-slate-600 font-semibold text-[10px] px-2 py-0.5 rounded border border-slate-200 flex items-center gap-1 shrink-0 cursor-pointer hover:bg-slate-200 hover:text-slate-900 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenSlaModal(ticket);
            }}
            title={`SLA OK: Limit ${sla.limitHours}h. Kliknij, aby ustalić dedykowany czas SLA.`}
          >
            <Clock className="w-2.5 h-2.5 text-slate-400" />
            <span>{sla.badgeLabel}</span>
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenSlaModal(ticket);
          }}
          className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
            sla.isCustomSla 
              ? 'bg-purple-100 text-purple-900 border-purple-300 hover:bg-purple-200 shadow-xs' 
              : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
          }`}
          title="Ustalać konkretny czas SLA / dedykowany termin reakcji"
        >
          <Sliders className="w-3 h-3 text-purple-600 shrink-0" />
          <span className="hidden sm:inline">{sla.isCustomSla ? 'SLA Dedykowane' : 'Ustal SLA'}</span>
        </button>
      </div>
    );
  };

  const getTicketSerialNumber = (t: Ticket): string => {
    if (t.machineSerialNumber) return t.machineSerialNumber;
    const digits = t.id.replace(/\D/g, '');
    const paddedDigits = digits.padStart(4, '0').slice(-4);
    const year = t.machineProductionYear ? String(t.machineProductionYear) : '2025';
    return `${paddedDigits}${year}`;
  };

  const getTicketIdentificationNumber = (t: Ticket): string => {
    const sn = getTicketSerialNumber(t);
    return `S/${t.id}/${sn}`;
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicketId || !selectedTechId) return;

    setAssignLoading(true);
    setAssignSuccess(false);
    try {
      await onAssignTicket(selectedTicketId, selectedTechId);
      setAssignSuccess(true);
      setTimeout(() => setAssignSuccess(false), 3000);
      setSelectedTicketId('');
      setSelectedTechId('');
    } catch (err) {
      console.error(err);
    } finally {
      setAssignLoading(false);
    }
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName || !nip || !address || !contactPhone || !description || !machineSerialNumber) {
      alert("Proszę wypełnić wszystkie wymagane pola, w tym numer seryjny maszyny.");
      return;
    }

    const cleanedSn = machineSerialNumber.replace(/\s+/g, '');
    if (!/^\d{10}$/.test(cleanedSn)) {
      setSerialNumberError("Numer seryjny musi składać się z dokładnie 10 cyfr.");
      return;
    }
    setSerialNumberError("");

    // Extract production year from the last 4 digits
    const deducedYear = Number(cleanedSn.slice(-4)) || 2025;

    setPhoneLoading(true);
    setPhoneSuccess(null);
    try {
      const result = await onRegisterPhoneTicket({
        companyName,
        nip,
        address,
        contactPhone,
        contactEmail,
        description,
        priority,
        machineProductionYear: deducedYear,
        machineSerialNumber: cleanedSn,
        requiredPartsDescription: phoneRequiredPartsDescription,
        requiredPartsList: phoneRequiredPartsList,
        technicalDrawings: phoneTechnicalDrawings,
        source: 'PHONE',
        actorName: `Koordynator (${sessionName})`
      });
      setPhoneSuccess(result.ticket.id);
      // Clear
      setCompanyName('');
      setNip('');
      setAddress('');
      setContactPhone('');
      setContactEmail('');
      setDescription('');
      setPriority('MEDIUM');
      setMachineProductionYear('2025');
      setMachineSerialNumber('');
      setPhoneRequiredPartsDescription('');
      setPhoneRequiredPartsList([]);
      setPhoneTechnicalDrawings([]);
    } catch (err) {
      console.error(err);
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleSyncClick = async () => {
    setSyncing(true);
    setSyncMessage('');
    try {
      const result = await onSyncOneDrive();
      setSyncMessage(result.message);
      setIsSyncPromptDismissed(false);
      setTimeout(() => setSyncMessage(''), 6000);
    } catch (err) {
      console.error(err);
      setSyncMessage("Błąd podczas synchronizacji z OneDrive.");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 flex flex-col">
      {/* Top Coordinator Navbar */}
      <nav className="bg-slate-900 text-white shadow-sm border-b border-slate-800 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-white p-1 rounded-lg border border-slate-700 flex items-center justify-center">
            <img 
              src={config?.appLogoUrl || "/pgcnc-logo.jpg"} 
              alt="PGCNC Logo" 
              className="h-8 w-auto max-w-[140px] object-contain rounded" 
              referrerPolicy="no-referrer" 
            />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight font-display">
              {config?.headerTicketsText || config?.appName || "Zlecenia Serwisowe"} - Panel Koordynatora
            </h1>
            <p className="text-[10px] text-slate-400">Zalogowano: <strong className="text-blue-400">{sessionName}</strong></p>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-1 bg-slate-800 p-1 rounded-lg flex-wrap justify-center">
          <button
            onClick={() => setActiveTab('DASHBOARD')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'DASHBOARD' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            Tablica Zgłoszeń
          </button>
          <button
            onClick={() => setActiveTab('STATISTICS')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'STATISTICS' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5 text-blue-400" />
            <span>Statystyki i Analizy</span>
          </button>
          <button
            onClick={() => setActiveTab('PHONE_INTAKE')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === 'PHONE_INTAKE' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            <PhoneCall className="w-3.5 h-3.5" />
            Obsługa Telefonu (Infolinia)
          </button>
          <button
            onClick={() => setActiveTab('MAP_PLANNER')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === 'MAP_PLANNER' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            Planowanie Wyjazdów (Mapa)
          </button>
          <button
            onClick={() => setActiveTab('BACKUPS_NOTIFICATIONS')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'BACKUPS_NOTIFICATIONS' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            <span>Archiwum i Powiadomienia</span>
            {isOneDriveSyncOverdue && (
              <span className="w-2 h-2 bg-amber-400 rounded-full animate-ping" title="Wymagana synchronizacja z OneDrive (>24h)" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('PARTS_DATABASE')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === 'PARTS_DATABASE' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Baza części zamiennych
          </button>
          <button
            onClick={() => setActiveTab('REQUIRED_PARTS_DASHBOARD')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'REQUIRED_PARTS_DASHBOARD' ? 'bg-amber-600 text-white shadow-sm' : 'text-amber-300 hover:text-white'
            }`}
          >
            <Wrench className="w-3.5 h-3.5 text-amber-400" />
            <span>Monitor Części u Klienta</span>
          </button>
          <button
            onClick={() => setActiveTab('WAPRO_ERP')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === 'WAPRO_ERP' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            Integracja WAPRO & Faktury
          </button>
          <button
            onClick={() => setActiveTab('QUOTE_CALCULATOR')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === 'QUOTE_CALCULATOR' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Calculator className="w-3.5 h-3.5 text-amber-400" />
            Kalkulator i Wycena Klienta
          </button>
          <button
            onClick={() => setActiveTab('MAINTENANCE_SCHEDULES')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'MAINTENANCE_SCHEDULES' ? 'bg-blue-600 text-white shadow-sm' : 'text-blue-300 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-blue-400" />
            <span>Harmonogram Przeglądów (P.2)</span>
          </button>
        </div>

        <button
          onClick={onLogOut}
          className="text-xs bg-slate-800 hover:bg-black text-slate-300 hover:text-white px-3 py-1.5 rounded font-bold border border-slate-700 transition-colors cursor-pointer"
        >
          Wyloguj się
        </button>
      </nav>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        
        {/* User-friendly Notification Prompt for OneDrive Backup (>24h) - Shown only in Archiwum i Powiadomienia tab */}
        {activeTab === 'BACKUPS_NOTIFICATIONS' && isOneDriveSyncOverdue && !isSyncPromptDismissed && (
          <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border-2 border-amber-400/80 rounded-2xl p-4 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-fadeIn">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 bg-amber-500 text-slate-950 rounded-xl shadow-sm shrink-0 mt-0.5 border border-amber-300">
                <CloudLightning className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-extrabold text-sm text-slate-900 font-display uppercase tracking-wider">
                    Przypomnienie o Kopiach Zapasowych OneDrive
                  </h3>
                  <span className="bg-amber-500 text-slate-950 font-black text-[9px] px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-2xs">
                    SYNCHRONIZACJA WYMAGANA (&gt;24H)
                  </span>
                </div>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed font-medium">
                  Od ostatniej synchronizacji danych z chmurą OneDrive upłynęło{' '}
                  <span className="font-bold text-amber-900 bg-amber-200/60 px-1.5 py-0.5 rounded">
                    {lastSyncTime ? `${Math.floor(hoursSinceSync)} godz.` : 'brak danych o synchronizacji'}
                  </span>{' '}
                  (Ostatni sync: {lastSyncDate ? lastSyncDate.toLocaleString() : 'brak'}). Wykonaj ręczny backup, aby zabezpieczyć najnowsze zgłoszenia serwisowe.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-end pt-2 md:pt-0 border-t md:border-t-0 border-amber-200/60">
              <button
                type="button"
                onClick={handleSyncClick}
                disabled={syncing}
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow cursor-pointer transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                <span>{syncing ? 'Synchronizowanie...' : 'Wykonaj Kopię Zapasową'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsSyncPromptDismissed(true)}
                className="text-slate-400 hover:text-slate-700 p-2 rounded-xl hover:bg-amber-200/50 transition-colors cursor-pointer"
                title="Zamknij powiadomienie na tę sesję"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
        
        {/* ===================== TAB 1: DASHBOARD & TICKETS ===================== */}
        {activeTab === 'DASHBOARD' && (
          <div className="space-y-6">
            
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Left Sub-column: Tickets List */}
              <div className="lg:col-span-9 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
                <div className="border-b border-slate-100 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 text-white">
                  {/* Dashboard Inner Tabs */}
                  <div className="flex gap-2 p-1 bg-slate-800 rounded-lg shrink-0">
                    <button
                      onClick={() => setDashboardSubTab('ACTIVE')}
                      className={`px-3.5 py-2 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                        dashboardSubTab === 'ACTIVE'
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                      }`}
                    >
                      <Inbox className="w-3.5 h-3.5" />
                      <span>Aktywne Zgłoszenia</span>
                      <span className={`px-1.5 py-0.5 text-[9px] rounded-full font-black ${
                        dashboardSubTab === 'ACTIVE' ? 'bg-white text-blue-700' : 'bg-slate-700 text-slate-300'
                      }`}>
                        {tickets.filter(t => !['RESOLVED', 'CLOSED'].includes(t.status)).length}
                      </span>
                    </button>
                    <button
                      onClick={() => setDashboardSubTab('ARCHIVE')}
                      className={`px-3.5 py-2 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                        dashboardSubTab === 'ARCHIVE'
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                      }`}
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>Archiwum Zleceń</span>
                      <span className={`px-1.5 py-0.5 text-[9px] rounded-full font-black ${
                        dashboardSubTab === 'ARCHIVE' ? 'bg-white text-blue-700' : 'bg-slate-700 text-slate-300'
                      }`}>
                        {tickets.filter(t => ['RESOLVED', 'CLOSED'].includes(t.status)).length}
                      </span>
                    </button>
                  </div>

                  {/* Search Input Box */}
                  <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Szukaj po firmie, NIP, ID lub opisie..."
                      className="w-full pl-9 pr-4 py-2 text-xs bg-slate-800 border border-slate-700 text-white placeholder-slate-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all"
                    />
                    {searchText && (
                      <button 
                        onClick={() => setSearchText('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white font-bold text-xs"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* Widok i Filtrowanie/Sortowanie */}
                <div className="border-b border-slate-100 bg-slate-50/50 px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                  {/* Przełącznik widoku */}
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-medium">Widok:</span>
                    <div className="inline-flex rounded-lg bg-slate-200 p-0.5">
                      <button
                        onClick={() => setViewMode('LIST')}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                          viewMode === 'LIST' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-950'
                        }`}
                      >
                        <List className="w-3.5 h-3.5" />
                        Lista
                      </button>
                      <button
                        onClick={() => setViewMode('TABLE')}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                          viewMode === 'TABLE' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-950'
                        }`}
                      >
                        <Table className="w-3.5 h-3.5" />
                        Tabela
                      </button>
                    </div>
                  </div>

                  {/* Narzędzia sortowania i filtrowania SLA */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500 font-medium">Alert SLA:</span>
                      <select
                        value={slaFilter}
                        onChange={(e) => setSlaFilter(e.target.value as any)}
                        className={`bg-white border rounded-md px-2 py-1 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                          slaFilter !== 'ALL' ? 'border-rose-500 text-rose-700 bg-rose-50' : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <option value="ALL">Wszystkie SLA</option>
                        <option value="ALERT_ONLY">🚨 Wszystkie Alertowe ({slaAlertTicketsCount})</option>
                        <option value="EXCEEDED">🚨 Tylko Przekroczone ({exceededCount})</option>
                        <option value="WARNING">⚠️ Tylko Zagrożone ({warningCount})</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500 font-medium">Sortuj wg:</span>
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as any)}
                        className="bg-white border border-slate-200 rounded-md px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      >
                        <option value="SLA_URGENCY">⚡ Pilność SLA (Alerte pierwsze)</option>
                        <option value="CREATED_AT">Daty zgłoszenia</option>
                        <option value="PRIORITY">Priorytetu</option>
                        <option value="TYPE">Typu zgłoszenia</option>
                      </select>
                    </div>

                    <button
                      onClick={() => setSortOrder(prev => prev === 'ASC' ? 'DESC' : 'ASC')}
                      className="flex items-center gap-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-md px-2.5 py-1 font-semibold text-slate-700 transition-colors cursor-pointer"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                      <span>{sortOrder === 'ASC' ? 'Rosnąco' : 'Malejąco'}</span>
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 overflow-y-auto max-h-[500px]">
                  {sortedTickets.length === 0 ? (
                    <div className="p-12 text-center text-slate-400 text-xs">Brak zgłoszeń spełniających kryteria.</div>
                  ) : viewMode === 'LIST' ? (
                    sortedTickets.map((ticket) => {
                      const tech = technicians.find(t => t.id === ticket.assignedTechnicianId);
                      const sla = getTicketSLA(ticket);
                      const isOverdue = sla.status === 'EXCEEDED' && !['RESOLVED', 'CLOSED'].includes(ticket.status);
                      const isWarning = sla.status === 'WARNING' && !['RESOLVED', 'CLOSED'].includes(ticket.status);

                      return (
                        <div key={ticket.id} className={`p-5 hover:bg-slate-50/50 transition-colors space-y-2.5 ${
                          isOverdue ? 'bg-rose-50/40 border-l-4 border-rose-600 shadow-xs' : isWarning ? 'bg-amber-50/30 border-l-4 border-amber-500' : ticket.hasAssignmentRequest ? 'bg-amber-50/10' : ''
                        } ${ticket.isOptimistic ? 'opacity-70 bg-amber-50/10 border-l-4 border-amber-500 animate-pulse' : ''}`}>
                          <div className="flex justify-between items-start gap-2">
                            <div className="flex flex-col gap-1 items-start">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-xs text-blue-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">{ticket.id}</span>
                                <span className="font-bold text-slate-800 text-xs truncate max-w-[180px] sm:max-w-xs">{ticket.companyName}</span>
                                {ticket.isOptimistic && (
                                  <span className="font-mono text-[9px] text-amber-700 bg-amber-100/50 px-1.5 py-0.5 rounded border border-amber-300 font-bold flex items-center gap-1 animate-pulse">
                                    <span className="w-1 h-1 rounded-full bg-amber-500 animate-ping"></span>
                                    ZAPISYWANIE...
                                  </span>
                                )}
                                {ticket.hasAssignmentRequest && (
                                  <AlertTriangle 
                                    className="w-4 h-4 text-amber-500 fill-amber-500 animate-pulse shrink-0" 
                                    title={`Prośba o przypisanie od: ${ticket.assignmentRequestTechName || 'serwisanta'}`} 
                                  />
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono text-[9px] text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-100 font-bold" title="Pełny identyfikator zgłoszenia">
                                  {getTicketIdentificationNumber(ticket)}
                                </span>
                                {ticket.hasAssignmentRequest && (
                                  <span className="font-mono text-[9px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 font-black flex items-center gap-0.5 animate-pulse" title={`Wiadomość: ${ticket.assignmentRequestMessage}`}>
                                    <AlertTriangle className="w-2.5 h-2.5 text-amber-600 fill-amber-100" />
                                    PROŚBA O PRZYPISANIE
                                  </span>
                                )}
                                <span className="font-mono text-[9px] text-slate-600 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200 font-semibold" title="Numer seryjny maszyny">
                                  S/N: {getTicketSerialNumber(ticket)}
                                </span>
                                <span className="text-[9px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 font-medium">
                                  Typ: {getServiceTypeLabel(ticket.serviceType)}
                                </span>
                                 {ticket.isRemoteHelp && (
                                  <span className="font-mono text-[9px] text-violet-700 bg-violet-100 px-1.5 py-0.5 rounded border border-violet-200 font-extrabold" title="Zgłoszenie obsłużone zdalnie">
                                    POMOC ZDALNA: {ticket.remoteHelpType === 'PHONE' ? 'Rozmowa telefoniczna' : 'Połączenie zdalne'}
                                  </span>
                                )}
                                {(!!ticket.requiredPartsDescription || (ticket.requiredPartsList && ticket.requiredPartsList.length > 0)) && (
                                  <span className="font-mono text-[9px] text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 font-bold flex items-center gap-1" title="Konieczne części do wymiany u klienta">
                                    <Wrench className="w-2.5 h-2.5 text-amber-700" />
                                    Części ({ticket.requiredPartsList?.length || 1})
                                  </span>
                                )}
                                {ticket.technicalDrawings && ticket.technicalDrawings.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setViewingDrawingTicket(ticket);
                                    }}
                                    className="font-mono text-[9px] text-rose-800 bg-rose-100 hover:bg-rose-200 px-1.5 py-0.5 rounded border border-rose-300 font-bold flex items-center gap-1 transition-colors cursor-pointer"
                                    title="Otwórz rysunki techniczne PDF"
                                  >
                                    <FileText className="w-2.5 h-2.5 text-rose-700" />
                                    Rysunek PDF ({ticket.technicalDrawings.length})
                                  </button>
                                )}
                                {(() => {
                                  const linkedInvs = waproInvoices.filter(i => i.ticketId === ticket.id);
                                  if (linkedInvs.length > 0) {
                                    return (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setWaproSelectedTicketFilterId(ticket.id);
                                          setActiveTab('WAPRO_ERP');
                                        }}
                                        className="font-mono text-[9px] text-emerald-800 bg-emerald-100 hover:bg-emerald-200 px-1.5 py-0.5 rounded border border-emerald-300 font-bold flex items-center gap-1 transition-colors cursor-pointer"
                                        title="Otwórz faktury WAPRO dla tego zgłoszenia"
                                      >
                                        <FileText className="w-2.5 h-2.5 text-emerald-700" />
                                        FV: {linkedInvs.map(i => i.invoiceNumber).join(', ')} ({linkedInvs[0].status === 'PAID' ? 'Opłacona' : 'WAPRO'})
                                      </button>
                                    );
                                  }
                                  return (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setWaproSelectedTicketFilterId(ticket.id);
                                        setActiveTab('WAPRO_ERP');
                                      }}
                                      className="font-mono text-[9px] text-blue-800 bg-blue-100 hover:bg-blue-200 px-1.5 py-0.5 rounded border border-blue-300 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                                      title="Wyszukaj lub wystaw fakturę WAPRO dla tego zgłoszenia"
                                    >
                                      <FileText className="w-2.5 h-2.5 text-blue-700" />
                                      Faktura WAPRO
                                    </button>
                                  );
                                })()}
                                <span className="text-[9px] text-slate-400 font-medium flex items-center gap-0.5">
                                  <Calendar className="w-2.5 h-2.5" />
                                  {new Date(ticket.createdAt).toLocaleDateString('pl-PL')}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                              {getSLABadge(ticket)}
                              {getPriorityBadge(ticket.priority)}
                              {getStatusBadge(ticket.status)}
                              <button
                                onClick={() => handleStartEdit(ticket)}
                                className="p-1 hover:bg-blue-50 text-slate-500 hover:text-blue-600 rounded-md transition-colors cursor-pointer"
                                title="Edytuj zlecenie"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {ticket.description}
                          </p>

                          {(ticket.techNotes || ticket.hasAssignmentRequest) && (
                            <div className="text-[11px] bg-slate-50 border border-slate-200 text-slate-700 rounded p-2.5 space-y-2">
                              <span className="font-bold uppercase text-[9px] text-slate-600 flex items-center gap-1.5">
                                {ticket.hasAssignmentRequest && (
                                  <AlertCircle className="w-4 h-4 text-amber-500 fill-amber-100 animate-pulse shrink-0" />
                                )}
                                Notatki od serwisantów:
                              </span>
                              
                              {ticket.hasAssignmentRequest && (
                                <div className="bg-amber-50/70 border border-amber-200 text-amber-900 p-2.5 rounded-lg space-y-1">
                                  <p className="font-bold text-[10px] text-amber-700 uppercase flex items-center gap-1">
                                    ⚠️ Prośba o przypisanie zlecenia:
                                  </p>
                                  <p className="font-semibold text-slate-800">
                                    Serwisant <span className="underline font-bold">{ticket.assignmentRequestTechName}</span> wnioskuje o przypisanie do tego zlecenia:
                                  </p>
                                  <p className="italic bg-white/80 p-2 rounded border border-amber-100 text-slate-800">
                                    "{ticket.assignmentRequestMessage}"
                                  </p>
                                  <div className="flex gap-1.5 justify-end pt-1">
                                    <button
                                      onClick={async () => {
                                        try {
                                          await onAssignTicket(ticket.id, ticket.assignmentRequestTechId || '');
                                        } catch (err) {
                                          alert("Błąd podczas przypisywania serwisanta.");
                                        }
                                      }}
                                      className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-[9px] px-2 py-1 rounded transition-all cursor-pointer uppercase"
                                    >
                                      Przypisz do {ticket.assignmentRequestTechName}
                                    </button>
                                    <button
                                      onClick={async () => {
                                        try {
                                          await onUpdateTicket(ticket.id, {
                                            hasAssignmentRequest: false,
                                            actorName: sessionName || 'Koordynator'
                                          });
                                        } catch (err) {
                                          alert("Błąd podczas odrzucania prośby.");
                                        }
                                      }}
                                      className="bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-[9px] px-2 py-1 rounded transition-all cursor-pointer uppercase"
                                    >
                                      Odrzuć
                                    </button>
                                  </div>
                                </div>
                              )}

                              {ticket.techNotes && (
                                <div className="whitespace-pre-line leading-relaxed font-medium pt-1">
                                  {ticket.techNotes}
                                </div>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-400 gap-2 pt-1 border-t border-slate-100/50">
                            <div className="flex gap-3 font-medium text-slate-500 flex-wrap">
                              <span>Adres: <strong className="text-slate-700">{ticket.address}</strong></span>
                              <span>Telefon: <strong className="text-slate-700">{ticket.contactPhone}</strong></span>
                              {ticket.contactEmail && <span>E-mail: <strong className="text-slate-700">{ticket.contactEmail}</strong></span>}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {ticket.solution && (
                                <button
                                  type="button"
                                  onClick={() => setViewingProtocolTicket(ticket)}
                                  className="bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[10px] font-black px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 uppercase tracking-wider border border-emerald-200"
                                >
                                  <FileText className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Protokół i Rozliczenie</span>
                                </button>
                              )}
                              <span className="font-semibold text-slate-500 whitespace-nowrap">Serwisanci:</span>
                              <div className="min-w-[180px]">
                                <TechnicianMultiSelect
                                  ticket={ticket}
                                  technicians={technicians}
                                  onAssign={onAssignTicket}
                                  compact
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="overflow-x-auto custom-scrollbar pb-4">
                      <table className="w-full text-left border-collapse text-xs min-w-[1100px]">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                            <th className="py-3 px-4">Sygnatura / ID</th>
                            <th className="py-3 px-4">Nazwa Firmy</th>
                            <th className="py-3 px-4">Typ Zgłoszenia</th>
                            <th className="py-3 px-4">Data Zgłoszenia</th>
                            <th className="py-3 px-4 text-center">Status SLA</th>
                            <th className="py-3 px-4 text-center">Priorytet</th>
                            <th className="py-3 px-4 text-center">Status</th>
                            <th className="py-3 px-4">Zarządzanie Serwisantem</th>
                            <th className="py-3 px-4 text-right">Akcja</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sortedTickets.map((ticket) => {
                            const sla = getTicketSLA(ticket);
                            const isOverdue = sla.status === 'EXCEEDED' && !['RESOLVED', 'CLOSED'].includes(ticket.status);
                            const isWarning = sla.status === 'WARNING' && !['RESOLVED', 'CLOSED'].includes(ticket.status);

                            return (
                              <tr key={ticket.id} className={`hover:bg-slate-50/50 transition-colors ${
                                isOverdue ? 'bg-rose-50/40 border-l-4 border-rose-600 font-medium' : isWarning ? 'bg-amber-50/30 border-l-4 border-amber-500' : ticket.hasAssignmentRequest ? 'bg-amber-50/25' : ''
                              } ${ticket.isOptimistic ? 'opacity-70 bg-amber-50/10 animate-pulse font-medium text-slate-500' : ''}`}>
                                <td className="py-3 px-4 font-mono font-bold text-blue-600">
                                  <div className="flex items-center gap-1.5">
                                    {getTicketIdentificationNumber(ticket)}
                                    {ticket.isOptimistic && (
                                      <span className="font-mono text-[9px] text-amber-700 bg-amber-100/50 px-1.5 py-0.5 rounded border border-amber-300 font-bold flex items-center gap-1 animate-pulse">
                                        ZAPISYWANIE...
                                      </span>
                                    )}
                                    {ticket.hasAssignmentRequest && (
                                      <AlertTriangle 
                                        className="w-4 h-4 text-amber-500 fill-amber-500 animate-pulse shrink-0" 
                                        title={`Prośba o przypisanie od: ${ticket.assignmentRequestTechName || 'serwisanta'}`} 
                                      />
                                    )}
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-slate-800">
                                  <div className="font-bold">{ticket.companyName}</div>
                                  {ticket.isRemoteHelp && (
                                    <div className="mt-1">
                                      <span className="inline-block bg-violet-100 text-violet-850 border border-violet-200 rounded text-[9px] px-1.5 py-0.5 font-black uppercase leading-none">
                                        Zdalnie: {ticket.remoteHelpType === 'PHONE' ? 'Rozmowa' : 'Połączenie'}
                                      </span>
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-slate-600 font-medium">
                                  <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium text-[10px]">
                                    {getServiceTypeLabel(ticket.serviceType)}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-slate-500 font-medium whitespace-nowrap">
                                  <span className="flex items-center gap-1 text-[11px]">
                                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                    {new Date(ticket.createdAt).toLocaleString('pl-PL', {
                                      year: 'numeric',
                                      month: '2-digit',
                                      day: '2-digit',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-center whitespace-nowrap">
                                  {getSLABadge(ticket) || (
                                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                      Zrealizowane
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-center">
                                  {getPriorityBadge(ticket.priority)}
                                </td>
                                <td className="py-3 px-4 text-center">
                                  {getStatusBadge(ticket.status)}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap min-w-[200px]">
                                  <TechnicianMultiSelect
                                    ticket={ticket}
                                    technicians={technicians}
                                    onAssign={onAssignTicket}
                                    compact
                                  />
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <button
                                    onClick={() => handleStartEdit(ticket)}
                                    className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-2.5 py-1.5 rounded font-bold transition-all cursor-pointer text-[11px] border border-blue-100"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                    Edytuj
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Sub-column: Technicians Panel */}
              <div className="lg:col-span-3 space-y-6">
                
                {/* Technicians quick workload summary */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
                  <h3 className="font-bold text-slate-950 text-xs uppercase tracking-wider flex items-center gap-2">
                    <Truck className="w-4 h-4 text-blue-600" />
                    Status i lokalizacja serwisantów
                  </h3>

                  <div className="space-y-3">
                    {technicians.map(tc => (
                      <div key={tc.id} className="border border-slate-100 rounded-lg p-3 space-y-1 bg-slate-50/50">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-slate-800 text-xs">{tc.name}</span>
                          <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${
                            tc.status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-800' : tc.status === 'ON_SITE' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'
                          }`}>
                            {tc.status === 'AVAILABLE' ? 'WOLNY' : tc.status === 'ON_SITE' ? 'U KLIENTA' : 'OFFLINE'}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[10px] text-slate-600">
                          <p className="truncate font-medium">📍 {tc.currentLocation?.address || 'Brak'}</p>
                          <span className="font-mono text-[9px] text-slate-400 shrink-0 ml-1">
                            [{tc.currentLocation?.lat ?? '—'}, {tc.currentLocation?.lng ?? '—'}]
                          </span>
                        </div>
                        {tc.currentLocation?.lastGpsUpdate && (
                          <p className="text-[9px] text-emerald-600 font-semibold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                            Aktualizacja GPS: {new Date(tc.currentLocation.lastGpsUpdate).toLocaleTimeString()}
                          </p>
                        )}
                        <p className="text-[9px] text-slate-400 font-bold pt-0.5">Stawka: {tc.hourlyRate} PLN/h | Aktywne zlecenie: {tc.activeTicketId || 'Brak'}</p>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

            </div>
          </div>
        )}

        {/* ===================== TAB: STATISTICS & ANALYTICS ===================== */}
        {activeTab === 'STATISTICS' && (
          <div className="space-y-6">
            {/* Real-time Counters Grid */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-600" />
                Wskaźniki Ogólne (W Czasie Rzeczywistym)
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Wszystkie zgłoszenia</span>
                  <span className="text-3xl font-extrabold text-slate-900 block mt-1">{tickets.length}</span>
                </div>
                <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-4 shadow-sm">
                  <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">Nowe (Oczekujące)</span>
                  <span className="text-3xl font-extrabold text-slate-900 block mt-1">
                    {tickets.filter(t => t.status === 'NEW').length}
                  </span>
                </div>
                <div className="bg-purple-50/60 border border-purple-100 rounded-xl p-4 shadow-sm">
                  <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block">Przypisane</span>
                  <span className="text-3xl font-extrabold text-slate-900 block mt-1">
                    {tickets.filter(t => t.status === 'ASSIGNED').length}
                  </span>
                </div>
                <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-4 shadow-sm">
                  <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">Zrealizowane</span>
                  <span className="text-3xl font-extrabold text-slate-900 block mt-1">
                    {tickets.filter(t => ['RESOLVED', 'CLOSED'].includes(t.status)).length}
                  </span>
                </div>
              </div>
            </div>

            {/* SLA Visual Warning Alert Panel */}
            {slaAlertTicketsCount > 0 && (
              <div className="bg-gradient-to-r from-rose-950 via-rose-900 to-slate-900 border-2 border-rose-500 text-white p-4 rounded-xl shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-rose-600 text-white rounded-xl shadow-md shrink-0 border border-rose-400 animate-pulse">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-sm text-white uppercase tracking-wider flex items-center gap-2">
                        🚨 System Ostrzeżeń SLA: {slaAlertTicketsCount} {slaAlertTicketsCount === 1 ? 'zgłoszenie wymaga' : 'zgłoszenia wymagają'} pilnej reakcji!
                      </h3>
                      <span className="bg-rose-500 text-white font-black text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                        HIGH SLA ALERT
                      </span>
                    </div>
                    <p className="text-xs text-rose-200 mt-1 flex items-center gap-3 font-medium flex-wrap">
                      <span className="bg-rose-950/80 px-2 py-0.5 rounded border border-rose-700/50">
                        <strong>{exceededCount}</strong> przekroczonych limitów SLA
                      </span>
                      <span className="bg-amber-950/80 px-2 py-0.5 rounded border border-amber-700/50 text-amber-200">
                        <strong>{warningCount}</strong> zagrożonych przekroczeniem (&lt;25% czasu)
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setSlaFilter(prev => prev === 'ALERT_ONLY' ? 'ALL' : 'ALERT_ONLY');
                      setActiveTab('DASHBOARD');
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-2 border shadow-md uppercase tracking-wider ${
                      slaFilter === 'ALERT_ONLY'
                        ? 'bg-white text-rose-950 border-white shadow-lg'
                        : 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    {slaFilter === 'ALERT_ONLY' ? 'Pokaż wszystkie w Tablicy Zgłoszeń' : 'Filtruj zagrożone SLA w Tablicy Zgłoszeń'}
                  </button>
                </div>
              </div>
            )}

            {/* Recharts Ticket Stats Distribution Widget */}
            <div>
              <TicketStatsWidget tickets={tickets} />
            </div>

            {/* Full Interactive Analytics Dashboard */}
            <div className="bg-white border border-slate-200 rounded-xl p-1 shadow-sm overflow-hidden">
              <AnalyticsDashboard 
                tickets={tickets} 
                technicians={technicians} 
                spareParts={spareParts} 
              />
            </div>

          </div>
        )}

        {/* ===================== TAB 4: PARTS DATABASE MANAGEMENT ===================== */}
        {activeTab === 'PARTS_DATABASE' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Box: Parts List with Search */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-slate-900 text-sm font-display">Katalog Dostępnych Części Zamiennych</h2>
                    <span className="text-[9px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-bold uppercase">Baza referencyjna</span>
                  </div>
                  <p className="text-[10px] text-slate-400">Lista części dostępnych do wyboru dla serwisantów podczas sporządzania protokołów (bez stanu magazynowego).</p>
                </div>
                
                {/* Action Buttons & Search Bar */}
                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setIsExcelImportModalOpen(true)}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-sm transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Importuj z Excel / CSV</span>
                  </button>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={partsSearch}
                      onChange={(e) => setPartsSearch(e.target.value)}
                      placeholder="Szukaj po nazwie lub SKU..."
                      className="w-full text-xs pl-9 pr-4 py-2 border border-slate-200 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Parts Table/List */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider text-[9px]">
                      <th className="py-2.5 px-3">Nazwa części</th>
                      <th className="py-2.5 px-3">SKU</th>
                      <th className="py-2.5 px-3 text-right text-rose-800">Koszt zakupu</th>
                      <th className="py-2.5 px-3 text-right text-emerald-800">Cena z marżą (Klient)</th>
                      <th className="py-2.5 px-3 text-center">Jednostka</th>
                      <th className="py-2.5 px-3 text-right">Akcje</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {(spareParts || [])
                      .filter(p => 
                        p.name.toLowerCase().includes(partsSearch.toLowerCase()) || 
                        p.sku.toLowerCase().includes(partsSearch.toLowerCase())
                      )
                      .map((part) => (
                        <tr 
                          key={part.id} 
                          className={`hover:bg-slate-50 transition-colors cursor-pointer ${
                            editingPart?.id === part.id ? 'bg-blue-50/50' : ''
                          }`}
                          onClick={() => handleStartEditPart(part)}
                        >
                          <td className="py-3 px-3 font-bold text-slate-900">{part.name}</td>
                          <td className="py-3 px-3 font-mono text-slate-500 text-[11px]">{part.sku}</td>
                          <td className="py-3 px-3 text-right text-rose-600 font-medium">
                            {(part.purchasePriceNetto !== undefined ? part.purchasePriceNetto : part.priceNetto).toFixed(2)} PLN
                          </td>
                          <td className="py-3 px-3 text-right text-emerald-600 font-bold">
                            {part.priceNetto.toFixed(2)} PLN
                          </td>
                          <td className="py-3 px-3 text-center text-slate-500">{part.unit || 'szt.'}</td>
                          <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => handleStartEditPart(part)}
                                className="p-1 text-slate-400 hover:text-blue-600 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                                title="Edytuj"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeletePart(part.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                                title="Usuń"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    {(spareParts || []).length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          Brak części zamiennych w bazie. Dodaj pierwszą pozycję po prawej stronie.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Box: Add / Edit Form */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
                <Settings className="w-5 h-5 text-blue-600" />
                <div>
                  <h2 className="font-bold text-slate-900 text-sm font-display">
                    {editingPart ? 'Edycja Pozycji' : 'Nowa Część'}
                  </h2>
                  <p className="text-[10px] text-slate-400">
                    {editingPart ? 'Modyfikacja istniejącej części zamiennej.' : 'Wprowadź nową pozycję do katalogu części.'}
                  </p>
                </div>
              </div>

              {partsError && (
                <div className="p-3 bg-rose-50 text-rose-600 border border-rose-100 rounded-lg text-xs font-semibold leading-relaxed">
                  {partsError}
                </div>
              )}

              <form onSubmit={handleSavePartSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Nazwa części *
                  </label>
                  <input
                    type="text"
                    required
                    value={partFormName}
                    onChange={(e) => setPartFormName(e.target.value)}
                    placeholder="np. Sprężarka tłokowa 15kW"
                    className="w-full text-xs border border-slate-200 bg-white rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium leading-relaxed text-slate-950"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    SKU / Kod części *
                  </label>
                  <input
                    type="text"
                    required
                    value={partFormSku}
                    onChange={(e) => setPartFormSku(e.target.value)}
                    placeholder="np. COMP-15KW-T"
                    className="w-full text-xs border border-slate-200 bg-white rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-mono leading-relaxed text-slate-950"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-rose-800 uppercase tracking-wider">
                      Koszt zakupu * (PLN)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      min="0"
                      value={partFormPurchasePriceNetto}
                      onChange={(e) => setPartFormPurchasePriceNetto(e.target.value)}
                      placeholder="0.00"
                      className="w-full text-xs border border-rose-200 bg-white rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-rose-500/20 font-medium leading-relaxed text-slate-950"
                      title="Koszt zakupu części przez firmę (wykorzystywany do podliczania kosztów w serwisach gwarancyjnych i obliczania marż)"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-emerald-800 uppercase tracking-wider">
                      Cena z marżą * (PLN)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      min="0"
                      value={partFormPriceNetto}
                      onChange={(e) => setPartFormPriceNetto(e.target.value)}
                      placeholder="0.00"
                      className="w-full text-xs border border-emerald-200 bg-white rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium leading-relaxed text-slate-950"
                      title="Cena sprzedaży części dla klienta (wykorzystywana do fakturowania w serwisach pogwarancyjnych)"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Jednostka
                  </label>
                  <select
                    value={partFormUnit}
                    onChange={(e) => setPartFormUnit(e.target.value)}
                    className="w-full text-xs border border-slate-200 bg-white rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium leading-relaxed text-slate-950"
                  >
                    <option value="szt.">szt. (sztuka)</option>
                    <option value="m">m (metr)</option>
                    <option value="kg">kg (kilogram)</option>
                    <option value="l">l (litr)</option>
                    <option value="kpl.">kpl. (komplet)</option>
                    <option value="op.">op. (opakowanie)</option>
                  </select>
                </div>

                <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-lg text-[10px] text-blue-800 leading-relaxed">
                  <p className="font-semibold mb-0.5">💡 Brak kontroli stanu magazynowego</p>
                  Dane części służą jako katalog pozycji, z którego technik korzysta podczas wypełniania protokołu. Nie jest prowadzona ewidencja ilościowa.
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="submit"
                    disabled={partsLoading}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white py-2.5 px-4 rounded-lg text-xs font-bold shadow-md transition-colors cursor-pointer uppercase tracking-wider"
                  >
                    {partsLoading ? 'Zapisywanie...' : editingPart ? 'Zapisz zmiany' : 'Dodaj część'}
                  </button>
                  {editingPart && (
                    <button
                      type="button"
                      onClick={handleCancelEditPart}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 px-4 rounded-lg text-xs font-bold transition-colors cursor-pointer uppercase tracking-wider"
                    >
                      Anuluj
                    </button>
                  )}
                </div>
              </form>
            </div>

          </div>
        )}

        {/* ===================== TAB 2: PHONE CALL INTAKE ===================== */}
        {activeTab === 'PHONE_INTAKE' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-3xl mx-auto shadow-sm space-y-6">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl">
                <PhoneCall className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-base font-display">Rejestracja Zgłoszenia Telefonicznego (Infolinia)</h2>
                <p className="text-xs text-slate-400">Rozmawiasz właśnie z klientem? Wprowadź szczegóły zgłoszenia przyjętego podczas rozmowy telefonicznej.</p>
              </div>
            </div>

            {phoneSuccess && (
              <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-5 text-blue-950">
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-6 h-6 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm">Zlecenie pomyślnie zarejestrowane!</h4>
                    <p className="text-xs mt-1">Nadano automatyczny identyfikator: <strong className="font-mono text-blue-700">{phoneSuccess}</strong>.</p>
                    <p className="text-[10px] text-blue-800 mt-1">Klient został powiadomiony wiadomością SMS / E-mail o rozpoczęciu procedury serwisowej.</p>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handlePhoneSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                    <Building className="w-3.5 h-3.5 text-slate-400" />
                    Nazwa firmy / Klienta <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="np. CNC-Pol Sp. z o.o."
                    className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Numer NIP klienta <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={nip}
                    onChange={(e) => setNip(e.target.value.replace(/\D/g, ''))}
                    placeholder="NIP (10 cyfr)"
                    className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Adres zgłoszenia / Maszyny <span className="text-rose-500">*</span></label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Dokładny adres zakładu"
                    className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Telefon kontaktowy klienta <span className="text-rose-500">*</span></label>
                  <input
                    type="text"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="np. +48 501 234 567"
                    className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Adres e-mail klienta</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="np. klient@firma.pl"
                    className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Szczegółowy opis awarii (Z wywiadu telefonicznego) <span className="text-rose-500">*</span></label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Zanotuj objawy przekazane telefonicznie, np. błędy PLC, nieszczelności hydrauliki..."
                  className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                  Ustalony stopień pilności (Priorytet)
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as Priority[]).map((p) => {
                    const active = priority === p;
                    let color = 'border-slate-200 hover:bg-slate-50 text-slate-600 bg-white';
                    let label = 'Niski';
                    if (p === 'LOW') { label = 'Niski'; if (active) color = 'bg-slate-100 text-slate-800 border-slate-400'; }
                    if (p === 'MEDIUM') { label = 'Średni'; if (active) color = 'bg-blue-50 text-blue-700 border-blue-400'; }
                    if (p === 'HIGH') { label = 'Wysoki'; if (active) color = 'bg-orange-50 text-orange-700 border-orange-400'; }
                    if (p === 'CRITICAL') { label = 'KRYTYCZNY'; if (active) color = 'bg-rose-600 text-white border-rose-700 shadow-sm'; }
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={`py-2 px-1 text-center text-xs font-bold rounded-lg border transition-all cursor-pointer ${color}`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  Numer seryjny maszyny <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={10}
                  value={machineSerialNumber}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, ''); // only allow digits
                    setMachineSerialNumber(val);
                    if (val.length === 10) {
                      setSerialNumberError('');
                    } else if (val.length > 0 && val.length < 10) {
                      setSerialNumberError('Numer seryjny musi mieć dokładnie 10 cyfr.');
                    } else {
                      setSerialNumberError('');
                    }
                  }}
                  placeholder="np. 1023032022"
                  className={`w-full text-sm border rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all ${
                    serialNumberError ? 'border-rose-500 focus:border-rose-500' : 'border-slate-200'
                  }`}
                />
                {serialNumberError && (
                  <p className="text-[10px] text-rose-500 mt-1 font-semibold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {serialNumberError}
                  </p>
                )}
                <p className="text-[10px] text-slate-400 mt-1.5 font-medium leading-relaxed">
                  Numer seryjny maszyny znajduje się na tabliczce znamionowej.
                </p>
              </div>

              {/* Sekcja koniecznych części do wykonania */}
              <RequiredPartsEditor
                description={phoneRequiredPartsDescription}
                onChangeDescription={setPhoneRequiredPartsDescription}
                partsList={phoneRequiredPartsList}
                onChangePartsList={setPhoneRequiredPartsList}
                sparePartsCatalog={spareParts}
              />

              {/* Sekcja załączania rysunków technicznych PDF */}
              <TechnicalDrawingsManager
                drawings={phoneTechnicalDrawings}
                onChangeDrawings={setPhoneTechnicalDrawings}
                ticketTitle="Nowe zgłoszenie telefoniczne"
              />

              <button
                type="submit"
                disabled={phoneLoading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-3 px-4 rounded-lg shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wider"
              >
                {phoneLoading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <span>Zapisz zgłoszenie telefoniczne</span>
                    <PhoneCall className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* ===================== TAB 4: MAP ROUTE PLANNER ===================== */}
        {activeTab === 'MAP_PLANNER' && (
          <MapPlanner
            tickets={tickets}
            technicians={technicians}
            onUpdateTicket={onUpdateTicket}
            sessionName={sessionName}
          />
        )}

        {/* ===================== TAB 3: BACKUPS & NOTIFICATIONS LOGS ===================== */}
        {activeTab === 'BACKUPS_NOTIFICATIONS' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Box: OneDrive Backup Manager */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-6">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
                <CloudLightning className="w-5 h-5 text-blue-600" />
                <div>
                  <h2 className="font-bold text-slate-900 text-sm font-display">Backup i Kopia Zapasowa OneDrive / Excel</h2>
                  <p className="text-[10px] text-slate-400">Automatyczny codzienny eksport danych lub aktualizacja na żądanie.</p>
                </div>
              </div>

              {/* Status display */}
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50 space-y-3">
                <div className="flex justify-between items-center text-xs font-medium">
                  <span className="text-slate-500">OneDrive Połączenie:</span>
                  <span className="text-emerald-600 font-bold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                    Aktywne (konrad@pgcnc.pl)
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs font-medium">
                  <span className="text-slate-500">Ostatnia synchronizacja:</span>
                  <span className="text-slate-800 font-mono font-bold">
                    {new Date(backupInfo.lastOneDriveSync).toLocaleString()}
                  </span>
                </div>
              </div>

              {syncMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-lg font-bold">
                  {syncMessage}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleSyncClick}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2.5 px-4 rounded-lg shadow-sm cursor-pointer flex items-center justify-center gap-1.5 transition-colors uppercase tracking-wider"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  <span>Synchronizuj z OneDrive</span>
                </button>

                <a
                  href="/api/backups/download"
                  download
                  className="bg-slate-900 hover:bg-black text-white text-xs font-bold py-2.5 px-4 rounded-lg shadow-sm text-center flex items-center justify-center gap-1.5 transition-colors uppercase tracking-wider"
                >
                  <HardDriveDownload className="w-3.5 h-3.5" />
                  <span>Pobierz plik CSV</span>
                </a>

                <a
                  href="/api/repository/download"
                  download="pgcnc-system-zgloszen-repo.zip"
                  className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold py-2.5 px-4 rounded-lg shadow-sm text-center flex items-center justify-center gap-1.5 transition-colors uppercase tracking-wider"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Pobierz Repozytorium (.zip)</span>
                </a>
              </div>

              {/* Backup History list */}
              <div className="space-y-2.5">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Archiwalne pliki kopii zapasowych</h4>
                <div className="border border-slate-200 rounded-lg bg-slate-50 divide-y divide-slate-200 max-h-40 overflow-y-auto">
                  {backupInfo.backupFiles.map((file, idx) => (
                    <div key={idx} className="p-2.5 text-xs flex justify-between items-center font-medium">
                      <span className="font-mono text-slate-600">{file}</span>
                      <span className="text-[10px] text-emerald-700 font-bold uppercase">Zabezpieczono</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* Right Box: Live Notification dispatch logs */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
                <BellRing className="w-5 h-5 text-blue-600" />
                <div>
                  <h2 className="font-bold text-slate-900 text-sm font-display">Logi Powiadomień Klientów (Email / SMS)</h2>
                  <p className="text-[10px] text-slate-400">Rejestr powiadomień rozesłanych automatycznie o zmianie statusów technicznych.</p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto pr-2">
                {notifications.slice().reverse().map((notif) => (
                  <div key={notif.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-slate-400 font-mono">ID: {notif.ticketId}</span>
                      <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${
                        notif.type === 'EMAIL' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {notif.type}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-800">{notif.title}</p>
                    <p className="text-xs text-slate-500 leading-tight font-medium">{notif.content}</p>
                    <div className="flex justify-between items-center text-[9px] text-slate-400 font-bold">
                      <span>Adresat: {notif.recipient}</span>
                      <span>Wysłano: {new Date(notif.sentAt).toLocaleTimeString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* ===================== TAB 5: WAPRO ERP & INVOICES ===================== */}
        {activeTab === 'WAPRO_ERP' && (
          <WaproInvoicePanel
            invoices={waproInvoices}
            config={waproConfig}
            tickets={tickets}
            onSyncWapro={handleSyncWapro}
            onUpdateInvoiceStatus={handleUpdateInvoiceStatus}
            onCreateWaproDraftInvoice={handleCreateWaproDraftInvoice}
            onUpdateWaproConfig={handleUpdateWaproConfig}
            onSendPaymentReminder={handleSendPaymentReminder}
            onLinkInvoiceToTicket={handleLinkInvoiceToTicket}
            initialSelectedTicketId={waproSelectedTicketFilterId}
          />
        )}

        {/* ===================== TAB 6: PRELIMINARY QUOTE CALCULATOR ===================== */}
        {activeTab === 'QUOTE_CALCULATOR' && (
          <QuoteCalculatorPanel
            spareParts={spareParts}
            tickets={tickets}
            onSaveQuoteToTicket={handleSaveQuoteToTicket}
            onSendQuoteToWapro={handleSendQuoteToWapro}
          />
        )}

        {/* ===================== TAB 7: REQUIRED PARTS & SLA MONITOR DASHBOARD ===================== */}
        {activeTab === 'REQUIRED_PARTS_DASHBOARD' && (
          <RequiredPartsDashboard
            tickets={tickets}
            technicians={technicians}
            onUpdateTicket={(updatedTicket) => {
              onUpdateTicket(updatedTicket.id, {
                requiredPartsList: updatedTicket.requiredPartsList,
                history: updatedTicket.history,
                updatedAt: updatedTicket.updatedAt,
                actorName: sessionName || 'Koordynator'
              });
            }}
            onOpenTicketDetails={(ticket) => {
              setEditingTicket(ticket);
            }}
            onOpenTechnicalDrawing={(ticket) => {
              setViewingDrawingTicket(ticket);
            }}
            currentCoordinatorName={sessionName || 'Koordynator'}
          />
        )}

        {/* ===================== TAB 8: MAINTENANCE SCHEDULES ===================== */}
        {activeTab === 'MAINTENANCE_SCHEDULES' && (
          <MaintenanceSchedulesPanel
            schedules={maintenanceSchedules}
            technicians={technicians}
            tickets={tickets}
            onAddSchedule={onAddSchedule || (async () => {})}
            onUpdateSchedule={onUpdateSchedule || (async () => {})}
            onCreateInspectionTicket={onCreateInspectionTicket || (async () => {})}
          />
        )}

        {/* ===================== TAB 9: RMA MODULE & PARTS RESERVATIONS ===================== */}
        {activeTab === 'RMA_MODULE' && (
          <RmaModulePanel
            rmaClaims={rmaClaims}
            spareParts={spareParts}
            tickets={tickets}
            onAddRmaClaim={onAddRmaClaim || (async () => {})}
            onUpdateRmaStatus={onUpdateRmaStatus || (async () => {})}
          />
        )}

      </main>

      {/* Warranty Claim Modal */}
      {warrantyTicketModal && (
        <WarrantyClaimModal
          ticket={warrantyTicketModal}
          isOpen={!!warrantyTicketModal}
          onClose={() => setWarrantyTicketModal(null)}
          onSaveClaim={onSaveWarrantyClaim || (async () => {})}
          currentUserName={sessionName || 'Koordynator PGCNC'}
        />
      )}

      {/* Edit Ticket Modal Dialog */}
      {editingTicket && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-blue-400" />
                <div>
                  <h3 className="font-bold text-sm font-display">Edycja Zgłoszenia {getTicketIdentificationNumber(editingTicket)}</h3>
                  <p className="text-[10px] text-slate-400">Możliwość edycji danych, statusu, priorytetu, zdjęć i notatek.</p>
                </div>
              </div>
              <button
                onClick={() => setEditingTicket(null)}
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content - Scrollable Form */}
            <form onSubmit={handleSaveEditSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
              {editSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg p-3.5 flex gap-2 items-center font-semibold">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Zmiany zostały zapisane pomyślnie!</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Company Name */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">Nazwa firmy</label>
                  <input
                    type="text"
                    required
                    value={editCompanyName}
                    onChange={(e) => setEditCompanyName(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                {/* NIP */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">NIP</label>
                  <input
                    type="text"
                    required
                    value={editNip}
                    onChange={(e) => setEditNip(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                {/* Address */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">Adres</label>
                  <input
                    type="text"
                    required
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                {/* Contact Phone */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">Telefon kontaktowy</label>
                  <input
                    type="text"
                    required
                    value={editContactPhone}
                    onChange={(e) => setEditContactPhone(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                {/* Contact Email */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">E-mail kontaktowy</label>
                  <input
                    type="email"
                    value={editContactEmail}
                    onChange={(e) => setEditContactEmail(e.target.value)}
                    placeholder="klient@firma.pl"
                    className="w-full text-xs border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                {/* Priority */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">Priorytet</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as Priority)}
                    className="w-full text-xs border border-slate-200 rounded-lg p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-semibold"
                  >
                    <option value="LOW">LOW (Niski)</option>
                    <option value="MEDIUM">MEDIUM (Średni)</option>
                    <option value="HIGH">HIGH (Wysoki)</option>
                    <option value="CRITICAL">CRITICAL (Pilny)</option>
                  </select>
                </div>

                {/* Status */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">Status zgłoszenia</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as TicketStatus)}
                    className="w-full text-xs border border-slate-200 rounded-lg p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-semibold"
                  >
                    <option value="NEW">NEW (Oczekujące / Nowe)</option>
                    <option value="ASSIGNED">ASSIGNED (Przypisane)</option>
                    <option value="IN_PROGRESS">IN_PROGRESS (Na obiekcie / W toku)</option>
                    <option value="RESOLVED">RESOLVED (Rozwiązane)</option>
                    <option value="CLOSED">CLOSED (Zamknięte)</option>
                  </select>
                </div>
              </div>

              {/* Assigned Technicians Block */}
              <div className="space-y-2 bg-blue-50/50 border border-blue-200 p-4 rounded-xl">
                <label className="text-[10px] font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-600" />
                  Przypisani serwisanci (można przypisać 2 lub więcej osób do zespołu)
                </label>
                <TechnicianMultiSelect
                  ticket={editingTicket}
                  technicians={technicians}
                  onAssign={async (tId, techIds) => {
                    await onAssignTicket(tId, techIds);
                    setEditingTicket(prev => prev ? {
                      ...prev,
                      assignedTechnicianIds: techIds,
                      assignedTechnicianId: techIds[0] || null,
                      status: techIds.length > 0 ? (prev.status === 'NEW' ? 'ASSIGNED' : prev.status) : 'NEW'
                    } : null);
                  }}
                />
              </div>

              {/* SLA Settings Block */}
              <div className="space-y-2 bg-purple-50/50 border border-purple-200 p-4 rounded-xl">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-purple-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-purple-600" />
                    Konfiguracja Czasu SLA (Termin Realizacji / Odpowiedzi)
                  </label>
                  {editCustomSlaType !== 'PRIORITY' && (
                    <span className="bg-purple-200 text-purple-900 text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase">
                      SLA Dedykowane
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditCustomSlaType('PRIORITY')}
                    className={`py-2 px-3 text-xs font-bold rounded-lg border text-left transition-all cursor-pointer ${
                      editCustomSlaType === 'PRIORITY'
                        ? 'bg-purple-600 text-white border-purple-700 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-extrabold">Standard wg Priorytetu</div>
                    <div className="text-[10px] opacity-80">
                      {editPriority === 'CRITICAL' ? '4h' : editPriority === 'HIGH' ? '24h' : editPriority === 'MEDIUM' ? '48h' : '72h'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditCustomSlaType('HOURS')}
                    className={`py-2 px-3 text-xs font-bold rounded-lg border text-left transition-all cursor-pointer ${
                      editCustomSlaType === 'HOURS'
                        ? 'bg-purple-600 text-white border-purple-700 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-extrabold">Własna Liczba Godzin</div>
                    <div className="text-[10px] opacity-80">Określ limit w godzinach</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditCustomSlaType('DEADLINE')}
                    className={`py-2 px-3 text-xs font-bold rounded-lg border text-left transition-all cursor-pointer ${
                      editCustomSlaType === 'DEADLINE'
                        ? 'bg-purple-600 text-white border-purple-700 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-extrabold">Dokładny Termin</div>
                    <div className="text-[10px] opacity-80">Data i godzina</div>
                  </button>
                </div>

                {editCustomSlaType === 'HOURS' && (
                  <div className="pt-2 flex items-center justify-between gap-3 flex-wrap animate-fadeIn">
                    <div className="flex items-center gap-2">
                      <label className="text-[10px] font-bold text-slate-700 uppercase">Limit SLA:</label>
                      <input
                        type="number"
                        min="1"
                        max="720"
                        value={editCustomSlaHours}
                        onChange={(e) => setEditCustomSlaHours(e.target.value)}
                        placeholder="np. 24"
                        className="w-24 text-xs border border-purple-300 rounded-lg p-2 bg-white font-bold focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                      />
                      <span className="text-xs font-bold text-slate-600">godzin</span>
                    </div>

                    <div className="flex gap-1 flex-wrap">
                      {['4', '8', '12', '24', '36', '48', '72'].map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setEditCustomSlaHours(h)}
                          className={`px-2 py-1 text-[10px] font-bold rounded border cursor-pointer ${
                            editCustomSlaHours === h
                              ? 'bg-purple-700 text-white border-purple-800'
                              : 'bg-white hover:bg-purple-100 text-purple-900 border-purple-200'
                          }`}
                        >
                          {h}h
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {editCustomSlaType === 'DEADLINE' && (
                  <div className="pt-2 animate-fadeIn">
                    <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">Wyznacz datę i godzinę granicznego terminu SLA</label>
                    <input
                      type="datetime-local"
                      value={editCustomSlaDeadline}
                      onChange={(e) => setEditCustomSlaDeadline(e.target.value)}
                      className="text-xs border border-purple-300 rounded-lg p-2 bg-white font-bold focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                    />
                  </div>
                )}
              </div>

              {/* Warranty & RMA Claim Quick Action */}
              <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-xl flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-amber-600" />
                    Status Gwarancyjny i Decyzja RMA (Punkt 1)
                  </h4>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    {editingTicket.warrantyClaim?.qaDecision === 'ACCEPTED' ? '✅ Reklamacja Uznana' :
                     editingTicket.warrantyClaim?.qaDecision === 'REJECTED' ? '❌ Reklamacja Odrzucona' :
                     'Oczekuje na weryfikację lub uzupełnienie karty gwarancyjnej PGCNC.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setWarrantyTicketModal(editingTicket)}
                  className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer shrink-0"
                >
                  Otwórz Kartę Reklamacji
                </button>
              </div>

              {/* Periodic Inspection Checklist Block (Point 2) */}
              {(editingTicket.serviceType === 'PERIODIC_INSPECTION' || (editingTicket.inspectionChecklist && editingTicket.inspectionChecklist.length > 0)) && (
                <div className="pt-2">
                  <InspectionChecklistEditor
                    ticket={editingTicket}
                    onSaveChecklist={onSaveInspectionChecklist || (async () => {})}
                  />
                </div>
              )}

              {/* Description */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">Opis awarii / zgłoszenia</label>
                <textarea
                  required
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 leading-relaxed"
                />
              </div>

              {/* Coordinator Notes */}
              <div className="space-y-1 bg-blue-50/50 border border-blue-100 p-4 rounded-xl">
                <label className="block text-[10px] font-bold text-blue-700 uppercase tracking-wider mb-1">
                  Notatki koordynatora (widoczne dla serwisantów!)
                </label>
                <textarea
                  rows={2}
                  value={editCoordinatorNotes}
                  onChange={(e) => setEditCoordinatorNotes(e.target.value)}
                  placeholder="Wpisz instrukcje, notatki lub wskazówki techniczne dla serwisanta, który pojedzie na zlecenie..."
                  className="w-full text-xs border border-blue-200 bg-white rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 leading-relaxed text-blue-950"
                />
                <p className="text-[10px] text-blue-600 font-medium">Te notatki zostaną natychmiast wyświetlone serwisantom w ich widoku aktywnego zlecenia.</p>
              </div>

              {/* Technician Notes (Notatki od serwisantów) */}
              <div className="space-y-1 bg-slate-50 border border-slate-200 p-4 rounded-xl">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Notatki od serwisantów (Historia lub wiadomości od techników)
                </label>
                <textarea
                  rows={2}
                  value={editTechNotes}
                  onChange={(e) => setEditTechNotes(e.target.value)}
                  placeholder="Notatki i wiadomości wpisane przez serwisantów..."
                  className="w-full text-xs border border-slate-200 bg-white rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-slate-500/20 leading-relaxed text-slate-800"
                />
              </div>

              {/* Sekcja koniecznych części do wykonania */}
              <RequiredPartsEditor
                description={editRequiredPartsDescription}
                onChangeDescription={setEditRequiredPartsDescription}
                partsList={editRequiredPartsList}
                onChangePartsList={setEditRequiredPartsList}
                sparePartsCatalog={spareParts}
              />

              {/* Sekcja załączania i edycji rysunków technicznych PDF */}
              <TechnicalDrawingsManager
                drawings={editTechnicalDrawings}
                onChangeDrawings={setEditTechnicalDrawings}
                ticketTitle={`${editingTicket.id} - ${editingTicket.companyName}`}
              />

              {editingTicket.hasAssignmentRequest && (
                <div className="bg-amber-50 border border-amber-200 text-amber-950 rounded-xl p-4 flex flex-col gap-1.5 animate-pulse">
                  <div className="flex items-center gap-1.5 font-bold uppercase text-[10px] text-amber-700">
                    <AlertTriangle className="w-4 h-4 text-amber-600 fill-amber-150" />
                    Prośba o przypisanie od serwisanta
                  </div>
                  <p className="text-xs font-semibold">
                    Serwisant <span className="underline font-bold">{editingTicket.assignmentRequestTechName}</span> prosi o przypisanie do tego zlecenia.
                  </p>
                  <p className="text-xs italic bg-white/60 p-2 rounded border border-amber-100 leading-relaxed">
                    "{editingTicket.assignmentRequestMessage}"
                  </p>
                  <div className="flex justify-end gap-2 mt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await onAssignTicket(editingTicket.id, editingTicket.assignmentRequestTechId || '');
                          setEditingTicket(null);
                        } catch (err) {
                          alert("Błąd podczas przypisywania serwisanta.");
                        }
                      }}
                      className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] px-3 py-1.5 rounded-lg uppercase tracking-wider transition-all cursor-pointer"
                    >
                      Przypisz do {editingTicket.assignmentRequestTechName}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await onUpdateTicket(editingTicket.id, {
                            hasAssignmentRequest: false,
                            actorName: sessionName || 'Koordynator'
                          });
                          setEditingTicket(prev => prev ? { ...prev, hasAssignmentRequest: false } : null);
                        } catch (err) {
                          alert("Błąd podczas odrzucania prośby.");
                        }
                      }}
                      className="bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-[10px] px-3 py-1.5 rounded-lg uppercase tracking-wider transition-all cursor-pointer"
                    >
                      Odrzuć prośbę
                    </button>
                  </div>
                </div>
              )}

              {/* Pomoc Zdalna Block */}
              <div className="space-y-3 bg-violet-50/50 border border-violet-100 p-4 rounded-xl">
                <div className="flex items-center justify-between">
                  <label className="block text-[10px] font-bold text-violet-700 uppercase tracking-wider">
                    Pomoc Zdalna (Naprawa bez wyjazdu technika)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setEditIsRemoteHelp(!editIsRemoteHelp);
                      if (!editIsRemoteHelp && editRemoteHelpType === 'NONE') {
                        setEditRemoteHelpType('PHONE');
                      }
                    }}
                    className={`w-11 h-6 rounded-full transition-colors flex items-center p-0.5 cursor-pointer ${
                      editIsRemoteHelp ? 'bg-violet-600' : 'bg-slate-300'
                    }`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${
                      editIsRemoteHelp ? 'translate-x-5' : 'translate-x-0'
                    }`} />
                  </button>
                </div>

                {editIsRemoteHelp && (
                  <div className="space-y-3 pt-2 border-t border-violet-100 animate-fadeIn">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Typ pomocy zdalnej
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditRemoteHelpType('PHONE')}
                          className={`py-2 px-3 text-center text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                            editRemoteHelpType === 'PHONE'
                              ? 'bg-violet-600 text-white border-violet-700'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          Rozmowa telefoniczna
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditRemoteHelpType('REMOTE_CONNECTION')}
                          className={`py-2 px-3 text-center text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                            editRemoteHelpType === 'REMOTE_CONNECTION'
                              ? 'bg-violet-600 text-white border-violet-700'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          Połączenie zdalne (AnyDesk / PLC)
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Szczegóły / Logi procedury zdalnej
                      </label>
                      <textarea
                        rows={2}
                        value={editRemoteHelpDetails}
                        onChange={(e) => setEditRemoteHelpDetails(e.target.value)}
                        placeholder="Wpisz przebieg rozmowy, kody błędów usunięte zdalnie lub parametry połączenia zdalnego..."
                        className="w-full text-xs border border-violet-200 bg-white rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-violet-500/20 leading-relaxed text-violet-950"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Attachments / Photos */}
              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                  Zdjęcia i załączniki ({editAttachments.length})
                </label>
                
                <div className="grid grid-cols-4 gap-3">
                  {editAttachments.map((attach, idx) => (
                    <div key={idx} className="relative group aspect-square bg-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                      <img src={attach} alt="Załącznik" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleRemoveEditAttachment(idx)}
                        className="absolute top-1 right-1 bg-rose-600 hover:bg-rose-700 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Usuń zdjęcie"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}

                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50 rounded-lg aspect-square cursor-pointer transition-all">
                    <Image className="w-5 h-5 text-slate-400" />
                    <span className="text-[9px] text-slate-500 font-bold mt-1 uppercase">Dodaj foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleAddEditAttachment}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingTicket(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white px-5 py-2 rounded-lg text-xs font-bold shadow-md transition-colors cursor-pointer flex items-center gap-1.5 uppercase tracking-wider"
                >
                  {isSavingEdit ? 'Zapisywanie...' : 'Zapisz zmiany'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COORDINATOR PROTOCOL MANAGEMENT MODAL (EDITABLE CORRECTIONS) */}
      {viewingProtocolTicket && (
        <ServiceProtocolModal
          isOpen={!!viewingProtocolTicket}
          onClose={() => setViewingProtocolTicket(null)}
          ticket={viewingProtocolTicket}
          spareParts={spareParts}
          technicians={technicians}
          isEditable={true}
          onSaveCorrections={async (correctedData) => {
            const calculatedPartsCost = correctedData.usedParts.reduce((sum, item) => sum + item.priceNetto * item.quantity, 0);
            
            await onUpdateTicket(viewingProtocolTicket.id, {
              solution: correctedData.solution,
              workTimeMinutes: correctedData.workTimeMinutes,
              materialsCost: calculatedPartsCost,
              usedParts: correctedData.usedParts,
              travelDistance: correctedData.travelDistance,
              customServiceCost: correctedData.customServiceCost,
              protocolDate: correctedData.protocolDate,
              protocolLocation: correctedData.protocolLocation,
              serviceType: correctedData.serviceType,
              actorName: sessionName || 'Koordynator'
            });

            // Update local viewing state
            const freshTicket = tickets.find(t => t.id === viewingProtocolTicket.id);
            if (freshTicket) {
              setViewingProtocolTicket({
                ...freshTicket,
                ...correctedData,
                materialsCost: calculatedPartsCost
              });
            } else {
              setViewingProtocolTicket(null);
            }
          }}
        />
      )}

      {/* DEDICATED QUICK SLA ADJUSTMENT MODAL */}
      {slaEditingTicket && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-purple-600 rounded-xl">
                  <Sliders className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Ustalanie Czasu SLA dla Zgłoszenia</h3>
                  <p className="text-[10px] text-purple-200 font-mono">
                    ID: {getTicketIdentificationNumber(slaEditingTicket)} | {slaEditingTicket.companyName}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSlaEditingTicket(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSlaModal} className="p-5 space-y-4 overflow-y-auto custom-scrollbar">
              {/* Current SLA Status summary */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between text-xs flex-wrap gap-2">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Obecny Priorytet:</span>
                  <span className="font-bold text-slate-800">{slaEditingTicket.priority}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">SLA wg priorytetu:</span>
                  <span className="font-bold text-slate-800">
                    {slaEditingTicket.priority === 'CRITICAL' ? '4h' : slaEditingTicket.priority === 'HIGH' ? '24h' : slaEditingTicket.priority === 'MEDIUM' ? '48h' : '72h'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Status SLA:</span>
                  {getSLABadge(slaEditingTicket)}
                </div>
              </div>

              {/* SLA Mode Selection */}
              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                  Sposób kalkulacji limitu czasowego (SLA)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSlaEditType('PRIORITY')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      slaEditType === 'PRIORITY'
                        ? 'bg-purple-600 text-white border-purple-700 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-extrabold text-xs">Standardowy</div>
                    <div className="text-[9px] opacity-80 mt-0.5">Wg priorytetu ({slaEditingTicket.priority})</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSlaEditType('HOURS')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      slaEditType === 'HOURS'
                        ? 'bg-purple-600 text-white border-purple-700 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-extrabold text-xs">Liczba Godzin</div>
                    <div className="text-[9px] opacity-80 mt-0.5">Własny limit godzin</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSlaEditType('DEADLINE')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      slaEditType === 'DEADLINE'
                        ? 'bg-purple-600 text-white border-purple-700 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-extrabold text-xs">Aż do daty</div>
                    <div className="text-[9px] opacity-80 mt-0.5">Data i godzina</div>
                  </button>
                </div>
              </div>

              {/* Hours input option */}
              {slaEditType === 'HOURS' && (
                <div className="bg-purple-50/60 border border-purple-200 rounded-xl p-4 space-y-3 animate-fadeIn">
                  <label className="block text-[10px] font-bold text-purple-900 uppercase">
                    Podaj dedykowaną liczbę godzin SLA (od utworzenia zgłoszenia)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max="720"
                      value={slaHoursVal}
                      onChange={(e) => setSlaHoursVal(e.target.value)}
                      className="w-32 text-sm font-bold border border-purple-300 rounded-lg p-2.5 bg-white text-purple-950 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                    />
                    <span className="text-xs font-bold text-slate-700">godzin</span>
                  </div>

                  {/* Szybkie presety */}
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-purple-700 uppercase block">Szybki wybór:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: '+4h (Pilne)', val: '4' },
                        { label: '+8h (Dzień)', val: '8' },
                        { label: '+12h', val: '12' },
                        { label: '+24h (1 dzień)', val: '24' },
                        { label: '+48h (2 dni)', val: '48' },
                        { label: '+72h (3 dni)', val: '72' },
                        { label: '+120h (5 dni)', val: '120' }
                      ].map((p) => (
                        <button
                          key={p.val}
                          type="button"
                          onClick={() => setSlaHoursVal(p.val)}
                          className={`px-2.5 py-1 text-[10px] font-bold rounded border transition-all cursor-pointer ${
                            slaHoursVal === p.val
                              ? 'bg-purple-700 text-white border-purple-800'
                              : 'bg-white hover:bg-purple-100 text-purple-900 border-purple-200'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Deadline input option */}
              {slaEditType === 'DEADLINE' && (
                <div className="bg-purple-50/60 border border-purple-200 rounded-xl p-4 space-y-3 animate-fadeIn">
                  <label className="block text-[10px] font-bold text-purple-900 uppercase">
                    Wybierz dokładną datę i godzinę granicznego terminu SLA
                  </label>
                  <input
                    type="datetime-local"
                    value={slaDeadlineVal}
                    onChange={(e) => setSlaDeadlineVal(e.target.value)}
                    className="w-full text-xs font-bold border border-purple-300 rounded-lg p-2.5 bg-white text-purple-950 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                  />
                  <p className="text-[10px] text-purple-700">
                    SLA automatycznie obliczy różnicę w godzinach między datą rejestracji a wyznaczonym terminem.
                  </p>
                </div>
              )}

              {/* Optional Reason / Note */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                  Uzasadnienie ustalenia indywidualnego SLA (opcjonalnie)
                </label>
                <textarea
                  rows={2}
                  value={slaReasonVal}
                  onChange={(e) => setSlaReasonVal(e.target.value)}
                  placeholder="np. Wydłużono SLA ze względu na uzgodnienia z Klientem lub oczekiwanie na dostawę części z WAPRO..."
                  className="w-full text-xs border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500/20 leading-relaxed text-slate-800"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSlaEditingTicket(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isSavingSlaModal}
                  className="bg-purple-600 hover:bg-purple-700 disabled:bg-purple-300 text-white px-5 py-2 rounded-lg text-xs font-bold shadow-md transition-colors cursor-pointer flex items-center gap-1.5 uppercase tracking-wider"
                >
                  {isSavingSlaModal ? 'Zapisywanie SLA...' : 'Zapisz SLA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Technical Drawing Modal for List/Table view */}
      {viewingDrawingTicket && (
        <TechnicalDrawingModal
          isOpen={!!viewingDrawingTicket}
          onClose={() => setViewingDrawingTicket(null)}
          drawings={viewingDrawingTicket.technicalDrawings || []}
          ticketTitle={`${viewingDrawingTicket.id} - ${viewingDrawingTicket.companyName}`}
        />
      )}

      {/* Excel Parts Import Modal */}
      <ExcelPartsImportModal
        isOpen={isExcelImportModalOpen}
        onClose={() => setIsExcelImportModalOpen(false)}
        onImport={async (parts) => {
          if (onBulkImportSpareParts) {
            return await onBulkImportSpareParts(parts);
          }
          const res = await fetch('/api/spare-parts/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(parts)
          });
          if (!res.ok) throw new Error('Błąd serwera podczas importu.');
          const data = await res.json();
          onRefreshSpareParts();
          return data;
        }}
        onSuccess={() => {
          onRefreshSpareParts();
        }}
      />
    </div>
  );
}
