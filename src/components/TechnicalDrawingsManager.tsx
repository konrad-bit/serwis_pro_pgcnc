import React, { useState } from 'react';
import { FileText, Upload, Trash2, Eye, Download, Info, Plus, ExternalLink, FileCheck } from 'lucide-react';
import { TechnicalDrawing } from '../types';
import TechnicalDrawingModal from './TechnicalDrawingModal';

interface TechnicalDrawingsManagerProps {
  drawings: TechnicalDrawing[];
  onChangeDrawings?: (newDrawings: TechnicalDrawing[]) => void;
  ticketTitle?: string;
  readOnly?: boolean;
}

export default function TechnicalDrawingsManager({
  drawings = [],
  onChangeDrawings,
  ticketTitle,
  readOnly = false
}: TechnicalDrawingsManagerProps) {
  const [activeModalDrawingId, setActiveModalDrawingId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [drawingNotes, setDrawingNotes] = useState<{ [key: string]: string }>({});

  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !onChangeDrawings) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      
      // Calculate file size formatted
      const sizeKb = Math.round(file.size / 1024);
      const formattedSize = sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;

      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          const newDrawing: TechnicalDrawing = {
            id: `td-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            fileName: file.name,
            fileDataUrl: reader.result,
            fileSize: formattedSize,
            uploadedAt: new Date().toISOString(),
            uploadedBy: 'Użytkownik'
          };
          onChangeDrawings([...drawings, newDrawing]);
        }
      };
      reader.readAsDataURL(file);
    }

    // Reset input
    e.target.value = '';
  };

  const handleRemoveDrawing = (id: string) => {
    if (!onChangeDrawings) return;
    onChangeDrawings(drawings.filter(d => d.id !== id));
  };

  const handleOpenPreview = (drawingId: string) => {
    setActiveModalDrawingId(drawingId);
    setIsModalOpen(true);
  };

  const handleUpdateNotes = (id: string, notes: string) => {
    if (!onChangeDrawings) return;
    onChangeDrawings(drawings.map(d => d.id === id ? { ...d, notes } : d));
  };

  return (
    <div className="space-y-3 bg-rose-50/40 border border-rose-200/80 p-4 rounded-xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-rose-600 rounded-lg text-white shadow-xs">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
              Rysunki Techniczne i Schematy (PDF)
            </h4>
            <p className="text-[10px] text-slate-500">
              Dokumentacja techniczna, schematy hydrauliczne/elektryczne w formacie PDF.
            </p>
          </div>
        </div>

        <span className="text-[10px] font-bold bg-rose-100 text-rose-900 px-2 py-0.5 rounded border border-rose-200 uppercase">
          Dokumentacja PDF ({drawings.length})
        </span>
      </div>

      {/* Drawings Cards List */}
      {drawings.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {drawings.map((drawing) => (
            <div
              key={drawing.id}
              className="bg-white border border-rose-200 rounded-xl p-3.5 space-y-2 shadow-xs hover:shadow-md transition-all relative group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="p-2 bg-rose-100 text-rose-700 rounded-lg shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h5 className="font-bold text-xs text-slate-900 truncate" title={drawing.fileName}>
                      {drawing.fileName}
                    </h5>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono mt-0.5">
                      {drawing.fileSize && <span>{drawing.fileSize}</span>}
                      <span>•</span>
                      <span>{new Date(drawing.uploadedAt).toLocaleDateString('pl-PL')}</span>
                    </div>
                  </div>
                </div>

                {!readOnly && onChangeDrawings && (
                  <button
                    type="button"
                    onClick={() => handleRemoveDrawing(drawing.id)}
                    className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Usuń rysunek"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Notes field */}
              {readOnly ? (
                drawing.notes && (
                  <p className="text-[11px] text-slate-600 italic bg-rose-50/50 p-2 rounded border border-rose-100/60 leading-relaxed">
                    "{drawing.notes}"
                  </p>
                )
              ) : (
                <input
                  type="text"
                  value={drawing.notes || ''}
                  onChange={(e) => handleUpdateNotes(drawing.id, e.target.value)}
                  placeholder="Dodaj opcjonalne uwagi do rysunku..."
                  className="w-full text-[11px] border border-slate-200 rounded p-1.5 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              )}

              {/* Card Actions */}
              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleOpenPreview(drawing.id)}
                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shadow-xs uppercase tracking-wider"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Podgląd PDF</span>
                </button>

                <a
                  href={drawing.fileDataUrl}
                  download={drawing.fileName}
                  className="text-slate-600 hover:text-slate-900 text-[11px] font-bold flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Pobierz</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-slate-500 italic py-1">
          Brak załączonych rysunków technicznych PDF dla tego zgłoszenia.
        </p>
      )}

      {/* Upload button if not read-only */}
      {!readOnly && onChangeDrawings && (
        <label className="flex items-center justify-center gap-2 border-2 border-dashed border-rose-300 hover:border-rose-500 hover:bg-rose-50/50 p-3 rounded-xl cursor-pointer transition-all bg-white text-rose-800 font-bold text-xs uppercase tracking-wider">
          <Upload className="w-4 h-4 text-rose-600" />
          <span>Załącz rysunek techniczny PDF</span>
          <input
            type="file"
            accept="application/pdf"
            multiple
            onChange={handlePdfUpload}
            className="hidden"
          />
        </label>
      )}

      {/* Modal Preview for PDF */}
      <TechnicalDrawingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        drawings={drawings}
        initialDrawingId={activeModalDrawingId || undefined}
        ticketTitle={ticketTitle}
      />
    </div>
  );
}
