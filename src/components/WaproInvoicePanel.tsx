import React, { useState, useEffect } from 'react';
import {
  FileText,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  Download,
  Settings,
  Database,
  ExternalLink,
  ShieldCheck,
  Building2,
  PlusCircle,
  X,
  CreditCard,
  DollarSign,
  Layers,
  Sparkles,
  Link as LinkIcon,
  Wrench,
  Tag,
  ArrowRight
} from 'lucide-react';
import { WaproInvoice, WaproConfig, Ticket } from '../types';

interface WaproInvoicePanelProps {
  invoices: WaproInvoice[];
  config: WaproConfig;
  tickets: Ticket[];
  onSyncWapro: () => void;
  onUpdateInvoiceStatus: (invoiceId: string, newStatus: WaproInvoice['status']) => void;
  onCreateWaproDraftInvoice: (ticketId: string, amountNetto: number, notes?: string) => void;
  onUpdateWaproConfig: (newConfig: Partial<WaproConfig>) => void;
  onSendPaymentReminder: (invoice: WaproInvoice) => void;
  onLinkInvoiceToTicket?: (invoiceId: string, ticketId: string) => void;
  initialSelectedTicketId?: string;
}

// Helper functions for extracting machine details from ticket
const getTicketSerial = (t: Ticket): string => {
  if (t.machineSerialNumber) return t.machineSerialNumber;
  if (t.requiredPartsList && t.requiredPartsList.length > 0) {
    const p = t.requiredPartsList.find(item => item.machineSerialNo);
    if (p && p.machineSerialNo) return p.machineSerialNo;
  }
  return 'N/A';
};

const getTicketMachine = (t: Ticket): string => {
  if (t.requiredPartsList && t.requiredPartsList.length > 0) {
    const p = t.requiredPartsList.find(item => item.machineModel);
    if (p && p.machineModel) return p.machineModel;
  }
  return 'Maszyna CNC';
};

export default function WaproInvoicePanel({
  invoices,
  config,
  tickets,
  onSyncWapro,
  onUpdateInvoiceStatus,
  onCreateWaproDraftInvoice,
  onUpdateWaproConfig,
  onSendPaymentReminder,
  onLinkInvoiceToTicket,
  initialSelectedTicketId
}: WaproInvoicePanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [ticketFilterId, setTicketFilterId] = useState<string>(initialSelectedTicketId || '');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // Modal States
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isNewInvoiceModalOpen, setIsNewInvoiceModalOpen] = useState(false);
  const [linkingInvoice, setLinkingInvoice] = useState<WaproInvoice | null>(null);
  const [targetLinkTicketId, setTargetLinkTicketId] = useState<string>('');
  
  // New invoice form state
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [customNettoAmount, setCustomNettoAmount] = useState<number>(0);
  const [invoiceNote, setInvoiceNote] = useState('');

  // Settings form state
  const [serverAddress, setServerAddress] = useState(config.serverAddress);
  const [databaseName, setDatabaseName] = useState(config.databaseName);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [defaultWarehouseId, setDefaultWarehouseId] = useState(config.defaultWarehouseId);

  // Sync initialSelectedTicketId prop if provided
  useEffect(() => {
    if (initialSelectedTicketId) {
      setTicketFilterId(initialSelectedTicketId);
    }
  }, [initialSelectedTicketId]);

  // Selected Ticket details
  const selectedTicket = tickets.find(t => t.id === ticketFilterId);

  // Trigger Manual Sync with WApro WebAPI / SQL
  const handleTriggerSync = async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      await onSyncWapro();
      setTimeout(() => {
        setIsSyncing(false);
        setSyncFeedback('✅ Pomyslnie zsynchronizowano statusy faktur z Asseco WAPRO ERP.');
        setTimeout(() => setSyncFeedback(null), 5000);
      }, 1000);
    } catch (err) {
      setIsSyncing(false);
      setSyncFeedback('🚨 Błąd połączenia z serwerem WAPRO.');
    }
  };

  // Filtered invoices logic
  const filteredInvoices = invoices.filter(inv => {
    // 1. Ticket Filter
    if (ticketFilterId) {
      if (inv.ticketId !== ticketFilterId) {
        return false;
      }
    }

    // 2. Status Filter
    if (statusFilter !== 'ALL' && inv.status !== statusFilter) {
      return false;
    }

    // 3. Search Term Filter
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      const matchesDirect =
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.companyName.toLowerCase().includes(q) ||
        inv.nip.toLowerCase().includes(q) ||
        inv.waproDocId.toLowerCase().includes(q) ||
        (inv.ticketId && inv.ticketId.toLowerCase().includes(q));

      if (matchesDirect) return true;

      // Cross-reference ticket fields if invoice is linked
      if (inv.ticketId) {
        const relatedTicket = tickets.find(t => t.id === inv.ticketId);
        if (relatedTicket) {
          const serial = getTicketSerial(relatedTicket).toLowerCase();
          const machine = getTicketMachine(relatedTicket).toLowerCase();
          const matchesTicket =
            machine.includes(q) ||
            serial.includes(q) ||
            (relatedTicket.description && relatedTicket.description.toLowerCase().includes(q)) ||
            (relatedTicket.companyName && relatedTicket.companyName.toLowerCase().includes(q));
          if (matchesTicket) return true;
        }
      }

      return false;
    }

    return true;
  });

  // Financial Stats
  const totalNettoBilled = invoices.reduce((acc, inv) => acc + inv.amountNetto, 0);
  const totalBruttoBilled = invoices.reduce((acc, inv) => acc + inv.amountBrutto, 0);
  const totalUnpaidBrutto = invoices
    .filter(inv => inv.status === 'UNPAID' || inv.status === 'OVERDUE')
    .reduce((acc, inv) => acc + inv.amountBrutto, 0);
  const overdueCount = invoices.filter(inv => inv.status === 'OVERDUE').length;

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateWaproConfig({
      serverAddress,
      databaseName,
      apiKey,
      defaultWarehouseId
    });
    setIsSettingsOpen(false);
  };

  const handleCreateInvoiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicketId) return;
    onCreateWaproDraftInvoice(selectedTicketId, customNettoAmount, invoiceNote);
    setIsNewInvoiceModalOpen(false);
    setSelectedTicketId('');
    setCustomNettoAmount(0);
    setInvoiceNote('');
  };

  // Pre-fill amount when ticket selected
  const handleSelectTicketForInvoice = (tId: string) => {
    setSelectedTicketId(tId);
    const foundTicket = tickets.find(t => t.id === tId);
    if (foundTicket) {
      const estimatedCost = (foundTicket.materialsCost || 0) + (foundTicket.customServiceCost || 0) + ((foundTicket.workTimeMinutes || 0) / 60 * 180);
      setCustomNettoAmount(estimatedCost > 0 ? Math.round(estimatedCost * 100) / 100 : 850);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Banner - WApro Integration Status */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl -z-10 pointer-events-none" />
        
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-blue-600/20 text-blue-400 rounded-2xl border border-blue-500/30 shadow-inner">
              <Database className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold font-display text-white tracking-wide">
                  Integracja Systemu z Programem Asseco WAPRO ERP
                </h2>
                <span className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-extrabold text-[10px] px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  WAPRO Mag WebAPI (Online)
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Automatyczna weryfikacja płatności, synchronizacja fakturowania i statusów rozliczeń z bazą MS SQL / WAPRO Mag.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <button
              type="button"
              onClick={handleTriggerSync}
              disabled={isSyncing}
              className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-lg cursor-pointer transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Synchronizowanie z WAPRO...' : 'Sprawdź Statusy Faktur WAPRO'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsNewInvoiceModalOpen(true)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-lg cursor-pointer transition-all flex items-center gap-2 active:scale-95"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Wystaw Fakturę z Zgłoszenia</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 cursor-pointer transition-colors"
              title="Konfiguracja połączenia z WAPRO ERP"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {syncFeedback && (
          <div className="mt-3 p-3 bg-blue-950/80 border border-blue-500/40 rounded-xl text-xs text-blue-200 flex items-center justify-between">
            <span>{syncFeedback}</span>
            <span className="text-[10px] text-slate-400">Ostatnia synchronizacja: {new Date().toLocaleTimeString()}</span>
          </div>
        )}
      </div>

      {/* Financial KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-white shadow-md">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
            <span>Łączne Fakturowanie Netto</span>
            <DollarSign className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-xl font-extrabold font-display text-white">
            {totalNettoBilled.toLocaleString('pl-PL', { minimumFractionDigits: 2 })} PLN
          </div>
          <p className="text-[10px] text-slate-500 mt-1">Brutto: {totalBruttoBilled.toLocaleString('pl-PL', { minimumFractionDigits: 2 })} PLN</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-white shadow-md">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
            <span>Do Zapłaty (Należności)</span>
            <CreditCard className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-extrabold font-display text-amber-400">
            {totalUnpaidBrutto.toLocaleString('pl-PL', { minimumFractionDigits: 2 })} PLN
          </div>
          <p className="text-[10px] text-slate-500 mt-1">Niezapłacone faktury klientów</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-white shadow-md">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
            <span>Faktury Przeterminowane</span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-xl font-extrabold font-display text-rose-400 flex items-center gap-2">
            <span>{overdueCount} szt.</span>
            {overdueCount > 0 && <span className="text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-full">Wymaga ponaglenia</span>}
          </div>
          <p className="text-[10px] text-slate-500 mt-1">Szybkie ponaglenie SMS/Email</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-white shadow-md">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
            <span>Połączenie z Serwerem ERP</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-sm font-bold text-slate-200 truncate">
            {config.serverAddress}
          </div>
          <p className="text-[10px] text-emerald-400 font-semibold mt-1">Baza: {config.databaseName}</p>
        </div>
      </div>

      {/* Ticket Invoice Search & Selection Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-600/20 text-blue-400 rounded-xl">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs font-extrabold text-white uppercase tracking-wider font-display flex items-center gap-2">
                Wyszukaj Fakturę dla Konkretnego Zgłoszenia Serwisowego
                <span className="bg-blue-500/20 text-blue-300 text-[10px] px-2 py-0.5 rounded-full border border-blue-500/30">
                  WAPRO ERP
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Wybierz zgłoszenie serwisowe z listy lub wpisz jego numer, nazwę maszyny lub S/N.
              </p>
            </div>
          </div>

          {ticketFilterId && (
            <button
              type="button"
              onClick={() => setTicketFilterId('')}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 self-start md:self-auto"
            >
              <X className="w-4 h-4 text-rose-400" />
              <span>Wyczyść filtr zgłoszenia</span>
            </button>
          )}
        </div>

        {/* Ticket Selector Dropdown */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-8">
            <select
              value={ticketFilterId}
              onChange={(e) => setTicketFilterId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer font-medium"
            >
              <option value="">-- Wszystkie zgłoszenia (Wyświetl wszystkie faktury WAPRO) --</option>
              {tickets.map((t) => {
                const linkedCount = invoices.filter(inv => inv.ticketId === t.id).length;
                return (
                  <option key={t.id} value={t.id}>
                    [{t.id}] {t.companyName} — {getTicketMachine(t)} (S/N: {getTicketSerial(t)}) {linkedCount > 0 ? `➔ [${linkedCount} FV]` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="md:col-span-4 flex items-center gap-2">
            <div className="text-[11px] text-slate-400 bg-slate-950 px-3 py-2 rounded-xl border border-slate-800 w-full flex items-center justify-between">
              <span>Zgłoszeń w bazie: <strong className="text-white">{tickets.length}</strong></span>
              <span>Powiązanych FV: <strong className="text-emerald-400">{invoices.filter(i => i.ticketId).length}</strong></span>
            </div>
          </div>
        </div>

        {/* Selected Ticket Highlight Box */}
        {selectedTicket && (
          <div className="mt-2 bg-gradient-to-r from-blue-950/60 to-slate-900 border border-blue-500/40 rounded-xl p-4 text-xs text-white space-y-3 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-blue-800/40 pb-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-black text-xs text-blue-300 bg-blue-900/80 px-2 py-0.5 rounded border border-blue-500/50">
                    {selectedTicket.id}
                  </span>
                  <h4 className="font-extrabold text-sm text-white">{selectedTicket.companyName}</h4>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    selectedTicket.status === 'RESOLVED' || selectedTicket.status === 'CLOSED'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                  }`}>
                    Status: {selectedTicket.status}
                  </span>
                </div>
                <p className="text-slate-300 text-xs">
                  <strong>Urządzenie:</strong> {getTicketMachine(selectedTicket)} | <strong>Nr seryjny:</strong> {getTicketSerial(selectedTicket)} | <strong>NIP:</strong> {selectedTicket.nip || 'Brak'}
                </p>
                {selectedTicket.description && (
                  <p className="text-[11px] text-slate-400 italic line-clamp-1">
                    "{selectedTicket.description}"
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTicketId(selectedTicket.id);
                    handleSelectTicketForInvoice(selectedTicket.id);
                    setIsNewInvoiceModalOpen(true);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2 px-3 rounded-xl shadow cursor-pointer transition-all flex items-center gap-1.5"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Wystaw FV dla tego zgłoszenia</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 pt-1">
              <div className="flex items-center gap-4 flex-wrap">
                <span>Koszt części: <strong className="text-amber-300 font-mono">{(selectedTicket.materialsCost || 0).toFixed(2)} PLN</strong></span>
                <span>Koszt robocizny: <strong className="text-cyan-300 font-mono">{(selectedTicket.customServiceCost || 0).toFixed(2)} PLN</strong></span>
                <span>Czas pracy: <strong className="text-slate-200">{selectedTicket.workTimeMinutes || 0} min</strong></span>
              </div>
              <div className="text-right">
                <span>Faktury w WAPRO dla tego zleceniodawcy: <strong className="text-emerald-400 font-bold font-mono">{filteredInvoices.length} szt.</strong></span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Invoice Filter & Search Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-md flex flex-col md:flex-row items-center justify-between gap-3 text-white">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Szukaj wg numeru FV, NIP, firmy lub Zgłoszenia..."
            className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="text-xs text-slate-400 font-semibold shrink-0">Status:</span>

          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
              statusFilter === 'ALL'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
            }`}
          >
            Wszystkie ({invoices.length})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('UNPAID')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
              statusFilter === 'UNPAID'
                ? 'bg-amber-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
            }`}
          >
            Do zapłaty
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('OVERDUE')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
              statusFilter === 'OVERDUE'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
            }`}
          >
            Przeterminowane
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('PAID')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
              statusFilter === 'PAID'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
            }`}
          >
            Opłacone
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('PROCESSING')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
              statusFilter === 'PROCESSING'
                ? 'bg-cyan-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
            }`}
          >
            W trakcie WAPRO
          </button>
        </div>
      </div>

      {/* Invoices List Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-extrabold tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Numer Faktury WAPRO</th>
                <th className="py-3 px-4">Klient / NIP</th>
                <th className="py-3 px-4">Zgłoszenie Serwisowe</th>
                <th className="py-3 px-4">Kwota Netto / Brutto</th>
                <th className="py-3 px-4">Termin Płatności</th>
                <th className="py-3 px-4">Status WAPRO</th>
                <th className="py-3 px-4 text-right">Akcje</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {filteredInvoices.length > 0 ? (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-white font-mono">
                      <div className="flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                        <span>{inv.invoiceNumber}</span>
                      </div>
                      <span className="text-[9px] text-slate-500 font-sans block">ID WAPRO: {inv.waproDocId}</span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-200">{inv.companyName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">NIP: {inv.nip}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      {inv.ticketId ? (
                        <div className="space-y-1">
                          <button
                            type="button"
                            onClick={() => setTicketFilterId(inv.ticketId || '')}
                            className="bg-blue-900/50 hover:bg-blue-800/80 border border-blue-700/60 text-blue-300 text-[11px] font-bold px-2 py-0.5 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors"
                            title="Filtruj listę wg tego zgłoszenia"
                          >
                            <Tag className="w-3 h-3 text-blue-400" />
                            <span>{inv.ticketId}</span>
                          </button>

                          {(() => {
                            const relTicket = tickets.find(t => t.id === inv.ticketId);
                            if (relTicket) {
                              return (
                                <div className="text-[10px] text-slate-400">
                                  <span className="text-slate-300 font-semibold">{getTicketMachine(relTicket)}</span>
                                  <span className="block text-[9px] text-slate-500 font-mono">S/N: {getTicketSerial(relTicket)}</span>
                                </div>
                              );
                            }
                            return null;
                          })()}

                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                setLinkingInvoice(inv);
                                setTargetLinkTicketId(inv.ticketId || '');
                              }}
                              className="text-[10px] text-slate-400 hover:text-blue-300 underline flex items-center gap-1 cursor-pointer mt-0.5"
                            >
                              <LinkIcon className="w-2.5 h-2.5" />
                              Zmień powiązanie
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <span className="text-slate-500 text-[10px] italic block">Brak przypisanego zgłoszenia</span>
                          <button
                            type="button"
                            onClick={() => {
                              setLinkingInvoice(inv);
                              setTargetLinkTicketId('');
                            }}
                            className="text-[10px] text-blue-400 hover:text-blue-300 bg-blue-950/60 hover:bg-blue-900/80 border border-blue-800/60 px-2 py-0.5 rounded-md inline-flex items-center gap-1 cursor-pointer font-bold transition-colors"
                          >
                            <LinkIcon className="w-2.5 h-2.5" />
                            Przypisz zgłoszenie
                          </button>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-white font-mono">
                        {inv.amountBrutto.toLocaleString('pl-PL', { minimumFractionDigits: 2 })} PLN
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Netto: {inv.amountNetto.toLocaleString('pl-PL', { minimumFractionDigits: 2 })} PLN (+23% VAT)
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-slate-200">{inv.dueDate}</div>
                      <div className="text-[9px] text-slate-400 uppercase">
                        {inv.paymentMethod === 'TRANSFER_14D' ? 'Przelew 14 dni' 
                          : inv.paymentMethod === 'TRANSFER_7D' ? 'Przelew 7 dni' 
                          : 'Gotówka / Split Payment'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      {inv.status === 'PAID' && (
                        <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold text-[10px] px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          Opłacona ({inv.paidDate || 'WAPRO'})
                        </span>
                      )}

                      {inv.status === 'UNPAID' && (
                        <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold text-[10px] px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-400" />
                          Oczekuje na zapłatę
                        </span>
                      )}

                      {inv.status === 'OVERDUE' && (
                        <span className="bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold text-[10px] px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-rose-400 animate-pulse" />
                          Przeterminowana!
                        </span>
                      )}

                      {inv.status === 'PROCESSING' && (
                        <span className="bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold text-[10px] px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                          <RefreshCw className="w-3 h-3 text-cyan-400 animate-spin" />
                          Przetwarzanie w WAPRO
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {(inv.status === 'UNPAID' || inv.status === 'OVERDUE') && (
                          <button
                            type="button"
                            onClick={() => onSendPaymentReminder(inv)}
                            className="p-1.5 bg-amber-600/30 hover:bg-amber-600 text-amber-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                            title="Wyślij ponaglenie zapłaty SMS / Email"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            const newSt = inv.status === 'PAID' ? 'UNPAID' : 'PAID';
                            onUpdateInvoiceStatus(inv.id, newSt);
                          }}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold rounded-lg transition-colors border border-slate-700 cursor-pointer"
                          title="Zmień status płatności ręcznie"
                        >
                          {inv.status === 'PAID' ? 'Oznacz jako nieopłaconą' : 'Oznacz jako OPŁACONĄ'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Brak faktur spełniających kryteria wyszukiwania.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal - Wystaw Fakturę z Zgłoszenia */}
      {isNewInvoiceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 text-white rounded-2xl w-full max-w-lg shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-600/20 text-emerald-400 rounded-lg">
                  <PlusCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white font-display">Wystaw Fakturę Proforma / VAT w WAPRO</h3>
                  <p className="text-[10px] text-slate-400">Przekaż dane protokołu serwisowego bezpośrednio do bazy ERP</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewInvoiceModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateInvoiceSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  Wybierz Zgłoszenie Serwisowe:
                </label>
                <select
                  value={selectedTicketId}
                  onChange={(e) => handleSelectTicketForInvoice(e.target.value)}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">-- Wybierz zgłoszenie --</option>
                  {tickets.map(t => (
                    <option key={t.id} value={t.id}>
                      [{t.id}] {t.companyName} - NIP: {t.nip} ({t.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  Kwota Usługi Serwisowej Netto (PLN):
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={customNettoAmount}
                  onChange={(e) => setCustomNettoAmount(parseFloat(e.target.value) || 0)}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white font-mono text-sm focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Kwota Brutto (+23% VAT): <span className="text-emerald-400 font-bold font-mono">{(customNettoAmount * 1.23).toFixed(2)} PLN</span>
                </p>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  Uwagi do fakturowania w WAPRO Mag (Opcjonalnie):
                </label>
                <textarea
                  value={invoiceNote}
                  onChange={(e) => setInvoiceNote(e.target.value)}
                  placeholder="np. Usługa serwisowa z dojazdem, wymiana uszczelnień i diagnoza układu..."
                  rows={2}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white placeholder-slate-500 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsNewInvoiceModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg cursor-pointer flex items-center gap-1.5"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Przekaż do WAPRO</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal - Konfiguracja Połączenia WAPRO */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 text-white rounded-2xl w-full max-w-lg shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-600/20 text-blue-400 rounded-lg">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white font-display">Parametry Łącza Asseco WAPRO ERP</h3>
                  <p className="text-[10px] text-slate-400">Konfiguracja WebAPI / Bazy MS SQL WAPRO Mag & Fakir</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  Adres Serwera SQL / WebAPI WAPRO:
                </label>
                <input
                  type="text"
                  value={serverAddress}
                  onChange={(e) => setServerAddress(e.target.value)}
                  placeholder="np. 192.168.1.150:1433 lub wapro.naszaserwer.pl/api"
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  Nazwa Bazy Danych WAPRO Mag:
                </label>
                <input
                  type="text"
                  value={databaseName}
                  onChange={(e) => setDatabaseName(e.target.value)}
                  placeholder="np. WAPRO_MAG_2026"
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  Klucz API / Token Autoryzacji WAPRO:
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  Identyfikator Magazynu Domyślnego:
                </label>
                <input
                  type="text"
                  value={defaultWarehouseId}
                  onChange={(e) => setDefaultWarehouseId(e.target.value)}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-lg cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Zapisz Konfigurację</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal - Przypisywanie Faktury do Zgłoszenia */}
      {linkingInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 text-white rounded-2xl w-full max-w-lg shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-600/20 text-blue-400 rounded-lg">
                  <LinkIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white font-display">Powiąż Fakturę ze Zgłoszeniem Serwisowym</h3>
                  <p className="text-[10px] text-slate-400">Faktura WAPRO: <span className="font-mono text-blue-300 font-bold">{linkingInvoice.invoiceNumber}</span> ({linkingInvoice.amountBrutto} PLN brutto)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLinkingInvoice(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
                <div className="text-[10px] text-slate-500 font-semibold">Dane Nabywcy na Fakturze:</div>
                <div className="font-bold text-white text-xs">{linkingInvoice.companyName}</div>
                <div className="text-[10px] text-slate-400 font-mono">NIP: {linkingInvoice.nip}</div>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  Wybierz Zgłoszenie Serwisowe do Powiązania:
                </label>
                <select
                  value={targetLinkTicketId}
                  onChange={(e) => setTargetLinkTicketId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <option value="">-- Odłącz / Brak powiązania --</option>
                  {tickets.map(t => (
                    <option key={t.id} value={t.id}>
                      [{t.id}] {t.companyName} — {getTicketMachine(t)} (S/N: {getTicketSerial(t)})
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  Po zapisaniu faktura będzie natychmiast widoczna w karcie danego zgłoszenia oraz przy wyszukiwaniu wg tego zgłoszenia.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setLinkingInvoice(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onLinkInvoiceToTicket) {
                      onLinkInvoiceToTicket(linkingInvoice.id, targetLinkTicketId);
                    } else {
                      linkingInvoice.ticketId = targetLinkTicketId || undefined;
                    }
                    if (targetLinkTicketId) {
                      setTicketFilterId(targetLinkTicketId);
                    }
                    setLinkingInvoice(null);
                  }}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-lg cursor-pointer flex items-center gap-1.5"
                >
                  <LinkIcon className="w-4 h-4" />
                  <span>Zapisz Powiązanie</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
