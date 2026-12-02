import React, { useState, useEffect } from 'react';
import { 
  X, 
  Printer, 
  Download,
  Wrench, 
  Coins, 
  Clock, 
  Plus, 
  Trash2, 
  Building, 
  User, 
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Edit2
} from 'lucide-react';
import { Ticket, SparePart, UsedPart, Technician } from '../types';
import { generateStructuredPDFReport } from '../utils/pdfGenerator';

interface ServiceProtocolModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticket: Ticket;
  spareParts: SparePart[];
  technicians: Technician[];
  isEditable: boolean;
  onSaveCorrections?: (correctedData: {
    solution: string;
    workTimeMinutes: number;
    travelDistance: number;
    customServiceCost: number;
    usedParts: UsedPart[];
    protocolDate: string;
    protocolLocation: string;
    serviceType?: 'WARRANTY' | 'POST_WARRANTY' | 'PERIODIC_INSPECTION' | 'SERVICE_COMMISSION';
  }) => Promise<void>;
}

export default function ServiceProtocolModal({
  isOpen,
  onClose,
  ticket,
  spareParts = [],
  technicians = [],
  isEditable = false,
  onSaveCorrections
}: ServiceProtocolModalProps) {
  // Find ticket's technician to get hourly rate
  const assignedTech = ticket ? technicians.find(t => t.id === ticket.assignedTechnicianId) : null;
  const hourlyRate = assignedTech ? assignedTech.hourlyRate : 150; // default 150 PLN if not found

  // Coordinator edit state
  const [solution, setSolution] = useState('');
  const [workTime, setWorkTime] = useState(60);
  const [travelDistance, setTravelDistance] = useState(0);
  const [customServiceCost, setCustomServiceCost] = useState(0);
  const [usedParts, setUsedParts] = useState<UsedPart[]>([]);
  const [protocolDate, setProtocolDate] = useState('');
  const [protocolLocation, setProtocolLocation] = useState('');
  const [serviceType, setServiceType] = useState<'WARRANTY' | 'POST_WARRANTY' | 'PERIODIC_INSPECTION' | 'SERVICE_COMMISSION'>('POST_WARRANTY');
  
  // Local adding of parts
  const [selectedPartId, setSelectedPartId] = useState('');
  const [selectedPartQty, setSelectedPartQty] = useState('1');
  const [isSaving, setIsSaving] = useState(false);

  // Load ticket fields on mount or change
  useEffect(() => {
    if (ticket) {
      setSolution(ticket.solution || '');
      setWorkTime(ticket.workTimeMinutes || 60);
      setTravelDistance(ticket.travelDistance || 0);
      setCustomServiceCost(ticket.customServiceCost || 0);
      setUsedParts(ticket.usedParts || []);
      setProtocolDate(ticket.protocolDate || ticket.updatedAt?.split('T')[0] || new Date().toISOString().split('T')[0]);
      setProtocolLocation(ticket.protocolLocation || (ticket.address ? ticket.address.split(',')[0] : 'Warszawa'));
      setServiceType(ticket.serviceType || 'POST_WARRANTY');
    }
  }, [ticket]);

  if (!isOpen || !ticket) return null;

  // Parts handlers for coordinator editing
  const handleAddPart = () => {
    if (!selectedPartId) return;
    const part = spareParts.find(p => p.id === selectedPartId);
    if (!part) return;

    const qty = Number(selectedPartQty);
    if (qty <= 0) return;

    const existingIndex = usedParts.findIndex(item => item.partId === part.id);
    if (existingIndex !== -1) {
      const updated = [...usedParts];
      updated[existingIndex].quantity += qty;
      setUsedParts(updated);
    } else {
      const newItem: UsedPart = {
        partId: part.id,
        name: part.name,
        sku: part.sku,
        priceNetto: part.priceNetto,
        purchasePriceNetto: part.purchasePriceNetto,
        quantity: qty,
        unit: part.unit || 'szt.'
      };
      setUsedParts([...usedParts, newItem]);
    }
    setSelectedPartId('');
    setSelectedPartQty('1');
  };

  const handleRemovePart = (partId: string) => {
    setUsedParts(usedParts.filter(item => item.partId !== partId));
  };

  const handleUpdatePartQty = (partId: string, delta: number) => {
    const updated = usedParts.map(item => {
      if (item.partId === partId) {
        const newQty = item.quantity + delta;
        return { ...item, quantity: newQty > 0 ? newQty : 1 };
      }
      return item;
    });
    setUsedParts(updated);
  };

  // Math Calculations
  const travelRate = 2.00; // 2.00 PLN per km
  const isWarranty = serviceType === 'WARRANTY';
  const calculatedPartsCost = usedParts.reduce((sum, item) => {
    const partPrice = isWarranty 
      ? (item.purchasePriceNetto !== undefined && item.purchasePriceNetto > 0 ? item.purchasePriceNetto : item.priceNetto)
      : item.priceNetto;
    return sum + partPrice * item.quantity;
  }, 0);
  const calculatedTravelCost = travelDistance * travelRate;
  const calculatedLaborCost = (workTime / 60) * hourlyRate;
  
  const calculatedTotalNetto = calculatedLaborCost + calculatedPartsCost + calculatedTravelCost + Number(customServiceCost);
  const calculatedTotalBrutto = calculatedTotalNetto * 1.23;

  const finalPriceToPay = isWarranty ? 0 : calculatedTotalBrutto;

  const handleSave = async () => {
    if (!onSaveCorrections) return;
    if (!solution.trim()) {
      alert("Opis wykonanych czynności nie może być pusty.");
      return;
    }
    setIsSaving(true);
    try {
      await onSaveCorrections({
        solution,
        workTimeMinutes: Number(workTime),
        travelDistance: Number(travelDistance),
        customServiceCost: Number(customServiceCost),
        usedParts,
        protocolDate,
        protocolLocation,
        serviceType
      });
      alert("Poprawki protokołu zostały zapisane pomyślnie.");
    } catch (err) {
      console.error(err);
      alert("Wystąpił błąd podczas zapisywania poprawek.");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    const updatedTicket: Ticket = {
      ...ticket,
      solution: solution || ticket.solution,
      workTimeMinutes: Number(workTime) || ticket.workTimeMinutes,
      travelDistance: Number(travelDistance) || ticket.travelDistance,
      customServiceCost: Number(customServiceCost) || ticket.customServiceCost,
      usedParts: usedParts.length > 0 ? usedParts : ticket.usedParts,
      protocolDate: protocolDate || ticket.protocolDate,
      protocolLocation: protocolLocation || ticket.protocolLocation,
      serviceType: serviceType || ticket.serviceType
    };
    generateStructuredPDFReport(updatedTicket, assignedTech, spareParts);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-slate-200 flex flex-col max-h-[90vh] overflow-hidden animate-scaleIn">
        
        {/* Modal Toolbar Header */}
        <div className="bg-slate-900 text-white py-3.5 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Wrench className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider font-display">
                {isEditable ? "Nanoszenie Poprawek w Protokole" : "Podgląd Protokołu Serwisowego"}
              </h2>
              <p className="text-[10px] text-slate-400">
                Identyfikator zlecenia: <strong className="text-white font-mono">{ticket.id}</strong>
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPDF}
              type="button"
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold py-1.5 px-3 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>Pobierz Raport PDF</span>
            </button>
            <button
              onClick={handlePrint}
              type="button"
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold py-1.5 px-3 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Drukuj</span>
            </button>
            <button
              onClick={onClose}
              type="button"
              className="text-slate-400 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* WARNING IN CASE OF WARRANTY */}
          {isWarranty && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-xl flex items-center gap-2 text-xs font-bold">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p>ZLECENIE GWARANCYJNE - koszt do zapłaty dla Klienta wynosi 0.00 PLN.</p>
                <p className="font-medium text-[10px] text-emerald-700">Wycena kosztów robocizny i części służy wyłącznie jako dokumentacja wewnętrzna.</p>
              </div>
            </div>
          )}

          {/* EDITABLE SERVICE TYPE BY COORDINATOR */}
          {isEditable && (
            <div className="bg-blue-50/50 border border-blue-100 p-3 rounded-xl space-y-2 text-xs">
              <p className="font-extrabold text-blue-900 uppercase tracking-wider text-[10px] flex items-center gap-1">
                <Edit2 className="w-3.5 h-3.5" /> Autoryzowana zmiana typu i statusu rozliczenia (Koordynator):
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Typ Zlecenia / Serwisu</label>
                  <select
                    value={serviceType}
                    onChange={(e: any) => setServiceType(e.target.value)}
                    className="w-full text-xs bg-white border border-slate-200 rounded-lg p-1.5 text-slate-900 font-bold"
                  >
                    <option value="WARRANTY">Gwarancyjny (Bezpłatny)</option>
                    <option value="POST_WARRANTY">Pogwarancyjny (Płatny)</option>
                    <option value="PERIODIC_INSPECTION">Przegląd okresowy</option>
                    <option value="SERVICE_COMMISSION">Zlecenie specjalne</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Data / Miejsce sporządzenia</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={protocolLocation}
                      onChange={(e) => setProtocolLocation(e.target.value)}
                      placeholder="Miejscowość"
                      className="text-xs bg-white border border-slate-200 rounded-lg p-1.5 text-slate-900 font-semibold"
                    />
                    <input
                      type="date"
                      value={protocolDate}
                      onChange={(e) => setProtocolDate(e.target.value)}
                      className="text-xs bg-white border border-slate-200 rounded-lg p-1.5 text-slate-900 font-semibold"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* OFFICIAL A4 DESIGN BOX */}
          <div className="border border-slate-300 shadow-md bg-white p-8 rounded-lg text-slate-800 space-y-6 select-text max-w-3xl mx-auto font-sans leading-relaxed text-xs">
            
            {/* PROTOCOL HEADER */}
            <div className="flex justify-between items-start border-b-2 border-slate-900 pb-5">
              <div>
                <h1 className="text-xl font-black text-slate-950 uppercase tracking-tight">Protokół Serwisowy Końcowy</h1>
                <p className="font-mono text-[11px] text-slate-600 font-bold">NUMER: S/{ticket.id}/{ticket.machineSerialNumber || 'BRAK'}</p>
                <p className="text-[10px] text-slate-500 mt-1">Typ serwisu: 
                  <strong className="text-slate-900 ml-1">
                    {serviceType === 'WARRANTY' ? 'GWARANCYJNY' : 
                     serviceType === 'POST_WARRANTY' ? 'POGWARANCYJNY' : 
                     serviceType === 'PERIODIC_INSPECTION' ? 'PRZEGLĄD OKRESOWY' : 'ZLECENIE SPECJALNE'}
                  </strong>
                </p>
              </div>
              <div className="text-right text-[10px] text-slate-500 space-y-0.5">
                <p>Miejscowość: <strong className="text-slate-900">{protocolLocation || 'Warszawa'}</strong></p>
                <p>Data: <strong className="text-slate-900">{protocolDate || 'brak'}</strong></p>
                <p>Status zgłoszenia: <strong className="text-slate-900 uppercase font-mono">{ticket.status}</strong></p>
              </div>
            </div>

            {/* SIDES OF CONTRACT */}
            <div className="grid grid-cols-2 gap-6 border-b border-slate-200 pb-5">
              <div className="space-y-1">
                <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-slate-400" /> Zleceniodawca (Klient)
                </h3>
                <p className="font-bold text-slate-950 text-sm">{ticket.companyName}</p>
                <p className="text-slate-600">{ticket.address}</p>
                {ticket.nip && <p className="text-slate-600">NIP: <span className="font-mono font-medium">{ticket.nip}</span></p>}
                <p className="text-slate-600">Tel: {ticket.contactPhone}</p>
              </div>

              <div className="space-y-1 border-l border-slate-100 pl-6">
                <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-slate-400" /> Zleceniobiorca (Serwis)
                </h3>
                <p className="font-bold text-slate-950 text-sm">Centralny Serwis Maszyn i Urządzeń</p>
                <p className="text-slate-600">Al. Jerozolimskie 100, 00-001 Warszawa</p>
                <p className="text-slate-600">Wykonawca: <strong className="text-slate-900">{assignedTech?.name || 'Nieprzypisany'}</strong></p>
                <p className="text-slate-600">Tel serwisu: +48 22 555 01 00</p>
              </div>
            </div>

            {/* MACHINE DETAILS */}
            <div className="bg-slate-50/70 border border-slate-200 rounded-lg p-3 space-y-1">
              <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Dane identyfikacyjne urządzenia</h4>
              <div className="grid grid-cols-3 gap-2 text-[10px]">
                <p>Typ urządzenia: <strong className="text-slate-900">{ticket.serviceType === 'SERVICE_COMMISSION' ? 'Zlecenie spec.' : 'Maszyna przemysłowa PGCNC'}</strong></p>
                <p>Model / Marka: <strong className="text-slate-900">{ticket.machineModel || (ticket.description.includes('silnik') ? 'S-Line' : 'Classic-9')}</strong></p>
                <p>Numer seryjny: <strong className="text-slate-900 font-mono">{ticket.machineSerialNumber || 'BRAK'}</strong></p>
                <p>Rok produkcji: <strong className="text-slate-900">{ticket.machineProductionYear || 'brak'}</strong></p>
              </div>
            </div>

            {/* WARRANTY & ANNUAL INSPECTION STATUS VERIFICATION */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="text-[10px] font-black text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Weryfikacja Statusu Gwarancji PGCNC i Przeglądu Okresowego
                </h4>
                <span className="text-[9px] font-black font-mono bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded">
                  {serviceType === 'WARRANTY' ? 'GWARANCJA ZALICZONA (0 PLN)' : 'SERWIS OKRESOWY / PŁATNY'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px] text-amber-950 pt-0.5">
                <p>Okres Ochrony Gwarancyjnej: <strong>24 lub 36 miesięcy (Opcja wybrana przy zakupie)</strong></p>
                <p>Warunek Gwarancji: <strong className="text-emerald-800">✅ Coroczny Przegląd Wykonany / Zweryfikowany</strong></p>
              </div>
            </div>

            {/* PROBLEM DESCRIPTION & RESOLUTION */}
            <div className="space-y-3">
              <div>
                <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-wider">1. Opis zgłoszonej usterki i problemu</h4>
                <p className="bg-slate-50/50 rounded border border-slate-200 p-2 text-slate-700 italic">
                  "{ticket.description}"
                </p>
              </div>

              <div>
                <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-wider">2. Zakres wykonanych prac i usunięte awarie</h4>
                {isEditable ? (
                  <textarea
                    rows={3}
                    value={solution}
                    onChange={(e) => setSolution(e.target.value)}
                    placeholder="Opisz zakres naprawy..."
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-white text-slate-900 font-medium focus:ring-1 focus:ring-blue-500"
                  />
                ) : (
                  <p className="bg-blue-50/20 rounded border border-blue-100 p-2 text-slate-900 font-semibold leading-relaxed whitespace-pre-line">
                    {solution || 'Brak opisu wykonanych czynności.'}
                  </p>
                )}
              </div>
            </div>

            {/* USED PARTS IN PROTOCOL */}
            <div className="space-y-2">
              <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex justify-between items-center">
                <span>3. Wykaz zużytych materiałów, części zamiennych oraz podzespołów PGCNC</span>
                {isEditable && <span className="text-[8px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-black">KOORDYNATOR: EDYCJA POZYCJI</span>}
              </h4>

              {/* Coordinator inline part adder */}
              {isEditable && (
                <div className="bg-slate-50 p-2.5 border border-slate-200 rounded-lg grid grid-cols-12 gap-2 mb-2 items-center">
                  <div className="col-span-7">
                    <select
                      value={selectedPartId}
                      onChange={(e) => setSelectedPartId(e.target.value)}
                      className="w-full text-xs border border-slate-200 bg-white rounded p-1 text-slate-900"
                    >
                      <option value="">Wybierz część...</option>
                      {spareParts.map(p => (
                        <option key={p.id} value={p.id}>{p.name} ({p.priceNetto.toFixed(2)} PLN)</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min="1"
                      value={selectedPartQty}
                      onChange={(e) => setSelectedPartQty(e.target.value)}
                      className="w-full text-xs border border-slate-200 bg-white rounded p-1 text-center text-slate-900"
                      placeholder="Ilość"
                    />
                  </div>
                  <div className="col-span-2">
                    <button
                      type="button"
                      onClick={handleAddPart}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold py-1 px-1 rounded flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Dodaj
                    </button>
                  </div>
                </div>
              )}

              {usedParts.length > 0 ? (
                <div className="mb-3">
                  <span className="text-[9px] font-bold text-slate-500 block mb-1">Materiały i części zamienne z magazynu:</span>
                  <table className="w-full text-left text-[11px] border border-slate-200 border-collapse rounded-lg overflow-hidden">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[8px]">
                        <th className="py-1 px-2 border-r border-slate-200">Nazwa części</th>
                        <th className="py-1 px-2 text-center border-r border-slate-200">SKU</th>
                        <th className="py-1 px-2 text-right border-r border-slate-200">Cena netto</th>
                        <th className="py-1 px-2 text-center border-r border-slate-200">Ilość</th>
                        <th className="py-1 px-2 text-right border-r border-slate-200 font-bold">Wartość netto</th>
                        {isEditable && <th className="py-1 px-2 text-center">Usuń</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-700">
                      {usedParts.map((item) => {
                        const itemPrice = isWarranty 
                          ? (item.purchasePriceNetto !== undefined && item.purchasePriceNetto > 0 ? item.purchasePriceNetto : item.priceNetto)
                          : item.priceNetto;
                        const itemValue = itemPrice * item.quantity;

                        return (
                          <tr key={item.partId}>
                            <td className="py-1 px-2 border-r border-slate-200 font-medium">{item.name}</td>
                            <td className="py-1 px-2 text-center border-r border-slate-200 font-mono text-[10px]">{item.sku}</td>
                            <td className="py-1 px-2 text-right border-r border-slate-200 font-mono">
                              {itemPrice.toFixed(2)} PLN
                              {isWarranty && <span className="text-[8px] text-slate-400 block font-sans font-medium">(zakup / gwarancja)</span>}
                            </td>
                            <td className="py-1 px-2 text-center border-r border-slate-200 font-mono">
                              {isEditable ? (
                                <div className="flex items-center justify-center gap-1">
                                  <button type="button" onClick={() => handleUpdatePartQty(item.partId, -1)} className="w-3 h-3 bg-slate-200 hover:bg-slate-300 rounded text-[9px] font-bold">-</button>
                                  <span>{item.quantity}</span>
                                  <button type="button" onClick={() => handleUpdatePartQty(item.partId, 1)} className="w-3 h-3 bg-slate-200 hover:bg-slate-300 rounded text-[9px] font-bold">+</button>
                                </div>
                              ) : (
                                `${item.quantity} ${item.unit || 'szt.'}`
                              )}
                            </td>
                            <td className="py-1 px-2 text-right border-r border-slate-200 font-mono font-bold">{itemValue.toFixed(2)} PLN</td>
                            {isEditable && (
                              <td className="py-1 px-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemovePart(item.partId)}
                                  className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {/* PGCNC Manufactured parts if present */}
              {ticket.requiredPartsList && ticket.requiredPartsList.length > 0 && (
                <div className="mb-2">
                  <span className="text-[9px] font-bold text-slate-500 block mb-1">Dedykowane podzespoły i części obrobione PGCNC:</span>
                  <table className="w-full text-left text-[11px] border border-blue-200 border-collapse bg-blue-50/20 rounded-lg overflow-hidden">
                    <thead>
                      <tr className="bg-blue-100/60 border-b border-blue-200 text-blue-900 font-bold uppercase tracking-wider text-[8px]">
                        <th className="py-1 px-2 border-r border-blue-200">Podzespół PGCNC</th>
                        <th className="py-1 px-2 text-center border-r border-blue-200">Nr Zlecenia ZP / Rysunek</th>
                        <th className="py-1 px-2 text-center border-r border-blue-200">Przeznaczenie</th>
                        <th className="py-1 px-2 text-center border-r border-blue-200">Ilość</th>
                        <th className="py-1 px-2 text-center font-bold">Status Montażu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-blue-200 text-slate-800">
                      {ticket.requiredPartsList.map((p, idx) => (
                        <tr key={p.id || idx}>
                          <td className="py-1 px-2 border-r border-blue-200 font-bold">{p.name}</td>
                          <td className="py-1 px-2 text-center border-r border-blue-200 font-mono text-[10px]">
                            {p.productionOrderNo || (p.drawingNumber ? `Rys. ${p.drawingNumber}` : 'ZP-2026/PG')}
                          </td>
                          <td className="py-1 px-2 text-center border-r border-blue-200 text-[10px]">
                            {p.partPurpose === 'MODERNIZACJA' ? 'Modernizacja' : p.partPurpose === 'NOWY_MONTAŻ' ? 'Nowy Montaż' : 'Podmiana Serwisowa'}
                          </td>
                          <td className="py-1 px-2 text-center border-r border-blue-200 font-mono font-bold">
                            {p.quantity} {p.unit || 'szt.'}
                          </td>
                          <td className="py-1 px-2 text-center text-[10px] font-semibold text-emerald-700">
                            {p.status === 'DELIVERED_ON_SITE' ? 'Zamontowane u klienta' : 'Wyceniono w zleceniu'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {usedParts.length === 0 && (!ticket.requiredPartsList || ticket.requiredPartsList.length === 0) && (
                <p className="text-[10px] text-slate-400 italic text-center py-2 bg-slate-50 border border-slate-100 rounded">
                  Nie wykazano użycia części zamiennych ani podzespołów PGCNC.
                </p>
              )}
            </div>

            {/* LABOUR, TRAVEL PARAMETERS */}
            <div className="space-y-2">
              <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-wider">4. Czas pracy i parametry transportowe</h4>
              <div className="grid grid-cols-3 gap-4 border border-slate-200 rounded-lg p-3 bg-slate-50/50">
                
                <div>
                  <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Czas pracy (robocizna)</label>
                  {isEditable ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="10"
                        step="10"
                        value={workTime}
                        onChange={(e) => setWorkTime(Number(e.target.value))}
                        className="w-16 text-xs bg-white border border-slate-200 rounded p-1 text-slate-900 text-center font-bold"
                      />
                      <span className="text-[10px] font-bold">minut</span>
                    </div>
                  ) : (
                    <p className="text-slate-900 font-bold font-mono">{workTime} minut</p>
                  )}
                  <p className="text-[9px] text-slate-500">Stawka robocizny: {hourlyRate.toFixed(2)} PLN/h netto</p>
                </div>

                <div>
                  <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Dystans transportu</label>
                  {isEditable ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="0"
                        value={travelDistance}
                        onChange={(e) => setTravelDistance(Number(e.target.value))}
                        className="w-16 text-xs bg-white border border-slate-200 rounded p-1 text-slate-900 text-center font-bold"
                      />
                      <span className="text-[10px] font-bold">km</span>
                    </div>
                  ) : (
                    <p className="text-slate-900 font-bold font-mono">{travelDistance} km</p>
                  )}
                  <p className="text-[9px] text-slate-500">Stawka dojazdu: {travelRate.toFixed(2)} PLN/km netto</p>
                </div>

                <div>
                  <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Inne koszty zlecenia</label>
                  {isEditable ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="0"
                        value={customServiceCost}
                        onChange={(e) => setCustomServiceCost(Number(e.target.value))}
                        className="w-20 text-xs bg-white border border-slate-200 rounded p-1 text-slate-900 text-center font-bold"
                      />
                      <span className="text-[10px] font-bold">PLN</span>
                    </div>
                  ) : (
                    <p className="text-slate-900 font-bold font-mono">{Number(customServiceCost).toFixed(2)} PLN</p>
                  )}
                  <p className="text-[9px] text-slate-500">Noclegi, przejazdy, autostrady</p>
                </div>

              </div>
            </div>

            {/* BILLING SECTION */}
            <div className="space-y-2 border-t border-slate-300 pt-4">
              <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-wider">5. Rozliczenie kosztów usługi serwisowej</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px] border border-slate-200 border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider text-[8px] border-b border-slate-200">
                      <th className="py-1 px-2 border-r border-slate-200">Pozycja kosztowa</th>
                      <th className="py-1 px-2 text-right font-bold">Wartość netto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                    <tr>
                      <td className="py-1 px-2 border-r border-slate-200 font-sans">Usługa serwisowa (Robocizna)</td>
                      <td className="py-1 px-2 text-right">{calculatedLaborCost.toFixed(2)} PLN</td>
                    </tr>
                    <tr>
                      <td className="py-1 px-2 border-r border-slate-200 font-sans">Dojazd serwisanta (Transport)</td>
                      <td className="py-1 px-2 text-right">{calculatedTravelCost.toFixed(2)} PLN</td>
                    </tr>
                    <tr>
                      <td className="py-1 px-2 border-r border-slate-200 font-sans">Użyte części zamienne i podzespoły</td>
                      <td className="py-1 px-2 text-right">{calculatedPartsCost.toFixed(2)} PLN</td>
                    </tr>
                    {Number(customServiceCost) > 0 && (
                      <tr>
                        <td className="py-1 px-2 border-r border-slate-200 font-sans">Inne koszty i opłaty dodatkowe</td>
                        <td className="py-1 px-2 text-right">{Number(customServiceCost).toFixed(2)} PLN</td>
                      </tr>
                    )}
                    <tr className="bg-slate-50/50 font-bold text-slate-900 border-t-2 border-slate-300">
                      <td className="py-1.5 px-2 border-r border-slate-200 font-sans uppercase">Suma netto</td>
                      <td className="py-1.5 px-2 text-right">{calculatedTotalNetto.toFixed(2)} PLN</td>
                    </tr>
                    <tr className="font-bold text-slate-500 text-[10px]">
                      <td className="py-1 px-2 border-r border-slate-200 font-sans">Podatek VAT (23%)</td>
                      <td className="py-1 px-2 text-right">{(calculatedTotalNetto * 0.23).toFixed(2)} PLN</td>
                    </tr>
                    <tr className="bg-slate-100 font-extrabold text-slate-950 text-xs border-t border-slate-200">
                      <td className="py-2 px-2 border-r border-slate-200 font-sans uppercase">Suma brutto z podatkiem VAT</td>
                      <td className="py-2 px-2 text-right">{calculatedTotalBrutto.toFixed(2)} PLN</td>
                    </tr>
                    <tr className="bg-slate-900 text-white font-extrabold text-sm border-t-2 border-slate-950">
                      <td className="py-2.5 px-2 border-r border-slate-800 font-sans uppercase tracking-wider">
                        {isWarranty ? "ŁĄCZNIE DO ZAPŁATY (GWARANCJA)" : "DO ZAPŁATY PRZEZ ZLECENIODAWCĘ"}
                      </td>
                      <td className="py-2.5 px-2 text-right text-blue-300 font-mono">
                        {finalPriceToPay.toFixed(2)} PLN
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* SIGNATURES SECTION */}
            <div className="pt-8 border-t border-dashed border-slate-300 grid grid-cols-2 gap-10">
              <div className="space-y-4 text-center">
                <div className="border border-dashed border-slate-300 rounded-lg h-28 bg-slate-50/20 flex flex-col items-center justify-center p-2">
                  {ticket.signature && ticket.signature.startsWith('data:image') ? (
                    <img
                      src={ticket.signature}
                      alt="Podpis Klienta"
                      className="max-h-full max-w-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  ) : ticket.signature ? (
                    <span className="font-mono text-[10px] font-bold text-slate-500 border border-slate-200 px-2 py-1 rounded bg-slate-100 uppercase tracking-wider">
                      {ticket.signature}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 italic">miejsce na podpis klienta</span>
                  )}
                </div>
                <div>
                  <p className="font-bold text-slate-900 border-t border-slate-200 pt-1 text-[11px]">Czytelny podpis Klienta (Zleceniodawcy)</p>
                  <p className="text-[9px] text-slate-400 mt-0.5">Potwierdzam usunięcie awarii i odbiór urządzenia</p>
                </div>
              </div>

              <div className="space-y-4 text-center">
                <div className="border border-dashed border-slate-300 rounded-lg h-28 bg-slate-50/20 flex flex-col items-center justify-center p-2">
                  <div className="text-center space-y-1">
                    <span className="font-serif text-lg italic text-slate-700 tracking-wide">
                      {assignedTech?.name || 'Serwisant'}
                    </span>
                    <p className="text-[8px] text-slate-400 font-mono uppercase tracking-widest">Autoryzowany serwis</p>
                  </div>
                </div>
                <div>
                  <p className="font-bold text-slate-900 border-t border-slate-200 pt-1 text-[11px]">Podpis i pieczęć Serwisanta</p>
                  <p className="text-[9px] text-slate-400 mt-0.5">Centralny Serwis Maszyn i Urządzeń</p>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* Modal footer with action buttons */}
        <div className="bg-slate-50 border-t border-slate-200 p-4 shrink-0 flex justify-between items-center">
          <div className="text-[10px] text-slate-500 font-semibold">
            {isEditable ? (
              <span className="text-blue-600 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" /> Po zapisaniu, system automatycznie przeliczy koszty zlecenia.
              </span>
            ) : (
              <span>* Powyższy protokół stanowi dowód wykonania prac serwisowych i naprawczych.</span>
            )}
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleDownloadPDF}
              type="button"
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 px-4 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>Pobierz Raport PDF</span>
            </button>

            <button
              onClick={onClose}
              type="button"
              className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold py-2 px-4 rounded-xl cursor-pointer transition-colors"
            >
              Zamknij podgląd
            </button>
            
            {isEditable && onSaveCorrections && (
              <button
                onClick={handleSave}
                disabled={isSaving}
                type="button"
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white text-xs font-bold py-2 px-5 rounded-xl flex items-center gap-1 cursor-pointer transition-colors"
              >
                {isSaving ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Zapisz poprawki koordynatora</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
