import React, { useState } from 'react';
import { ShieldCheck, AlertTriangle, CheckCircle2, XCircle, FileText, Printer, Clock, Building, Wrench, Package, Save, X, Sparkles } from 'lucide-react';
import { Ticket, WarrantyClaimInfo, WarrantyStatus } from '../types';

interface WarrantyClaimModalProps {
  ticket: Ticket;
  isOpen: boolean;
  onClose: () => void;
  onSaveClaim: (ticketId: string, claimData: WarrantyClaimInfo) => Promise<void>;
  currentUserName?: string;
}

export default function WarrantyClaimModal({
  ticket,
  isOpen,
  onClose,
  onSaveClaim,
  currentUserName = 'Dział Jakości PGCNC'
}: WarrantyClaimModalProps) {
  if (!isOpen) return null;

  const existingClaim = ticket.warrantyClaim || {
    claimNumber: `REK/PGCNC/${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 900)}`,
    warrantyStartDate: ticket.createdAt.split('T')[0],
    warrantyPeriodMonths: 24,
    warrantyEndDate: new Date(new Date(ticket.createdAt).setMonth(new Date(ticket.createdAt).getMonth() + 24)).toISOString().split('T')[0],
    warrantyStatus: 'CLAIM_PENDING' as WarrantyStatus,
    claimReason: ticket.description || 'Zgłoszenie wady fabrycznej w okresie gwarancyjnym.',
    qaDecision: 'PENDING',
    qaInspector: currentUserName,
    qaNotes: '',
    faultyPartName: '',
    faultyPartSerialNo: ''
  };

  const [claimNumber, setClaimNumber] = useState(existingClaim.claimNumber);
  const [startDate, setStartDate] = useState(existingClaim.warrantyStartDate || '');
  const [months, setMonths] = useState(existingClaim.warrantyPeriodMonths || 24);
  const [claimReason, setClaimReason] = useState(existingClaim.claimReason);
  const [qaDecision, setQaDecision] = useState<'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CONDITIONAL'>(existingClaim.qaDecision || 'PENDING');
  const [qaInspector, setQaInspector] = useState(existingClaim.qaInspector || currentUserName);
  const [qaNotes, setQaNotes] = useState(existingClaim.qaNotes || '');
  const [faultyPartName, setFaultyPartName] = useState(existingClaim.faultyPartName || '');
  const [faultyPartSerialNo, setFaultyPartSerialNo] = useState(existingClaim.faultyPartSerialNo || '');
  const [isSaving, setIsSaving] = useState(false);

  // Machine series and annual inspection condition state
  const [machineSeries, setMachineSeries] = useState(existingClaim.machineSeries || 'PGCNC Router ATC / Pro');
  const [annualInspectionPriceNetto, setAnnualInspectionPriceNetto] = useState(existingClaim.annualInspectionPriceNetto || 2500);
  const [annualInspectionStatus, setAnnualInspectionStatus] = useState<'COMPLETED_ON_TIME' | 'DUE_SOON' | 'OVERDUE_VOID_RISK'>(
    existingClaim.annualInspectionStatus || 'COMPLETED_ON_TIME'
  );

  // Compute calculated warranty end date
  const calculatedEndDate = React.useMemo(() => {
    if (!startDate) return '';
    const d = new Date(startDate);
    d.setMonth(d.getMonth() + Number(months));
    return d.toISOString().split('T')[0];
  }, [startDate, months]);

  const isWarrantyActive = React.useMemo(() => {
    if (!calculatedEndDate) return false;
    const isPeriodValid = new Date(calculatedEndDate) >= new Date();
    // Warranty is fully valid if period is valid AND annual inspection requirement is met
    return isPeriodValid && annualInspectionStatus !== 'OVERDUE_VOID_RISK';
  }, [calculatedEndDate, annualInspectionStatus]);

  const handleSave = async () => {
    setIsSaving(true);
    let finalStatus: WarrantyStatus = 'CLAIM_PENDING';
    if (qaDecision === 'ACCEPTED') finalStatus = 'CLAIM_ACCEPTED';
    else if (qaDecision === 'REJECTED') finalStatus = 'CLAIM_REJECTED';
    else finalStatus = isWarrantyActive ? 'VALID' : 'EXPIRED';

    const claimData: WarrantyClaimInfo = {
      claimNumber,
      warrantyStartDate: startDate,
      warrantyPeriodMonths: Number(months),
      warrantyEndDate: calculatedEndDate,
      warrantyStatus: finalStatus,
      claimReason,
      qaDecision,
      qaInspector,
      qaNotes,
      decisionDate: new Date().toISOString(),
      faultyPartName,
      faultyPartSerialNo,
      annualInspectionRequired: true,
      annualInspectionStatus,
      annualInspectionPriceNetto: Number(annualInspectionPriceNetto),
      machineSeries
    };

    try {
      await onSaveClaim(ticket.id, claimData);
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col my-8 animate-fadeIn">
        
        {/* Modal Header */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold font-display uppercase tracking-wider text-white">
                  Karta Reklamacji i Weryfikacja Gwarancji PGCNC
                </h3>
                <span className="bg-amber-500 text-slate-950 font-black text-[10px] px-2 py-0.5 rounded-full uppercase">
                  RMA #{claimNumber}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Zgłoszenie: <span className="font-semibold text-slate-200">{ticket.id}</span> | Klient: <span className="font-semibold text-slate-200">{ticket.companyName}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">

          {/* Machine & Warranty Status Banner */}
          <div className={`p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
            isWarrantyActive
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}>
            <div className="flex items-center gap-3">
              {isWarrantyActive ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0" />
              )}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider">
                  {isWarrantyActive ? '✅ Maszyna Objęta Aktywną Gwarancją PGCNC' : '⚠️ Maszyna Po Okresie Gwarancji Fabrycznej'}
                </p>
                <p className="text-xs mt-0.5 opacity-90">
                  Uruchomienie: <strong>{startDate || 'Brak daty'}</strong> | Koniec Gwarancji: <strong>{calculatedEndDate || 'Brak daty'}</strong> ({months} mies.)
                </p>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <span className={`inline-block text-xs font-extrabold px-3 py-1 rounded-lg border ${
                isWarrantyActive ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-rose-100 text-rose-800 border-rose-300'
              }`}>
                {isWarrantyActive ? 'GWARANCJA WAŻNA' : 'GWARANCJA WYGASŁA'}
              </span>
            </div>
          </div>

          {/* Technical Machine Specs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase">Model Maszyny CNC:</label>
              <p className="font-bold text-slate-900 mt-0.5">{ticket.machineModel || 'PGCNC Router 2030 Pro (Nieokreślony)'}</p>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase">Numer Seryjny Maszyny:</label>
              <p className="font-mono font-bold text-slate-900 mt-0.5">{ticket.machineSerialNumber || 'PG-2025-CNC-8842'}</p>
            </div>
          </div>

          {/* Section 1: Dates & Warranty Details */}
          <div className="space-y-3">
            <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 pb-2">
              <Clock className="w-4 h-4 text-blue-600" />
              1. Dane Okresu Gwarancyjnego Maszyny i Czas Trwania
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Numer Reklamacji (RMA):</label>
                <input
                  type="text"
                  value={claimNumber}
                  onChange={(e) => setClaimNumber(e.target.value)}
                  className="w-full text-xs font-mono font-bold border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Data Uruchomienia / Zakupu:</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full text-xs font-bold border border-slate-300 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Czas Gwarancji Wybrany przy Zakupie:</label>
                <select
                  value={months}
                  onChange={(e) => setMonths(Number(e.target.value))}
                  className="w-full text-xs font-bold border border-slate-300 rounded-xl px-3 py-2 bg-amber-50 text-amber-950 font-extrabold border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                >
                  <option value={24}>2 Lata (24 miesiące - Standard PGCNC)</option>
                  <option value={36}>3 Lata (36 miesięcy - Opcja przy zakupie)</option>
                  <option value={12}>1 Rok (12 miesięcy)</option>
                  <option value={60}>5 Lat (60 miesięcy - Pakiet Specjalny)</option>
                </select>
              </div>
            </div>

            {/* Warunek Utrzymania Gwarancji - Coroczny Płatny Przegląd */}
            <div className="p-4 bg-slate-900 text-white rounded-xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                    Warunek Utrzymania Gwarancji {months / 12}-Letniej (Coroczny Płatny Przegląd)
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded">
                  OPŁATA DLA SERII
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Seria Maszyny CNC:</label>
                  <select
                    value={machineSeries}
                    onChange={(e) => {
                      const series = e.target.value;
                      setMachineSeries(series);
                      if (series.includes('ATC')) setAnnualInspectionPriceNetto(2500);
                      else if (series.includes('Standard')) setAnnualInspectionPriceNetto(1800);
                      else if (series.includes('Nesting')) setAnnualInspectionPriceNetto(3200);
                      else if (series.includes('Laser')) setAnnualInspectionPriceNetto(4500);
                      else if (series.includes('Cobra')) setAnnualInspectionPriceNetto(3800);
                    }}
                    className="w-full font-bold border border-slate-700 rounded-lg px-2.5 py-1.5 bg-slate-800 text-white"
                  >
                    <option value="PGCNC Router ATC / Pro">PGCNC Router ATC / Pro</option>
                    <option value="PGCNC Router Standard / Light">PGCNC Router Standard / Light</option>
                    <option value="PGCNC Nesting Line Heavy">PGCNC Nesting Line Heavy</option>
                    <option value="PGCNC Fiber Laser Precision">PGCNC Fiber Laser Precision</option>
                    <option value="PGCNC Cobra 3D / Multi-Axis">PGCNC Cobra 3D / Multi-Axis</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Ustalona Opłata za Przegląd (PLN Netto):</label>
                  <input
                    type="number"
                    value={annualInspectionPriceNetto}
                    onChange={(e) => setAnnualInspectionPriceNetto(Number(e.target.value))}
                    className="w-full font-mono font-extrabold border border-slate-700 rounded-lg px-2.5 py-1.5 bg-slate-800 text-amber-300"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Status Corocznego Przeglądu:</label>
                  <select
                    value={annualInspectionStatus}
                    onChange={(e) => setAnnualInspectionStatus(e.target.value as any)}
                    className={`w-full font-extrabold border rounded-lg px-2.5 py-1.5 ${
                      annualInspectionStatus === 'COMPLETED_ON_TIME'
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                        : annualInspectionStatus === 'DUE_SOON'
                        ? 'bg-amber-950 text-amber-300 border-amber-700'
                        : 'bg-rose-950 text-rose-300 border-rose-700'
                    }`}
                  >
                    <option value="COMPLETED_ON_TIME">✅ Wykonany na czas (Gwarancja ważna)</option>
                    <option value="DUE_SOON">⏱️ Przegląd nadchodzący (Oczekuje)</option>
                    <option value="OVERDUE_VOID_RISK">🚨 Brak przeglądu (Ryzyko utraty gwarancji)</option>
                  </select>
                </div>
              </div>

              <p className="text-[11px] text-slate-300 bg-slate-800/80 p-2.5 rounded-lg border border-slate-700/60 leading-relaxed">
                ℹ️ <strong>Warunki Gwarancji PGCNC:</strong> Standardowy okres gwarancji wynosi 2 lub 3 lata (wybierany przy zakupie). Warunkiem zachowania ochrony gwarancyjnej producenta jest coroczne wykonanie płatnego przeglądu okresowego w kwocie ustalonej dla danej serii maszyny (<strong>{annualInspectionPriceNetto} PLN netto</strong>).
              </p>
            </div>
          </div>

          {/* Section 2: Faulty Component & Claim Description */}
          <div className="space-y-3">
            <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 pb-2">
              <Package className="w-4 h-4 text-amber-600" />
              2. Opis Reklamowanej Wady / Uszkodzonej Części
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nazwa uszkodzonego podzespołu:</label>
                <input
                  type="text"
                  value={faultyPartName}
                  onChange={(e) => setFaultyPartName(e.target.value)}
                  placeholder="np. Wrzeciono HSD 9kW, Falownik Yaskawa 11kW, Serwonapęd X"
                  className="w-full text-xs font-medium border border-slate-300 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nr seryjny podzespołu / części:</label>
                <input
                  type="text"
                  value={faultyPartSerialNo}
                  onChange={(e) => setFaultyPartSerialNo(e.target.value)}
                  placeholder="np. SN-YAS-2024-99182"
                  className="w-full text-xs font-mono font-medium border border-slate-300 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Uzasadnienie Zgłoszenia Reklamacyjnego Klienta:</label>
              <textarea
                rows={3}
                value={claimReason}
                onChange={(e) => setClaimReason(e.target.value)}
                className="w-full text-xs font-medium border border-slate-300 rounded-xl p-3 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          {/* Section 3: QA Inspector Decision */}
          <div className="space-y-3 bg-slate-900 text-white p-4 rounded-xl border border-slate-800">
            <h4 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 text-amber-400">
              <Sparkles className="w-4 h-4" />
              3. Decyzja Działu Jakości i Serwisu Głównodowodzącego PGCNC
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Decyzja Działu Jakości:</label>
                <select
                  value={qaDecision}
                  onChange={(e) => setQaDecision(e.target.value as any)}
                  className="w-full text-xs font-bold border border-slate-700 rounded-xl px-3 py-2 bg-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                >
                  <option value="PENDING">⏳ W trakcie analizy technicznej (Oczekuje)</option>
                  <option value="ACCEPTED">✅ REKLAMACJA UZNANA (Naprawa / Wymiana bezpłatna)</option>
                  <option value="CONDITIONAL">⚠️ UZNANA WARUNKOWO (Częściowa odpłatność)</option>
                  <option value="REJECTED">❌ REKLAMACJA ODRZUCONA (Uszkodzenie mechaniczne / z winy operatora)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Inżynier / Kontroler Jakości:</label>
                <input
                  type="text"
                  value={qaInspector}
                  onChange={(e) => setQaInspector(e.target.value)}
                  className="w-full text-xs font-bold border border-slate-700 rounded-xl px-3 py-2 bg-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Ekspertyza techniczna / Uzasadnienie decyzji:</label>
              <textarea
                rows={3}
                value={qaNotes}
                onChange={(e) => setQaNotes(e.target.value)}
                placeholder="np. Po demontażu wrzeciona stwierdzono wadę fabryczną łożyskowania ceramicznego. Podzespół zakwalifikowany do bezpłatnej wymiany gwarancyjnej."
                className="w-full text-xs font-medium border border-slate-700 rounded-xl p-3 bg-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span>Drukuj Kartę Reklamacji</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
            >
              Anuluj
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-md transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Zapisywanie...' : 'Zapisz Decyzję Reklamacyjną'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
