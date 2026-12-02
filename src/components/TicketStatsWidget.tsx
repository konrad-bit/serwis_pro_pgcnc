import React, { useState, useMemo } from 'react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  AreaChart, 
  Area, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend 
} from 'recharts';
import { 
  BarChart2, 
  PieChart as PieIcon, 
  Calendar, 
  TrendingUp, 
  CheckCircle, 
  Clock, 
  AlertCircle, 
  Filter, 
  Layers,
  ArrowUpRight,
  Activity
} from 'lucide-react';
import { Ticket, TicketStatus } from '../types';

interface TicketStatsWidgetProps {
  tickets: Ticket[];
}

const STATUS_CONFIG: Record<TicketStatus, { label: string; color: string; bg: string; border: string }> = {
  NEW: { label: 'Nowe', color: '#3b82f6', bg: 'bg-blue-50 text-blue-700', border: 'border-blue-200' },
  ASSIGNED: { label: 'Przypisane', color: '#8b5cf6', bg: 'bg-purple-50 text-purple-700', border: 'border-purple-200' },
  IN_PROGRESS: { label: 'W toku', color: '#f59e0b', bg: 'bg-amber-50 text-amber-700', border: 'border-amber-200' },
  RESOLVED: { label: 'Rozwiązane', color: '#10b981', bg: 'bg-emerald-50 text-emerald-700', border: 'border-emerald-200' },
  CLOSED: { label: 'Zamknięte', color: '#64748b', bg: 'bg-slate-100 text-slate-700', border: 'border-slate-200' }
};

export type TimeframeOption = 'LAST_7' | 'LAST_30' | 'LAST_90' | 'LAST_180' | 'LAST_365' | 'ALL';

const TIMEFRAME_LABELS: Record<TimeframeOption, { label: string; shortLabel: string; sublabel: string }> = {
  LAST_7: { label: 'Tydzień', shortLabel: '7 dni', sublabel: 'Ostatnie 7 dni' },
  LAST_30: { label: 'Ostatnie 30 dni', shortLabel: '30 dni', sublabel: 'Ostatnie 30 dni' },
  LAST_90: { label: '90 dni', shortLabel: '90 dni', sublabel: 'Ostatnie 90 dni (Kwartał)' },
  LAST_180: { label: 'Pół roku', shortLabel: '180 dni', sublabel: 'Ostatnie 180 dni (6 miesięcy)' },
  LAST_365: { label: 'Rok', shortLabel: '1 rok', sublabel: 'Ostatnie 365 dni (1 rok)' },
  ALL: { label: 'Wszystkie', shortLabel: 'Wszystkie', sublabel: 'Cała historia zgłoszeń' }
};

export default function TicketStatsWidget({ tickets }: TicketStatsWidgetProps) {
  const [chartType, setChartType] = useState<'BAR' | 'AREA'>('BAR');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'ALL' | TicketStatus>('ALL');
  const [timeframe, setTimeframe] = useState<TimeframeOption>('LAST_30');

  // Compute tickets window and chart distribution based on selected timeframe
  const { filteredTicketsInWindow, dailyDistribution, statusTotals, resolutionRate, avgResolutionTimeDays } = useMemo(() => {
    const now = new Date();
    let startDate: Date | null = null;

    if (timeframe === 'LAST_7') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 6);
      startDate.setHours(0, 0, 0, 0);
    } else if (timeframe === 'LAST_30') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 29);
      startDate.setHours(0, 0, 0, 0);
    } else if (timeframe === 'LAST_90') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 89);
      startDate.setHours(0, 0, 0, 0);
    } else if (timeframe === 'LAST_180') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 179);
      startDate.setHours(0, 0, 0, 0);
    } else if (timeframe === 'LAST_365') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 364);
      startDate.setHours(0, 0, 0, 0);
    } else {
      // ALL
      startDate = null;
    }

    // Filter tickets created or updated within window
    const windowTickets = tickets.filter(t => {
      if (!startDate) return true;
      const created = new Date(t.createdAt);
      const updated = new Date(t.updatedAt || t.createdAt);
      return created >= startDate || updated >= startDate;
    });

    const dateMap: Record<string, { 
      dateStr: string; 
      displayDate: string; 
      NEW: number; 
      ASSIGNED: number; 
      IN_PROGRESS: number; 
      RESOLVED: number; 
      CLOSED: number; 
      total: number;
    }> = {};

    const getBucketInfo = (dateObj: Date): { key: string; display: string } => {
      if (timeframe === 'LAST_7' || timeframe === 'LAST_30') {
        const key = dateObj.toISOString().split('T')[0];
        const display = dateObj.toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' });
        return { key, display };
      } else if (timeframe === 'LAST_90') {
        const year = dateObj.getFullYear();
        const firstJan = new Date(year, 0, 1);
        const weekNum = Math.ceil((((dateObj.getTime() - firstJan.getTime()) / 86400000) + firstJan.getDay() + 1) / 7);
        const key = `${year}-W${String(weekNum).padStart(2, '0')}`;
        const display = `T${weekNum} (${dateObj.toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' })})`;
        return { key, display };
      } else {
        const key = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
        const monthNames = ['Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze', 'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru'];
        const display = `${monthNames[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
        return { key, display };
      }
    };

    // Pre-populate buckets for smoother timeline chart
    if (timeframe === 'LAST_7') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(now.getDate() - i);
        const { key, display } = getBucketInfo(d);
        dateMap[key] = { dateStr: key, displayDate: display, NEW: 0, ASSIGNED: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0, total: 0 };
      }
    } else if (timeframe === 'LAST_30') {
      for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(now.getDate() - i);
        const { key, display } = getBucketInfo(d);
        dateMap[key] = { dateStr: key, displayDate: display, NEW: 0, ASSIGNED: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0, total: 0 };
      }
    } else if (timeframe === 'LAST_90') {
      for (let i = 89; i >= 0; i -= 7) {
        const d = new Date();
        d.setDate(now.getDate() - i);
        const { key, display } = getBucketInfo(d);
        dateMap[key] = { dateStr: key, displayDate: display, NEW: 0, ASSIGNED: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0, total: 0 };
      }
    } else if (timeframe === 'LAST_180' || timeframe === 'LAST_365') {
      const monthsBack = timeframe === 'LAST_180' ? 6 : 12;
      for (let i = monthsBack - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const { key, display } = getBucketInfo(d);
        dateMap[key] = { dateStr: key, displayDate: display, NEW: 0, ASSIGNED: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0, total: 0 };
      }
    } else {
      const { key, display } = getBucketInfo(now);
      dateMap[key] = { dateStr: key, displayDate: display, NEW: 0, ASSIGNED: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0, total: 0 };
    }

    const totals: Record<TicketStatus, number> = {
      NEW: 0,
      ASSIGNED: 0,
      IN_PROGRESS: 0,
      RESOLVED: 0,
      CLOSED: 0
    };

    let totalResolvedDurationMs = 0;
    let resolvedCountWithDuration = 0;

    windowTickets.forEach(ticket => {
      totals[ticket.status] = (totals[ticket.status] || 0) + 1;

      const createdDate = new Date(ticket.createdAt);
      if (!isNaN(createdDate.getTime())) {
        const { key, display } = getBucketInfo(createdDate);
        if (!dateMap[key]) {
          dateMap[key] = { dateStr: key, displayDate: display, NEW: 0, ASSIGNED: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0, total: 0 };
        }
        dateMap[key][ticket.status] += 1;
        dateMap[key].total += 1;
      }

      if (['RESOLVED', 'CLOSED'].includes(ticket.status) && ticket.createdAt && ticket.updatedAt) {
        const start = new Date(ticket.createdAt).getTime();
        const end = new Date(ticket.updatedAt).getTime();
        if (end > start) {
          totalResolvedDurationMs += (end - start);
          resolvedCountWithDuration++;
        }
      }
    });

    const dailyData = Object.values(dateMap).sort((a, b) => a.dateStr.localeCompare(b.dateStr));

    const totalTicketsInWindow = windowTickets.length;
    const resolvedInWindow = totals.RESOLVED + totals.CLOSED;
    const rate = totalTicketsInWindow > 0 ? Math.round((resolvedInWindow / totalTicketsInWindow) * 100) : 0;
    const avgDays = resolvedCountWithDuration > 0 
      ? Number((totalResolvedDurationMs / (resolvedCountWithDuration * 1000 * 3600 * 24)).toFixed(1))
      : 0.5;

    return {
      filteredTicketsInWindow: windowTickets,
      dailyDistribution: dailyData,
      statusTotals: totals,
      resolutionRate: rate,
      avgResolutionTimeDays: avgDays
    };
  }, [tickets, timeframe]);

  // Data for Pie Chart
  const pieData = useMemo(() => {
    return [
      { name: 'Nowe', value: statusTotals.NEW, status: 'NEW' as TicketStatus, color: STATUS_CONFIG.NEW.color },
      { name: 'Przypisane', value: statusTotals.ASSIGNED, status: 'ASSIGNED' as TicketStatus, color: STATUS_CONFIG.ASSIGNED.color },
      { name: 'W toku', value: statusTotals.IN_PROGRESS, status: 'IN_PROGRESS' as TicketStatus, color: STATUS_CONFIG.IN_PROGRESS.color },
      { name: 'Rozwiązane', value: statusTotals.RESOLVED, status: 'RESOLVED' as TicketStatus, color: STATUS_CONFIG.RESOLVED.color },
      { name: 'Zamknięte', value: statusTotals.CLOSED, status: 'CLOSED' as TicketStatus, color: STATUS_CONFIG.CLOSED.color },
    ].filter(item => selectedStatusFilter === 'ALL' || item.status === selectedStatusFilter);
  }, [statusTotals, selectedStatusFilter]);

  const totalInWindow = filteredTicketsInWindow.length;

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden mb-6">
      {/* Header Bar */}
      <div className="bg-slate-900 text-white px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600/30 border border-blue-500/30 rounded-lg text-blue-400">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold font-display tracking-tight flex items-center gap-2">
              Statystyki Rozkładu Zgłoszeń
              <span className="bg-blue-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                {TIMEFRAME_LABELS[timeframe].shortLabel}
              </span>
            </h2>
            <p className="text-[11px] text-slate-400">
              {TIMEFRAME_LABELS[timeframe].sublabel} • Łącznie w wybranym okresie: {totalInWindow} zleceń
            </p>
          </div>
        </div>

        {/* Controls: Timeframe Selector, Chart Type & Filter */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Timeframe Range Selector */}
          <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-lg border border-slate-700">
            <Calendar className="w-3.5 h-3.5 text-blue-400 ml-1.5" />
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as TimeframeOption)}
              className="bg-transparent text-white text-xs font-bold focus:outline-none cursor-pointer pr-2 border-0"
            >
              <option value="LAST_7" className="bg-slate-900 text-white">Tydzień (7 dni)</option>
              <option value="LAST_30" className="bg-slate-900 text-white">Ostatnie 30 dni</option>
              <option value="LAST_90" className="bg-slate-900 text-white">90 dni (Kwartał)</option>
              <option value="LAST_180" className="bg-slate-900 text-white">Pół roku (180 dni)</option>
              <option value="LAST_365" className="bg-slate-900 text-white">Rok (365 dni)</option>
              <option value="ALL" className="bg-slate-900 text-white">Wszystkie dane</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-lg border border-slate-700">
            <Filter className="w-3.5 h-3.5 text-slate-400 ml-1.5" />
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value as any)}
              className="bg-transparent text-white text-xs font-medium focus:outline-none cursor-pointer pr-2 border-0"
            >
              <option value="ALL" className="bg-slate-900 text-white">Wszystkie statusy</option>
              <option value="NEW" className="bg-slate-900 text-white">Nowe</option>
              <option value="ASSIGNED" className="bg-slate-900 text-white">Przypisane</option>
              <option value="IN_PROGRESS" className="bg-slate-900 text-white">W toku</option>
              <option value="RESOLVED" className="bg-slate-900 text-white">Rozwiązane</option>
              <option value="CLOSED" className="bg-slate-900 text-white">Zamknięte</option>
            </select>
          </div>

          {/* Chart Type Toggle */}
          <div className="flex gap-1 bg-slate-800 p-1 rounded-lg border border-slate-700">
            <button
              onClick={() => setChartType('BAR')}
              className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                chartType === 'BAR' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>Słupkowy</span>
            </button>
            <button
              onClick={() => setChartType('AREA')}
              className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                chartType === 'AREA' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Obszarowy</span>
            </button>
          </div>
        </div>
      </div>

      {/* Timeframe Quick Pills Sub-Bar */}
      <div className="bg-slate-800/40 px-6 py-2 border-b border-slate-200/80 flex items-center gap-2 flex-wrap text-xs">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1 flex items-center gap-1">
          <Calendar className="w-3 h-3 text-slate-400" />
          Szybki zakres:
        </span>
        {(['LAST_7', 'LAST_30', 'LAST_90', 'LAST_180', 'LAST_365', 'ALL'] as TimeframeOption[]).map((tf) => (
          <button
            key={tf}
            onClick={() => setTimeframe(tf)}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
              timeframe === tf
                ? 'bg-blue-600 text-white shadow-xs border border-blue-700'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            {TIMEFRAME_LABELS[tf].label}
          </button>
        ))}
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 p-4 bg-slate-50 border-b border-slate-200 text-xs">
        <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Łącznie w okresie</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900">{totalInWindow}</span>
            <span className="text-[10px] text-blue-600 font-semibold flex items-center gap-0.5">
              <Calendar className="w-3 h-3" /> {TIMEFRAME_LABELS[timeframe].shortLabel}
            </span>
          </div>
        </div>

        <div className="bg-white border border-blue-200 rounded-lg p-3 shadow-2xs">
          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">Nowe</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-blue-700">{statusTotals.NEW}</span>
            <span className="text-[10px] text-slate-500 font-medium">
              {totalInWindow > 0 ? `${Math.round((statusTotals.NEW / totalInWindow) * 100)}%` : '0%'}
            </span>
          </div>
        </div>

        <div className="bg-white border border-purple-200 rounded-lg p-3 shadow-2xs">
          <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block">Przypisane / W toku</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-purple-700">{statusTotals.ASSIGNED + statusTotals.IN_PROGRESS}</span>
            <span className="text-[10px] text-slate-500 font-medium">
              {totalInWindow > 0 ? `${Math.round(((statusTotals.ASSIGNED + statusTotals.IN_PROGRESS) / totalInWindow) * 100)}%` : '0%'}
            </span>
          </div>
        </div>

        <div className="bg-white border border-emerald-200 rounded-lg p-3 shadow-2xs">
          <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">Rozwiązane / Zamknięte</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-emerald-700">{statusTotals.RESOLVED + statusTotals.CLOSED}</span>
            <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-0.5">
              <CheckCircle className="w-3 h-3" /> {resolutionRate}%
            </span>
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Śr. czas realizacji</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900">{avgResolutionTimeDays} dni</span>
            <span className="text-[10px] text-slate-400 font-medium flex items-center gap-0.5">
              <Clock className="w-3 h-3 text-slate-400" /> Wskaźnik
            </span>
          </div>
        </div>
      </div>

      {/* Main Charts Area */}
      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Timeline Chart (8 cols) */}
        <div className="lg:col-span-8 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              Rozkład Dzienny Zgłoszeń Według Statusu
            </h3>
            <span className="text-[11px] text-slate-400">Oś X: Dzień | Oś Y: Liczba zgłoszeń</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'BAR' ? (
                <BarChart data={dailyDistribution} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="displayDate" tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '11px' }} 
                    formatter={(value: any, name: any) => [value, STATUS_CONFIG[name as TicketStatus]?.label || name]}
                    labelFormatter={(label) => `Data: ${label}`}
                  />
                  <Legend 
                    wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
                    formatter={(value) => STATUS_CONFIG[value as TicketStatus]?.label || value}
                  />
                  {(selectedStatusFilter === 'ALL' || selectedStatusFilter === 'NEW') && (
                    <Bar dataKey="NEW" stackId="a" fill={STATUS_CONFIG.NEW.color} name="NEW" radius={[0, 0, 0, 0]} />
                  )}
                  {(selectedStatusFilter === 'ALL' || selectedStatusFilter === 'ASSIGNED') && (
                    <Bar dataKey="ASSIGNED" stackId="a" fill={STATUS_CONFIG.ASSIGNED.color} name="ASSIGNED" radius={[0, 0, 0, 0]} />
                  )}
                  {(selectedStatusFilter === 'ALL' || selectedStatusFilter === 'IN_PROGRESS') && (
                    <Bar dataKey="IN_PROGRESS" stackId="a" fill={STATUS_CONFIG.IN_PROGRESS.color} name="IN_PROGRESS" radius={[0, 0, 0, 0]} />
                  )}
                  {(selectedStatusFilter === 'ALL' || selectedStatusFilter === 'RESOLVED') && (
                    <Bar dataKey="RESOLVED" stackId="a" fill={STATUS_CONFIG.RESOLVED.color} name="RESOLVED" radius={[0, 0, 0, 0]} />
                  )}
                  {(selectedStatusFilter === 'ALL' || selectedStatusFilter === 'CLOSED') && (
                    <Bar dataKey="CLOSED" stackId="a" fill={STATUS_CONFIG.CLOSED.color} name="CLOSED" radius={[2, 2, 0, 0]} />
                  )}
                </BarChart>
              ) : (
                <AreaChart data={dailyDistribution} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="displayDate" tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '11px' }} 
                    formatter={(value: any, name: any) => [value, STATUS_CONFIG[name as TicketStatus]?.label || name]}
                  />
                  <Legend 
                    wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
                    formatter={(value) => STATUS_CONFIG[value as TicketStatus]?.label || value}
                  />
                  {(selectedStatusFilter === 'ALL' || selectedStatusFilter === 'NEW') && (
                    <Area type="monotone" dataKey="NEW" stackId="1" stroke={STATUS_CONFIG.NEW.color} fill={STATUS_CONFIG.NEW.color} name="NEW" fillOpacity={0.6} />
                  )}
                  {(selectedStatusFilter === 'ALL' || selectedStatusFilter === 'ASSIGNED') && (
                    <Area type="monotone" dataKey="ASSIGNED" stackId="1" stroke={STATUS_CONFIG.ASSIGNED.color} fill={STATUS_CONFIG.ASSIGNED.color} name="ASSIGNED" fillOpacity={0.6} />
                  )}
                  {(selectedStatusFilter === 'ALL' || selectedStatusFilter === 'IN_PROGRESS') && (
                    <Area type="monotone" dataKey="IN_PROGRESS" stackId="1" stroke={STATUS_CONFIG.IN_PROGRESS.color} fill={STATUS_CONFIG.IN_PROGRESS.color} name="IN_PROGRESS" fillOpacity={0.6} />
                  )}
                  {(selectedStatusFilter === 'ALL' || selectedStatusFilter === 'RESOLVED') && (
                    <Area type="monotone" dataKey="RESOLVED" stackId="1" stroke={STATUS_CONFIG.RESOLVED.color} fill={STATUS_CONFIG.RESOLVED.color} name="RESOLVED" fillOpacity={0.6} />
                  )}
                  {(selectedStatusFilter === 'ALL' || selectedStatusFilter === 'CLOSED') && (
                    <Area type="monotone" dataKey="CLOSED" stackId="1" stroke={STATUS_CONFIG.CLOSED.color} fill={STATUS_CONFIG.CLOSED.color} name="CLOSED" fillOpacity={0.6} />
                  )}
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Distribution Breakdown (4 cols) */}
        <div className="lg:col-span-4 bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col items-center justify-center">
          <div className="w-full flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
              <PieIcon className="w-4 h-4 text-purple-600" />
              Udział Statusów (%)
            </h3>
            <span className="text-[10px] text-slate-400 font-semibold">{totalInWindow} zleceń</span>
          </div>

          <div className="h-48 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={75}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '11px' }} 
                  formatter={(value: any, name: any) => [`${value} zgłoszeń (${totalInWindow > 0 ? Math.round((Number(value) / totalInWindow) * 100) : 0}%)`, name]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-lg font-extrabold text-slate-900">{totalInWindow}</span>
              <span className="text-[9px] text-slate-500 font-bold uppercase">Suma</span>
            </div>
          </div>

          {/* Breakdown Legend List */}
          <div className="w-full space-y-1.5 mt-2">
            {pieData.map((item) => {
              const pct = totalInWindow > 0 ? Math.round((item.value / totalInWindow) * 100) : 0;
              return (
                <div key={item.status} className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded border border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="font-semibold text-slate-700 text-[11px]">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-[11px]">{item.value}</span>
                    <span className="text-[10px] text-slate-400 font-medium w-8 text-right">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
