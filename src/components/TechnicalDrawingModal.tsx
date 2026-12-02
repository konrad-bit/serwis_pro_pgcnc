import React, { useState } from 'react';
import { FileText, Download, ExternalLink, X, FileCheck, ZoomIn, ZoomOut, AlertCircle, Info } from 'lucide-react';
import { TechnicalDrawing } from '../types';

interface TechnicalDrawingModalProps {
  isOpen: boolean;
  onClose: () => void;
  drawings: TechnicalDrawing[];
  initialDrawingId?: string;
  ticketTitle?: string;
}

export default function TechnicalDrawingModal({
  isOpen,
  onClose,
  drawings = [],
  initialDrawingId,
  ticketTitle
}: TechnicalDrawingModalProps) {
  const [selectedDrawingId, setSelectedDrawingId] = useState<string>(
    initialDrawingId || (drawings.length > 0 ? drawings[0].id : '')
  );
  const [zoomLevel, setZoomLevel] = useState<number>(100);

  // Sync selected drawing if initialDrawingId or drawings change
  React.useEffect(() => {
    if (initialDrawingId) {
      setSelectedDrawingId(initialDrawingId);
    } else if (drawings.length > 0 && !selectedDrawingId) {
      setSelectedDrawingId(drawings[0].id);
    }
  }, [initialDrawingId, drawings]);

  if (!isOpen || drawings.length === 0) return null;

  const currentDrawing = drawings.find(d => d.id === selectedDrawingId) || drawings[0];

  const handleDownload = () => {
    if (!currentDrawing) return;
    const link = document.createElement('a');
    link.href = currentDrawing.fileDataUrl;
    link.download = currentDrawing.fileName || 'Rysunek_Techniczny.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleOpenInNewTab = () => {
    if (!currentDrawing) return;
    const win = window.open();
    if (win) {
      win.document.write(
        `<iframe src="${currentDrawing.fileDataUrl}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`
      );
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 z-50 animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-5xl w-full h-[92vh] shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        
        {/* Header Bar */}
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-600 rounded-xl text-white shadow-md">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base tracking-tight font-display">Podgląd Rysunku Technicznego PDF</h3>
                <span className="text-[10px] bg-rose-500/20 text-rose-300 font-bold px-2 py-0.5 rounded border border-rose-500/30 uppercase">PDF Viewer</span>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                {ticketTitle ? `Zgłoszenie: ${ticketTitle}` : 'Schemat techniczny dla serwisu'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownload}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border border-slate-700 cursor-pointer"
              title="Pobierz plik PDF"
            >
              <Download className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden sm:inline">Pobierz PDF</span>
            </button>

            <button
              onClick={handleOpenInNewTab}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border border-slate-700 cursor-pointer"
              title="Otwórz w nowej karcie"
            >
              <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden sm:inline">Nowa karta</span>
            </button>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1.5 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer ml-2"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Drawings Navigation Tabs if multiple drawings */}
        {drawings.length > 1 && (
          <div className="bg-slate-100 border-b border-slate-200 p-2 flex items-center gap-2 overflow-x-auto custom-scrollbar shrink-0">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2 shrink-0">Załączone rysunki ({drawings.length}):</span>
            {drawings.map((dwg, index) => (
              <button
                key={dwg.id}
                onClick={() => {
                  setSelectedDrawingId(dwg.id);
                  setZoomLevel(100);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border cursor-pointer ${
                  currentDrawing.id === dwg.id
                    ? 'bg-rose-600 text-white border-rose-700 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <FileCheck className="w-3.5 h-3.5" />
                <span>{index + 1}. {dwg.fileName}</span>
              </button>
            ))}
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 bg-slate-200 relative overflow-hidden flex flex-col">
          
          {/* Zoom controls bar */}
          <div className="bg-slate-800 text-white px-4 py-2 flex items-center justify-between text-xs shrink-0 border-b border-slate-700">
            <div className="flex items-center gap-3 text-slate-300 truncate">
              <span className="font-bold text-white truncate max-w-xs">{currentDrawing.fileName}</span>
              {currentDrawing.fileSize && (
                <span className="text-[10px] bg-slate-700 text-slate-300 px-2 py-0.5 rounded font-mono">
                  {currentDrawing.fileSize}
                </span>
              )}
              <span className="text-[10px] text-slate-400 font-mono hidden md:inline">
                Dodano: {new Date(currentDrawing.uploadedAt).toLocaleString('pl-PL')}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setZoomLevel(prev => Math.max(50, prev - 25))}
                className="p-1 hover:bg-slate-700 text-slate-300 hover:text-white rounded cursor-pointer"
                title="Pomniejsz"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="font-mono text-[11px] font-bold w-12 text-center">{zoomLevel}%</span>
              <button
                onClick={() => setZoomLevel(prev => Math.min(200, prev + 25))}
                className="p-1 hover:bg-slate-700 text-slate-300 hover:text-white rounded cursor-pointer"
                title="Powiększ"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* PDF Viewer Canvas Container */}
          <div className="flex-1 p-2 sm:p-4 overflow-auto flex justify-center items-center bg-slate-900/90">
            <div 
              style={{ width: `${zoomLevel}%`, height: `${zoomLevel}%` }}
              className="max-w-none transition-all duration-200 w-full h-full flex flex-col items-center justify-center min-h-[500px]"
            >
              {currentDrawing.fileDataUrl ? (
                <object
                  data={currentDrawing.fileDataUrl}
                  type="application/pdf"
                  className="w-full h-full rounded-lg shadow-2xl bg-white border border-slate-300 min-h-[550px]"
                >
                  <iframe
                    src={currentDrawing.fileDataUrl}
                    className="w-full h-full rounded-lg shadow-2xl border-0 min-h-[550px]"
                    title={currentDrawing.fileName}
                  >
                    <div className="p-8 text-center text-white bg-slate-800 rounded-xl max-w-md mx-auto space-y-4">
                      <AlertCircle className="w-12 h-12 text-amber-400 mx-auto" />
                      <p className="font-bold text-sm">Twoja przeglądarka nie obsługuje bezpośredniego podglądu PDF w obiekcie.</p>
                      <button
                        onClick={handleDownload}
                        className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-4 py-2 rounded-lg"
                      >
                        Pobierz plik rysunku technicznego PDF
                      </button>
                    </div>
                  </iframe>
                </object>
              ) : (
                <div className="p-8 text-center text-white bg-slate-800 rounded-xl max-w-md mx-auto space-y-2">
                  <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
                  <p className="font-bold text-sm">Brak pliku rysunku technicznego.</p>
                </div>
              )}
            </div>
          </div>

          {/* Notes footer if notes exist */}
          {currentDrawing.notes && (
            <div className="bg-amber-50 border-t border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2 shrink-0">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold uppercase text-[10px] text-amber-800 block">Uwagi techniczne do rysunku:</span>
                <p className="font-medium text-amber-950 leading-relaxed">{currentDrawing.notes}</p>
              </div>
            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50 border-t border-slate-200 p-3 px-6 flex justify-between items-center text-xs shrink-0">
          <p className="text-[11px] text-slate-500 font-medium">
            Dokumentacja techniczna zweryfikowana dla Działu Serwisu i Koordynacji.
          </p>
          <button
            onClick={onClose}
            className="bg-slate-900 hover:bg-black text-white px-5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer uppercase tracking-wider"
          >
            Zamknij podgląd
          </button>
        </div>

      </div>
    </div>
  );
}
