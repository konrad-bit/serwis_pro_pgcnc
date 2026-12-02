import React, { useState } from 'react';
import { 
  Building2, 
  MapPin, 
  Phone, 
  Mail,
  FileText, 
  AlertTriangle, 
  Camera, 
  Upload, 
  Search, 
  ArrowLeft, 
  Clock, 
  User, 
  CheckCircle2, 
  Wrench, 
  Star, 
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { Ticket, Priority, TicketStatus, AppConfig } from '../types';

interface ClientFormProps {
  onBackToLogin: () => void;
  onSubmitTicket: (ticketData: any) => Promise<any>;
  tickets: Ticket[];
  onRateTicket: (id: string, rating: number, feedback: string) => Promise<any>;
  config?: AppConfig;
}

export default function ClientForm({ onBackToLogin, onSubmitTicket, tickets, onRateTicket, config }: ClientFormProps) {
  // Submission Form State
  const [companyName, setCompanyName] = useState('');
  const [nip, setNip] = useState('');
  const [address, setAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [description, setDescription] = useState('');
  const [serviceType, setServiceType] = useState<'WARRANTY' | 'POST_WARRANTY' | 'PERIODIC_INSPECTION'>('WARRANTY');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [machineProductionYear, setMachineProductionYear] = useState('2025');
  const [machineSerialNumber, setMachineSerialNumber] = useState('');
  const [serialNumberError, setSerialNumberError] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [successTicketId, setSuccessTicketId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Status Search State
  const [searchId, setSearchId] = useState('');
  const [trackedTicket, setTrackedTicket] = useState<Ticket | null>(null);
  const [searchError, setSearchError] = useState('');

  // Rating Form State
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [isRatingSubmitted, setIsRatingSubmitted] = useState(false);

  // File upload handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setAttachments(prev => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Simulate instant webcam camera photo
  const handleSimulatedCamera = () => {
    // Generate a beautiful, authentic service photo as mock Base64 data
    const mockPhotos = [
      "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMjAwIiB2aWV3Qm94PSIwIDAgMzAwIDIwMCI+PHJlY3Qgd2lkdGg9IjMwMCIgaGVpZ2h0PSIyMDAiIGZpbGw9IiMzMzQxNTUiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1zaXplPSI0MCIgZmlsbD0id2hpdGUiIGZvbnQtZmFtaWx5PSJzYW5zLXNlcmlmIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj7imqEgQ05DPC90ZXh0Pjwvc3ZnPg==",
      "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMjAwIiB2aWV3Qm94PSIwIDAgMzAwIDIwMCI+PHJlY3Qgd2lkdGg9IjMwMCIgaGVpZ2h0PSIyMDAiIGZpbGw9IiMxZTI5M2IiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1zaXplPSIzMCIgZmlsbD0iI2Y1OTUwNSIgZm9udC1mYW1pbHk9InNhbnMtc2VyaWYiIHRleHQtYW5jaG9yPSJtaWRkbGUiPuKagSBFUlJPUiA0MDQ8L3RleHQ+PC9zdmc+",
      "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMjAwIiB2aWV3Qm94PSIwIDAgMzAwIDIwMCI+PHJlY3Qgd2lkdGg9IjMwMCIgaGVpZ2h0PSIyMDAiIGZpbGw9IiMwZjE3MmEiLz48bGluZSB4MT0iMTAiIHkxPSIxMDAiIHgyPSIyOTAiIHkyPSIxMDAiIHN0cm9rZT0icmVkIiBzdHJva2Utd2lkdGg9IjQiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1zaXplPSIyMCIgZmlsbD0id2hpdGUiIGZvbnQtZmFtaWx5PSJzYW5zLXNlcmlmIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj5VU1pLT0RaRU5JRTwvdGV4dD48L3N2Zz4="
    ];
    const randomPhoto = mockPhotos[Math.floor(Math.random() * mockPhotos.length)];
    setAttachments(prev => [...prev, randomPhoto]);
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

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName || !nip || !address || !contactPhone || !contactEmail || !description || !machineSerialNumber) {
      alert("Proszę wypełnić wszystkie wymagane pola (w tym e-mail kontaktowy i numer seryjny maszyny).");
      return;
    }

    const cleanedSn = machineSerialNumber.replace(/\s+/g, '');
    if (!/^\d{10}$/.test(cleanedSn)) {
      setSerialNumberError("Numer seryjny musi składać się z dokładnie 10 cyfr.");
      return;
    }
    setSerialNumberError("");

    // Extract year from the last 4 digits of the serial number
    const deducedYear = Number(cleanedSn.slice(-4)) || 2025;

    setIsSubmitting(true);
    try {
      const response = await onSubmitTicket({
        companyName,
        nip,
        address,
        contactPhone,
        contactEmail,
        description,
        priority,
        machineProductionYear: deducedYear,
        machineSerialNumber: cleanedSn,
        attachments,
        serviceType,
        paymentStatus: serviceType === 'WARRANTY' ? 'N/A' : 'UNPAID',
        source: 'CLIENT',
        actorName: `Klient (${companyName})`
      });

      setSuccessTicketId(response.ticket.id);
      // Clear form
      setCompanyName('');
      setNip('');
      setAddress('');
      setContactPhone('');
      setContactEmail('');
      setDescription('');
      setPriority('MEDIUM');
      setMachineProductionYear('2025');
      setMachineSerialNumber('');
      setServiceType('WARRANTY');
      setAttachments([]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTrackSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError('');
    setTrackedTicket(null);
    setIsRatingSubmitted(false);

    const ticket = tickets.find(t => t.id.toUpperCase() === searchId.trim().toUpperCase());
    if (ticket) {
      setTrackedTicket(ticket);
    } else {
      setSearchError("Brak zgłoszenia o podanym identyfikatorze (np. SZ-1024).");
    }
  };

  const handleRatingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackedTicket) return;

    try {
      await onRateTicket(trackedTicket.id, rating, feedback);
      setIsRatingSubmitted(true);
      // Update local tracking instance state
      setTrackedTicket(prev => prev ? {
        ...prev,
        status: 'CLOSED',
        rating,
        clientFeedback: feedback
      } : null);
    } catch (err) {
      console.error(err);
    }
  };

  const getStatusColor = (status: TicketStatus) => {
    switch (status) {
      case 'NEW': return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'ASSIGNED': return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'IN_PROGRESS': return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'RESOLVED': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'CLOSED': return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  const getStatusText = (status: TicketStatus) => {
    switch (status) {
      case 'NEW': return 'Nowe (Oczekujące)';
      case 'ASSIGNED': return 'Przypisane do technika';
      case 'IN_PROGRESS': return 'W trakcie naprawy';
      case 'RESOLVED': return 'Naprawione (Do potwierdzenia)';
      case 'CLOSED': return 'Zamknięte (Ocenione)';
    }
  };

  const getPriorityColor = (p: Priority) => {
    switch (p) {
      case 'LOW': return 'bg-slate-100 text-slate-700';
      case 'MEDIUM': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'HIGH': return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'CRITICAL': return 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 selection:bg-blue-600 selection:text-white">
      {/* Top Banner with back button */}
      <header className="bg-slate-900 text-white shadow-sm border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <button
            onClick={onBackToLogin}
            className="flex items-center gap-2 text-xs font-bold text-slate-300 hover:text-white transition-all cursor-pointer bg-slate-800 hover:bg-black px-3 py-1.5 rounded-lg border border-slate-700"
          >
            <ArrowLeft className="w-4 h-4" />
            Powrót do logowania
          </button>
          <div className="flex items-center gap-2">
            <div className="bg-white p-0.5 rounded border border-slate-700 flex items-center justify-center">
              <img 
                src={config?.appLogoUrl || "/pgcnc-logo.jpg"} 
                alt="PGCNC Logo" 
                className="h-7 w-auto max-w-[120px] object-contain rounded" 
                referrerPolicy="no-referrer" 
              />
            </div>
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              {config?.headerClientText || "Serwis PGCNC - Formularz Zgłoszenia"}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Success Alert after submitting */}
        {successTicketId && (
          <div className="mb-8 bg-blue-50 border-2 border-blue-200 rounded-xl p-6 text-blue-950">
            <div className="flex items-start gap-4">
              <CheckCircle className="w-10 h-10 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-bold font-display text-blue-900">Zgłoszenie zostało pomyślnie wysłane!</h3>
                <p className="text-sm mt-1">
                  Identyfikator Twojego zgłoszenia to:{' '}
                  <strong className="text-blue-700 text-base font-mono tracking-wider bg-blue-100 px-2 py-0.5 rounded border border-blue-200">
                    {successTicketId}
                  </strong>
                </p>
                <p className="text-xs text-blue-800 mt-2">
                  System automatycznie powiadomi Cię o każdej zmianie statusu technicznego drogą e-mail lub SMS na podany numer telefonu. Możesz również śledzić postęp wpisując ten kod w sekcji śledzenia poniżej.
                </p>
                <button
                  onClick={() => {
                    setSearchId(successTicketId);
                    setSuccessTicketId(null);
                    // trigger search
                    const ticket = tickets.find(t => t.id === successTicketId);
                    if (ticket) setTrackedTicket(ticket);
                  }}
                  className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2 px-4 rounded-lg shadow-sm transition-all cursor-pointer uppercase tracking-wider"
                >
                  Śledź to zgłoszenie na żywo
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* LEFT COLUMN: Ticket Submission Form */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2 mb-1 font-display">
              <Wrench className="w-5 h-5 text-blue-600" />
              Zgłoś awarię lub usterkę techniczną
            </h2>
            <p className="text-xs text-slate-400 mb-6 font-semibold">Wypełnij poniższy formularz serwisowy, aby natychmiast powiadomić koordynatora oraz serwisantów.</p>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    Nazwa firmy / Klienta <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="np. CNC-Pol Sp. z o.o."
                    className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Numer NIP <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={nip}
                    onChange={(e) => setNip(e.target.value.replace(/\D/g, ''))}
                    placeholder="np. 5250000001 (10 cyfr)"
                    className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  Adres lokalizacji usterki <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="np. ul. Fabryczna 10, Warszawa"
                  className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    Telefon kontaktowy (SMS) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="np. +48 501 234 567"
                    className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    Adres e-mail kontaktowy <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="np. jan.kowalski@firma.pl"
                    className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  Opis usterki i objawy <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Opisz dokładnie z jaką maszyną, instalacją lub oprogramowaniem jest problem oraz jakie błędy wyświetlają się na panelu..."
                  className="w-full text-sm border border-slate-200 rounded-lg p-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    Wybierz typ zgłoszenia <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['WARRANTY', 'POST_WARRANTY', 'PERIODIC_INSPECTION'] as const).map((type) => {
                      const active = serviceType === type;
                      let color = 'border-slate-200 hover:bg-slate-50 text-slate-600 bg-white';
                      let label = 'Gwaranc.';
                      if (type === 'WARRANTY') { label = 'Gwarancja'; if (active) color = 'bg-emerald-50 text-emerald-700 border-emerald-400'; }
                      if (type === 'POST_WARRANTY') { label = 'Pogwaranc.'; if (active) color = 'bg-blue-50 text-blue-700 border-blue-400'; }
                      if (type === 'PERIODIC_INSPECTION') { label = 'Przegląd'; if (active) color = 'bg-purple-50 text-purple-700 border-purple-400'; }
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setServiceType(type)}
                          className={`py-2 px-1 text-center text-[11px] font-bold rounded-lg border transition-all cursor-pointer ${color}`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1.5 font-medium">
                    {serviceType === 'WARRANTY' && 'Zgłoszenie bezpłatne w ramach gwarancji.'}
                    {serviceType === 'POST_WARRANTY' && 'Zgłoszenie płatne (stawka godzinowa + materiały).'}
                    {serviceType === 'PERIODIC_INSPECTION' && 'Okresowa konserwacja i diagnostyka (płatne).'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
                    Wybierz priorytet zgłoszenia
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as Priority[]).map((p) => {
                      const active = priority === p;
                      let color = 'border-slate-200 hover:bg-slate-50 text-slate-600 bg-white';
                      let label = 'Niski';
                      if (p === 'LOW') { label = 'Niski'; if (active) color = 'bg-slate-100 text-slate-800 border-slate-400'; }
                      if (p === 'MEDIUM') { label = 'Średni'; if (active) color = 'bg-blue-50 text-blue-700 border-blue-400'; }
                      if (p === 'HIGH') { label = 'Wysoki'; if (active) color = 'bg-orange-50 text-orange-700 border-orange-400'; }
                      if (p === 'CRITICAL') { label = 'Kryt.'; if (active) color = 'bg-rose-600 text-white border-rose-700 shadow-sm'; }
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPriority(p)}
                          className={`py-2 px-1 text-center text-[11px] font-bold rounded-lg border transition-all cursor-pointer ${color}`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1.5 font-medium">
                    Priorytet decyduje o kolejności przypisania techników.
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-150 p-3.5 rounded-lg space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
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
                    className={`w-full text-sm border rounded-lg p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all ${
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
              </div>

              {/* Photo attachments section */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Dokumentacja zdjęciowa (Załączniki)
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSimulatedCamera}
                    className="flex-1 border border-slate-200 rounded-lg p-2.5 flex items-center justify-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 transition-colors cursor-pointer shadow-sm"
                  >
                    <Camera className="w-4 h-4 text-blue-600" />
                    Zrób zdjęcie (Aparat)
                  </button>

                  <label className="flex-1 border border-slate-200 rounded-lg p-2.5 flex items-center justify-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 cursor-pointer transition-colors shadow-sm">
                    <Upload className="w-4 h-4 text-blue-500" />
                    <span>Wgraj z galerii</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {attachments.length > 0 && (
                  <div className="mt-3 grid grid-cols-4 gap-2 border border-dashed border-slate-200 p-2.5 rounded-lg bg-slate-50">
                    {attachments.map((src, i) => (
                      <div key={i} className="relative aspect-video border rounded-md overflow-hidden bg-white group shadow-sm">
                        <img src={src} alt="Załącznik" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        <button
                          type="button"
                          onClick={() => setAttachments(prev => prev.filter((_, idx) => idx !== i))}
                          className="absolute inset-0 bg-rose-900/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold"
                        >
                          Usuń
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-3 px-4 rounded-lg shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wider"
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <span>Wyślij zgłoszenie do serwisu</span>
                    <Wrench className="w-4 h-4" />
                  </>
                )}
              </button>

            </form>
          </div>

          {/* RIGHT COLUMN: Real-Time Ticket Status Tracker */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2 mb-1 font-display">
                <Search className="w-5 h-5 text-blue-600" />
                Śledź status zgłoszenia
              </h2>
              <p className="text-xs text-slate-400 mb-4 font-semibold">Wpisz identyfikator zgłoszenia, aby sprawdzić aktualny status naprawy oraz historię czynności w czasie rzeczywistym.</p>

              <form onSubmit={handleTrackSearch} className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="np. SZ-1024"
                  value={searchId}
                  onChange={(e) => setSearchId(e.target.value)}
                  className="flex-1 text-sm border border-slate-200 rounded-lg px-3 py-2 uppercase bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono transition-all"
                />
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span className="uppercase tracking-wider">Szukaj</span>
                </button>
              </form>

              {searchError && (
                <div className="mt-4 p-3 bg-rose-50 border border-rose-100 rounded-lg text-rose-800 text-xs flex gap-1.5 items-center">
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{searchError}</span>
                </div>
              )}

              {/* TRACKING DETAILS PANEL */}
              {trackedTicket && (
                <div className="mt-6 border-t border-slate-100 pt-6 space-y-6">
                  
                  {/* High level ticket header */}
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="flex flex-col gap-1.5">
                        <span className="font-mono font-bold text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 w-max animate-pulse">
                          Zlecenie: {trackedTicket.id}
                        </span>
                        <span className="font-mono text-xs text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-100 font-bold w-max" title="Pełny identyfikator zgłoszenia">
                          ID: {getTicketIdentificationNumber(trackedTicket)}
                        </span>
                        <span className="font-mono text-xs text-slate-600 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200/60 font-semibold w-max" title="Numer seryjny maszyny">
                          S/N Maszyny: {getTicketSerialNumber(trackedTicket)}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-500 mt-2">{trackedTicket.companyName}</p>
                    </div>
                    <span className={`px-2.5 py-1 text-[11px] font-bold rounded border ${getStatusColor(trackedTicket.status)}`}>
                      {getStatusText(trackedTicket.status)}
                    </span>
                  </div>

                  {/* Priority banner */}
                  <div className={`p-2.5 rounded border text-xs flex justify-between items-center ${getPriorityColor(trackedTicket.priority)}`}>
                    <span className="font-bold uppercase text-[10px] tracking-wider">Priorytet techniczny</span>
                    <span className="font-bold text-[11px] uppercase">{trackedTicket.priority}</span>
                  </div>

                  {/* Real-time stepper status visualization */}
                  <div className="space-y-4">
                    <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Etapy Realizacji Zlecenia</h5>
                    
                    <div className="relative pl-6 space-y-5 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-200">
                      {/* Step 1: Created */}
                      <div className="relative">
                        <div className={`absolute -left-[23px] top-1 w-3.5 h-3.5 rounded-full border-2 bg-white flex items-center justify-center ${
                          trackedTicket.history.some(h => h.status === 'NEW') ? 'border-blue-500 bg-blue-500' : 'border-slate-300'
                        }`}>
                          {trackedTicket.history.some(h => h.status === 'NEW') && <div className="w-1 h-1 bg-white rounded-full"></div>}
                        </div>
                        <p className="text-xs font-bold text-slate-800">Rejestracja zgłoszenia</p>
                        <p className="text-[10px] text-slate-400">Zgłoszenie pomyślnie zapisane w bazie danych</p>
                      </div>

                      {/* Step 2: Assigned */}
                      <div className="relative">
                        <div className={`absolute -left-[23px] top-1 w-3.5 h-3.5 rounded-full border-2 bg-white flex items-center justify-center ${
                          ['ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(trackedTicket.status) || trackedTicket.history.some(h => h.status === 'ASSIGNED') ? 'border-purple-500 bg-purple-500' : 'border-slate-300'
                        }`}>
                          {['ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(trackedTicket.status) && <div className="w-1 h-1 bg-white rounded-full"></div>}
                        </div>
                        <p className="text-xs font-bold text-slate-800">Przydzielenie serwisanta</p>
                        <p className="text-[10px] text-slate-400">Koordynator przypisał dedykowanego technika</p>
                      </div>

                      {/* Step 3: In Progress */}
                      <div className="relative">
                        <div className={`absolute -left-[23px] top-1 w-3.5 h-3.5 rounded-full border-2 bg-white flex items-center justify-center ${
                          ['IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(trackedTicket.status) || trackedTicket.history.some(h => h.status === 'IN_PROGRESS') ? 'border-amber-500 bg-amber-500' : 'border-slate-300'
                        }`}>
                          {['IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(trackedTicket.status) && <div className="w-1 h-1 bg-white rounded-full"></div>}
                        </div>
                        <p className="text-xs font-bold text-slate-800">Prace diagnostyczno-naprawcze</p>
                        <p className="text-[10px] text-slate-400">Serwisant realizuje naprawę na miejscu awarii</p>
                      </div>

                      {/* Step 4: Resolved */}
                      <div className="relative">
                        <div className={`absolute -left-[23px] top-1 w-3.5 h-3.5 rounded-full border-2 bg-white flex items-center justify-center ${
                          ['RESOLVED', 'CLOSED'].includes(trackedTicket.status) || trackedTicket.history.some(h => h.status === 'RESOLVED') ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300'
                        }`}>
                          {['RESOLVED', 'CLOSED'].includes(trackedTicket.status) && <div className="w-1 h-1 bg-white rounded-full"></div>}
                        </div>
                        <p className="text-xs font-bold text-slate-800">Naprawa zakończona</p>
                        <p className="text-[10px] text-slate-400">Urządzenie sprawne, sporządzono protokół</p>
                      </div>

                      {/* Step 5: Closed */}
                      <div className="relative">
                        <div className={`absolute -left-[23px] top-1 w-3.5 h-3.5 rounded-full border-2 bg-white flex items-center justify-center ${
                          trackedTicket.status === 'CLOSED' ? 'border-slate-800 bg-slate-800' : 'border-slate-300'
                        }`}>
                          {trackedTicket.status === 'CLOSED' && <div className="w-1 h-1 bg-white rounded-full"></div>}
                        </div>
                        <p className="text-xs font-bold text-slate-800">Zlecenie zamknięte</p>
                        <p className="text-[10px] text-slate-400">Protokół odebrany, zadowolenie klienta ocenione</p>
                      </div>
                    </div>

                  </div>

                  {/* Solution Box if resolved */}
                  {trackedTicket.solution && (
                    <div className="p-4 rounded border border-emerald-100 bg-emerald-50/50 space-y-1.5 shadow-sm">
                      <p className="text-xs font-bold text-emerald-900 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        Opis wykonanych prac naprawczych:
                      </p>
                      <p className="text-xs text-emerald-950 leading-relaxed italic">
                        "{trackedTicket.solution}"
                      </p>
                      {trackedTicket.signature && (
                        <div className="mt-3 pt-2.5 border-t border-emerald-100/60 flex justify-between items-center">
                          <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wide">Podpis odbiorcy</span>
                          <img src={trackedTicket.signature} alt="Podpis" className="h-8 max-w-[120px] object-contain bg-white rounded px-1" referrerPolicy="no-referrer" />
                        </div>
                      )}
                    </div>
                  )}

                  {/* History List logs */}
                  <div className="space-y-2.5 bg-slate-50 p-4 rounded border border-slate-200/60 max-h-40 overflow-y-auto">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Szczegółowy dziennik zdarzeń</p>
                    {trackedTicket.history.slice().reverse().map((h) => (
                      <div key={h.id} className="text-[11px] leading-tight border-b border-slate-200/50 pb-2 last:border-0 last:pb-0">
                        <div className="flex justify-between items-start gap-1">
                          <span className="font-bold text-slate-700">{h.actor}</span>
                          <span className="text-[9px] text-slate-400 font-mono">{new Date(h.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                        </div>
                        <p className="text-slate-600 mt-0.5">{h.note}</p>
                      </div>
                    ))}
                  </div>

                  {/* CLIENT RATING FORM ONLY IF STATUS IS 'RESOLVED' */}
                  {trackedTicket.status === 'RESOLVED' && !isRatingSubmitted && (
                    <form onSubmit={handleRatingSubmit} className="border border-blue-200 rounded-lg p-4 bg-blue-50/30 space-y-3.5">
                      <div className="text-center">
                        <h4 className="text-sm font-bold text-blue-950">Potwierdź odbiór i oceń serwisanta!</h4>
                        <p className="text-[11px] text-blue-800 mt-0.5 font-medium">Naprawa została zakończona. Oceń jakość wykonanej pracy, aby zamknąć zlecenie.</p>
                      </div>

                      {/* Stars */}
                      <div className="flex justify-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            className="focus:outline-none transition-transform active:scale-90 cursor-pointer"
                          >
                            <Star className={`w-7 h-7 ${star <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`} />
                          </button>
                        ))}
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-blue-900 mb-1">Dodaj krótki komentarz (opcjonalnie)</label>
                        <textarea
                          rows={2}
                          value={feedback}
                          onChange={(e) => setFeedback(e.target.value)}
                          placeholder="np. Szybko, czysto i profesjonalnie. Tokarka śmiga jak nowa!"
                          className="w-full text-xs border border-blue-200 bg-white rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 px-3 rounded-lg shadow-sm transition-all uppercase tracking-wider cursor-pointer"
                      >
                        Potwierdzam naprawę i zamykam zgłoszenie
                      </button>
                    </form>
                  )}

                  {/* Feedback summary if already closed */}
                  {trackedTicket.status === 'CLOSED' && (
                    <div className="p-4 rounded border border-blue-100 bg-blue-50/20 text-center">
                      <div className="flex justify-center gap-1 mb-1.5">
                        {Array.from({ length: trackedTicket.rating || 5 }).map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-500" />
                        ))}
                      </div>
                      <p className="text-xs font-bold text-blue-900">Zlecenie zostało ocenione i zamknięte</p>
                      {trackedTicket.clientFeedback && (
                        <p className="text-[11px] text-slate-500 italic mt-1">"{trackedTicket.clientFeedback}"</p>
                      )}
                    </div>
                  )}

                </div>
              )}
            </div>

            {/* Quick explanation banner for clients */}
            <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-5 text-blue-950 space-y-2.5">
              <h3 className="font-bold text-xs uppercase tracking-wider text-blue-800">Centrum wsparcia telefonicznego</h3>
              <p className="text-xs leading-relaxed text-blue-900 font-semibold">
                Możesz zgłosić usterkę dzwoniąc pod całodobowy numer wsparcia technicznego: <strong className="text-blue-700">+48 22 100 200</strong>. Nasz koordynator wprowadzi dane w czasie rzeczywistym, a ty otrzymasz SMS z potwierdzeniem.
              </p>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
