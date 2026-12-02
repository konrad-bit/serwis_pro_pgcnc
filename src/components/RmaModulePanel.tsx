import React, { useState } from 'react';
import { Package, Truck, RotateCcw, AlertTriangle, Plus, Search, Filter, CheckCircle2, Clock, Printer, Building, FileText, ArrowUpRight, X, ShieldAlert, Sparkles, RefreshCw } from 'lucide-react';
import { RmaClaim, SparePart, Ticket } from '../types';

interface RmaModulePanelProps {
  rmaClaims: RmaClaim[];
  spareParts: SparePart[];
  tickets: Ticket[];
  onAddRmaClaim: (rma: Omit<RmaClaim, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateRmaStatus: (rmaId: string, status: RmaClaim['status'], notes?: string) => Promise<void>;
}

export default function RmaModulePanel({
  rmaClaims = [],
  spareParts = [],
  tickets = [],
  onAddRmaClaim,
  onUpdateRmaStatus
}: RmaModulePanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CREATED' | 'SENT_TO_SUPPLIER' | 'ACCEPTED_REPLACED' | 'REJECTED'>('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedRmaForPrint, setSelectedRmaForPrint] = useState<RmaClaim | null>(null);

  // Form State
  const [rmaNumber, setRmaNumber] = useState(`RMA/PGCNC/${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 900)}`);
  const [companyName, setCompanyName] = useState('');
  const [partName, setPartName] = useState('');
  const [partSku, setPartSku] = useState('');
  const [faultySerialNo, setFaultySerialNo] = useState('');
  const [supplierName, setSupplierName] = useState('HSD Spindles Italy');
  const [issueDescription, setIssueDescription] = useState('');
  const [linkedTicketId, setLinkedTicketId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredClaims = rmaClaims.filter(rma => {
    const matchesSearch = rma.rmaNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rma.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rma.partName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rma.supplierName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (rma.faultySerialNo || '').toLowerCase().includes(searchTerm.toLowerCase());

    if (statusFilter === 'ALL') return matchesSearch;
    return matchesSearch && rma.status === statusFilter;
  });

  const handleCreateRma = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partName || !supplierName || !issueDescription) return;

    setIsSubmitting(true);
    try {
      await onAddRmaClaim({
        rmaNumber,
        ticketId: linkedTicketId || undefined,
        companyName: companyName || 'Serwis Głównodowodzący PGCNC',
        partName,
        partSku: partSku || `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
        faultySerialNo,
        supplierName,
        issueDescription,
        status: 'CREATED'
      });

      setIsAddModalOpen(false);
      setPartName('');
      setFaultySerialNo('');
      setIssueDescription('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintRma = (rma: RmaClaim) => {
    setSelectedRmaForPrint(rma);
    setTimeout(() => window.print(), 200);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      
      {/* Top Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-lg border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-amber-500/20 text-amber-400 rounded-2xl border border-amber-500/30 shrink-0">
            <RotateCcw className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold font-display uppercase tracking-wider text-white">
                Weryfikacja Statusu Gwarancji i Protokoły RMA
              </h2>
              <span className="bg-amber-500 text-slate-950 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase">
                Punkt 5
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Weryfikacja warunków gwarancji (2/3 lata, coroczne przeglądy) oraz obsługa protokołów RMA dla uszkodzonych podzespołów producentów (Yaskawa, HSD, Syntec, Hiwin, Delta).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-4 py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nowy Protokół RMA Zwrotu Części</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="p-3 bg-blue-100 text-blue-800 rounded-xl">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase">Pozycje w Magazynie</p>
            <p className="text-xl font-extrabold text-slate-900 font-mono mt-0.5">{spareParts.length} pozycji</p>
          </div>
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-4 shadow-sm flex items-center gap-3 bg-amber-50/40">
          <div className="p-3 bg-amber-100 text-amber-800 rounded-xl">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-amber-800 uppercase">Protokóły RMA w Toku</p>
            <p className="text-xl font-extrabold text-amber-900 font-mono mt-0.5">
              {rmaClaims.filter(r => r.status === 'CREATED' || r.status === 'SENT_TO_SUPPLIER').length}
            </p>
          </div>
        </div>

        <div className="bg-white border border-emerald-200 rounded-2xl p-4 shadow-sm flex items-center gap-3 bg-emerald-50/40">
          <div className="p-3 bg-emerald-100 text-emerald-800 rounded-xl">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-emerald-800 uppercase">Rozliczone i Wymienione</p>
            <p className="text-xl font-extrabold text-emerald-900 font-mono mt-0.5">
              {rmaClaims.filter(r => r.status === 'ACCEPTED_REPLACED').length}
            </p>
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
            placeholder="Szukaj wg nr RMA, dostawcy, klienta lub nr seryjnego części..."
            className="w-full text-xs font-medium pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 bg-slate-50 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <span className="text-xs text-slate-500 font-bold shrink-0">Status:</span>
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
              statusFilter === 'ALL' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Wszystkie ({rmaClaims.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('SENT_TO_SUPPLIER')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
              statusFilter === 'SENT_TO_SUPPLIER' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-800'
            }`}
          >
            🚚 Wysłane do Dostawcy
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('ACCEPTED_REPLACED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
              statusFilter === 'ACCEPTED_REPLACED' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-800'
            }`}
          >
            ✅ Wymienione
          </button>
        </div>
      </div>

      {/* RMA Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 bg-slate-900 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-between">
          <span>Wygenerowane Protokoły Zwrotu Gwarancyjnego RMA (PGCNC Service)</span>
          <span className="text-[10px] font-mono text-slate-400">Total: {filteredClaims.length}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-600 font-extrabold uppercase border-b border-slate-200">
                <th className="p-3">Numer RMA</th>
                <th className="p-3">Podzespół / Część</th>
                <th className="p-3">Dostawca / Producent</th>
                <th className="p-3">Klient / Zgłoszenie</th>
                <th className="p-3">Status RMA</th>
                <th className="p-3 text-right">Akcje</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredClaims.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    Brak utworzonych protokołów RMA. Utwórz nowy protokół dla uszkodzonej części podlegającej gwarancji producenta.
                  </td>
                </tr>
              ) : (
                filteredClaims.map((rma) => (
                  <tr key={rma.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono font-extrabold text-blue-700">
                      {rma.rmaNumber}
                      <p className="text-[10px] text-slate-400 font-sans font-normal">{new Date(rma.createdAt).toLocaleDateString()}</p>
                    </td>

                    <td className="p-3">
                      <p className="font-extrabold text-slate-900">{rma.partName}</p>
                      <p className="text-[10px] text-slate-500 font-mono">
                        SN: {rma.faultySerialNo || 'Brak'} | SKU: {rma.partSku}
                      </p>
                    </td>

                    <td className="p-3 font-bold text-slate-800">
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                        {rma.supplierName}
                      </span>
                    </td>

                    <td className="p-3">
                      <p className="font-bold text-slate-800">{rma.companyName}</p>
                      {rma.ticketId && (
                        <p className="text-[10px] text-blue-600 font-mono">Zgłoszenie: {rma.ticketId}</p>
                      )}
                    </td>

                    <td className="p-3">
                      <select
                        value={rma.status}
                        onChange={(e) => onUpdateRmaStatus(rma.id, e.target.value as any)}
                        className={`text-[11px] font-extrabold border rounded-lg px-2.5 py-1 focus:outline-none ${
                          rma.status === 'ACCEPTED_REPLACED' ? 'bg-emerald-100 text-emerald-900 border-emerald-300' :
                          rma.status === 'SENT_TO_SUPPLIER' ? 'bg-amber-100 text-amber-900 border-amber-300' :
                          rma.status === 'REJECTED' ? 'bg-rose-100 text-rose-900 border-rose-300' :
                          'bg-slate-100 text-slate-800 border-slate-300'
                        }`}
                      >
                        <option value="CREATED">📝 Utworzono Etykietę RMA</option>
                        <option value="SENT_TO_SUPPLIER">🚚 Wysyłka do Fabryki/Dostawcy</option>
                        <option value="ACCEPTED_REPLACED">✅ Zaakceptowano (Nowa część / Wymiana)</option>
                        <option value="REJECTED">❌ Odrzucono przez Dostawcę</option>
                        <option value="CLOSED">🔒 Zamknięto RMA</option>
                      </select>
                    </td>

                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => handlePrintRma(rma)}
                        className="px-2.5 py-1.5 bg-slate-800 hover:bg-black text-white rounded-lg font-bold text-[11px] transition-colors flex items-center gap-1 ml-auto cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Drukuj RMA</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Add RMA Claim */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden flex flex-col my-8 animate-fadeIn">
            
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500 text-slate-950 rounded-xl">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <h3 className="text-base font-extrabold font-display uppercase tracking-wider text-white">
                  Nowy Protokół Zwrotu RMA Części do Fabryki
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

            <form onSubmit={handleCreateRma} className="p-6 space-y-4">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Numer Protokołu RMA:</label>
                  <input
                    type="text"
                    value={rmaNumber}
                    onChange={(e) => setRmaNumber(e.target.value)}
                    className="w-full text-xs font-mono font-bold border border-slate-300 rounded-xl p-2.5 bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Producent / Dostawca Podzespołu: *</label>
                  <select
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    className="w-full text-xs font-bold border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  >
                    <option value="HSD Spindles Italy">HSD Spindles (Wrzeciona)</option>
                    <option value="Yaskawa Electric Europe">Yaskawa (Serwonapędy/Falowniki)</option>
                    <option value="Syntec CNC Automation">Syntec (Sterowanie CNC)</option>
                    <option value="Hiwin Linear Motion">Hiwin (Prowadnice/Wózki)</option>
                    <option value="Delta Electronics">Delta Electronics (Automatyka)</option>
                    <option value="Raycus Laser Source">Raycus (Źródło Lasera Fiber)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nazwa części / podzespołu: *</label>
                  <input
                    type="text"
                    required
                    value={partName}
                    onChange={(e) => setPartName(e.target.value)}
                    placeholder="np. Falownik Yaskawa GA700 11kW"
                    className="w-full text-xs font-medium border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nr seryjny uszkodzonej części:</label>
                  <input
                    type="text"
                    value={faultySerialNo}
                    onChange={(e) => setFaultySerialNo(e.target.value)}
                    placeholder="np. YAS-2024-9982"
                    className="w-full text-xs font-mono font-bold border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Klient / Powiązane Zgłoszenie Serwisowe:</label>
                <select
                  value={linkedTicketId}
                  onChange={(e) => {
                    setLinkedTicketId(e.target.value);
                    const selected = tickets.find(t => t.id === e.target.value);
                    if (selected) setCompanyName(selected.companyName);
                  }}
                  className="w-full text-xs font-bold border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                >
                  <option value="">-- Wybierz zgłoszenie serwisowe --</option>
                  {tickets.map(t => (
                    <option key={t.id} value={t.id}>{t.id} - {t.companyName} ({t.machineModel || 'CNC'})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Opis wady technicznej dla producenta: *</label>
                <textarea
                  rows={3}
                  required
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  placeholder="np. Błąd błędu przeciążenia falownika E.OC1 po 10 minutach pracy. Brak reakcji na sygnał gotowości z płyty głównej Syntec."
                  className="w-full text-xs font-medium border border-slate-300 rounded-xl p-3 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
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
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Zapisywanie...' : 'Wygeneruj Etykietę RMA'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Printable RMA Document Preview */}
      {selectedRmaForPrint && (
        <div className="hidden print:block fixed inset-0 bg-white p-8 text-black">
          <div className="border-4 border-black p-6 space-y-6 max-w-2xl mx-auto">
            <div className="flex justify-between items-start border-b-2 border-black pb-4">
              <div>
                <h1 className="text-2xl font-black uppercase">PGCNC SERWIS — PROTOKÓŁ RMA ZWROTU</h1>
                <p className="text-xs font-bold">Autoryzowane Zgłoszenie Reklamacyjne do Producenta</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-mono font-black">{selectedRmaForPrint.rmaNumber}</p>
                <p className="text-xs">Data: {new Date().toLocaleDateString()}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-black uppercase">Dostawca / Fabryka Docelowa:</p>
                <p className="font-bold text-sm">{selectedRmaForPrint.supplierName}</p>
              </div>
              <div>
                <p className="font-black uppercase">Klient / Użytkownik Maszyny:</p>
                <p className="font-bold text-sm">{selectedRmaForPrint.companyName}</p>
              </div>
            </div>

            <div className="border border-black p-4 space-y-2 text-xs">
              <p className="font-black uppercase">Szczegóły Części:</p>
              <p>Nazwa: <strong>{selectedRmaForPrint.partName}</strong></p>
              <p>Numer Seryjny: <strong className="font-mono">{selectedRmaForPrint.faultySerialNo || 'N/A'}</strong></p>
              <p>Opis Usterki: {selectedRmaForPrint.issueDescription}</p>
            </div>

            <div className="border-2 border-dashed border-black p-6 text-center space-y-2">
              <p className="font-mono text-xl font-black">* {selectedRmaForPrint.rmaNumber} *</p>
              <p className="text-[10px]">KOD KRESKOWY PRZESYŁKI RMA DO Działu Zwrotów PGCNC</p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
