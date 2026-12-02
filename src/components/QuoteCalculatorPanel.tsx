import React, { useState } from 'react';
import {
  Calculator,
  Car,
  Users,
  Clock,
  Package,
  Wrench,
  Plus,
  Trash2,
  Copy,
  Check,
  FileSpreadsheet,
  Send,
  Building2,
  FileText,
  DollarSign,
  Info,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import { SparePart, UsedPart, Ticket, PreliminaryQuote } from '../types';

interface QuoteCalculatorPanelProps {
  spareParts: SparePart[];
  tickets: Ticket[];
  onSaveQuoteToTicket?: (ticketId: string, quote: PreliminaryQuote) => void;
  onSendQuoteToWapro?: (quote: PreliminaryQuote) => void;
}

export default function QuoteCalculatorPanel({
  spareParts,
  tickets,
  onSaveQuoteToTicket,
  onSendQuoteToWapro
}: QuoteCalculatorPanelProps) {
  // Travel distance calculation
  const [travelKm, setTravelKm] = useState<number>(50);
  const [ratePerKm, setRatePerKm] = useState<number>(2.50);

  // Technicians labor
  const [techCount, setTechCount] = useState<number>(1); // 1 or 2 technicians
  const [workHours, setWorkHours] = useState<number>(2.0);
  const [hourlyRatePerTech, setHourlyRatePerTech] = useState<number>(180.00);

  // Additional labor
  const [additionalLaborFee, setAdditionalLaborFee] = useState<number>(150.00);
  const [customDescription, setCustomDescription] = useState<string>('Diagnostyka maszynowa, regulacja układu i testy sprawnościowe.');

  // Parts list
  const [selectedParts, setSelectedParts] = useState<UsedPart[]>([]);
  const [selectedPartId, setSelectedPartId] = useState<string>('');
  const [partQuantity, setPartQuantity] = useState<number>(1);

  // Custom manual part input
  const [customPartName, setCustomPartName] = useState<string>('');
  const [customPartPrice, setCustomPartPrice] = useState<number>(0);
  const [customPartQty, setCustomPartQty] = useState<number>(1);

  // Ticket selection
  const [selectedTicketId, setSelectedTicketId] = useState<string>('');

  // UI state
  const [copied, setCopied] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Calculations
  const travelTotalNetto = travelKm * ratePerKm;
  const laborTotalNetto = workHours * hourlyRatePerTech * techCount;
  const partsTotalNetto = selectedParts.reduce((acc, p) => acc + (p.priceNetto * p.quantity), 0);
  
  // Grand Totals
  const totalNetto = travelTotalNetto + laborTotalNetto + partsTotalNetto + additionalLaborFee;
  const vatRatePercent = 23;
  const vatAmount = totalNetto * (vatRatePercent / 100);
  const totalBrutto = totalNetto + vatAmount;

  const consolidatedTitle = "Usługa serwisowa z dojazdem";

  // Preset travel distances
  const handleSetPresetTravel = (km: number) => {
    setTravelKm(km);
  };

  // Add part from database inventory
  const handleAddInventoryPart = () => {
    if (!selectedPartId) return;
    const part = spareParts.find(p => p.id === selectedPartId);
    if (!part) return;

    const existingIdx = selectedParts.findIndex(p => p.partId === part.id);
    if (existingIdx >= 0) {
      const updated = [...selectedParts];
      updated[existingIdx].quantity += partQuantity;
      setSelectedParts(updated);
    } else {
      setSelectedParts(prev => [
        ...prev,
        {
          partId: part.id,
          name: part.name,
          sku: part.sku,
          priceNetto: part.priceNetto,
          quantity: partQuantity,
          unit: part.unit
        }
      ]);
    }

    setSelectedPartId('');
    setPartQuantity(1);
  };

  // Add custom part manually
  const handleAddCustomPart = () => {
    if (!customPartName || customPartPrice <= 0 || customPartQty <= 0) return;

    setSelectedParts(prev => [
      ...prev,
      {
        partId: `custom-part-${Date.now()}`,
        name: customPartName.trim(),
        sku: 'RĘCZNA',
        priceNetto: customPartPrice,
        quantity: customPartQty,
        unit: 'szt.'
      }
    ]);

    setCustomPartName('');
    setCustomPartPrice(0);
    setCustomPartQty(1);
  };

  const handleRemovePart = (index: number) => {
    setSelectedParts(prev => prev.filter((_, idx) => idx !== index));
  };

  // Pre-fill fields when selecting an existing ticket
  const handleTicketSelect = (tId: string) => {
    setSelectedTicketId(tId);
    const foundTicket = tickets.find(t => t.id === tId);
    if (foundTicket) {
      // Calculate travel if address exists or travelDistance is preset
      if (foundTicket.travelDistance) {
        setTravelKm(foundTicket.travelDistance);
      }
      if (foundTicket.usedParts && foundTicket.usedParts.length > 0) {
        setSelectedParts(foundTicket.usedParts);
      }
    }
  };

  // Format Quote Text for Copying to Clipboard / SMS / Email
  const generateQuoteText = () => {
    const selectedTicket = tickets.find(t => t.id === selectedTicketId);
    const clientName = selectedTicket ? selectedTicket.companyName : 'Szanowny Kliencie';

    return `Dzień dobry,
Poniżej przesyłamy wstępną kalkulację kosztów usługi serwisowej dla: ${clientName}.

=========================================
POZYCJA ROZLICZENIOWA:
1. ${consolidatedTitle}
=========================================
SZCZEGÓŁOWY ROZKŁAD WYCENY:
• Dojazd technika: ${travelKm} km x ${ratePerKm.toFixed(2)} PLN/km = ${travelTotalNetto.toFixed(2)} PLN netto
• Praca na miejscu (${techCount === 1 ? '1 technik' : '2 techników'}, ${workHours} h x ${hourlyRatePerTech.toFixed(2)} PLN/h/os): ${laborTotalNetto.toFixed(2)} PLN netto
${selectedParts.length > 0 ? `• Części zamienne i materiały (${selectedParts.length} poz.): ${partsTotalNetto.toFixed(2)} PLN netto\n` : ''}${additionalLaborFee > 0 ? `• Dodatkowa robocizna / certyfikowana diagnostyka: ${additionalLaborFee.toFixed(2)} PLN netto\n` : ''}
-----------------------------------------
ŁĄCZNA KWOTA NETTO: ${totalNetto.toFixed(2)} PLN
PODATEK VAT (${vatRatePercent}%): ${vatAmount.toFixed(2)} PLN
ŁĄCZNA KWOTA BRUTTO DO ZAPŁATY: ${totalBrutto.toFixed(2)} PLN
-----------------------------------------
Zakres: ${customDescription}

Wycena ma charakter wstępny. W razie pytań prosimy o kontakt z Działem Serwisu.
Pozdrawiamy,
Dział Koordynacji i Serwisu`;
  };

  const handleCopyQuoteText = () => {
    const text = generateQuoteText();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  // Build current quote object
  const buildQuoteObject = (): PreliminaryQuote => {
    const selectedTicket = tickets.find(t => t.id === selectedTicketId);
    return {
      id: `QUOTE-${Date.now()}`,
      ticketId: selectedTicketId || undefined,
      companyName: selectedTicket?.companyName || 'Klient Zewnętrzny',
      nip: selectedTicket?.nip,
      travelDistanceKm: travelKm,
      travelRatePerKm: ratePerKm,
      travelTotalNetto,
      technicianCount: techCount,
      workHours,
      hourlyRatePerTech,
      laborTotalNetto,
      selectedParts,
      partsTotalNetto,
      additionalLaborFee,
      customDescription,
      totalNetto,
      vatRatePercent,
      vatAmount,
      totalBrutto,
      consolidatedItemTitle: consolidatedTitle,
      createdAt: new Date().toISOString(),
      createdBy: 'Koordynator Serwisu'
    };
  };

  const handleSaveToTicket = () => {
    if (!selectedTicketId) return;
    const quote = buildQuoteObject();
    if (onSaveQuoteToTicket) {
      onSaveQuoteToTicket(selectedTicketId, quote);
      setSaveSuccess(`Wycena (${totalBrutto.toFixed(2)} PLN brutto) została zapisana do zgłoszenia ${selectedTicketId}.`);
      setTimeout(() => setSaveSuccess(null), 5000);
    }
  };

  const handleSendToWapro = () => {
    const quote = buildQuoteObject();
    if (onSendQuoteToWapro) {
      onSendQuoteToWapro(quote);
      setSaveSuccess(`Przekazano wycenę wstępną "${consolidatedTitle}" do fakturowania w Asseco WAPRO ERP.`);
      setTimeout(() => setSaveSuccess(null), 5000);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl -z-10 pointer-events-none" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-blue-600/20 text-blue-400 rounded-2xl border border-blue-500/30 shadow-inner">
              <Calculator className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold font-display text-white tracking-wide">
                  Kalkulator Wstępnej Wyceny Usługi dla Klienta
                </h2>
                <span className="bg-blue-500/20 text-blue-300 border border-blue-500/30 font-bold text-[10px] px-2.5 py-0.5 rounded-full">
                  Suma: Usługa serwisowa z dojazdem
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Oblicz szybki kosztorys obejmujący dojazd, 1 lub 2 techników, części i robociznę z automatycznym sumowaniem.
              </p>
            </div>
          </div>

          {/* Quick select ticket */}
          <div className="w-full md:w-72">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
              Wybierz Zgłoszenie (Wypełnij dane):
            </label>
            <select
              value={selectedTicketId}
              onChange={(e) => handleTicketSelect(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Nowa wycena ogólna --</option>
              {tickets.map(t => (
                <option key={t.id} value={t.id}>
                  [{t.id}] {t.companyName} ({t.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        {saveSuccess && (
          <div className="mt-3 p-3 bg-emerald-950/80 border border-emerald-500/40 rounded-xl text-xs text-emerald-200 flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{saveSuccess}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column - Input Controls (8 cols) */}
        <div className="lg:col-span-7 space-y-5">

          {/* 1. Dojazd (Travel Distance & Rate) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white shadow-md space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Car className="w-5 h-5 text-blue-400" />
                <h3 className="font-extrabold text-xs text-white uppercase tracking-wider font-display">
                  1. Dojazd Serwisu (Kilometry)
                </h3>
              </div>
              <span className="text-xs font-mono font-bold text-blue-400">
                Suma: {travelTotalNetto.toFixed(2)} PLN netto
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-slate-400 font-bold mb-1">
                  Odległość dojazdu (w obie strony - km):
                </label>
                <input
                  type="number"
                  min="0"
                  step="5"
                  value={travelKm}
                  onChange={(e) => setTravelKm(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 font-bold mb-1">
                  Stawka za 1 km (PLN netto/km):
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.10"
                  value={ratePerKm}
                  onChange={(e) => setRatePerKm(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Travel presets */}
            <div>
              <span className="text-[10px] text-slate-400 font-semibold block mb-1.5">Szybki wybór strefy dojazdu:</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleSetPresetTravel(0)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    travelKm === 0 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
                  }`}
                >
                  Lokalny (0 km)
                </button>
                <button
                  type="button"
                  onClick={() => handleSetPresetTravel(25)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    travelKm === 25 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
                  }`}
                >
                  Strefa I (25 km)
                </button>
                <button
                  type="button"
                  onClick={() => handleSetPresetTravel(60)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    travelKm === 60 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
                  }`}
                >
                  Strefa II (60 km)
                </button>
                <button
                  type="button"
                  onClick={() => handleSetPresetTravel(120)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    travelKm === 120 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
                  }`}
                >
                  Strefa III (120 km)
                </button>
              </div>
            </div>
          </div>

          {/* 2. Praca Techników na Miejscu */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white shadow-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                <h3 className="font-extrabold text-xs text-white uppercase tracking-wider font-display">
                  2. Czas i Praca Techników na Miejscu
                </h3>
              </div>
              <span className="text-xs font-mono font-bold text-amber-400">
                Suma: {laborTotalNetto.toFixed(2)} PLN netto
              </span>
            </div>

            {/* Technicians count toggle (1 vs 2 technicians) */}
            <div>
              <label className="block text-[11px] text-slate-400 font-bold mb-2">
                Liczba techników wysyłanych na miejsce:
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTechCount(1)}
                  className={`p-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    techCount === 1
                      ? 'bg-amber-600 text-white border-amber-500 shadow-md ring-2 ring-amber-500/50'
                      : 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>1 TECHNIK NA MIEJSCU</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTechCount(2)}
                  className={`p-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    techCount === 2
                      ? 'bg-amber-600 text-white border-amber-500 shadow-md ring-2 ring-amber-500/50'
                      : 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <Users className="w-4 h-4 text-amber-300" />
                  <span>2 TECHNIKÓW (ZESPÓŁ DWOJGA)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-slate-400 font-bold mb-1">
                  Szacowane godziny pracy (h):
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={workHours}
                    onChange={(e) => setWorkHours(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white font-mono focus:ring-2 focus:ring-amber-500"
                  />
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 font-bold mb-1">
                  Stawka za 1h 1 technika (PLN netto/h):
                </label>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={hourlyRatePerTech}
                  onChange={(e) => setHourlyRatePerTech(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white font-mono focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-[11px] text-slate-400 flex items-center justify-between font-mono">
              <span>Równanie robocizny:</span>
              <span className="text-amber-300 font-bold">
                {workHours}h x {techCount} {techCount === 1 ? 'technik' : 'techników'} x {hourlyRatePerTech} PLN = {laborTotalNetto.toFixed(2)} PLN
              </span>
            </div>
          </div>

          {/* 3. Części Zamienne i Materiały */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white shadow-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-emerald-400" />
                <h3 className="font-extrabold text-xs text-white uppercase tracking-wider font-display">
                  3. Kalkulowane Części Zamienne i Materiały
                </h3>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-400">
                Suma: {partsTotalNetto.toFixed(2)} PLN netto
              </span>
            </div>

            {/* Select part from inventory */}
            <div className="space-y-2">
              <label className="block text-[11px] text-slate-400 font-bold">
                Wybierz z Bazy Części Zamiennych:
              </label>
              <div className="flex flex-col sm:flex-row items-center gap-2">
                <select
                  value={selectedPartId}
                  onChange={(e) => setSelectedPartId(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white focus:ring-2 focus:ring-emerald-500 w-full"
                >
                  <option value="">-- Wybierz część z magazynu --</option>
                  {spareParts.map(sp => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} ({sp.sku}) - {sp.priceNetto.toFixed(2)} PLN/netto [Stan: {sp.stock} {sp.unit}]
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <input
                    type="number"
                    min="1"
                    value={partQuantity}
                    onChange={(e) => setPartQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-20 bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white font-mono text-center"
                    placeholder="Ilość"
                  />
                  <button
                    type="button"
                    onClick={handleAddInventoryPart}
                    disabled={!selectedPartId}
                    className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer transition-all shrink-0 flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Dodaj</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Manual part addition */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                Lub Wpisz Pozycję Ręczną / Dedykowaną:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  placeholder="Nazwa części / opłaty (np. Zestaw uszczelek KNF)"
                  value={customPartName}
                  onChange={(e) => setCustomPartName(e.target.value)}
                  className="sm:col-span-6 bg-slate-950 border border-slate-700 rounded-xl p-2 text-xs text-white"
                />
                <input
                  type="number"
                  placeholder="Cena netto PLN"
                  value={customPartPrice || ''}
                  onChange={(e) => setCustomPartPrice(parseFloat(e.target.value) || 0)}
                  className="sm:col-span-3 bg-slate-950 border border-slate-700 rounded-xl p-2 text-xs text-white font-mono"
                />
                <input
                  type="number"
                  placeholder="Szt."
                  value={customPartQty || 1}
                  onChange={(e) => setCustomPartQty(parseInt(e.target.value) || 1)}
                  className="sm:col-span-1 bg-slate-950 border border-slate-700 rounded-xl p-2 text-xs text-white font-mono text-center"
                />
                <button
                  type="button"
                  onClick={handleAddCustomPart}
                  className="sm:col-span-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl p-2 border border-slate-700 cursor-pointer"
                >
                  + Ręczna
                </button>
              </div>
            </div>

            {/* List of calculated parts */}
            {selectedParts.length > 0 && (
              <div className="space-y-1.5 pt-2">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Wybrane pozycje materiałowe ({selectedParts.length}):</span>
                <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden bg-slate-950">
                  {selectedParts.map((pt, idx) => (
                    <div key={idx} className="p-2.5 flex items-center justify-between text-xs gap-2">
                      <div>
                        <span className="font-bold text-slate-200">{pt.name}</span>
                        <span className="text-[10px] text-slate-500 block font-mono">
                          SKU: {pt.sku} | {pt.quantity} {pt.unit} x {pt.priceNetto.toFixed(2)} PLN
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold font-mono text-emerald-400">
                          {(pt.priceNetto * pt.quantity).toFixed(2)} PLN
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemovePart(idx)}
                          className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 4. Dodatkowa Kwota Robocizny / Opłata Diagnostyczna */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white shadow-md space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Wrench className="w-5 h-5 text-cyan-400" />
                <h3 className="font-extrabold text-xs text-white uppercase tracking-wider font-display">
                  4. Dodatkowa Kwota Robocizny / Opłata Diagnostyczna
                </h3>
              </div>
              <span className="text-xs font-mono font-bold text-cyan-400">
                Suma: {additionalLaborFee.toFixed(2)} PLN netto
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-slate-400 font-bold mb-1">
                  Dodatkowa kwota robocizny (PLN netto):
                </label>
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={additionalLaborFee}
                  onChange={(e) => setAdditionalLaborFee(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white font-mono focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 font-bold mb-1">
                  Opis specyfikacji usługi:
                </label>
                <input
                  type="text"
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  placeholder="np. Diagnoza falownika, testy pod obciążeniem..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white focus:ring-2 focus:ring-cyan-500"
                />
              </div>
            </div>
          </div>

        </div>

        {/* Right Column - Summary & Aggregate Output Card (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-slate-900 border-2 border-blue-500/50 rounded-2xl p-6 text-white shadow-2xl space-y-5 sticky top-4">
            
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <h3 className="font-extrabold text-sm text-white font-display uppercase tracking-wider">
                  Podsumowanie dla Klienta
                </h3>
              </div>
              <span className="bg-emerald-500/20 text-emerald-300 font-bold text-[10px] px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                GOTOWA WYCENA
              </span>
            </div>

            {/* Single Consolidated Position Box */}
            <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-slate-700 rounded-xl p-4 space-y-3 shadow-inner">
              <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center justify-between">
                <span>Pozycja na Fakturze / Ofercie:</span>
                <span className="text-blue-400">1 ZBIORCZA POZYCJA</span>
              </div>

              <div className="text-sm font-extrabold text-white font-display border-b border-slate-800 pb-2">
                {consolidatedTitle}
              </div>

              <div className="space-y-1.5 text-xs text-slate-300 pt-1 font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">Dojazd ({travelKm} km):</span>
                  <span>{travelTotalNetto.toFixed(2)} PLN</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">Praca ({techCount} tech., {workHours}h):</span>
                  <span>{laborTotalNetto.toFixed(2)} PLN</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">Części ({selectedParts.length} poz.):</span>
                  <span>{partsTotalNetto.toFixed(2)} PLN</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">Dodatkowa robocizna:</span>
                  <span>{additionalLaborFee.toFixed(2)} PLN</span>
                </div>

                <div className="border-t border-slate-700 pt-2 mt-2 flex justify-between font-bold text-sm">
                  <span className="font-sans text-white">RAZEM NETTO:</span>
                  <span className="text-blue-400">{totalNetto.toFixed(2)} PLN</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span className="font-sans">Podatek VAT (23%):</span>
                  <span>{vatAmount.toFixed(2)} PLN</span>
                </div>
                <div className="border-t-2 border-emerald-500/60 pt-2 flex justify-between text-base font-extrabold text-emerald-400">
                  <span className="font-sans text-white">RAZEM BRUTTO:</span>
                  <span>{totalBrutto.toFixed(2)} PLN</span>
                </div>
              </div>
            </div>

            {/* Generated Quote Text Preview */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-blue-400" />
                <span>Podgląd treści do przekazania klientowi:</span>
              </label>
              <textarea
                readOnly
                value={generateQuoteText()}
                rows={7}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] font-mono text-slate-300 focus:outline-none resize-none selection:bg-blue-600 selection:text-white"
              />
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={handleCopyQuoteText}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs py-3 px-4 rounded-xl shadow-lg cursor-pointer transition-all flex items-center justify-center gap-2 active:scale-98"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Skopiowano treść do schowka!' : 'Kopiuj Treść Wyceny dla Klienta (SMS / Email)'}</span>
              </button>

              {selectedTicketId && (
                <button
                  type="button"
                  onClick={handleSaveToTicket}
                  className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow cursor-pointer transition-all flex items-center justify-center gap-2 active:scale-98"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Zapisz i Przypisz Wycenę do Zgłoszenia #{selectedTicketId}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSendToWapro}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow cursor-pointer transition-all flex items-center justify-center gap-2 active:scale-98"
              >
                <Send className="w-4 h-4" />
                <span>Przekaż do WAPRO Mag jako Fakturę Proforma</span>
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
