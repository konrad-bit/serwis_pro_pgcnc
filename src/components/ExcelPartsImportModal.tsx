import React, { useState, useRef, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { FileSpreadsheet, Upload, Download, CheckCircle2, AlertTriangle, X, Trash2, ArrowRight } from 'lucide-react';
import { SparePart } from '../types';

interface ExcelPartsImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (parts: any[]) => Promise<any>;
  onSuccess?: () => void;
}

interface ParsedRow {
  name: string;
  sku: string;
  purchasePriceNetto: number;
  priceNetto: number;
  unit: string;
  isValid: boolean;
  error?: string;
}

export default function ExcelPartsImportModal({
  isOpen,
  onClose,
  onImport,
  onSuccess
}: ExcelPartsImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ count: number; message: string } | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setFile(null);
      setParsedRows([]);
      setImportResult(null);
      setParseError(null);
      setIsImporting(false);
      setIsParsing(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Helper function to clean numbers from string (e.g. "11,22" -> 11.22)
  const parsePrice = (val: any): number => {
    if (val === undefined || val === null || val === '') return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : Math.max(0, val);
    
    // Remove space separators, currency symbols like PLN / zł
    const str = String(val)
      .replace(/\s/g, '')
      .replace(/PLN|zł|złoty/gi, '')
      .replace(',', '.');
    
    const parsed = parseFloat(str);
    return isNaN(parsed) ? 0 : Math.max(0, parsed);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      processFile(selectedFile);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      processFile(droppedFile);
    }
  };

  const getFieldValue = (row: Record<string, any>, candidates: string[]): any => {
    if (!row) return undefined;
    const keys = Object.keys(row);
    // 1. Exact or case-insensitive match
    for (const key of keys) {
      const cleanKey = key.trim().toLowerCase();
      for (const cand of candidates) {
        if (cleanKey === cand.toLowerCase()) {
          if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
            return row[key];
          }
        }
      }
    }
    // 2. Substring match
    for (const key of keys) {
      const cleanKey = key.trim().toLowerCase();
      for (const cand of candidates) {
        if (cleanKey.includes(cand.toLowerCase())) {
          if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
            return row[key];
          }
        }
      }
    }
    return undefined;
  };

  const processFile = (uploadedFile: File) => {
    setFile(uploadedFile);
    setParseError(null);
    setImportResult(null);
    setIsParsing(true);

    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result as ArrayBuffer;
        const workbook = XLSX.read(buffer, { type: 'array' });

        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          throw new Error('Plik Excel nie zawiera żadnych arkuszy.');
        }

        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        // 1. Read sheet as 2D array to find actual header row
        const rawGrid = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][];

        if (!rawGrid || rawGrid.length === 0) {
          throw new Error('Wybrany arkusz jest pusty.');
        }

        // Find header row (first row that contains words like 'nazwa', 'sku', 'cena', 'kod', 'towar', 'opis')
        let headerRowIndex = 0;
        for (let i = 0; i < Math.min(rawGrid.length, 15); i++) {
          const rowText = (rawGrid[i] || []).map(cell => String(cell).toLowerCase()).join(' ');
          if (
            rowText.includes('nazwa') ||
            rowText.includes('sku') ||
            rowText.includes('cena') ||
            rowText.includes('kod') ||
            rowText.includes('towar') ||
            rowText.includes('opis') ||
            rowText.includes('artykuł') ||
            rowText.includes('zakup')
          ) {
            headerRowIndex = i;
            break;
          }
        }

        // 2. Convert to JSON objects starting from headerRowIndex
        const rawData = XLSX.utils.sheet_to_json(worksheet, { range: headerRowIndex, defval: '' }) as Record<string, any>[];

        if (!rawData || rawData.length === 0) {
          throw new Error('Nie udało się odczytać danych z pliku Excel.');
        }

        const nameCandidates = ['nazwa', 'name', 'opis', 'towar', 'artykuł', 'produkt', 'tytuł', 'nazwa części', 'nazwa towaru'];
        const skuCandidates = ['sku', 'kod', 'indeks', 'symbol', 'numer', 'ean', 'ref', 'kod towaru'];
        const purchaseCandidates = ['cena zakupu', 'zakup', 'koszt', 'purchase', 'hurt', 'cena hurtowa', 'cena zakupu netto'];
        const priceCandidates = ['cena sprzedaży netto', 'cena sprzedaży', 'cena netto', 'cena', 'price', 'sprzedaż', 'detal'];
        const unitCandidates = ['jednostka', 'jm', 'unit', 'j.m.'];

        const rows: ParsedRow[] = rawData.map((row) => {
          const nameVal = getFieldValue(row, nameCandidates);
          const name = String(nameVal || '').trim();

          const skuVal = getFieldValue(row, skuCandidates);
          const skuRaw = String(skuVal || '').trim();
          const sku = skuRaw || 'Towar';

          const purchaseVal = getFieldValue(row, purchaseCandidates);
          const purchasePriceNetto = parsePrice(purchaseVal);

          const priceVal = getFieldValue(row, priceCandidates);
          const priceNetto = parsePrice(priceVal);

          const unitVal = getFieldValue(row, unitCandidates);
          const unit = String(unitVal || 'szt.').trim() || 'szt.';

          const isValid = Boolean(name);
          const error = !name ? 'Brak nazwy części' : undefined;

          return {
            name,
            sku,
            purchasePriceNetto,
            priceNetto,
            unit,
            isValid,
            error
          };
        }).filter(r => r.name || (r.sku && r.sku !== 'Towar'));

        if (rows.length === 0) {
          throw new Error("Nie odnaleziono poprawnych wierszy z nazwami części. Sprawdź, czy plik posiada kolumny: 'Nazwa', 'SKU', 'Cena zakupu', 'Cena sprzedaży netto'.");
        }

        setParsedRows(rows);
      } catch (err: any) {
        console.error('Error parsing Excel:', err);
        setParseError(err.message || 'Błąd odczytu pliku Excel. Upewnij się, że plik ma rozszerzenie .xlsx, .xls lub .csv.');
        setParsedRows([]);
      } finally {
        setIsParsing(false);
      }
    };

    reader.onerror = () => {
      setParseError('Nie udało się odczytać pliku.');
      setIsParsing(false);
    };

    reader.readAsArrayBuffer(uploadedFile);
  };

  const handleDownloadTemplate = () => {
    // Generate sample workbook matching user screenshot layout:
    // Nazwa | SKU | Cena zakupu | Cena sprzedaży netto
    const templateData = [
      {
        'Nazwa': '19G-001-001 FESTO U-1/4 TŁUMIK HAŁASU',
        'SKU': 'Towar',
        'Cena zakupu': '11,22',
        'Cena sprzedaży netto': '30,00'
      },
      {
        'Nazwa': 'Zawór pneumatyczny 5/2 24V DC',
        'SKU': 'FESTO-52-24V',
        'Cena zakupu': '85,00',
        'Cena sprzedaży netto': '149,00'
      },
      {
        'Nazwa': 'Filtr powietrza sprężonego 1/2 cala',
        'SKU': 'AF-4000-04',
        'Cena zakupu': '42,50',
        'Cena sprzedaży netto': '79,00'
      },
      {
        'Nazwa': 'Smar przekładniowy CNC 1kg',
        'SKU': 'LUB-CNC-1KG',
        'Cena zakupu': '95,00',
        'Cena sprzedaży netto': '180,00'
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    
    // Set column widths for nicely formatted Excel file
    worksheet['!cols'] = [
      { wch: 45 }, // Nazwa
      { wch: 15 }, // SKU
      { wch: 15 }, // Cena zakupu
      { wch: 22 }  // Cena sprzedaży netto
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Części zamienne');
    XLSX.writeFile(workbook, 'szablon_importu_czesci_pgcnc.xlsx');
  };

  const handleRemoveRow = (index: number) => {
    setParsedRows(prev => prev.filter((_, i) => i !== index));
  };

  const handleExecuteImport = async () => {
    const validRows = parsedRows.filter(r => r.isValid);
    if (validRows.length === 0) {
      alert('Brak poprawnych pozycji do zaimportowania.');
      return;
    }

    setIsImporting(true);
    setParseError(null);

    try {
      const partsPayload = validRows.map(r => ({
        name: r.name,
        sku: r.sku,
        purchasePriceNetto: r.purchasePriceNetto,
        priceNetto: r.priceNetto,
        unit: r.unit,
        stock: 0
      }));

      const res = await onImport(partsPayload);
      const count = res?.count || validRows.length;

      setImportResult({
        count,
        message: `Pomyślnie zaimportowano ${count} części zamiennych do bazy danych.`
      });

      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      console.error('Import error:', err);
      setParseError('Błąd podczas zapisywania części w bazie danych: ' + (err.message || 'Wystąpił nieoczekiwany błąd.'));
    } finally {
      setIsImporting(false);
    }
  };

  const validCount = parsedRows.filter(r => r.isValid).length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden animate-fade-in my-8">
        
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600/30 text-blue-400 rounded-xl border border-blue-500/30">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white">Import Części Zamiennych z Excel / CSV</h3>
              <p className="text-xs text-slate-400">Wgraj plik arkusza ze spisem towarów i cenami zakupu/sprzedaży</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[78vh] overflow-y-auto">

          {/* Target Layout Banner matching user request screenshot */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Oczekiwany układ kolumn w pliku Excel:
              </span>

              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs rounded-lg shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                <span>Pobierz gotowy szablon Excel (.xlsx)</span>
              </button>
            </div>

            {/* Table layout visualization matching user screenshot */}
            <div className="overflow-x-auto rounded-lg border border-slate-300 bg-white">
              <table className="w-full text-xs text-left border-collapse font-sans">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-slate-900 font-extrabold uppercase">
                    <th className="py-2 px-3 border-r border-slate-300">Nazwa</th>
                    <th className="py-2 px-3 border-r border-slate-300">SKU</th>
                    <th className="py-2 px-3 border-r border-slate-300 text-right">Cena zakupu</th>
                    <th className="py-2 px-3 text-right">Cena sprzedaży netto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-700 font-medium font-mono text-[11px]">
                  <tr className="bg-blue-50/40">
                    <td className="py-2 px-3 border-r border-slate-200 font-bold font-sans text-slate-900">19G-001-001 FESTO U-1/4 TŁUMIK HAŁASU</td>
                    <td className="py-2 px-3 border-r border-slate-200">Towar</td>
                    <td className="py-2 px-3 border-r border-slate-200 text-right text-rose-700 font-bold">11,22</td>
                    <td className="py-2 px-3 text-right text-emerald-700 font-bold">30,00</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-500">
              * Obsługiwane są przecinki (np. 11,22) oraz kropki (11.22). System automatycznie dopasuje kolumny także jeśli nazwy są z małych liter lub zawierają dopiski (np. "Cena sprzedaży", "Koszt").
            </p>
          </div>

          {/* Upload Drop Zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer ${
              file ? 'border-blue-400 bg-blue-50/20' : 'border-slate-300 hover:border-blue-500 hover:bg-slate-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex flex-col items-center justify-center space-y-2">
              <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center">
                <Upload className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-800">
                  {file ? file.name : 'Przeciągnij i upuść plik Excel lub kliknij, aby wybrać'}
                </p>
                <p className="text-xs text-slate-400">
                  Wspierane formaty: .xlsx, .xls, .csv (do 50MB)
                </p>
              </div>
            </div>
          </div>

          {/* Status Notifications */}
          {parseError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <div>{parseError}</div>
            </div>
          )}

          {importResult && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>{importResult.message}</div>
            </div>
          )}

          {/* Parsed Preview Table */}
          {parsedRows.length > 0 && !importResult && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-slate-900 text-sm">Podgląd Rozpoznanych Pozycji</h4>
                  <span className="text-xs bg-emerald-100 text-emerald-800 font-extrabold px-2.5 py-0.5 rounded-full">
                    {validCount} / {parsedRows.length} gotowe do importu
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setParsedRows([])}
                  className="text-xs text-slate-500 hover:text-rose-600 font-semibold transition-colors"
                >
                  Wyczyść listę
                </button>
              </div>

              <div className="overflow-x-auto max-h-72 rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Nazwa części</th>
                      <th className="py-2.5 px-3">SKU</th>
                      <th className="py-2.5 px-3 text-right text-rose-700">Koszt zakupu</th>
                      <th className="py-2.5 px-3 text-right text-emerald-700">Cena sprzedaży netto</th>
                      <th className="py-2.5 px-3 text-right">Marża %</th>
                      <th className="py-2.5 px-3 text-center">Usuń</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {parsedRows.map((row, idx) => {
                      const marginPercent = row.purchasePriceNetto > 0
                        ? (((row.priceNetto - row.purchasePriceNetto) / row.purchasePriceNetto) * 100).toFixed(1)
                        : '0.0';

                      return (
                        <tr
                          key={idx}
                          className={`hover:bg-slate-50 transition-colors ${
                            !row.isValid ? 'bg-rose-50/60' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 text-slate-400 font-mono text-[10px]">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-bold text-slate-900">{row.name || <span className="text-rose-500 italic">Brak nazwy</span>}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 text-[11px]">{row.sku}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-rose-600">{row.purchasePriceNetto.toFixed(2)} PLN</td>
                          <td className="py-2.5 px-3 text-right font-bold text-emerald-600">{row.priceNetto.toFixed(2)} PLN</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-500">{marginPercent}%</td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(idx)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                              title="Usuń z importu"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-100 transition-all cursor-pointer"
          >
            Zamknij
          </button>

          {parsedRows.length > 0 && !importResult && (
            <button
              type="button"
              disabled={isImporting || validCount === 0}
              onClick={handleExecuteImport}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-extrabold text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-2"
            >
              {isImporting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Importowanie do bazy...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  <span>Zatwierdź i Zaimportuj ({validCount} części)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
