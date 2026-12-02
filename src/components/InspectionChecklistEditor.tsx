import React, { useState } from 'react';
import { CheckCircle2, XCircle, AlertCircle, Wrench, Shield, Activity, Save, RefreshCw, Layers, Plus, Trash2, Edit3, Settings } from 'lucide-react';
import { InspectionChecklistItem, Ticket } from '../types';

interface InspectionChecklistEditorProps {
  ticket: Ticket;
  onSaveChecklist: (ticketId: string, checklist: InspectionChecklistItem[]) => Promise<void>;
  readOnly?: boolean;
  isAdmin?: boolean;
}

export const DEFAULT_CNC_CHECKLIST: InspectionChecklistItem[] = [
  { id: 'CHK-1', category: 'GEOMETRY', title: 'Pomiar prostopadłości osi X i Y czujnikiem mikrometrycznym (luz < 0.02mm)', passed: true, valueRecorded: '0.012 mm' },
  { id: 'CHK-2', category: 'GEOMETRY', title: 'Sprawdzenie luźności i stanu śrub kulowych / listew zębatych osi Z', passed: true, valueRecorded: 'Brak luzu' },
  { id: 'CHK-3', category: 'LUBRICATION', title: 'Inspekcja układu centralnego smarowania, drożność przewodów olejowych', passed: true },
  { id: 'CHK-4', category: 'SPINDLE', title: 'Weryfikacja bicia stożka wrzeciona HSD/Syntec oraz chłodzenia wodnego/olejowego', passed: true, valueRecorded: 'Temp: 24°C' },
  { id: 'CHK-5', category: 'ELECTRICAL', title: 'Pomiar prądów roboczych serwonapędów i kontrola połączeń szafy sterowniczej', passed: true },
  { id: 'CHK-6', category: 'FILTERS', title: 'Wymiana lub czyszczenie filtrów powietrza szafy i układu odciągowego', passed: true },
  { id: 'CHK-7', category: 'SAFETY', title: 'Test wyłączników bezpieczeństwa E-STOP i krańcówek osiowych', passed: true },
  { id: 'CHK-8', category: 'TEST_CUT', title: 'Wykonanie cięcia próbnego programu testowego (Sample Test Program G-code)', passed: true }
];

export default function InspectionChecklistEditor({
  ticket,
  onSaveChecklist,
  readOnly = false,
  isAdmin = true
}: InspectionChecklistEditorProps) {
  const [items, setItems] = useState<InspectionChecklistItem[]>(() => {
    return ticket.inspectionChecklist && ticket.inspectionChecklist.length > 0
      ? ticket.inspectionChecklist
      : DEFAULT_CNC_CHECKLIST;
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showAddItemForm, setShowAddItemForm] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<InspectionChecklistItem['category']>('GEOMETRY');

  const passedCount = items.filter(i => i.passed).length;
  const totalCount = items.length;
  const progressPercent = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;

  const toggleItemPassed = (id: string) => {
    if (readOnly) return;
    setItems(prev => prev.map(item => item.id === id ? { ...item, passed: !item.passed } : item));
  };

  const updateItemValue = (id: string, valueRecorded: string) => {
    if (readOnly) return;
    setItems(prev => prev.map(item => item.id === id ? { ...item, valueRecorded } : item));
  };

  const updateItemNotes = (id: string, notes: string) => {
    if (readOnly) return;
    setItems(prev => prev.map(item => item.id === id ? { ...item, notes } : item));
  };

  const updateItemTitle = (id: string, newTitle: string) => {
    if (readOnly) return;
    setItems(prev => prev.map(item => item.id === id ? { ...item, title: newTitle } : item));
  };

  const handleDeleteItem = (id: string) => {
    if (readOnly) return;
    setItems(prev => prev.filter(item => item.id !== id));
  };

  const handleAddNewItem = () => {
    if (!newItemTitle.trim()) return;
    const newItem: InspectionChecklistItem = {
      id: `CHK-CUSTOM-${Date.now()}`,
      category: newItemCategory,
      title: newItemTitle.trim(),
      passed: true
    };
    setItems(prev => [...prev, newItem]);
    setNewItemTitle('');
    setShowAddItemForm(false);
  };

  const handleResetToDefaultTemplate = () => {
    if (window.confirm("Czy na pewno chcesz przywrócić domyślny protokół przeglądu CNC?")) {
      setItems(DEFAULT_CNC_CHECKLIST);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      await onSaveChecklist(ticket.id, items);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-md border border-slate-800 space-y-4">
      
      {/* Header & Progress Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-600/20 text-blue-400 rounded-xl border border-blue-500/30">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2 font-display">
              Interaktywna Karta Przeglądu Maszyny CNC
            </h4>
            <p className="text-xs text-slate-400">
              Weryfikacja geometrii osi, smarowania, bicia wrzeciona, temp. i testów skrawania
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="text-right">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Postęp Kontroli</span>
            <p className="text-sm font-black text-emerald-400 font-mono">{passedCount}/{totalCount} ({progressPercent}%)</p>
          </div>

          {!readOnly && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddItemForm(!showAddItemForm)}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                title="Dodaj własny punkt przeglądu"
              >
                <Plus className="w-3.5 h-3.5 text-blue-400" />
                <span className="hidden sm:inline">Dodaj punkt</span>
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Zapisz Protokoły</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {saveSuccess && (
        <div className="p-2.5 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Karta przeglądu została pomyślnie zapisana w bazie danych!</span>
        </div>
      )}

      {/* Add New Custom Item Form */}
      {showAddItemForm && !readOnly && (
        <div className="p-3 bg-slate-800/90 border border-blue-500/40 rounded-xl space-y-2 animate-fadeIn">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Dodawanie/Modyfikowanie Zadania Przeglądowego przez Administratora
            </span>
            <button
              type="button"
              onClick={() => setShowAddItemForm(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Zamknij
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={newItemCategory}
              onChange={(e) => setNewItemCategory(e.target.value as any)}
              className="text-xs bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500"
            >
              <option value="GEOMETRY">GEOMETRIA</option>
              <option value="SPINDLE">WRZECIONO</option>
              <option value="LUBRICATION">SMAROWANIE</option>
              <option value="ELECTRICAL">ELEKTRYKA</option>
              <option value="FILTERS">FILTRY</option>
              <option value="SAFETY">BEZPIECZEŃSTWO</option>
              <option value="TEST_CUT">TEST SKRAWANIA</option>
            </select>
            <input
              type="text"
              value={newItemTitle}
              onChange={(e) => setNewItemTitle(e.target.value)}
              placeholder="Treść punktu kontrolnego (np. Sprawdzenie osiowości wrzeciona Z)"
              className="flex-1 text-xs bg-slate-900 border border-slate-700 text-slate-100 rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={handleAddNewItem}
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-lg cursor-pointer transition-colors"
            >
              Dodaj do Listy
            </button>
          </div>
        </div>
      )}

      {/* Checklist items */}
      <div className="space-y-2.5">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className={`p-3 rounded-xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
              item.passed
                ? 'bg-slate-800/80 border-slate-700/80 hover:border-slate-600'
                : 'bg-rose-950/30 border-rose-800/60'
            }`}
          >
            <div className="flex items-start gap-3 flex-1">
              <button
                type="button"
                onClick={() => toggleItemPassed(item.id)}
                disabled={readOnly}
                className={`mt-0.5 p-1 rounded-lg transition-transform active:scale-90 cursor-pointer ${
                  item.passed ? 'bg-emerald-600/30 text-emerald-400' : 'bg-rose-600/30 text-rose-400'
                }`}
              >
                {item.passed ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
              </button>

              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400 font-mono">#{idx + 1}</span>
                  {!readOnly && isAdmin ? (
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => updateItemTitle(item.id, e.target.value)}
                      className="text-xs font-bold text-slate-100 bg-transparent border-b border-transparent hover:border-slate-600 focus:border-blue-500 focus:bg-slate-900 focus:px-1.5 py-0.5 rounded transition-all w-full"
                    />
                  ) : (
                    <p className="text-xs font-bold text-slate-100">{item.title}</p>
                  )}
                </div>

                {!readOnly && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={item.valueRecorded || ''}
                      onChange={(e) => updateItemValue(item.id, e.target.value)}
                      placeholder="Odczytana wartość (np. 0.012 mm, 24°C)"
                      className="text-[11px] font-mono bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1 focus:outline-none focus:border-blue-500 w-52"
                    />
                    <input
                      type="text"
                      value={item.notes || ''}
                      onChange={(e) => updateItemNotes(item.id, e.target.value)}
                      placeholder="Uwagi serwisanta..."
                      className="text-[11px] bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1 focus:outline-none focus:border-blue-500 flex-1 min-w-[200px]"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 flex items-center gap-2 sm:self-center">
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded uppercase ${
                item.passed ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
              }`}>
                {item.passed ? 'ZALICZONE' : 'NIEZALICZONE'}
              </span>

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => handleDeleteItem(item.id)}
                  className="p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded transition-colors cursor-pointer"
                  title="Usuń pozycję protokołu"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {!readOnly && (
        <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-[11px] text-slate-400">
          <span>
            Możliwość modyfikacji i dostosowywania kryteriów odbioru technicznego przez Administratora / Koordynatora
          </span>
          <button
            type="button"
            onClick={handleResetToDefaultTemplate}
            className="text-slate-400 hover:text-blue-400 flex items-center gap-1 cursor-pointer transition-colors"
          >
            <RefreshCw className="w-3 h-3" /> Przywróć Szablon Domyślny
          </button>
        </div>
      )}

    </div>
  );
}
