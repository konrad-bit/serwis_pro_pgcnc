import React, { useState } from 'react';
import { Wrench, Plus, Trash2, Package, Info, FileText, ShoppingBag } from 'lucide-react';
import { RequiredPartItem, SparePart } from '../types';

interface RequiredPartsEditorProps {
  description: string;
  onChangeDescription: (val: string) => void;
  partsList: RequiredPartItem[];
  onChangePartsList: (newList: RequiredPartItem[]) => void;
  sparePartsCatalog?: SparePart[];
  readOnly?: boolean;
}

export default function RequiredPartsEditor({
  description,
  onChangeDescription,
  partsList = [],
  onChangePartsList,
  sparePartsCatalog = [],
  readOnly = false
}: RequiredPartsEditorProps) {
  const [selectedCatalogPartId, setSelectedCatalogPartId] = useState('');
  const [newPartName, setNewPartName] = useState('');
  const [newPartSku, setNewPartSku] = useState('');
  const [newPartQty, setNewPartQty] = useState(1);
  const [newPartUnit, setNewPartUnit] = useState('szt.');
  const [newPartNotes, setNewPartNotes] = useState('');

  // Handle adding from catalog select
  const handleSelectCatalogPart = (partId: string) => {
    setSelectedCatalogPartId(partId);
    if (!partId) return;
    const found = sparePartsCatalog.find(p => p.id === partId);
    if (found) {
      setNewPartName(found.name);
      setNewPartSku(found.sku);
      setNewPartUnit(found.unit || 'szt.');
    }
  };

  const handleAddPartItem = () => {
    if (!newPartName.trim()) return;
    const newItem: RequiredPartItem = {
      id: `rp-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      name: newPartName.trim(),
      sku: newPartSku.trim() || undefined,
      quantity: Math.max(1, newPartQty),
      unit: newPartUnit.trim() || 'szt.',
      notes: newPartNotes.trim() || undefined
    };

    onChangePartsList([...partsList, newItem]);

    // Reset inputs
    setSelectedCatalogPartId('');
    setNewPartName('');
    setNewPartSku('');
    setNewPartQty(1);
    setNewPartUnit('szt.');
    setNewPartNotes('');
  };

  const handleRemovePartItem = (id: string) => {
    onChangePartsList(partsList.filter(p => p.id !== id));
  };

  if (readOnly) {
    return (
      <div className="space-y-3 bg-amber-50/60 border border-amber-200/80 p-4 rounded-xl">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-amber-500 rounded-lg text-white">
            <Wrench className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-xs text-amber-950 uppercase tracking-wider">
              Konieczne części do wykonania u klienta
            </h4>
            <p className="text-[10px] text-amber-800">Części zamienne i materiały wymagane do usunięcia awarii u klienta.</p>
          </div>
        </div>

        {description && (
          <div className="bg-white/80 border border-amber-200/60 p-3 rounded-lg text-xs text-slate-800 space-y-1">
            <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">Opis robót i części:</span>
            <p className="leading-relaxed whitespace-pre-line font-medium">{description}</p>
          </div>
        )}

        {partsList.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-amber-100/60 border-b border-amber-200 text-amber-900 text-[10px] font-bold uppercase">
                  <th className="py-2 px-3">Nazwa części</th>
                  <th className="py-2 px-3">Kod / SKU</th>
                  <th className="py-2 px-3 text-center">Ilość</th>
                  <th className="py-2 px-3">Uwagi serwisowe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 bg-white/90">
                {partsList.map((item) => (
                  <tr key={item.id} className="hover:bg-amber-50/50">
                    <td className="py-2.5 px-3 font-bold text-slate-900">{item.name}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">{item.sku || '—'}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-amber-900">
                      {item.quantity} {item.unit || 'szt.'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 text-[11px] italic">{item.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !description ? (
          <p className="text-xs text-slate-500 italic">Brak wyszczególnionych wykazów części zamiennych do wymiany.</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4 bg-amber-50/40 border border-amber-200/80 p-4 rounded-xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-amber-500 rounded-lg text-white">
            <Wrench className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
              Konieczne części do wykonania u klienta
            </h4>
            <p className="text-[10px] text-slate-500">Określ wykaz części i opis elementów potrzebnych do wymiany u klienta.</p>
          </div>
        </div>
        <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-200 uppercase">
          Wykaz serwisowy
        </span>
      </div>

      {/* Description Text Area */}
      <div className="space-y-1">
        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
          Opis części do wykonania / wymiany
        </label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => onChangeDescription(e.target.value)}
          placeholder="Wpisz ogólny opis podzespołów, parametrów śrub, uszczelek, modułów do zabrania przez serwisanta..."
          className="w-full text-xs border border-amber-200 bg-white rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-slate-900 leading-relaxed font-medium"
        />
      </div>

      {/* Structured Parts List */}
      <div className="space-y-2">
        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
          Wykaz pozycji części ({partsList.length})
        </label>

        {partsList.length > 0 && (
          <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 text-[10px] font-bold uppercase">
                  <th className="py-2 px-3">Nazwa części</th>
                  <th className="py-2 px-3">SKU</th>
                  <th className="py-2 px-3 text-center">Ilość</th>
                  <th className="py-2 px-3">Uwagi</th>
                  <th className="py-2 px-3 text-right">Usuń</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {partsList.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="py-2 px-3 font-bold text-slate-900">{item.name}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500">{item.sku || '—'}</td>
                    <td className="py-2 px-3 text-center font-bold text-amber-700">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-2 px-3 text-slate-600 text-[11px]">{item.notes || '—'}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemovePartItem(item.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                        title="Usuń pozycję"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Add New Item Form */}
        <div className="bg-white border border-amber-200 rounded-lg p-3 space-y-2">
          <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">Dodaj pozycję części do wykazu:</span>
          
          {sparePartsCatalog.length > 0 && (
            <div className="space-y-1">
              <label className="block text-[9px] font-bold text-slate-500 uppercase">Wybierz z katalogu części (Opcjonalnie):</label>
              <select
                value={selectedCatalogPartId}
                onChange={(e) => handleSelectCatalogPart(e.target.value)}
                className="w-full text-xs border border-slate-200 rounded p-1.5 bg-slate-50 font-medium cursor-pointer"
              >
                <option value="">-- Wybierz pozycję z bazy części --</option>
                {sparePartsCatalog.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku}) — {p.priceNetto.toFixed(2)} PLN
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <div className="sm:col-span-5">
              <input
                type="text"
                value={newPartName}
                onChange={(e) => setNewPartName(e.target.value)}
                placeholder="Nazwa części *"
                className="w-full text-xs border border-slate-200 rounded p-2 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <div className="sm:col-span-3">
              <input
                type="text"
                value={newPartSku}
                onChange={(e) => setNewPartSku(e.target.value)}
                placeholder="Kod / SKU"
                className="w-full text-xs border border-slate-200 rounded p-2 font-mono focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-1">
              <input
                type="number"
                min="1"
                value={newPartQty}
                onChange={(e) => setNewPartQty(parseInt(e.target.value) || 1)}
                className="w-14 text-xs border border-slate-200 rounded p-2 text-center font-bold"
              />
              <input
                type="text"
                value={newPartUnit}
                onChange={(e) => setNewPartUnit(e.target.value)}
                placeholder="j.m."
                className="w-12 text-xs border border-slate-200 rounded p-2 text-center"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={handleAddPartItem}
                disabled={!newPartName.trim()}
                className="w-full bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 text-white text-xs font-bold py-2 px-2 rounded transition-colors cursor-pointer flex items-center justify-center gap-1 uppercase tracking-wider"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Dodaj</span>
              </button>
            </div>
          </div>

          <div>
            <input
              type="text"
              value={newPartNotes}
              onChange={(e) => setNewPartNotes(e.target.value)}
              placeholder="Dodatkowe uwagi dla serwisanta (np. dopasowanie z siłownikiem A)..."
              className="w-full text-xs border border-slate-200 rounded p-1.5 italic focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
          </div>
        </div>

      </div>
    </div>
  );
}
