import React, { useState } from 'react';
import { Calendar, Plus, Clock, CheckCircle2, AlertTriangle, Search, Filter, Wrench, Building, User, Phone, Mail, FileText, ArrowUpRight, Check, X, ShieldAlert, Sparkles, RefreshCw, DollarSign, Settings2, ShieldCheck, Lock } from 'lucide-react';
import { MaintenanceSchedule, MachineSeriesPricing, Technician, Ticket } from '../types';

interface MaintenanceSchedulesPanelProps {
  schedules: MaintenanceSchedule[];
  technicians: Technician[];
  tickets?: Ticket[];
  onAddSchedule: (schedule: Omit<MaintenanceSchedule, 'id'>) => Promise<void>;
  onUpdateSchedule: (schedule: MaintenanceSchedule) => Promise<void>;
  onCreateInspectionTicket: (schedule: MaintenanceSchedule) => Promise<void>;
}

export default function MaintenanceSchedulesPanel({
  schedules = [],
  technicians = [],
  tickets = [],
  onAddSchedule,
  onUpdateSchedule,
  onCreateInspectionTicket
}: MaintenanceSchedulesPanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DUE' | 'OVERDUE' | 'PLANNED' | 'COMPLETED'>('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSeriesPricingModalOpen, setIsSeriesPricingModalOpen] = useState(false);
  const [generatingTicketId, setGeneratingTicketId] = useState<string | null>(null);

  // Machine Series Inspection Pricing List State
  const [seriesPricingList, setSeriesPricingList] = useState<MachineSeriesPricing[]>([
    {
      id: 'SERIES-ATC',
      seriesCode: 'SERIES-ATC',
      seriesName: 'PGCNC Router ATC / Pro (Centrum Obróbcze)',
      defaultInspectionPriceNetto: 2500,
      description: 'Coroczny przegląd okresowy obejmujący magazyn narzędzi, geometrię i układ pneumatyczny.'
    },
    {
      id: 'SERIES-STD',
      seriesCode: 'SERIES-STD',
      seriesName: 'PGCNC Router Standard / Light',
      defaultInspectionPriceNetto: 1800,
      description: 'Coroczny przegląd 3-osiowych frezarek bramowych serii Standard.'
    },
    {
      id: 'SERIES-NEST',
      seriesCode: 'SERIES-NEST',
      seriesName: 'PGCNC Nesting Line Heavy Duty',
      defaultInspectionPriceNetto: 3200,
      description: 'Coroczny przegląd automatycznych linii nestingowych z podajnikami i stółem próżniowym.'
    },
    {
      id: 'SERIES-LASER',
      seriesCode: 'SERIES-LASER',
      seriesName: 'PGCNC Fiber Laser Precision',
      defaultInspectionPriceNetto: 4500,
      description: 'Coroczny przegląd wycinarek laserowych światłowodowych (źródło laserowe, chłodnica, optyka).'
    },
    {
      id: 'SERIES-COBRA',
      seriesCode: 'SERIES-COBRA',
      seriesName: 'PGCNC Cobra 3D / Multi-Axis',
      defaultInspectionPriceNetto: 3800,
      description: 'Coroczny przegląd wieloosiowych i hybrydowych centrów obróbczych.'
    }
  ]);

  // New Schedule Modal Form State
  const [companyName, setCompanyName] = useState('');
  const [nip, setNip] = useState('');
  const [address, setAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [machineModel, setMachineModel] = useState('PGCNC Router 2030 Pro');
  const [machineSeries, setMachineSeries] = useState('PGCNC Router ATC / Pro (Centrum Obróbcze)');
  const [warrantyPeriodMonths, setWarrantyPeriodMonths] = useState<number>(24); // 2 lata (24) lub 3 lata (36)
  const [inspectionPriceNetto, setInspectionPriceNetto] = useState<number>(2500);
  const [machineSerialNumber, setMachineSerialNumber] = useState('');
  const [contractNumber, setContractNumber] = useState(`UM/PGCNC/${new Date().getFullYear()}/${Math.floor(10 + Math.random() * 90)}`);
  const [intervalMonths, setIntervalMonths] = useState(12); // Domyślnie coroczny przegląd
  const [nextInspectionDate, setNextInspectionDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 12);
    return d.toISOString().split('T')[0];
  });
  const [assignedTechnicianId, setAssignedTechnicianId] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // When series selection changes in form, auto-update the default price
  const handleSeriesChange = (seriesName: string) => {
    setMachineSeries(seriesName);
    const matched = seriesPricingList.find(s => s.seriesName === seriesName);
    if (matched) {
      setInspectionPriceNetto(matched.defaultInspectionPriceNetto);
    }
  };

  // Compute status metrics
  const overdueCount = schedules.filter(s => {
    const isPast = new Date(s.nextInspectionDate) < new Date();
    return s.status !== 'COMPLETED' && isPast;
  }).length;

  const dueSoonCount = schedules.filter(s => {
    const nextDate = new Date(s.nextInspectionDate);
    const diffDays = (nextDate.getTime() - new Date().getTime()) / (1000 * 3600 * 24);
    return s.status !== 'COMPLETED' && diffDays >= 0 && diffDays <= 30;
  }).length;

  const filteredSchedules = schedules.filter(s => {
    const matchesSearch = s.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.machineModel.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.machineSerialNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.contractNumber || '').toLowerCase().includes(searchTerm.toLowerCase());

    const isPast = new Date(s.nextInspectionDate) < new Date();
    const computedStatus = isPast && s.status !== 'COMPLETED' ? 'OVERDUE' : s.status;

    if (statusFilter === 'ALL') return matchesSearch;
    if (statusFilter === 'OVERDUE') return matchesSearch && computedStatus === 'OVERDUE';
    if (statusFilter === 'DUE') return matchesSearch && (computedStatus === 'DUE' || computedStatus === 'PLANNED');
    return matchesSearch && computedStatus === statusFilter;
  });

  const handleCreateNewSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName || !machineModel || !nextInspectionDate) return;

    setIsSubmitting(true);
    try {
      await onAddSchedule({
        companyName,
        nip,
        address,
        contactPhone,
        contactEmail,
        machineModel,
        machineSerialNumber: machineSerialNumber || `SN-PG-${Math.floor(1000 + Math.random() * 9000)}`,
        contractNumber,
        intervalMonths: Number(intervalMonths),
        nextInspectionDate,
        status: new Date(nextInspectionDate) < new Date() ? 'DUE' : 'PLANNED',
        autoCreateTicket: true,
        assignedTechnicianId: assignedTechnicianId || undefined,
        notes,
        machineSeries,
        inspectionPriceNetto: Number(inspectionPriceNetto),
        warrantyPeriodMonths: Number(warrantyPeriodMonths),
        warrantyConditionMet: true
      });

      setIsAddModalOpen(false);
      // Reset form
      setCompanyName('');
      setAddress('');
      setContactPhone('');
      setMachineSerialNumber('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTriggerInspectionTicket = async (schedule: MaintenanceSchedule) => {
    const activeTicket = tickets.find(t => {
      if (['RESOLVED', 'CLOSED'].includes(t.status)) return false;
      if (schedule.machineSerialNumber && t.machineSerialNumber) {
        if (schedule.machineSerialNumber.trim().toLowerCase() === t.machineSerialNumber.trim().toLowerCase()) {
          return true;
        }
      }
      if (
        schedule.companyName.trim().toLowerCase() === t.companyName.trim().toLowerCase() &&
        schedule.machineModel.trim().toLowerCase() === t.machineModel.trim().toLowerCase()
      ) {
        return true;
      }
      return false;
    });

    if (activeTicket) {
      alert(`Dla maszyny ${schedule.machineModel} (SN: ${schedule.machineSerialNumber}) istnieje już aktywne zgłoszenie w toku: ${activeTicket.id} (Status: ${activeTicket.status}).\n\nSystem zabrania generowania kolejnych zgłoszeń dla tej samej maszyny, dopóki poprzednie nie zostanie rozwiązane lub zamknięte.`);
      return;
    }

    setGeneratingTicketId(schedule.id);
    try {
      await onCreateInspectionTicket(schedule);
    } catch (err) {
      console.error(err);
    } finally {
      setGeneratingTicketId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      
      {/* Header Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-lg border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-blue-600/20 text-blue-400 rounded-2xl border border-blue-500/30 shrink-0">
            <Calendar className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold font-display uppercase tracking-wider text-white">
                Harmonogram Przeglądów Okresowych i Gwarancji CNC
              </h2>
              <span className="bg-amber-500 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase">
                GWARANCJA 2/3 LATA
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Coroczny płatny przegląd jako warunek zachowania 2 lub 3-letniej gwarancji. Płatność ustalana dla serii maszyn PGCNC.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsSeriesPricingModalOpen(true)}
            className="bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 font-bold text-xs px-3.5 py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <DollarSign className="w-4 h-4 text-amber-400" />
            <span>Stawki Przeglądów wg Serii</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Dodaj Umowę Serwisową CNC</span>
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="p-3 bg-slate-100 text-slate-700 rounded-xl">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase">Aktywne Umowy Serwisowe</p>
            <p className="text-xl font-extrabold text-slate-900 font-mono mt-0.5">{schedules.length}</p>
          </div>
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-4 shadow-sm flex items-center gap-3 bg-amber-50/40">
          <div className="p-3 bg-amber-100 text-amber-800 rounded-xl">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-amber-800 uppercase">Przeglądy w ciągu 30 Dni</p>
            <p className="text-xl font-extrabold text-amber-900 font-mono mt-0.5">{dueSoonCount}</p>
          </div>
        </div>

        <div className="bg-white border border-rose-200 rounded-2xl p-4 shadow-sm flex items-center gap-3 bg-rose-50/40">
          <div className="p-3 bg-rose-100 text-rose-800 rounded-xl">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-rose-800 uppercase">Przeglądy Zaległe / Wymagane</p>
            <p className="text-xl font-extrabold text-rose-900 font-mono mt-0.5">{overdueCount}</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Szukaj klienta, nr umowy, modelu lub nr seryjnego CNC..."
            className="w-full text-xs font-medium pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-slate-50 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <span className="text-xs text-slate-500 font-bold shrink-0">Filtruj:</span>
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
              statusFilter === 'ALL' ? 'bg-slate-900 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Wszystkie ({schedules.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('OVERDUE')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
              statusFilter === 'OVERDUE' ? 'bg-rose-600 text-white shadow-xs' : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
            }`}
          >
            🚨 Zaległe ({overdueCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('DUE')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
              statusFilter === 'DUE' ? 'bg-amber-600 text-white shadow-xs' : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            Nadchodzące ({dueSoonCount})
          </button>
        </div>
      </div>

      {/* Schedules List / Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredSchedules.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 space-y-3">
            <Calendar className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">Brak umów serwisowych spełniających kryteria.</p>
            <p className="text-xs text-slate-400">Dodaj pierwszą umowę przeglądową dla maszyny CNC klienta.</p>
          </div>
        ) : (
          filteredSchedules.map((item) => {
            const isOverdue = new Date(item.nextInspectionDate) < new Date() && item.status !== 'COMPLETED';
            const tech = technicians.find(t => t.id === item.assignedTechnicianId);

            // Find if there is an active ticket for this machine
            const activeTicket = tickets.find(t => {
              if (['RESOLVED', 'CLOSED'].includes(t.status)) return false;
              if (item.machineSerialNumber && t.machineSerialNumber) {
                if (item.machineSerialNumber.trim().toLowerCase() === t.machineSerialNumber.trim().toLowerCase()) {
                  return true;
                }
              }
              if (
                item.companyName.trim().toLowerCase() === t.companyName.trim().toLowerCase() &&
                item.machineModel.trim().toLowerCase() === t.machineModel.trim().toLowerCase()
              ) {
                return true;
              }
              return false;
            });

            return (
              <div
                key={item.id}
                className={`bg-white border rounded-2xl p-5 shadow-sm space-y-4 transition-all hover:shadow-md ${
                  isOverdue ? 'border-rose-300 ring-2 ring-rose-500/10' : 'border-slate-200'
                }`}
              >
                {/* Item Top Row */}
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[10px] font-extrabold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                        {item.contractNumber || 'UMOWA'}
                      </span>
                      <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase ${
                        isOverdue
                          ? 'bg-rose-100 text-rose-800 border border-rose-200'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      }`}>
                        {isOverdue ? 'ZALEGŁY PRZEGLĄD' : 'PLANOWANY'}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900 mt-1.5 flex items-center gap-1.5">
                      <Building className="w-4 h-4 text-blue-600 shrink-0" />
                      {item.companyName}
                    </h3>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[10px] text-slate-400 uppercase font-bold">Termin Przeglądu</p>
                    <p className={`text-sm font-extrabold font-mono mt-0.5 ${isOverdue ? 'text-rose-600' : 'text-slate-900'}`}>
                      {item.nextInspectionDate}
                    </p>
                  </div>
                </div>

                {/* Active Ticket Warning Banner if present */}
                {activeTicket && (
                  <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 text-xs text-amber-900 flex items-start gap-2 shadow-xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-extrabold text-[11px] text-amber-900 uppercase tracking-tight">
                          Aktywne zgłoszenie w toku ({activeTicket.id})
                        </span>
                        <span className="text-[9px] font-extrabold bg-amber-200 text-amber-950 px-1.5 py-0.5 rounded uppercase shrink-0">
                          {activeTicket.status}
                        </span>
                      </div>
                      <p className="text-[10px] text-amber-800 mt-0.5 leading-tight">
                        Dla tej maszyny trwa już obsługa w serwisie. Ograniczenie: max 1 aktywne zgłoszenie dla maszyny w jednym czasie.
                      </p>
                    </div>
                  </div>
                )}

                {/* Machine Details */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-bold">Model Maszyny:</span>
                    <span className="font-extrabold text-slate-900">{item.machineModel}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-bold">Seria CNC & Stawka:</span>
                    <span className="font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      {item.machineSeries || 'ATC / Pro'} • {item.inspectionPriceNetto || 2500} PLN netto
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-bold">Nr Seryjny CNC:</span>
                    <span className="font-mono font-bold text-slate-800">{item.machineSerialNumber}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-bold">Czas Gwarancji & Warunek:</span>
                    <span className="font-bold text-slate-900 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                      {item.warrantyPeriodMonths ? `${item.warrantyPeriodMonths / 12} LATA (Wybrane)` : '2 LATA (Standard)'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-bold">Cykliczność Przeglądów:</span>
                    <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      Co {item.intervalMonths || 12} miesięcy (Coroczny)
                    </span>
                  </div>
                  {tech && (
                    <div className="flex justify-between items-center pt-1 border-t border-slate-200/60">
                      <span className="text-slate-500 font-bold">Dedykowany Serwisant:</span>
                      <span className="font-bold text-emerald-700 flex items-center gap-1">
                        <User className="w-3 h-3 text-emerald-600" />
                        {tech.name}
                      </span>
                    </div>
                  )}
                </div>

                {/* Actions Row */}
                <div className="pt-1 flex items-center justify-between gap-2 border-t border-slate-100">
                  <div className="text-[11px] text-slate-500 font-medium truncate">
                    📍 {item.address}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleTriggerInspectionTicket(item)}
                    disabled={generatingTicketId === item.id || !!activeTicket}
                    title={activeTicket ? `Dla tej maszyny istnieje już aktywne zgłoszenie ${activeTicket.id} (${activeTicket.status}). Dokończ lub zamknij poprzednie przed wygenerowaniem kolejnego.` : 'Wygeneruj nowe zgłoszenie przeglądowe'}
                    className={`px-3.5 py-2 text-white rounded-xl font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 shrink-0 ${
                      activeTicket 
                        ? 'bg-slate-300 text-slate-600 border border-slate-300 cursor-not-allowed opacity-90' 
                        : 'bg-blue-600 hover:bg-blue-700 disabled:opacity-50 cursor-pointer'
                    }`}
                  >
                    {generatingTicketId === item.id ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : activeTicket ? (
                      <Lock className="w-3.5 h-3.5 text-amber-700" />
                    ) : (
                      <Wrench className="w-3.5 h-3.5 text-blue-200" />
                    )}
                    <span>
                      {activeTicket ? `Zgłoszenie w toku (${activeTicket.id})` : 'Wygeneruj Zgłoszenie'}
                    </span>
                  </button>
                </div>

              </div>
            );
          })
        )}
      </div>

      {/* Add New Schedule Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col my-8 animate-fadeIn">
            
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-600 text-white rounded-xl">
                  <Calendar className="w-5 h-5" />
                </div>
                <h3 className="text-base font-extrabold font-display uppercase tracking-wider text-white">
                  Nowa Umowa Serwisowa i Harmonogram Przeglądów
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewSchedule} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nazwa Firmy / Klienta: *</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="np. Meble-Stolar Sp. z o.o."
                    className="w-full text-xs font-medium border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">NIP (Opcjonalnie):</label>
                  <input
                    type="text"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder="np. 7771029384"
                    className="w-full text-xs font-mono font-medium border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Telefon kontaktowy: *</label>
                  <input
                    type="text"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+48 600 100 200"
                    className="w-full text-xs font-medium border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Adres e-mail:</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="serwis@meblestolar.pl"
                    className="w-full text-xs font-medium border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Adres lokalizacji maszyny CNC: *</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="ul. Przemysłowa 14, 60-101 Poznań"
                  className="w-full text-xs font-medium border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 pt-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Seria Maszyny CNC (Domyślna Stawka): *</label>
                  <select
                    value={machineSeries}
                    onChange={(e) => handleSeriesChange(e.target.value)}
                    className="w-full text-xs font-bold border border-slate-300 rounded-xl p-2.5 bg-amber-50 text-amber-950 border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  >
                    {seriesPricingList.map(item => (
                      <option key={item.id} value={item.seriesName}>
                        {item.seriesName} ({item.defaultInspectionPriceNetto} PLN netto)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Opłata za Coroczny Przegląd (PLN Netto): *</label>
                  <input
                    type="number"
                    required
                    value={inspectionPriceNetto}
                    onChange={(e) => setInspectionPriceNetto(Number(e.target.value))}
                    className="w-full text-xs font-mono font-extrabold border border-amber-300 rounded-xl p-2.5 bg-amber-50/50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Czas Gwarancji Wybrany przy Zakupie: *</label>
                  <select
                    value={warrantyPeriodMonths}
                    onChange={(e) => setWarrantyPeriodMonths(Number(e.target.value))}
                    className="w-full text-xs font-bold border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value={24}>2 Lata (24 miesiące - Standard PGCNC)</option>
                    <option value={36}>3 Lata (36 miesięcy - Opcja przy zakupie)</option>
                    <option value={12}>1 Rok (12 miesięcy)</option>
                    <option value={60}>5 Lat (60 miesięcy - Pakiet Specjalny)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Model Maszyny CNC: *</label>
                  <select
                    value={machineModel}
                    onChange={(e) => setMachineModel(e.target.value)}
                    className="w-full text-xs font-bold border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="PGCNC Router 2030 Pro">PGCNC Router 2030 Pro (3-Osiowy)</option>
                    <option value="PGCNC Laser Fiber 3015">PGCNC Laser Fiber 3015 (3kW/6kW)</option>
                    <option value="PGCNC Plazma Heavy 1530">PGCNC Plazma Heavy 1530</option>
                    <option value="PGCNC Frezarka 5-Osiowa Master">PGCNC Frezarka 5-Osiowa Master</option>
                    <option value="PGCNC Tokarka CNC Mill-Turn">PGCNC Tokarka CNC Mill-Turn</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nr Seryjny Maszyny CNC:</label>
                  <input
                    type="text"
                    value={machineSerialNumber}
                    onChange={(e) => setMachineSerialNumber(e.target.value)}
                    placeholder="np. PG-2025-CNC-8812"
                    className="w-full text-xs font-mono font-bold border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Częstotliwość Przeglądów Okresowych:</label>
                  <select
                    value={intervalMonths}
                    onChange={(e) => setIntervalMonths(Number(e.target.value))}
                    className="w-full text-xs font-bold border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value={12}>Co 12 miesięcy (Coroczny Przegląd Gwarancyjny)</option>
                    <option value={6}>Co 6 miesięcy (Półroczny)</option>
                    <option value={3}>Co 3 miesiące (Kwartalny)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Data najbliższego przeglądu: *</label>
                <input
                  type="date"
                  required
                  value={nextInspectionDate}
                  onChange={(e) => setNextInspectionDate(e.target.value)}
                  className="w-full text-xs font-bold border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="p-3 bg-slate-900 text-slate-200 rounded-xl border border-slate-800 text-xs space-y-1">
                <div className="flex items-center gap-2 font-bold text-amber-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Warunek Utrzymania Gwarancji PGCNC:</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Warunkiem utrzymania {warrantyPeriodMonths / 12}-letniej gwarancji producenta jest coroczny płatny przegląd techniczny. Opłata ustalona dla serii <strong>{machineSeries}</strong> wynosi <strong>{inspectionPriceNetto} PLN netto</strong>.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Dedykowany Serwisant PGCNC (Opcjonalnie):</label>
                <select
                  value={assignedTechnicianId}
                  onChange={(e) => setAssignedTechnicianId(e.target.value)}
                  className="w-full text-xs font-bold border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="">-- Wybierz serwisanta --</option>
                  {technicians.map(t => (
                    <option key={t.id} value={t.id}>{t.name} ({t.phone})</option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Zapisywanie...' : 'Utwórz Umowę i Harmonogram'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Series Pricing Configuration Modal */}
      {isSeriesPricingModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col my-8 animate-fadeIn">
            
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500 text-slate-950 rounded-xl">
                  <DollarSign className="w-5 h-5 font-black" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold font-display uppercase tracking-wider text-white">
                    Ustalanie Stawek Przeglądów dla Serii Maszyn CNC
                  </h3>
                  <p className="text-xs text-slate-400">Zarządzanie opłatami za coroczne przeglądy warunkujące utrzymanie gwarancji</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSeriesPricingModalOpen(false)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3.5 rounded-xl text-xs space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                  Zasada Utrzymania Gwarancji PGCNC:
                </p>
                <p className="text-amber-800 leading-relaxed">
                  Gwarancja wynosi 2 lub 3 lata (wybór przy zakupie). Utrzymanie gwarancji wymaga corocznego płatnego przeglądu. Poniższe stawki netto stanowią opłatę przypisaną domyślnie do nowo rejestrowanych umów i zgłoszeń gwarancyjnych danych serii maszyn CNC.
                </p>
              </div>

              <div className="space-y-3">
                {seriesPricingList.map((item, idx) => (
                  <div key={item.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-extrabold bg-slate-200 text-slate-800 px-2 py-0.5 rounded">
                          {item.seriesCode}
                        </span>
                        <h4 className="text-xs font-extrabold text-slate-900">{item.seriesName}</h4>
                      </div>
                      <p className="text-[11px] text-slate-500">{item.description}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase">Stawka Netto (PLN)</label>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            value={item.defaultInspectionPriceNetto}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setSeriesPricingList(prev => prev.map((s, i) => i === idx ? { ...s, defaultInspectionPriceNetto: val } : s));
                            }}
                            className="w-28 text-xs font-mono font-extrabold border border-slate-300 rounded-lg px-2 py-1.5 bg-white text-right focus:ring-2 focus:ring-amber-500/20"
                          />
                          <span className="text-xs font-bold text-slate-600">zł</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-between items-center">
                <span className="text-xs text-slate-500 font-medium">
                  Zmiany obowiązują natychmiastowo dla wszystkich nowo tworzonych umów.
                </span>
                <button
                  type="button"
                  onClick={() => setIsSeriesPricingModalOpen(false)}
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl cursor-pointer"
                >
                  Zamknij i Zapisz Stawki
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
