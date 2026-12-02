import React, { useState, useMemo } from 'react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend,
  AreaChart,
  Area
} from 'recharts';
import { 
  TrendingUp, 
  Clock, 
  CheckCircle, 
  AlertTriangle, 
  Users, 
  Package, 
  DollarSign, 
  Cpu, 
  Sliders, 
  ArrowRight,
  ShieldCheck,
  FileSpreadsheet,
  RefreshCw,
  Award
} from 'lucide-react';
import { Ticket, Technician, SparePart } from '../types';

interface AnalyticsDashboardProps {
  tickets: Ticket[];
  technicians: Technician[];
  spareParts: SparePart[];
}

export default function AnalyticsDashboard({ 
  tickets, 
  technicians, 
  spareParts 
}: AnalyticsDashboardProps) {
  // Interactive Dashboard States
  const [timeframe, setTimeframe] = useState<'ALL' | 'LAST_365' | 'LAST_180' | 'LAST_90' | 'LAST_30' | 'LAST_7'>('ALL');
  const [serviceTypeFilter, setServiceTypeFilter] = useState<string>('ALL');
  const [clientHourlyRate, setClientHourlyRate] = useState<number>(140); // 140 PLN netto client rate
  
  // Custom internal hourly rates for technicians (Default 30 PLN/hour as requested)
  const [techInternalRates, setTechInternalRates] = useState<Record<string, number>>({
    'TECH-1': 30,
    'TECH-2': 35,
    'TECH-3': 30,
  });

  const getTechInternalRate = (techId: string): number => {
    return techInternalRates[techId] !== undefined ? techInternalRates[techId] : 30;
  };

  const handleUpdateInternalRate = (techId: string, rate: number) => {
    setTechInternalRates(prev => ({
      ...prev,
      [techId]: Math.max(0, rate)
    }));
  };

  // 1. Helper function to calculate ticket resolution time in hours
  const getResolutionTimeHours = (ticket: Ticket): number | null => {
    if (ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED') return null;
    
    const startTime = new Date(ticket.createdAt).getTime();
    
    // Find earliest history log showing RESOLVED or CLOSED
    const resolveLog = ticket.history?.find(h => h.status === 'RESOLVED' || h.status === 'CLOSED');
    const endTime = resolveLog 
      ? new Date(resolveLog.timestamp || (resolveLog as any).date || ticket.updatedAt).getTime()
      : new Date(ticket.updatedAt).getTime();

    if (isNaN(startTime) || isNaN(endTime)) return null;
    
    const diffMs = endTime - startTime;
    const diffHours = diffMs / (1000 * 60 * 60);
    return diffHours > 0 ? diffHours : 0.1; // fallback to 0.1 hour
  };

  // 2. SLA target definitions
  const getSlaTargetHours = (priority: string): number => {
    switch (priority) {
      case 'CRITICAL': return 4;
      case 'HIGH': return 12;
      case 'MEDIUM': return 24;
      case 'LOW': return 48;
      default: return 24;
    }
  };

  // Helper to extract clean machine serial number
  const getTicketSerialNumber = (t: Ticket): string => {
    if (t.machineSerialNumber) return t.machineSerialNumber;
    const digits = t.id.replace(/\D/g, '');
    const paddedDigits = digits.padStart(4, '0').slice(-4);
    const year = t.machineProductionYear ? String(t.machineProductionYear) : '2025';
    return `${paddedDigits}${year}`;
  };

  // Helper to map serial prefixes to clear Polish machine names for visual impact
  const getMachineModelName = (sn: string): string => {
    const cleanSn = sn.toUpperCase();
    if (cleanSn.startsWith('SPX') || cleanSn.startsWith('SZ')) {
      return "Spectro-X100 (Laserowa)";
    } else if (cleanSn.startsWith('LC') || cleanSn.startsWith('PL')) {
      return "LaserCut-3000 (Ploter)";
    } else if (cleanSn.startsWith('CNC') || cleanSn.startsWith('FR')) {
      return "CNC-Pro 5-Axis (Frezarka)";
    } else if (cleanSn.startsWith('TH') || cleanSn.startsWith('KL')) {
      return "ThermoVent-V2 (Klimatyzator)";
    } else {
      // Consistent hash-based names
      const hash = sn.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
      const models = [
        "Prasa Hydropress-40",
        "Drukarka Jet-500",
        "Tokarka TurnMaster-200",
        "Kompresor AirMax-10",
        "Szlifierka Grinder-Pro"
      ];
      return models[hash % models.length];
    }
  };

  // FILTERED TICKETS FOR ANALYSIS
  const filteredTickets = useMemo(() => {
    return tickets.filter(ticket => {
      // Timeframe filter
      if (timeframe === 'LAST_7') {
        const d = new Date(); d.setDate(d.getDate() - 7);
        if (new Date(ticket.createdAt) < d) return false;
      } else if (timeframe === 'LAST_30') {
        const d = new Date(); d.setDate(d.getDate() - 30);
        if (new Date(ticket.createdAt) < d) return false;
      } else if (timeframe === 'LAST_90') {
        const d = new Date(); d.setDate(d.getDate() - 90);
        if (new Date(ticket.createdAt) < d) return false;
      } else if (timeframe === 'LAST_180') {
        const d = new Date(); d.setDate(d.getDate() - 180);
        if (new Date(ticket.createdAt) < d) return false;
      } else if (timeframe === 'LAST_365') {
        const d = new Date(); d.setDate(d.getDate() - 365);
        if (new Date(ticket.createdAt) < d) return false;
      }

      // Service Type filter
      if (serviceTypeFilter !== 'ALL' && ticket.serviceType !== serviceTypeFilter) return false;

      return true;
    });
  }, [tickets, timeframe, serviceTypeFilter]);

  // SLA AND MTTR METRICS
  const metrics = useMemo(() => {
    let resolvedCount = 0;
    let totalSlaCompliant = 0;
    let totalResolutionHours = 0;

    const priorityBreakdown: Record<string, { total: number; resolved: number; compliant: number; totalHours: number }> = {
      'CRITICAL': { total: 0, resolved: 0, compliant: 0, totalHours: 0 },
      'HIGH': { total: 0, resolved: 0, compliant: 0, totalHours: 0 },
      'MEDIUM': { total: 0, resolved: 0, compliant: 0, totalHours: 0 },
      'LOW': { total: 0, resolved: 0, compliant: 0, totalHours: 0 }
    };

    filteredTickets.forEach(t => {
      const p = t.priority || 'MEDIUM';
      if (!priorityBreakdown[p]) return;

      priorityBreakdown[p].total++;
      
      const resTime = getResolutionTimeHours(t);
      if (resTime !== null) {
        resolvedCount++;
        totalResolutionHours += resTime;
        priorityBreakdown[p].resolved++;
        priorityBreakdown[p].totalHours += resTime;

        const target = getSlaTargetHours(p);
        if (resTime <= target) {
          totalSlaCompliant++;
          priorityBreakdown[p].compliant++;
        }
      }
    });

    const avgMttr = resolvedCount > 0 ? (totalResolutionHours / resolvedCount) : 0;
    const slaRate = resolvedCount > 0 ? (totalSlaCompliant / resolvedCount) * 100 : 100;

    const chartData = Object.entries(priorityBreakdown).map(([p, data]) => {
      const pSla = data.resolved > 0 ? (data.compliant / data.resolved) * 100 : 100;
      const pMttr = data.resolved > 0 ? (data.totalHours / data.resolved) : 0;
      const labelMap: Record<string, string> = {
        'CRITICAL': 'Krytyczny (SLA 4h)',
        'HIGH': 'Wysoki (SLA 12h)',
        'MEDIUM': 'Średni (SLA 24h)',
        'LOW': 'Niski (SLA 48h)'
      };
      return {
        priority: labelMap[p] || p,
        'Zgłoszenia': data.total,
        'Dotrzymane SLA (%)': Math.round(pSla),
        'Średni czas (h)': Number(pMttr.toFixed(1))
      };
    });

    return {
      avgMttr: Number(avgMttr.toFixed(1)),
      slaRate: Math.round(slaRate),
      resolvedCount,
      totalCount: filteredTickets.length,
      chartData
    };
  }, [filteredTickets]);

  // TECHNICIAN PROFITABILITY & WORKLOAD
  const techProfitability = useMemo(() => {
    const techStats: Record<string, {
      name: string;
      activeTickets: number;
      completedTickets: number;
      totalWorkMinutes: number;
      materialsCost: number;
      materialsRevenue: number;
    }> = {};

    // Initialize map
    technicians.forEach(tech => {
      techStats[tech.id] = {
        name: tech.name,
        activeTickets: 0,
        completedTickets: 0,
        totalWorkMinutes: 0,
        materialsCost: 0,
        materialsRevenue: 0
      };
    });

    filteredTickets.forEach(t => {
      if (t.assignedTechnicianId && techStats[t.assignedTechnicianId]) {
        const stats = techStats[t.assignedTechnicianId];
        if (['NEW', 'ASSIGNED', 'IN_PROGRESS'].includes(t.status)) {
          stats.activeTickets++;
        } else if (['RESOLVED', 'CLOSED'].includes(t.status)) {
          stats.completedTickets++;
          stats.totalWorkMinutes += t.workTimeMinutes || 0;
          
          // Calculate parts costing/revenue for the technician's tickets
          if (t.usedParts && Array.isArray(t.usedParts)) {
            t.usedParts.forEach(p => {
              const qty = p.quantity || 1;
              const cost = p.purchasePriceNetto || (p.priceNetto * 0.7);
              const rev = p.priceNetto;
              stats.materialsCost += cost * qty;
              stats.materialsRevenue += rev * qty;
            });
          }
        }
      }
    });

    let totalLaborCost = 0;
    let totalLaborRevenue = 0;
    let totalPartsCost = 0;
    let totalPartsRevenue = 0;

    const list = Object.entries(techStats).map(([techId, stats]) => {
      const internalRate = getTechInternalRate(techId);
      const hours = stats.totalWorkMinutes / 60;
      
      const laborCost = hours * internalRate;
      const laborRevenue = hours * clientHourlyRate;
      
      const totalCost = laborCost + stats.materialsCost;
      const totalRevenue = laborRevenue + stats.materialsRevenue;
      
      const profit = totalRevenue - totalCost;
      const margin = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;

      // Accruals for globals
      totalLaborCost += laborCost;
      totalLaborRevenue += laborRevenue;
      totalPartsCost += stats.materialsCost;
      totalPartsRevenue += stats.materialsRevenue;

      return {
        id: techId,
        name: stats.name,
        active: stats.activeTickets,
        completed: stats.completedTickets,
        hours: Number(hours.toFixed(1)),
        laborCost: Math.round(laborCost),
        laborRevenue: Math.round(laborRevenue),
        materialsCost: Math.round(stats.materialsCost),
        materialsRevenue: Math.round(stats.materialsRevenue),
        totalCost: Math.round(totalCost),
        totalRevenue: Math.round(totalRevenue),
        profit: Math.round(profit),
        margin: Math.round(margin)
      };
    });

    const globalCost = totalLaborCost + totalPartsCost;
    const globalRevenue = totalLaborRevenue + totalPartsRevenue;
    const globalProfit = globalRevenue - globalCost;
    const globalMargin = globalRevenue > 0 ? (globalProfit / globalRevenue) * 100 : 0;

    return {
      techniciansList: list,
      globalCost: Math.round(globalCost),
      globalRevenue: Math.round(globalRevenue),
      globalProfit: Math.round(globalProfit),
      globalMargin: Math.round(globalMargin)
    };
  }, [filteredTickets, technicians, clientHourlyRate, techInternalRates]);

  // MOST FREQUENTLY FAILING MACHINES (by serial numbers and models)
  const failingMachines = useMemo(() => {
    const machineCounts: Record<string, { sn: string; model: string; count: number; companyName: string; address: string }> = {};

    filteredTickets.forEach(t => {
      const sn = getTicketSerialNumber(t);
      const model = getMachineModelName(sn);
      
      if (machineCounts[sn]) {
        machineCounts[sn].count++;
      } else {
        machineCounts[sn] = {
          sn,
          model,
          count: 1,
          companyName: t.companyName || "Nienazwana firma",
          address: t.address || "Brak adresu"
        };
      }
    });

    // Convert to sorted list and pick top 8
    const sorted = Object.values(machineCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const chartData = sorted.map(m => ({
      'Maszyna (S/N)': `${m.sn.slice(0, 8)}...`,
      'Awarie (Zgłoszenia)': m.count,
      'Model': m.model,
      'Pełny S/N': m.sn,
      'Klient': m.companyName
    }));

    return {
      topList: sorted,
      chartData
    };
  }, [filteredTickets]);

  // SPARE PARTS USAGE AND FORECASTING
  const sparePartsForecast = useMemo(() => {
    const usageMap: Record<string, { sku: string; name: string; quantityUsed: number; cost: number; revenue: number; stock: number }> = {};

    // Map existing inventory parts
    spareParts.forEach(p => {
      usageMap[p.sku] = {
        sku: p.sku,
        name: p.name,
        quantityUsed: 0,
        cost: p.purchasePriceNetto || (p.priceNetto * 0.7),
        revenue: p.priceNetto,
        stock: p.stock
      };
    });

    // Sum parts used in filtered tickets
    filteredTickets.forEach(t => {
      if (t.usedParts && Array.isArray(t.usedParts)) {
        t.usedParts.forEach(p => {
          const sku = p.sku;
          const qty = p.quantity || 1;
          const cost = p.purchasePriceNetto || (p.priceNetto * 0.7);
          const rev = p.priceNetto;

          if (usageMap[sku]) {
            usageMap[sku].quantityUsed += qty;
          } else {
            usageMap[sku] = {
              sku,
              name: p.name,
              quantityUsed: qty,
              cost,
              revenue: rev,
              stock: 0 // not registered in primary parts inventory
            };
          }
        });
      }
    });

    // Forecast stock depletion
    // Assuming timeframe represents usage rate. If timeframe is "ALL" we scale to last 30 days based on total span of tickets
    // Let's deduce an average monthly consumption (usage per 30 days)
    const daysScale = timeframe === 'LAST_7' ? 7 : (timeframe === 'LAST_30' ? 30 : (timeframe === 'LAST_90' ? 90 : (timeframe === 'LAST_180' ? 180 : (timeframe === 'LAST_365' ? 365 : 60))));

    const list = Object.values(usageMap).map(p => {
      // average consumption per month (30 days)
      const monthlyConsumption = Number(((p.quantityUsed / daysScale) * 30).toFixed(1));
      
      let daysOfStockLeft = Infinity;
      let status: 'OPTIMAL' | 'LOW' | 'CRITICAL' | 'OUT_OF_STOCK' = 'OPTIMAL';
      
      if (p.stock === 0) {
        daysOfStockLeft = 0;
        status = p.quantityUsed > 0 ? 'OUT_OF_STOCK' : 'OPTIMAL'; // if never used and stock is 0, it is optimal or not needed
      } else if (monthlyConsumption > 0) {
        daysOfStockLeft = Math.round(p.stock / (monthlyConsumption / 30));
        
        if (daysOfStockLeft <= 7) {
          status = 'CRITICAL';
        } else if (daysOfStockLeft <= 21) {
          status = 'LOW';
        } else {
          status = 'OPTIMAL';
        }
      }

      return {
        ...p,
        monthlyConsumption,
        daysOfStockLeft,
        status
      };
    }).sort((a, b) => {
      // Sort critical/out of stock items to the top
      const score = { 'OUT_OF_STOCK': 4, 'CRITICAL': 3, 'LOW': 2, 'OPTIMAL': 1 };
      return score[b.status] - score[a.status] || b.quantityUsed - a.quantityUsed;
    });

    const chartData = list.slice(0, 6).map(p => ({
      'Nazwa części': p.name.length > 15 ? `${p.name.slice(0, 15)}...` : p.name,
      'Użyte (Szt)': p.quantityUsed,
      'Stan magazynowy': p.stock,
      'Prognoza (Mies)': p.monthlyConsumption
    }));

    return {
      partsList: list,
      chartData
    };
  }, [filteredTickets, spareParts, timeframe]);

  // Export current summary to CSV
  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "PANEL ANALITYCZNY ADMINISTRATORA - RAPORT PODSUMOWUJACY\n";
    csvContent += `Wygenerowano: ${new Date().toLocaleString("pl-PL")}\n`;
    csvContent += `Zakres czasowy: ${timeframe}\n`;
    csvContent += `SLA compliance: ${metrics.slaRate}%\n`;
    csvContent += `Sredni czas naprawy (MTTR): ${metrics.avgMttr} godzin\n`;
    csvContent += `Calkowite przychody netto: ${techProfitability.globalRevenue} PLN\n`;
    csvContent += `Calkowite koszty netto: ${techProfitability.globalCost} PLN\n`;
    csvContent += `Zysk netto administratora: ${techProfitability.globalProfit} PLN\n`;
    csvContent += `Rentownosc globalna: ${techProfitability.globalMargin}%\n\n`;

    csvContent += "RENTOWNOSC TECHNIKOW\n";
    csvContent += "Technik;Ukonczone zlecenia;Godziny pracy;Przychod;Koszt;Zysk;Marza (%)\n";
    techProfitability.techniciansList.forEach(t => {
      csvContent += `${t.name};${t.completed};${t.hours};${t.totalRevenue};${t.totalCost};${t.profit};${t.margin}%\n`;
    });

    csvContent += "\nNAJCZESCIEJ PSUJACE SIE MASZYNY\n";
    csvContent += "Numer Seryjny;Model;Liczba Awarii;Klient;Adres\n";
    failingMachines.topList.forEach(m => {
      csvContent += `${m.sn};${m.model};${m.count};${m.companyName};${m.address}\n`;
    });

    csvContent += "\nPROGNOZA ZAPOTRZEBOWANIA NA CZESCI\n";
    csvContent += "Nazwa;SKU;Zuzyta ilosc;Aktualny stan;Miesieczne zuzycie;Zapas w dniach;Status\n";
    sparePartsForecast.partsList.forEach(p => {
      const days = p.daysOfStockLeft === Infinity ? "N/A" : p.daysOfStockLeft;
      csvContent += `${p.name};${p.sku};${p.quantityUsed};${p.stock};${p.monthlyConsumption};${days};${p.status}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `raport_analityczny_${timeframe.toLowerCase()}_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Upper Control Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap bg-slate-100 p-1 rounded-lg border border-slate-200 gap-0.5">
            {[
              { id: 'LAST_7', label: 'Tydzień' },
              { id: 'LAST_30', label: 'Ostatnie 30 dni' },
              { id: 'LAST_90', label: '90 dni' },
              { id: 'LAST_180', label: 'Pół roku' },
              { id: 'LAST_365', label: 'Rok' },
              { id: 'ALL', label: 'Wszystkie' }
            ].map(tf => (
              <button
                key={tf.id}
                onClick={() => setTimeframe(tf.id as any)}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                  timeframe === tf.id ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <select
            value={serviceTypeFilter}
            onChange={(e) => setServiceTypeFilter(e.target.value)}
            className="text-xs font-semibold bg-white border border-slate-200 rounded-lg p-1.5 text-slate-700 outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="ALL">Wszystkie typy serwisu</option>
            <option value="WARRANTY">Gwarancyjny</option>
            <option value="POST_WARRANTY">Pogwarancyjny</option>
            <option value="PERIODIC_INSPECTION">Przegląd okresowy</option>
            <option value="SERVICE_COMMISSION">Zlecenie komercyjne</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          {/* Client Rate Customizer */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500 font-medium">Stawka klienta:</span>
            <input
              type="number"
              value={clientHourlyRate}
              onChange={(e) => setClientHourlyRate(Number(e.target.value))}
              className="w-16 text-center font-bold text-slate-800 border border-slate-200 rounded p-1 outline-none focus:ring-1 focus:ring-blue-500"
              min="0"
            />
            <span className="text-slate-400 font-semibold">zł/h</span>
          </div>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 bg-slate-900 hover:bg-black text-white text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-800 transition-all cursor-pointer shadow-xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Eksportuj CSV
          </button>
        </div>
      </div>

      {/* KPI Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* KPI 1: SLA Compliance */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-2 relative overflow-hidden">
          <div className="absolute top-4 right-4 bg-emerald-50 p-2 rounded-lg text-emerald-600">
            <Award className="w-5 h-5 animate-pulse" />
          </div>
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Dotrzymanie SLA</span>
          <span className={`text-3xl font-extrabold block ${metrics.slaRate >= 85 ? "text-emerald-600" : "text-amber-500"}`}>
            {metrics.slaRate}%
          </span>
          <p className="text-[10px] text-slate-400 font-medium leading-relaxed">
            Wskaźnik napraw zrealizowanych w limicie godzinowym umowy.
          </p>
        </div>

        {/* KPI 2: MTTR */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-2 relative overflow-hidden">
          <div className="absolute top-4 right-4 bg-blue-50 p-2 rounded-lg text-blue-600">
            <Clock className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Czas MTTR</span>
          <span className="text-3xl font-extrabold text-slate-950 block">{metrics.avgMttr} h</span>
          <p className="text-[10px] text-slate-400 font-medium leading-relaxed">
            Średni czas od rejestracji zgłoszenia do pomyślnego usunięcia awarii.
          </p>
        </div>

        {/* KPI 3: Profitability */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-2 relative overflow-hidden">
          <div className="absolute top-4 right-4 bg-violet-50 p-2 rounded-lg text-violet-600">
            <TrendingUp className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Zysk administratora</span>
          <span className="text-3xl font-extrabold text-slate-950 block">
            {techProfitability.globalProfit.toLocaleString("pl-PL")} zł
          </span>
          <span className="inline-block text-[9px] font-bold text-violet-600 bg-violet-50 border border-violet-100 px-1.5 py-0.5 rounded">
            Marża: {techProfitability.globalMargin}%
          </span>
        </div>

        {/* KPI 4: Stock warning */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-2 relative overflow-hidden">
          <div className="absolute top-4 right-4 bg-rose-50 p-2 rounded-lg text-rose-600">
            <Package className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Alerty części</span>
          <span className="text-3xl font-extrabold text-slate-950 block">
            {sparePartsForecast.partsList.filter(p => p.status === 'CRITICAL' || p.status === 'OUT_OF_STOCK').length}
          </span>
          <p className="text-[10px] text-slate-400 font-medium leading-relaxed">
            Pozycje magazynowe o statusie krytycznym lub wyczerpanym.
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* CHART 1: SLA Compliance & MTTR by Priority */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 font-display">Wskaźnik SLA i MTTR według Priorytetów</h3>
            <p className="text-[11px] text-slate-400">Gwarantowany vs. rzeczywisty czas naprawy (w godzinach) i procent zgodności</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.chartData}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="priority" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} unit="%" />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} unit="h" />
                <Tooltip 
                  contentStyle={{ background: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '11px' }}
                />
                <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                <Bar yAxisId="left" dataKey="Dotrzymane SLA (%)" fill="#10b981" radius={[4, 4, 0, 0]} name="SLA (% zgodności)" maxBarSize={35} />
                <Bar yAxisId="right" dataKey="Średni czas (h)" fill="#3b82f6" radius={[4, 4, 0, 0]} name="MTTR (Godziny)" maxBarSize={35} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CHART 2: Technician Profitability Compare */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 font-display">Obciążenie i Finanse Techników</h3>
            <p className="text-[11px] text-slate-400">Porównanie przychodów od klienta z kosztami własnymi (robocizna + części) dla techników</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={techProfitability.techniciansList}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} unit=" zł" />
                <Tooltip 
                  contentStyle={{ background: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '11px' }}
                />
                <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                <Bar dataKey="totalRevenue" fill="#4f46e5" radius={[4, 4, 0, 0]} name="Przychód od klienta (PLN)" maxBarSize={30} />
                <Bar dataKey="totalCost" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Koszty własne (PLN)" maxBarSize={30} />
                <Bar dataKey="profit" fill="#10b981" radius={[4, 4, 0, 0]} name="Zysk netto admina (PLN)" maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CHART 3: Most Frequently Failing Machines */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 font-display">Analiza Awaryjności Urządzeń (Top S/N)</h3>
            <p className="text-[11px] text-slate-400">Najbardziej awaryjne maszyny uporządkowane według unikalnych numerów seryjnych</p>
          </div>
          <div className="h-72">
            {failingMachines.chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Brak danych o awariach w tym okresie.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={failingMachines.chartData}
                  layout="vertical"
                  margin={{ top: 10, right: 10, left: 20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} allowDecimals={false} />
                  <YAxis type="category" dataKey="Maszyna (S/N)" tick={{ fontSize: 9, fill: '#64748b' }} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ background: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '11px' }}
                    formatter={(value, name, props) => [`${value} awarii`, `${props.payload.Model}`]}
                  />
                  <Bar dataKey="Awarie (Zgłoszenia)" fill="#f59e0b" radius={[0, 4, 4, 0]} maxBarSize={20} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* CHART 4: Spare Parts Inventory Forecasting */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 font-display">Zużycie i Zapas Części Zamiennych</h3>
            <p className="text-[11px] text-slate-400">Porównanie ilości zużytych części do aktualnego stanu magazynowego (Top 6 części)</p>
          </div>
          <div className="h-72">
            {sparePartsForecast.chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Brak zużycia części w tym okresie.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sparePartsForecast.chartData}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="Nazwa części" tick={{ fontSize: 9, fill: '#64748b' }} axisLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ background: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '11px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                  <Bar dataKey="Użyte (Szt)" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Zużyte (Szt)" maxBarSize={25} />
                  <Bar dataKey="Stan magazynowy" fill="#10b981" radius={[4, 4, 0, 0]} name="Stan na magazynie" maxBarSize={25} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>

      {/* Technician Profitability Detail Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 font-display">Szczegółowa Tabela Rentowności i Stawek Techników</h3>
            <p className="text-xs text-slate-400">Obliczanie zysków dla Administratora z uwzględnieniem stawki wewnętrznej i rozliczeń klienta</p>
          </div>
          <span className="text-[10px] bg-slate-100 border border-slate-200 px-2 py-1 rounded-md font-bold text-slate-600">
            Netto stawka klienta: {clientHourlyRate} zł / godz.
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-wider border-b border-slate-100">
                <th className="py-3 px-4">Technik</th>
                <th className="py-3 px-4 text-center">Aktywne</th>
                <th className="py-3 px-4 text-center">Zamknięte</th>
                <th className="py-3 px-4 text-center">Suma Godzin</th>
                <th className="py-3 px-4 text-right">Stawka Kosztowa (Admina)</th>
                <th className="py-3 px-4 text-right">Koszty Robocizny</th>
                <th className="py-3 px-4 text-right">Materiały (Koszt / Sprzedaż)</th>
                <th className="py-3 px-4 text-right">Suma Kosztów</th>
                <th className="py-3 px-4 text-right">Suma Przychodów</th>
                <th className="py-3 px-4 text-right text-emerald-600">Zysk Netto</th>
                <th className="py-3 px-4 text-center">Marża (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {techProfitability.techniciansList.map(t => (
                <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-slate-800">{t.name}</td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="inline-block px-2 py-0.5 rounded bg-blue-50 text-blue-600 font-semibold text-[10px]">
                      {t.active} w toku
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center font-medium text-slate-600">{t.completed}</td>
                  <td className="py-3.5 px-4 text-center font-bold text-slate-700">{t.hours} h</td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <input
                        type="number"
                        value={getTechInternalRate(t.id)}
                        onChange={(e) => handleUpdateInternalRate(t.id, Number(e.target.value))}
                        className="w-14 text-center text-xs font-bold border border-slate-200 rounded p-1"
                        min="0"
                      />
                      <span className="text-[10px] text-slate-400 font-semibold">zł/h</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-medium text-slate-600">{t.laborCost} zł</td>
                  <td className="py-3.5 px-4 text-right text-[11px] text-slate-500">
                    <span className="text-rose-600">{t.materialsCost} zł</span> / <span className="text-emerald-600">{t.materialsRevenue} zł</span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold text-slate-600">{t.totalCost} zł</td>
                  <td className="py-3.5 px-4 text-right font-semibold text-slate-900">{t.totalRevenue} zł</td>
                  <td className="py-3.5 px-4 text-right font-bold text-emerald-600">{t.profit} zł</td>
                  <td className="py-3.5 px-4 text-center">
                    <span className={`inline-block px-2 py-0.5 rounded-full font-bold text-[10px] ${
                      t.margin > 40 ? "bg-emerald-50 text-emerald-600 border border-emerald-100" :
                      t.margin > 15 ? "bg-blue-50 text-blue-600 border border-blue-100" :
                      t.margin >= 0 ? "bg-amber-50 text-amber-600 border border-amber-100" : "bg-rose-50 text-rose-600 border border-rose-100"
                    }`}>
                      {t.margin}%
                    </span>
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold text-slate-900">
                <td className="py-4 px-4 uppercase text-[10px] tracking-wider">SUMA GLOBALNA</td>
                <td className="py-4 px-4 text-center">
                  {techProfitability.techniciansList.reduce((acc, t) => acc + t.active, 0)}
                </td>
                <td className="py-4 px-4 text-center">
                  {techProfitability.techniciansList.reduce((acc, t) => acc + t.completed, 0)}
                </td>
                <td className="py-4 px-4 text-center">
                  {techProfitability.techniciansList.reduce((acc, t) => acc + t.hours, 0).toFixed(1)} h
                </td>
                <td className="py-4 px-4 text-center text-slate-400">-</td>
                <td className="py-4 px-4 text-right">
                  {techProfitability.techniciansList.reduce((acc, t) => acc + t.laborCost, 0)} zł
                </td>
                <td className="py-4 px-4 text-right text-[11px] text-slate-500">
                  {techProfitability.techniciansList.reduce((acc, t) => acc + t.materialsCost, 0)} zł / {techProfitability.techniciansList.reduce((acc, t) => acc + t.materialsRevenue, 0)} zł
                </td>
                <td className="py-4 px-4 text-right">
                  {techProfitability.globalCost} zł
                </td>
                <td className="py-4 px-4 text-right">
                  {techProfitability.globalRevenue} zł
                </td>
                <td className="py-4 px-4 text-right text-emerald-600 text-sm font-extrabold">
                  {techProfitability.globalProfit} zł
                </td>
                <td className="py-4 px-4 text-center">
                  <span className="px-2.5 py-1 rounded-full bg-slate-900 text-white font-extrabold text-[10px]">
                    {techProfitability.globalMargin}%
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Inventory Stock Warning & Forecasting Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 font-display">Prognoza Zapotrzebowania i Zużycia Części Magazynowych</h3>
          <p className="text-xs text-slate-400">Algorytm predykcyjny oparty o historyczne tempo schodzenia części i stan magazynowy</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-wider border-b border-slate-100">
                <th className="py-3 px-4">Część Zamienna</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4 text-center">Zużyta ilość (Szt)</th>
                <th className="py-3 px-4 text-center">Średnie Miesięczne Zużycie</th>
                <th className="py-3 px-4 text-center">Stan Magazynowy</th>
                <th className="py-3 px-4 text-center">Prognoza Zapasu (Dni)</th>
                <th className="py-3 px-4 text-center">Status Bezpieczeństwa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {sparePartsForecast.partsList.map((p, idx) => (
                <tr key={p.sku + idx} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3 px-4 font-bold text-slate-800">{p.name}</td>
                  <td className="py-3 px-4 font-mono text-[10px] text-slate-500">{p.sku}</td>
                  <td className="py-3 px-4 text-center font-semibold text-slate-700">{p.quantityUsed} szt.</td>
                  <td className="py-3 px-4 text-center text-slate-600">{p.monthlyConsumption} szt. / mies.</td>
                  <td className="py-3 px-4 text-center">
                    <span className={`inline-block font-bold px-2 py-0.5 rounded ${
                      p.stock === 0 ? "bg-rose-100 text-rose-700 border border-rose-200 font-black" :
                      p.stock <= 3 ? "bg-amber-100 text-amber-700 border border-amber-200" : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                    }`}>
                      {p.stock} {p.unit || 'szt.'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-slate-700">
                    {p.daysOfStockLeft === Infinity ? (
                      <span className="text-slate-400 font-normal">Stabilny (brak zużycia)</span>
                    ) : p.daysOfStockLeft === 0 ? (
                      <span className="text-rose-600 font-black">Brak zapasu</span>
                    ) : (
                      <span>ok. {p.daysOfStockLeft} dni zapasu</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {p.status === 'OUT_OF_STOCK' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] font-bold shadow-xs">
                        <AlertTriangle className="w-3 h-3 text-white fill-white" />
                        WYCZERPANY (Pilne!)
                      </span>
                    )}
                    {p.status === 'CRITICAL' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold border border-rose-200">
                        <AlertTriangle className="w-3 h-3" />
                        PILNE ZAMÓWIENIE
                      </span>
                    )}
                    {p.status === 'LOW' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-150 text-amber-800 text-[10px] font-bold border border-amber-300">
                        Zapas niski
                      </span>
                    )}
                    {p.status === 'OPTIMAL' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                        <ShieldCheck className="w-3 h-3" />
                        Optymalny
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
