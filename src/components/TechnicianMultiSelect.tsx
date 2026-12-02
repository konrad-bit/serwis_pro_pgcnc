import React, { useState, useRef, useEffect } from 'react';
import { Technician, Ticket, getTicketTechnicianIds } from '../types';
import { Users, UserPlus, Check, X, ChevronDown, UserCheck } from 'lucide-react';

interface TechnicianMultiSelectProps {
  ticket: Ticket;
  technicians: Technician[];
  onAssign: (ticketId: string, techIds: string[]) => Promise<void> | void;
  compact?: boolean;
  disabled?: boolean;
}

export default function TechnicianMultiSelect({
  ticket,
  technicians,
  onAssign,
  compact = false,
  disabled = false
}: TechnicianMultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const assignedTechIds = getTicketTechnicianIds(ticket);
  const assignedTechObjs = technicians.filter(tc => assignedTechIds.includes(tc.id));

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleToggleTech = async (techId: string) => {
    let newIds: string[];
    if (assignedTechIds.includes(techId)) {
      newIds = assignedTechIds.filter(id => id !== techId);
    } else {
      newIds = [...assignedTechIds, techId];
    }
    setIsSubmitting(true);
    try {
      await onAssign(ticket.id, newIds);
    } catch (err) {
      console.error("Error updating technicians assignment:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveTech = async (e: React.MouseEvent, techId: string) => {
    e.stopPropagation();
    const newIds = assignedTechIds.filter(id => id !== techId);
    setIsSubmitting(true);
    try {
      await onAssign(ticket.id, newIds);
    } catch (err) {
      console.error("Error removing technician:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClearAll = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsSubmitting(true);
    try {
      await onAssign(ticket.id, []);
    } catch (err) {
      console.error("Error clearing technicians:", err);
    } finally {
      setIsSubmitting(false);
      setIsOpen(false);
    }
  };

  return (
    <div className="relative inline-block text-left w-full" ref={dropdownRef}>
      {/* Trigger Button / Badge Display */}
      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`flex items-center gap-1.5 flex-wrap rounded-lg border transition-all ${
          disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:border-blue-400'
        } ${
          compact ? 'p-1 bg-white min-h-[30px]' : 'p-2 bg-slate-50/80 border-slate-200'
        } ${
          assignedTechIds.length > 0
            ? 'border-blue-200 bg-blue-50/30'
            : 'border-rose-200 bg-rose-50/30'
        }`}
      >
        {assignedTechObjs.length > 0 ? (
          <div className="flex items-center gap-1 flex-wrap text-xs">
            {assignedTechObjs.map((tc) => (
              <span
                key={tc.id}
                className="inline-flex items-center gap-1 bg-blue-600 text-white font-bold text-[10px] px-2 py-0.5 rounded-md shadow-2xs group"
              >
                <UserCheck className="w-3 h-3 text-blue-200" />
                <span>{tc.name}</span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={(e) => handleRemoveTech(e, tc.id)}
                    className="hover:bg-blue-700 text-blue-200 hover:text-white rounded p-0.5 transition-colors cursor-pointer ml-0.5"
                    title="Usuń tego serwisanta"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </span>
            ))}
            {assignedTechObjs.length > 1 && (
              <span className="text-[9px] font-black bg-amber-500 text-white px-1.5 py-0.5 rounded uppercase tracking-wider">
                Zespół ({assignedTechObjs.length})
              </span>
            )}
            <button
              type="button"
              className="text-[10px] font-extrabold text-blue-700 hover:text-blue-900 bg-white border border-blue-200 hover:bg-blue-100 px-1.5 py-0.5 rounded flex items-center gap-0.5 cursor-pointer ml-1"
            >
              <UserPlus className="w-3 h-3 text-blue-600" />
              <span>+ Zmień</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between w-full text-xs font-bold text-rose-700 px-1 py-0.5">
            <span className="flex items-center gap-1 text-[11px]">
              <Users className="w-3.5 h-3.5 text-rose-500" />
              NIEPRZYPISANY
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          </div>
        )}
      </div>

      {/* Popover Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 mt-1 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-2 space-y-1.5 animate-fadeIn">
          <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100 pb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-blue-600" />
              Wybierz serwisantów (zespół)
            </span>
            {assignedTechIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="text-[10px] font-extrabold text-rose-600 hover:text-rose-800 hover:bg-rose-50 px-1.5 py-0.5 rounded cursor-pointer transition-colors"
              >
                Wyczyść
              </button>
            )}
          </div>

          <div className="max-h-48 overflow-y-auto space-y-1 custom-scrollbar pr-1">
            {technicians.map((tc) => {
              const isChecked = assignedTechIds.includes(tc.id);
              return (
                <div
                  key={tc.id}
                  onClick={() => !isSubmitting && handleToggleTech(tc.id)}
                  className={`flex items-center justify-between p-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    isChecked
                      ? 'bg-blue-50 text-blue-900 border border-blue-200'
                      : 'hover:bg-slate-100 text-slate-700 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
                        isChecked
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <span className="truncate text-xs font-bold">{tc.name}</span>
                  </div>

                  <span
                    className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded shrink-0 ${
                      tc.status === 'AVAILABLE'
                        ? 'bg-emerald-100 text-emerald-800'
                        : tc.status === 'ON_SITE'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tc.status === 'AVAILABLE' ? 'Wolny' : tc.status === 'ON_SITE' ? 'U klienta' : 'Offline'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="pt-1 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] py-1 rounded-lg uppercase tracking-wider cursor-pointer"
            >
              Gotowe ({assignedTechIds.length} wybranych)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
