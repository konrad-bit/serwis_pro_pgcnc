import React, { useState, useMemo } from 'react';
import { 
  Wrench, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle, 
  Truck, 
  PackageCheck, 
  Search, 
  Filter, 
  Edit3, 
  Save, 
  User, 
  Building2, 
  FileText, 
  ArrowUpRight, 
  RefreshCw, 
  Plus, 
  ChevronRight, 
  AlertCircle,
  X,
  Eye,
  ShieldCheck,
  Cpu,
  Layers,
  Printer,
  Download,
  Boxes,
  Check,
  RotateCcw,
  Sparkles,
  ChevronDown
} from 'lucide-react';
import { Ticket, RequiredPartItem, PartFulfillmentStatus, PartPurpose, Technician } from '../types';

interface RequiredPartsDashboardProps {
  tickets: Ticket[];
  technicians: Technician[];
  onUpdateTicket: (updatedTicket: Ticket) => void;
  onOpenTicketDetails?: (ticket: Ticket) => void;
  onOpenTechnicalDrawing?: (ticket: Ticket) => void;
  currentCoordinatorName?: string;
}

export interface FlatPartRecord {
  part: RequiredPartItem;
  ticket: Ticket;
  technicianName: string;
}

// Config for internal company production statuses
const STATUS_CONFIG: Record<PartFulfillmentStatus, { label: string; badgeBg: string; textColor: string; borderColor: string; icon: any; step: number }> = {
  PENDING: {
    label: 'Zaplanowano w Hali CNC',
    badgeBg: 'bg-amber-100',
    textColor: 'text-amber-900',
    borderColor: 'border-amber-300',
    icon: Clock,
    step: 1
  },
  IN_PRODUCTION: {
    label: 'W trakcie obróbki / montażu',
    badgeBg: 'bg-indigo-100',
    textColor: 'text-indigo-900',
    borderColor: 'border-indigo-300',
    icon: Cpu,
    step: 2
  },
  QUALITY_CHECK: {
    label: 'Kontrola Jakości KJ',
    badgeBg: 'bg-yellow-100',
    textColor: 'text-yellow-900',
    borderColor: 'border-yellow-400',
    icon: ShieldCheck,
    step: 3
  },
  READY: {
    label: 'Gotowe na magazynie PGCNC',
    badgeBg: 'bg-emerald-100',
    textColor: 'text-emerald-900',
    borderColor: 'border-emerald-300',
    icon: PackageCheck,
    step: 4
  },
  IN_TRANSIT: {
    label: 'W transporcie do klienta',
    badgeBg: 'bg-purple-100',
    textColor: 'text-purple-900',
    borderColor: 'border-purple-300',
    icon: Truck,
    step: 5
  },
  DELIVERED_ON_SITE: {
    label: 'Zamontowane i przetestowane u klienta',
    badgeBg: 'bg-teal-100',
    textColor: 'text-teal-900',
    borderColor: 'border-teal-300',
    icon: CheckCircle2,
    step: 6
  },
  ORDERED: {
    label: 'Zamówienie podwykonawcze / komponent',
    badgeBg: 'bg-blue-100',
    textColor: 'text-blue-900',
    borderColor: 'border-blue-300',
    icon: Boxes,
    step: 2
  },
  CANCELLED: {
    label: 'Anulowane Zlecenie',
    badgeBg: 'bg-slate-100',
    textColor: 'text-slate-700',
    borderColor: 'border-slate-300',
    icon: X,
    step: 0
  }
};

const PURPOSE_CONFIG: Record<PartPurpose, { label: string; badgeClass: string; icon: any }> = {
  PODMIANA: {
    label: 'Podmiana Serwisowa',
    badgeClass: 'bg-rose-600 text-white border-rose-700',
    icon: RotateCcw
  },
  MODERNIZACJA: {
    label: 'Modernizacja Maszyny',
    badgeClass: 'bg-purple-600 text-white border-purple-700',
    icon: Sparkles
  },
  NOWY_MONTAŻ: {
    label: 'Nowy Montaż / Rozbudowa',
    badgeClass: 'bg-teal-600 text-white border-teal-700',
    icon: Layers
  }
};

export default function RequiredPartsDashboard({
  tickets,
  technicians,
  onUpdateTicket,
  onOpenTicketDetails,
  onOpenTechnicalDrawing,
  currentCoordinatorName = 'Koordynator PGCNC'
}: RequiredPartsDashboardProps) {
  // Filters & State
  const [searchTerm, setSearchTerm] = useState('');
  const [purposeFilter, setPurposeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [qcFilter, setQcFilter] = useState<string>('ALL');
  const [timeFilter, setTimeFilter] = useState<string>('ALL');
  const [ticketFilter, setTicketFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [viewMode, setViewMode] = useState<'CARDS' | 'TABLE'>('CARDS');

  // Currently editing item state
  const [editingPartId, setEditingPartId] = useState<string | null>(null);
  const [tempStatus, setTempStatus] = useState<PartFulfillmentStatus>('PENDING');
  const [tempPurpose, setTempPurpose] = useState<PartPurpose>('PODMIANA');
  const [tempOrderNo, setTempOrderNo] = useState<string>('');
  const [tempDrawingNo, setTempDrawingNo] = useState<string>('');
  const [tempMachineModel, setTempMachineModel] = useState<string>('');
  const [tempMachineSerial, setTempMachineSerial] = useState<string>('');
  const [tempQcPassed, setTempQcPassed] = useState<boolean>(false);
  const [tempQcInspector, setTempQcInspector] = useState<string>('');
  const [tempQcNotes, setTempQcNotes] = useState<string>('');
  const [tempDescription, setTempDescription] = useState<string>('');
  const [tempDate, setTempDate] = useState<string>('');

  // New Part Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newPartTicketId, setNewPartTicketId] = useState<string>(tickets[0]?.id || '');
  const [newPartName, setNewPartName] = useState('');
  const [newPartPurpose, setNewPartPurpose] = useState<PartPurpose>('PODMIANA');
  const [newPartQty, setNewPartQty] = useState(1);
  const [newPartUnit, setNewPartUnit] = useState('szt.');
  const [newPartOrderNo, setNewPartOrderNo] = useState(`ZP-2026/${Math.floor(100 + Math.random() * 900)}`);
  const [newPartDrawingNo, setNewPartDrawingNo] = useState('');
  const [newPartMachineModel, setNewPartMachineModel] = useState('');
  const [newPartMachineSerial, setNewPartMachineSerial] = useState('');
  const [newPartNotes, setNewPartNotes] = useState('');
  const [newPartCompletionDate, setNewPartCompletionDate] = useState('');

  // Protocol Print Preview Modal State
  const [showProtocolModal, setShowProtocolModal] = useState(false);
  const [protocolRecord, setProtocolRecord] = useState<FlatPartRecord | null>(null);

  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Flatten parts list from all tickets
  const allPartRecords = useMemo(() => {
    const records: FlatPartRecord[] = [];

    tickets.forEach((ticket) => {
      // Check if ticket has structured parts
      if (ticket.requiredPartsList && ticket.requiredPartsList.length > 0) {
        ticket.requiredPartsList.forEach((part) => {
          const tech = technicians.find(t => t.id === ticket.assignedTechnicianId);
          records.push({
            part,
            ticket,
            technicianName: tech ? tech.name : 'Brak przypisania'
          });
        });
      } else if (ticket.requiredPartsDescription) {
        // Synthetic entry if only text description was provided
        const synthPart: RequiredPartItem = {
          id: `synth-${ticket.id}`,
          name: ticket.requiredPartsDescription.slice(0, 60) + (ticket.requiredPartsDescription.length > 60 ? '...' : ''),
          quantity: 1,
          unit: 'kpl.',
          notes: ticket.requiredPartsDescription,
          partPurpose: 'PODMIANA',
          productionOrderNo: `ZP-${ticket.id.slice(-4)}`,
          status: 'PENDING',
          machineModel: ticket.machineSerialNumber ? `Maszyna S/N: ${ticket.machineSerialNumber}` : 'Sprzęt PGCNC',
          machineSerialNo: ticket.machineSerialNumber || undefined,
          statusDescription: 'Opis podzespołu ze zgłoszenia',
          updatedAt: ticket.createdAt
        };
        const tech = technicians.find(t => t.id === ticket.assignedTechnicianId);
        records.push({
          part: synthPart,
          ticket,
          technicianName: tech ? tech.name : 'Brak przypisania'
        });
      }
    });

    return records;
  }, [tickets, technicians]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    return allPartRecords.filter(({ part, ticket, technicianName }) => {
      // Search term
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchName = part.name.toLowerCase().includes(query);
        const matchOrderNo = (part.productionOrderNo || '').toLowerCase().includes(query);
        const matchDrawing = (part.drawingNumber || '').toLowerCase().includes(query);
        const matchMachine = (part.machineModel || '').toLowerCase().includes(query);
        const matchSerial = (part.machineSerialNo || '').toLowerCase().includes(query);
        const matchTicket = ticket.id.toLowerCase().includes(query);
        const matchCompany = ticket.companyName.toLowerCase().includes(query);
        const matchTech = technicianName.toLowerCase().includes(query);

        if (!matchName && !matchOrderNo && !matchDrawing && !matchMachine && !matchSerial && !matchTicket && !matchCompany && !matchTech) {
          return false;
        }
      }

      // Purpose Filter (PODMIANA vs MODERNIZACJA)
      if (purposeFilter !== 'ALL') {
        const pPurpose = part.partPurpose || 'PODMIANA';
        if (pPurpose !== purposeFilter) return false;
      }

      // Status filter
      if (statusFilter !== 'ALL') {
        const currentPartStatus = part.status || 'PENDING';
        if (currentPartStatus !== statusFilter) return false;
      }

      // QC Filter
      if (qcFilter !== 'ALL') {
        if (qcFilter === 'PASSED' && !part.qcPassed) return false;
        if (qcFilter === 'PENDING' && part.qcPassed) return false;
      }

      // Ticket filter
      if (ticketFilter !== 'ALL' && ticket.id !== ticketFilter) {
        return false;
      }

      // Time filter
      if (timeFilter !== 'ALL') {
        if (!part.estimatedCompletionDate) {
          if (timeFilter === 'NO_DATE') return true;
          return false;
        }

        const estDate = new Date(part.estimatedCompletionDate).getTime();
        const now = Date.now();
        const diffHours = (estDate - now) / (1000 * 60 * 60);

        if (timeFilter === 'OVERDUE') {
          return estDate < now && (part.status || 'PENDING') !== 'DELIVERED_ON_SITE' && (part.status || 'PENDING') !== 'READY';
        }
        if (timeFilter === 'TODAY') {
          return diffHours >= 0 && diffHours <= 24;
        }
        if (timeFilter === 'NEXT_48H') {
          return diffHours >= 0 && diffHours <= 48;
        }
      }

      // Date Range Filter
      if (dateFrom || dateTo) {
        if (!part.estimatedCompletionDate) return false;
        const estTime = new Date(part.estimatedCompletionDate).getTime();

        if (dateFrom) {
          const fromTime = new Date(`${dateFrom}T00:00:00`).getTime();
          if (estTime < fromTime) return false;
        }

        if (dateTo) {
          const toTime = new Date(`${dateTo}T23:59:59.999`).getTime();
          if (estTime > toTime) return false;
        }
      }

      return true;
    });
  }, [allPartRecords, searchTerm, purposeFilter, statusFilter, qcFilter, timeFilter, ticketFilter, dateFrom, dateTo]);

  // Statistics for PGCNC Production
  const stats = useMemo(() => {
    const total = allPartRecords.length;
    const replacements = allPartRecords.filter(r => (r.part.partPurpose || 'PODMIANA') === 'PODMIANA').length;
    const modernizations = allPartRecords.filter(r => r.part.partPurpose === 'MODERNIZACJA').length;
    
    const inProduction = allPartRecords.filter(r => (r.part.status || 'PENDING') === 'IN_PRODUCTION' || (r.part.status || 'PENDING') === 'PENDING').length;
    const qualityCheck = allPartRecords.filter(r => r.part.status === 'QUALITY_CHECK').length;
    const readyForClient = allPartRecords.filter(r => r.part.status === 'READY' || r.part.status === 'IN_TRANSIT').length;
    const installed = allPartRecords.filter(r => r.part.status === 'DELIVERED_ON_SITE').length;

    const qcPassedCount = allPartRecords.filter(r => r.part.qcPassed).length;

    const now = Date.now();
    const overdue = allPartRecords.filter(r => {
      if (!r.part.estimatedCompletionDate) return false;
      const t = new Date(r.part.estimatedCompletionDate).getTime();
      return t < now && (r.part.status || 'PENDING') !== 'DELIVERED_ON_SITE' && (r.part.status || 'PENDING') !== 'READY';
    }).length;

    return { total, replacements, modernizations, inProduction, qualityCheck, readyForClient, installed, qcPassedCount, overdue };
  }, [allPartRecords]);

  // Start editing a specific manufactured part
  const handleStartEditing = (record: FlatPartRecord) => {
    setEditingPartId(record.part.id);
    setTempStatus(record.part.status || 'PENDING');
    setTempPurpose(record.part.partPurpose || 'PODMIANA');
    setTempOrderNo(record.part.productionOrderNo || `ZP-2026/${Math.floor(100 + Math.random() * 900)}`);
    setTempDrawingNo(record.part.drawingNumber || '');
    setTempMachineModel(record.part.machineModel || record.ticket.machineSerialNumber || '');
    setTempMachineSerial(record.part.machineSerialNo || record.ticket.machineSerialNumber || '');
    setTempQcPassed(record.part.qcPassed || false);
    setTempQcInspector(record.part.qcInspector || currentCoordinatorName);
    setTempQcNotes(record.part.qcNotes || '');
    setTempDescription(record.part.statusDescription || '');
    
    if (record.part.estimatedCompletionDate) {
      try {
        const d = new Date(record.part.estimatedCompletionDate);
        setTempDate(d.toISOString().slice(0, 16));
      } catch (e) {
        setTempDate('');
      }
    } else {
      const tomorrow = new Date(Date.now() + 48 * 60 * 60 * 1000);
      tomorrow.setHours(12, 0, 0, 0);
      setTempDate(tomorrow.toISOString().slice(0, 16));
    }
  };

  // Quick Status Transition helper
  const handleQuickStatusUpdate = (record: FlatPartRecord, newStatus: PartFulfillmentStatus, setQcPassedValue?: boolean) => {
    const { part, ticket } = record;
    let updatedList = ticket.requiredPartsList ? [...ticket.requiredPartsList] : [];

    const existingIndex = updatedList.findIndex(p => p.id === part.id);
    const updatedPartItem: RequiredPartItem = {
      ...part,
      status: newStatus,
      qcPassed: setQcPassedValue !== undefined ? setQcPassedValue : part.qcPassed,
      qcInspector: setQcPassedValue ? (part.qcInspector || currentCoordinatorName) : part.qcInspector,
      updatedAt: new Date().toISOString(),
      assignedCoordinator: currentCoordinatorName
    };

    if (existingIndex >= 0) {
      updatedList[existingIndex] = updatedPartItem;
    } else {
      updatedList.push(updatedPartItem);
    }

    const statusLabel = STATUS_CONFIG[newStatus]?.label || newStatus;
    const newHistoryItem = {
      id: `H-PART-${Date.now()}`,
      timestamp: new Date().toISOString(),
      status: ticket.status,
      note: `[Produkcja PGCNC] Zmiana statusu części "${part.name}": ${statusLabel}.${setQcPassedValue ? ' Kontrola jakości KJ zaliczona.' : ''}`,
      actor: `Dział Produkcji PGCNC (${currentCoordinatorName})`
    };

    const updatedTicket: Ticket = {
      ...ticket,
      requiredPartsList: updatedList,
      updatedAt: new Date().toISOString(),
      history: [newHistoryItem, ...(ticket.history || [])]
    };

    onUpdateTicket(updatedTicket);
    setSuccessToast(`Zaktualizowano status części "${part.name}" -> ${statusLabel}`);
    setTimeout(() => setSuccessToast(null), 3500);
  };

  // Save full edits
  const handleSavePartChanges = (record: FlatPartRecord) => {
    const { part, ticket } = record;
    let updatedList = ticket.requiredPartsList ? [...ticket.requiredPartsList] : [];

    const existingIndex = updatedList.findIndex(p => p.id === part.id);

    const updatedPartItem: RequiredPartItem = {
      ...part,
      status: tempStatus,
      partPurpose: tempPurpose,
      productionOrderNo: tempOrderNo.trim() || undefined,
      drawingNumber: tempDrawingNo.trim() || undefined,
      machineModel: tempMachineModel.trim() || undefined,
      machineSerialNo: tempMachineSerial.trim() || undefined,
      qcPassed: tempQcPassed,
      qcInspector: tempQcPassed ? (tempQcInspector || currentCoordinatorName) : undefined,
      qcNotes: tempQcNotes.trim() || undefined,
      statusDescription: tempDescription.trim() || undefined,
      estimatedCompletionDate: tempDate ? new Date(tempDate).toISOString() : undefined,
      updatedAt: new Date().toISOString(),
      assignedCoordinator: currentCoordinatorName
    };

    if (existingIndex >= 0) {
      updatedList[existingIndex] = updatedPartItem;
    } else {
      updatedList.push(updatedPartItem);
    }

    const formattedDate = tempDate ? new Date(tempDate).toLocaleString('pl-PL') : 'brak daty';
    const statusLabel = STATUS_CONFIG[tempStatus]?.label || tempStatus;
    
    const newHistoryItem = {
      id: `H-PART-${Date.now()}`,
      timestamp: new Date().toISOString(),
      status: ticket.status,
      note: `[Produkcja PGCNC] Zaktualizowano dane zlecenia "${part.name}" (ZP: ${tempOrderNo || 'brak'}). Status: ${statusLabel}. Termin: ${formattedDate}. KJ: ${tempQcPassed ? 'TAK' : 'NIE'}.`,
      actor: `Dział Produkcji PGCNC (${currentCoordinatorName})`
    };

    const updatedTicket: Ticket = {
      ...ticket,
      requiredPartsList: updatedList,
      updatedAt: new Date().toISOString(),
      history: [newHistoryItem, ...(ticket.history || [])]
    };

    onUpdateTicket(updatedTicket);

    setEditingPartId(null);
    setSuccessToast(`Zapisano zmiany części "${part.name}" dla zgłoszenia ${ticket.id}`);
    setTimeout(() => setSuccessToast(null), 3500);
  };

  // Create New Manufactured Part
  const handleAddNewManufacturedPart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartName.trim() || !newPartTicketId) {
      alert("Proszę podać nazwę części oraz wybrać zgłoszenie.");
      return;
    }

    const targetTicket = tickets.find(t => t.id === newPartTicketId);
    if (!targetTicket) return;

    const newPartItem: RequiredPartItem = {
      id: `PART-PG-${Date.now()}`,
      name: newPartName.trim(),
      quantity: newPartQty,
      unit: newPartUnit,
      notes: newPartNotes.trim() || undefined,
      partPurpose: newPartPurpose,
      productionOrderNo: newPartOrderNo.trim() || undefined,
      drawingNumber: newPartDrawingNo.trim() || undefined,
      machineModel: newPartMachineModel.trim() || targetTicket.machineSerialNumber || undefined,
      machineSerialNo: newPartMachineSerial.trim() || targetTicket.machineSerialNumber || undefined,
      status: 'PENDING',
      qcPassed: false,
      estimatedCompletionDate: newPartCompletionDate ? new Date(newPartCompletionDate).toISOString() : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
      assignedCoordinator: currentCoordinatorName
    };

    const updatedList = targetTicket.requiredPartsList ? [...targetTicket.requiredPartsList, newPartItem] : [newPartItem];

    const newHistoryItem = {
      id: `H-PART-NEW-${Date.now()}`,
      timestamp: new Date().toISOString(),
      status: targetTicket.status,
      note: `[Produkcja PGCNC] Dodano nowe zlecenie produkcji własnej: "${newPartName}" (Zlecenie: ${newPartOrderNo}, Cel: ${PURPOSE_CONFIG[newPartPurpose].label}).`,
      actor: `Dział Produkcji PGCNC (${currentCoordinatorName})`
    };

    const updatedTicket: Ticket = {
      ...targetTicket,
      requiredPartsList: updatedList,
      updatedAt: new Date().toISOString(),
      history: [newHistoryItem, ...(targetTicket.history || [])]
    };

    onUpdateTicket(updatedTicket);

    // Reset Form
    setNewPartName('');
    setNewPartNotes('');
    setNewPartDrawingNo('');
    setNewPartMachineModel('');
    setNewPartMachineSerial('');
    setShowAddModal(false);

    setSuccessToast(`Dodano zlecenie produkcji części: "${newPartName}" (ZP: ${newPartOrderNo})`);
    setTimeout(() => setSuccessToast(null), 3500);
  };

  // Render Time remaining badge
  const renderTimeRemaining = (dateStr?: string, status?: PartFulfillmentStatus) => {
    if (!dateStr) {
      return (
        <span className="text-[10px] text-slate-400 italic bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
          Brak daty obróbki
        </span>
      );
    }

    const est = new Date(dateStr).getTime();
    const now = Date.now();
    const diffHours = (est - now) / (1000 * 60 * 60);

    if (status === 'DELIVERED_ON_SITE' || status === 'READY') {
      return (
        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          Odbiór gotowy
        </span>
      );
    }

    if (diffHours < 0) {
      const overdueHours = Math.abs(Math.round(diffHours));
      return (
        <span className="text-[10px] font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded border border-rose-300 flex items-center gap-1 animate-pulse" title="Przekroczono planowany czas produkcji/montażu!">
          <AlertTriangle className="w-3 h-3 text-rose-600" />
          Opóźnienie {overdueHours > 24 ? `${Math.floor(overdueHours / 24)} d.` : `${overdueHours}h`}
        </span>
      );
    }

    if (diffHours <= 24) {
      return (
        <span className="text-[10px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded border border-amber-300 flex items-center gap-1">
          <Clock className="w-3 h-3 text-amber-600" />
          Plan dzisiaj ({Math.round(diffHours)}h)
        </span>
      );
    }

    const days = Math.floor(diffHours / 24);
    return (
      <span className="text-[10px] font-bold text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 flex items-center gap-1">
        <Calendar className="w-3 h-3 text-blue-600" />
        Za {days} dni ({new Date(dateStr).toLocaleDateString('pl-PL')})
      </span>
    );
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      
      {/* Success Toast */}
      {successToast && (
        <div className="bg-emerald-600 text-white p-3.5 px-5 rounded-xl shadow-lg flex items-center justify-between font-bold text-xs animate-bounce">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-200" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast(null)} className="hover:opacity-80">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Banner - Company Manufactured Parts & Modernization */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-6 shadow-xl border border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500 text-slate-950 rounded-xl shadow-md">
              <Cpu className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-black font-display tracking-tight text-white">
                  Monitor Części Produkcji Własnej PGCNC
                </h2>
                <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-2xs">
                  Dział Produkcji & Modernizacji Maszyn
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Nadzór nad podzespołami produkowanymi w zakładzie PGCNC: podmiany serwisowe u klientów oraz montaż do modernizacji maszyn.
              </p>
            </div>
          </div>
        </div>

        {/* Header Action & Quick Stats */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            onClick={() => setShowAddModal(true)}
            className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs px-4 py-3 rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer transform active:scale-95"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Nowe Zlecenie Części PGCNC</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 p-3.5 rounded-xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase">Ogółem Zlecenia PG</span>
            <Boxes className="w-4 h-4 text-slate-400" />
          </div>
          <span className="text-2xl font-black text-slate-900 font-mono block mt-1">{stats.total}</span>
          <span className="text-[10px] text-slate-500 font-medium">Elementy własne</span>
        </div>

        <div className="bg-rose-50/70 border border-rose-200 p-3.5 rounded-xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-rose-800 uppercase">Podmiany Serwisowe</span>
            <RotateCcw className="w-4 h-4 text-rose-600" />
          </div>
          <span className="text-2xl font-black text-rose-950 font-mono block mt-1">{stats.replacements}</span>
          <span className="text-[10px] text-rose-700 font-medium">Serwisowe podmiany</span>
        </div>

        <div className="bg-purple-50/70 border border-purple-200 p-3.5 rounded-xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-purple-800 uppercase">Modernizacje Maszyn</span>
            <Sparkles className="w-4 h-4 text-purple-600" />
          </div>
          <span className="text-2xl font-black text-purple-950 font-mono block mt-1">{stats.modernizations}</span>
          <span className="text-[10px] text-purple-700 font-medium">Upgrady / Modernizacje</span>
        </div>

        <div className="bg-indigo-50/70 border border-indigo-200 p-3.5 rounded-xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-indigo-800 uppercase">Obróbka CNC & KJ</span>
            <Cpu className="w-4 h-4 text-indigo-600" />
          </div>
          <span className="text-2xl font-black text-indigo-950 font-mono block mt-1">{stats.inProduction + stats.qualityCheck}</span>
          <span className="text-[10px] text-indigo-700 font-medium">W trakcie tworzenia</span>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200 p-3.5 rounded-xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-emerald-800 uppercase">Gotowe / Montaż</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <span className="text-2xl font-black text-emerald-950 font-mono block mt-1">{stats.readyForClient + stats.installed}</span>
          <span className="text-[10px] text-emerald-700 font-medium">Zdalne / U klienta</span>
        </div>

        <div className={`border p-3.5 rounded-xl shadow-2xs ${
          stats.overdue > 0 ? 'bg-rose-100 border-rose-300 text-rose-900 animate-pulse' : 'bg-slate-50 border-slate-200 text-slate-600'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase">Opóźnienia</span>
            <AlertTriangle className={`w-4 h-4 ${stats.overdue > 0 ? 'text-rose-600' : 'text-slate-400'}`} />
          </div>
          <span className={`text-2xl font-black font-mono block mt-1 ${stats.overdue > 0 ? 'text-rose-950' : 'text-slate-700'}`}>
            {stats.overdue}
          </span>
          <span className="text-[10px] font-medium">Przekroczony czas</span>
        </div>
      </div>

      {/* Toolbar & Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        
        {/* Cel części - Primary Purpose Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3 overflow-x-auto custom-scrollbar">
          <span className="text-xs font-black uppercase text-slate-500 mr-2 flex items-center gap-1 shrink-0">
            <Filter className="w-3.5 h-3.5 text-blue-600" />
            Cel Części:
          </span>

          <button
            onClick={() => setPurposeFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
              purposeFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Wszystkie ({allPartRecords.length})
          </button>

          <button
            onClick={() => setPurposeFilter('PODMIANA')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
              purposeFilter === 'PODMIANA'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Podmiana Serwisowa ({stats.replacements})</span>
          </button>

          <button
            onClick={() => setPurposeFilter('MODERNIZACJA')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
              purposeFilter === 'MODERNIZACJA'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Modernizacja Maszyny ({stats.modernizations})</span>
          </button>

          <button
            onClick={() => setPurposeFilter('NOWY_MONTAŻ')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
              purposeFilter === 'NOWY_MONTAŻ'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Nowy Montaż</span>
          </button>
        </div>

        {/* Secondary Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3 items-center">
          
          {/* Search box */}
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Szukaj: nazwa części, ZP-2026/..., rysunek, model maszyny..."
              className="w-full pl-9 pr-8 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 bg-slate-50/50"
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>

          {/* Status filter */}
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full text-xs border border-slate-200 rounded-xl p-2 bg-slate-50 font-bold text-slate-800 cursor-pointer"
            >
              <option value="ALL">Wszystkie etapy obróbki i montażu</option>
              <option value="PENDING">Zaplanowano w Hali CNC</option>
              <option value="IN_PRODUCTION">W trakcie obróbki / montażu PGCNC</option>
              <option value="QUALITY_CHECK">Kontrola Jakości (KJ)</option>
              <option value="READY">Gotowe na magazynie PGCNC</option>
              <option value="IN_TRANSIT">W transporcie do klienta</option>
              <option value="DELIVERED_ON_SITE">Zamontowane u klienta</option>
              <option value="CANCELLED">Anulowane</option>
            </select>
          </div>

          {/* Quality Control Filter */}
          <div className="md:col-span-3">
            <select
              value={qcFilter}
              onChange={(e) => setQcFilter(e.target.value)}
              className="w-full text-xs border border-slate-200 rounded-xl p-2 bg-slate-50 font-bold text-slate-800 cursor-pointer"
            >
              <option value="ALL">Wszystkie stany Kontroli Jakości (KJ)</option>
              <option value="PASSED">✅ Kontrola KJ Zaliczona ({stats.qcPassedCount})</option>
              <option value="PENDING">⏳ Oczekuje na pomiary KJ</option>
            </select>
          </div>

          {/* View Toggle */}
          <div className="md:col-span-2 flex justify-end">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              <button
                onClick={() => setViewMode('CARDS')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  viewMode === 'CARDS'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Karty
              </button>
              <button
                onClick={() => setViewMode('TABLE')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  viewMode === 'TABLE'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Tabela
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Records List / View */}
      {filteredRecords.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3 shadow-2xs">
          <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
            <Cpu className="w-6 h-6" />
          </div>
          <h3 className="font-extrabold text-slate-800 text-base font-display">Brak pozycji spełniających kryteria</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Nie znaleziono części własnej produkcji PGCNC w wybranej kategorii. Zmień filtry lub dodaj nowe zlecenie produkcji.
          </p>
          <button
            onClick={() => {
              setSearchTerm('');
              setPurposeFilter('ALL');
              setStatusFilter('ALL');
              setQcFilter('ALL');
            }}
            className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
          >
            Wyczyść wszystkie filtry
          </button>
        </div>
      ) : viewMode === 'CARDS' ? (
        /* GRID CARDS VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRecords.map((record) => {
            const { part, ticket, technicianName } = record;
            const isEditing = editingPartId === part.id;
            const statusInfo = STATUS_CONFIG[part.status || 'PENDING'];
            const purposeInfo = PURPOSE_CONFIG[part.partPurpose || 'PODMIANA'];
            const StatusIcon = statusInfo.icon;
            const PurposeIcon = purposeInfo.icon;

            return (
              <div 
                key={`${ticket.id}-${part.id}`}
                className={`bg-white rounded-2xl border transition-all duration-200 hover:shadow-md flex flex-col justify-between overflow-hidden relative ${
                  part.qcPassed ? 'border-slate-300 ring-1 ring-emerald-400/20' : 'border-slate-200'
                }`}
              >
                {/* Card Top Header */}
                <div className="p-4 space-y-3 border-b border-slate-100 bg-slate-50/50">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black border uppercase tracking-wider ${purposeInfo.badgeClass}`}>
                          <PurposeIcon className="w-3 h-3" />
                          {purposeInfo.label}
                        </span>

                        {part.productionOrderNo && (
                          <span className="bg-slate-900 text-white font-mono text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-2xs">
                            {part.productionOrderNo}
                          </span>
                        )}

                        {part.qcPassed ? (
                          <span className="bg-emerald-100 text-emerald-900 border border-emerald-300 font-extrabold text-[10px] px-2 py-0.5 rounded-md flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3 text-emerald-600" />
                            KJ PASSED
                          </span>
                        ) : (
                          <span className="bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-[10px] px-2 py-0.5 rounded-md flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-600" />
                            KJ Oczekuje
                          </span>
                        )}
                      </div>

                      <h3 className="font-extrabold text-slate-900 text-sm leading-snug line-clamp-2 mt-1">
                        {part.name}
                      </h3>
                    </div>

                    <span className="text-xs font-black bg-blue-50 text-blue-900 border border-blue-200 px-2 py-1 rounded-lg shrink-0 font-mono">
                      {part.quantity} {part.unit || 'szt.'}
                    </span>
                  </div>

                  {/* Machine & Ticket Context */}
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200/80 text-xs space-y-1">
                    <div className="flex items-center justify-between text-slate-600 font-semibold">
                      <span className="flex items-center gap-1.5 text-slate-900 font-bold truncate">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {ticket.companyName}
                      </span>
                      <button
                        onClick={() => onOpenTicketDetails && onOpenTicketDetails(ticket)}
                        className="text-[10px] font-black text-blue-600 hover:text-blue-800 hover:underline shrink-0"
                      >
                        ZG #{ticket.id}
                      </button>
                    </div>

                    {(part.machineModel || part.machineSerialNo) && (
                      <div className="text-[11px] font-bold text-indigo-900 flex items-center gap-1 bg-indigo-50/80 px-2 py-0.5 rounded">
                        <Cpu className="w-3 h-3 text-indigo-600 shrink-0" />
                        <span className="truncate">
                          Maszyna: {part.machineModel || 'PGCNC'} {part.machineSerialNo ? `(S/N: ${part.machineSerialNo})` : ''}
                        </span>
                      </div>
                    )}

                    {part.drawingNumber && (
                      <div className="text-[10px] text-slate-500 font-mono flex items-center justify-between">
                        <span>Rysunek: <strong className="text-slate-800">{part.drawingNumber}</strong></span>
                        {onOpenTechnicalDrawing && (
                          <button
                            onClick={() => onOpenTechnicalDrawing(ticket)}
                            className="text-[9px] font-bold text-blue-600 hover:underline flex items-center gap-0.5 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" /> Zobacz Rysunek
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Main Content / Edit Mode */}
                <div className="p-4 space-y-3 flex-1">
                  {isEditing ? (
                    /* EDIT MODE FORM */
                    <div className="space-y-3 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                      <div className="font-bold text-slate-800 text-[11px] uppercase tracking-wider flex items-center gap-1">
                        <Edit3 className="w-3.5 h-3.5 text-amber-600" /> Edycja Podzespołu PGCNC
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block">Cel części:</label>
                          <select
                            value={tempPurpose}
                            onChange={(e) => setTempPurpose(e.target.value as PartPurpose)}
                            className="w-full text-xs font-bold p-1.5 border border-slate-300 rounded bg-white"
                          >
                            <option value="PODMIANA">Podmiana Serwisowa</option>
                            <option value="MODERNIZACJA">Modernizacja Maszyny</option>
                            <option value="NOWY_MONTAŻ">Nowy Montaż</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block">Status etapu:</label>
                          <select
                            value={tempStatus}
                            onChange={(e) => setTempStatus(e.target.value as PartFulfillmentStatus)}
                            className="w-full text-xs font-bold p-1.5 border border-slate-300 rounded bg-white"
                          >
                            <option value="PENDING">Zaplanowano w Hali CNC</option>
                            <option value="IN_PRODUCTION">W obróbce / montażu PG</option>
                            <option value="QUALITY_CHECK">Kontrola Jakości KJ</option>
                            <option value="READY">Gotowa na magazynie PG</option>
                            <option value="IN_TRANSIT">W transporcie</option>
                            <option value="DELIVERED_ON_SITE">Zamontowana u klienta</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block">Nr Zlecenia ZP:</label>
                          <input
                            type="text"
                            value={tempOrderNo}
                            onChange={(e) => setTempOrderNo(e.target.value)}
                            placeholder="ZP-2026/..."
                            className="w-full text-xs p-1.5 border border-slate-300 rounded bg-white"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block">Nr Rysunku PG:</label>
                          <input
                            type="text"
                            value={tempDrawingNo}
                            onChange={(e) => setTempDrawingNo(e.target.value)}
                            placeholder="RYS-PG-..."
                            className="w-full text-xs p-1.5 border border-slate-300 rounded bg-white"
                          />
                        </div>
                      </div>

                      {/* Quality Control Checkbox */}
                      <div className="bg-emerald-50 p-2 rounded-lg border border-emerald-200 space-y-1.5">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-emerald-900 text-[11px]">
                          <input
                            type="checkbox"
                            checked={tempQcPassed}
                            onChange={(e) => setTempQcPassed(e.target.checked)}
                            className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                          />
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                          <span>Kontrola Jakości (KJ) ZALICZONA</span>
                        </label>
                        {tempQcPassed && (
                          <input
                            type="text"
                            value={tempQcNotes}
                            onChange={(e) => setTempQcNotes(e.target.value)}
                            placeholder="Uwagi z pomiarów / protokołu KJ..."
                            className="w-full text-[11px] p-1 border border-emerald-300 rounded bg-white"
                          />
                        )}
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block">Planowany termin gotowości:</label>
                        <input
                          type="datetime-local"
                          value={tempDate}
                          onChange={(e) => setTempDate(e.target.value)}
                          className="w-full text-xs p-1.5 border border-slate-300 rounded bg-white font-mono"
                        />
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleSavePartChanges(record)}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer shadow-2xs"
                        >
                          <Save className="w-3.5 h-3.5" /> Zapisz
                        </button>
                        <button
                          onClick={() => setEditingPartId(null)}
                          className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                        >
                          Anuluj
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* NORMAL CARD VIEW */
                    <>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[10px] uppercase font-bold text-slate-400">Status realizacji:</span>
                        {renderTimeRemaining(part.estimatedCompletionDate, part.status)}
                      </div>

                      <div className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${statusInfo.badgeBg} ${statusInfo.borderColor}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <StatusIcon className={`w-4 h-4 shrink-0 ${statusInfo.textColor}`} />
                          <span className={`font-black text-xs truncate ${statusInfo.textColor}`}>
                            {statusInfo.label}
                          </span>
                        </div>
                        <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-white/80 shrink-0 text-slate-700">
                          Krok {statusInfo.step}/6
                        </span>
                      </div>

                      {/* Notes / Tech Spec */}
                      {part.notes && (
                        <div className="text-[11px] bg-slate-50 p-2 rounded-lg border border-slate-200 text-slate-600 italic">
                          "{part.notes}"
                        </div>
                      )}

                      {/* Quick Workflow Action Buttons */}
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block">Szybkie akcje etapu:</span>
                        <div className="grid grid-cols-2 gap-1.5 text-[10px] font-bold">
                          {part.status !== 'QUALITY_CHECK' && (
                            <button
                              onClick={() => handleQuickStatusUpdate(record, 'QUALITY_CHECK')}
                              className="bg-yellow-50 hover:bg-yellow-100 text-yellow-900 border border-yellow-300 p-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <ShieldCheck className="w-3 h-3 text-yellow-600" />
                              Wysłano do KJ
                            </button>
                          )}

                          {!part.qcPassed && (
                            <button
                              onClick={() => handleQuickStatusUpdate(record, 'READY', true)}
                              className="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 p-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3 h-3 text-emerald-600" />
                              Oznacz KJ PASSED
                            </button>
                          )}

                          {part.status !== 'IN_TRANSIT' && (
                            <button
                              onClick={() => handleQuickStatusUpdate(record, 'IN_TRANSIT')}
                              className="bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-300 p-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Truck className="w-3 h-3 text-purple-600" />
                              Wydano Technikowi
                            </button>
                          )}

                          {part.status !== 'DELIVERED_ON_SITE' && (
                            <button
                              onClick={() => handleQuickStatusUpdate(record, 'DELIVERED_ON_SITE')}
                              className="bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-300 p-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3 text-teal-600" />
                              Zamontowane
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Card Footer */}
                <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                    <User className="w-3 h-3 text-slate-400" />
                    Serwisant: <strong className="text-slate-800">{technicianName}</strong>
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setProtocolRecord(record);
                        setShowProtocolModal(true);
                      }}
                      className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                      title="Protokół Zlecenia Produkcyjnego / Modernizacji"
                    >
                      <Printer className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => handleStartEditing(record)}
                      className="p-1.5 text-slate-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                      title="Edytuj dane zlecenia części"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-white uppercase text-[10px] font-extrabold tracking-wider">
                <tr>
                  <th className="p-3">Cel & Podzespół</th>
                  <th className="p-3">Nr Zlecenia ZP / Rysunek</th>
                  <th className="p-3">Maszyna & Klient</th>
                  <th className="p-3 text-center">Ilość</th>
                  <th className="p-3 text-center">Kontrola KJ</th>
                  <th className="p-3">Etap Obróbki</th>
                  <th className="p-3 text-right">Akcje</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredRecords.map((record) => {
                  const { part, ticket, technicianName } = record;
                  const statusInfo = STATUS_CONFIG[part.status || 'PENDING'];
                  const purposeInfo = PURPOSE_CONFIG[part.partPurpose || 'PODMIANA'];

                  return (
                    <tr key={`tbl-${ticket.id}-${part.id}`} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3">
                        <div className="space-y-1">
                          <span className={`inline-block px-2 py-0.5 rounded text-[9px] font-black uppercase ${purposeInfo.badgeClass}`}>
                            {purposeInfo.label}
                          </span>
                          <div className="font-extrabold text-slate-900 text-xs">{part.name}</div>
                        </div>
                      </td>

                      <td className="p-3 font-mono">
                        <div className="text-xs font-bold text-slate-900">{part.productionOrderNo || 'ZP----'}</div>
                        <div className="text-[10px] text-slate-500">{part.drawingNumber || 'RYS-PG----'}</div>
                      </td>

                      <td className="p-3">
                        <div className="font-bold text-slate-900">{ticket.companyName}</div>
                        <div className="text-[10px] text-indigo-700">
                          {part.machineModel || ticket.machineSerialNumber || 'Maszyna PGCNC'}
                        </div>
                      </td>

                      <td className="p-3 text-center font-mono font-extrabold">
                        {part.quantity} {part.unit || 'szt.'}
                      </td>

                      <td className="p-3 text-center">
                        {part.qcPassed ? (
                          <span className="bg-emerald-100 text-emerald-900 border border-emerald-300 font-extrabold text-[10px] px-2 py-0.5 rounded inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3 text-emerald-600" /> PASSED
                          </span>
                        ) : (
                          <span className="bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-[10px] px-2 py-0.5 rounded inline-flex items-center gap-1">
                            Oczekuje
                          </span>
                        )}
                      </td>

                      <td className="p-3">
                        <span className={`font-bold text-[11px] px-2 py-1 rounded border inline-block ${statusInfo.badgeBg} ${statusInfo.textColor} ${statusInfo.borderColor}`}>
                          {statusInfo.label}
                        </span>
                      </td>

                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => {
                              setProtocolRecord(record);
                              setShowProtocolModal(true);
                            }}
                            className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                            title="Protokół ZP"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleStartEditing(record)}
                            className="p-1.5 text-slate-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg cursor-pointer"
                            title="Edytuj"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: ADD NEW MANUFACTURED PART */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden space-y-0">
            <div className="bg-slate-900 text-white p-4 px-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="w-5 h-5 text-amber-400" />
                <h3 className="font-extrabold text-sm uppercase tracking-wider font-display">
                  Nowe Zlecenie Części Produkcji Własnej PGCNC
                </h3>
              </div>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddNewManufacturedPart} className="p-6 space-y-4 text-xs">
              
              {/* Select Target Ticket */}
              <div>
                <label className="font-extrabold text-slate-700 block mb-1">
                  Wybierz Zgłoszenie Serwisowe / Modernizacji:
                </label>
                <select
                  value={newPartTicketId}
                  onChange={(e) => setNewPartTicketId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-xl font-bold bg-slate-50 text-slate-900"
                  required
                >
                  {tickets.map((t) => (
                    <option key={t.id} value={t.id}>
                      #{t.id} - {t.companyName} ({t.machineSerialNumber ? `S/N: ${t.machineSerialNumber}` : 'Sprzęt PGCNC'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Part Name & Purpose */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-extrabold text-slate-700 block mb-1">Nazwa Podzespołu PGCNC:</label>
                  <input
                    type="text"
                    value={newPartName}
                    onChange={(e) => setNewPartName(e.target.value)}
                    placeholder="np. Suwak Osi Z, Wrzeciono 4.5kW PG, Zespół Przekładni"
                    className="w-full p-2 border border-slate-300 rounded-xl font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="font-extrabold text-slate-700 block mb-1">Cel Produkcji:</label>
                  <select
                    value={newPartPurpose}
                    onChange={(e) => setNewPartPurpose(e.target.value as PartPurpose)}
                    className="w-full p-2 border border-slate-300 rounded-xl font-bold bg-white text-slate-900"
                  >
                    <option value="PODMIANA">Podmiana Serwisowa</option>
                    <option value="MODERNIZACJA">Modernizacja Maszyny</option>
                    <option value="NOWY_MONTAŻ">Nowy Montaż</option>
                  </select>
                </div>
              </div>

              {/* ZP Order No & Drawing No */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-extrabold text-slate-700 block mb-1">Nr Zlecenia Produkcyjnego (ZP):</label>
                  <input
                    type="text"
                    value={newPartOrderNo}
                    onChange={(e) => setNewPartOrderNo(e.target.value)}
                    placeholder="ZP-2026/048"
                    className="w-full p-2 border border-slate-300 rounded-xl font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="font-extrabold text-slate-700 block mb-1">Nr Rysunku Technicznego PG:</label>
                  <input
                    type="text"
                    value={newPartDrawingNo}
                    onChange={(e) => setNewPartDrawingNo(e.target.value)}
                    placeholder="RYS-PG-3020-04"
                    className="w-full p-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              {/* Machine Model & Serial No */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-extrabold text-slate-700 block mb-1">Model Maszyny Klienta:</label>
                  <input
                    type="text"
                    value={newPartMachineModel}
                    onChange={(e) => setNewPartMachineModel(e.target.value)}
                    placeholder="np. Plotter PGCNC 3020"
                    className="w-full p-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-extrabold text-slate-700 block mb-1">Nr Seryjny Maszyny:</label>
                  <input
                    type="text"
                    value={newPartMachineSerial}
                    onChange={(e) => setNewPartMachineSerial(e.target.value)}
                    placeholder="PG-2024-889"
                    className="w-full p-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              {/* Qty & Units & Completion Date */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-extrabold text-slate-700 block mb-1">Ilość:</label>
                  <input
                    type="number"
                    min="1"
                    value={newPartQty}
                    onChange={(e) => setNewPartQty(parseInt(e.target.value) || 1)}
                    className="w-full p-2 border border-slate-300 rounded-xl font-bold font-mono"
                  />
                </div>

                <div>
                  <label className="font-extrabold text-slate-700 block mb-1">Jednostka:</label>
                  <input
                    type="text"
                    value={newPartUnit}
                    onChange={(e) => setNewPartUnit(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-extrabold text-slate-700 block mb-1">Planowana Data Ukończenia:</label>
                  <input
                    type="datetime-local"
                    value={newPartCompletionDate}
                    onChange={(e) => setNewPartCompletionDate(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="font-extrabold text-slate-700 block mb-1">Uwagi Technologiczne / Montażowe:</label>
                <textarea
                  value={newPartNotes}
                  onChange={(e) => setNewPartNotes(e.target.value)}
                  rows={2}
                  placeholder="Dodatkowe wytyczne obróbcze, pasowania, materiały..."
                  className="w-full p-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  Dodaj Zlecenie Produkcyjne
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* MODAL: PROTOCOL / MODERNIZATION PRINT SUMMARY */}
      {showProtocolModal && protocolRecord && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden space-y-0">
            <div className="bg-slate-900 text-white p-4 px-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-amber-400" />
                <h3 className="font-extrabold text-sm uppercase tracking-wider font-display">
                  Protokół Produkcyjno-Montażowy PGCNC
                </h3>
              </div>
              <button onClick={() => setShowProtocolModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs font-sans text-slate-800" id="print-protocol-area">
              
              {/* Header Box */}
              <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
                <div>
                  <h1 className="text-base font-black uppercase text-slate-900 tracking-tight">PGCNC Producent Maszyn & Serwis</h1>
                  <p className="text-[10px] text-slate-500">Dział Produkcji Podzespołów Własnych i Modernizacji Maszyn</p>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono font-bold bg-slate-100 px-2.5 py-1 rounded border border-slate-200">
                    {protocolRecord.part.productionOrderNo || 'ZP-2026/001'}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">Data: {new Date().toLocaleDateString('pl-PL')}</div>
                </div>
              </div>

              {/* Data Table */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Klient / Firma:</span>
                  <strong className="text-sm text-slate-900">{protocolRecord.ticket.companyName}</strong>
                  <p className="text-[10px] text-slate-500">Zgłoszenie: #{protocolRecord.ticket.id}</p>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Maszyna Docelowa:</span>
                  <strong className="text-xs text-indigo-950">
                    {protocolRecord.part.machineModel || protocolRecord.ticket.machineSerialNumber || 'Maszyna PGCNC'}
                  </strong>
                  <p className="text-[10px] text-slate-500 font-mono">
                    S/N: {protocolRecord.part.machineSerialNo || protocolRecord.ticket.machineSerialNumber || 'N/A'}
                  </p>
                </div>
              </div>

              {/* Part Details */}
              <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-slate-900 text-white">
                    {PURPOSE_CONFIG[protocolRecord.part.partPurpose || 'PODMIANA'].label}
                  </span>
                  <span className="font-mono font-bold text-xs text-slate-600">
                    Ilość: {protocolRecord.part.quantity} {protocolRecord.part.unit || 'szt.'}
                  </span>
                </div>

                <h2 className="text-sm font-extrabold text-slate-900">{protocolRecord.part.name}</h2>

                {protocolRecord.part.drawingNumber && (
                  <p className="text-xs font-mono text-slate-600">
                    Nr Rysunku Technicznego PG: <strong>{protocolRecord.part.drawingNumber}</strong>
                  </p>
                )}

                {protocolRecord.part.notes && (
                  <p className="text-xs text-slate-600 italic bg-white p-2 rounded border border-slate-100">
                    Uwagi technologiczne: "{protocolRecord.part.notes}"
                  </p>
                )}
              </div>

              {/* Quality & Installation Status */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1">
                  <span className="text-[10px] font-bold text-emerald-800 uppercase flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Kontrola Jakości (KJ):
                  </span>
                  <div className="font-extrabold text-emerald-950">
                    {protocolRecord.part.qcPassed ? '✅ ZALICZONA (Passed)' : '⏳ Oczekuje na odbiór KJ'}
                  </div>
                  {protocolRecord.part.qcNotes && (
                    <p className="text-[10px] text-emerald-800 italic">{protocolRecord.part.qcNotes}</p>
                  )}
                </div>

                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl space-y-1">
                  <span className="text-[10px] font-bold text-indigo-800 uppercase flex items-center gap-1">
                    <Wrench className="w-3.5 h-3.5 text-indigo-600" /> Status Montażu:
                  </span>
                  <div className="font-extrabold text-indigo-950">
                    {STATUS_CONFIG[protocolRecord.part.status || 'PENDING'].label}
                  </div>
                  <p className="text-[10px] text-indigo-700">Serwisant: {protocolRecord.technicianName}</p>
                </div>
              </div>

              {/* Signatures Area */}
              <div className="pt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-center text-[10px] text-slate-500 font-bold">
                <div className="border-t border-dashed border-slate-300 pt-2">
                  Podpis Kontrolera Jakości / Produkcji PGCNC
                </div>
                <div className="border-t border-dashed border-slate-300 pt-2">
                  Podpis Serwisanta / Klienta po Montażu
                </div>
              </div>

            </div>

            <div className="bg-slate-100 p-4 flex items-center justify-between border-t border-slate-200">
              <span className="text-[10px] font-bold text-slate-500">Gotowe do druku / załączenia do protokołu</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowProtocolModal(false)}
                  className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 hover:bg-slate-200 cursor-pointer"
                >
                  Zamknij
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-900 text-white hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Printer className="w-4 h-4" /> Drukuj Protokół
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
