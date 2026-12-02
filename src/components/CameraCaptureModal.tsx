import React, { useState, useRef, useEffect } from 'react';
import { Camera, X, RefreshCw, Check, Upload, Tag, Image as ImageIcon, AlertCircle } from 'lucide-react';

interface CameraCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapturePhoto: (photoDataUrl: string, caption?: string, category?: string) => void;
}

export default function CameraCaptureModal({
  isOpen,
  onClose,
  onCapturePhoto
}: CameraCaptureModalProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<string>('USZKODZENIE');
  const [isFacingEnvironment, setIsFacingEnvironment] = useState(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Categories preset
  const categories = [
    { id: 'USZKODZENIE', label: '🚨 Uszkodzenie sprzętu', color: 'bg-rose-100 text-rose-800 border-rose-300' },
    { id: 'CZESC', label: '⚙️ Wymieniana część', color: 'bg-amber-100 text-amber-800 border-amber-300' },
    { id: 'TABLICZKA', label: '🏷️ Tabliczka znamionowa', color: 'bg-blue-100 text-blue-800 border-blue-300' },
    { id: 'PO_NAPRAWIE', label: '✅ Po naprawie / Efekt', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  ];

  // Start live camera stream
  const startCamera = async () => {
    setCameraError(null);
    try {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: isFacingEnvironment ? { ideal: 'environment' } : 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };

      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err: any) {
      console.warn("Camera stream error:", err);
      setCameraError("Nie można uzyskać bezpośredniego dostępu do kamery w przeglądarce. Skorzystaj z wyboru pliku/aparatu systemowego.");
    }
  };

  useEffect(() => {
    if (isOpen) {
      setCapturedImage(null);
      setCaption('');
      setCategory('USZKODZENIE');
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, isFacingEnvironment]);

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  // Switch between back/front camera
  const toggleCameraFacing = () => {
    setIsFacingEnvironment(prev => !prev);
  };

  // Take photo snapshot from stream
  const takeSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    
    const canvas = canvasRef.current || document.createElement('canvas');
    canvasRef.current = canvas;

    // Scale canvas dimensions
    const maxDim = 1000;
    let w = video.videoWidth || 640;
    let h = video.videoHeight || 480;

    if (w > maxDim || h > maxDim) {
      if (w > h) {
        h = Math.round((h * maxDim) / w);
        w = maxDim;
      } else {
        w = Math.round((w * maxDim) / h);
        h = maxDim;
      }
    }

    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      setCapturedImage(dataUrl);
    }
  };

  // Handle native file input / camera app
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (!result) return;

      // Compress via Canvas image loading
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1000;
        let w = img.width;
        let h = img.height;

        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }

        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setCapturedImage(compressedDataUrl);
        } else {
          setCapturedImage(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmPhoto = () => {
    if (!capturedImage) return;
    onCapturePhoto(capturedImage, caption.trim(), category);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 text-white rounded-2xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden max-h-[92vh]">
        
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-600/20 text-blue-400 rounded-lg">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white font-display">Aparat Dokumentacji Uszkodzeń</h3>
              <p className="text-[10px] text-slate-400">Zrób zdjęcie sprzętu lub wybierz z pamięci</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Camera Viewport or Preview Area */}
        <div className="relative bg-black flex-1 min-h-[260px] flex items-center justify-center overflow-hidden">
          {capturedImage ? (
            <div className="relative w-full h-full min-h-[260px] max-h-[380px] flex items-center justify-center bg-black">
              <img
                src={capturedImage}
                alt="Przegląd zdjęcia"
                className="max-h-[360px] w-auto max-w-full object-contain"
                referrerPolicy="no-referrer"
              />
              <button
                type="button"
                onClick={() => setCapturedImage(null)}
                className="absolute top-3 right-3 bg-rose-600 hover:bg-rose-500 text-white p-2 rounded-full shadow-lg transition-transform active:scale-95 cursor-pointer flex items-center gap-1 text-xs font-bold px-3"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Powtórz zdjęcie</span>
              </button>
            </div>
          ) : (
            <div className="relative w-full h-full min-h-[260px] flex flex-col items-center justify-center bg-slate-950">
              {cameraError ? (
                <div className="p-6 text-center space-y-3 max-w-sm">
                  <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
                  <p className="text-xs text-slate-300 leading-relaxed font-medium">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow cursor-pointer inline-flex items-center gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Otwórz aparat systemowy / plik</span>
                  </button>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full max-h-[360px] object-cover"
                  />
                  
                  {/* Camera Controls Overlay */}
                  <div className="absolute bottom-3 left-0 right-0 flex items-center justify-center gap-4 px-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent pt-6 pb-2">
                    <button
                      type="button"
                      onClick={toggleCameraFacing}
                      className="p-3 bg-slate-800/80 hover:bg-slate-700 text-white rounded-full transition-transform active:scale-95 cursor-pointer"
                      title="Zmień aparat (Przedni / Tylny)"
                    >
                      <RefreshCw className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={takeSnapshot}
                      className="w-16 h-16 bg-white hover:bg-blue-50 text-slate-900 rounded-full border-4 border-blue-500 shadow-2xl flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
                      title="Zrób zdjęcie"
                    >
                      <div className="w-12 h-12 rounded-full bg-blue-600 border-2 border-white" />
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="p-3 bg-slate-800/80 hover:bg-slate-700 text-white rounded-full transition-transform active:scale-95 cursor-pointer"
                      title="Wybierz plik z galerii"
                    >
                      <Upload className="w-5 h-5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Hidden File Input for Native Camera & Uploads */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileUpload}
          />
        </div>

        {/* Captions & Category tagging section */}
        {capturedImage && (
          <div className="p-4 bg-slate-900 border-t border-slate-800 space-y-3">
            <div>
              <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <Tag className="w-3 h-3 text-blue-400" />
                <span>Kategoria zdjęcia:</span>
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {categories.map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all text-left flex items-center justify-between cursor-pointer ${
                      category === cat.id
                        ? `${cat.color} ring-2 ring-blue-500`
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                    }`}
                  >
                    <span>{cat.label}</span>
                    {category === cat.id && <Check className="w-3.5 h-3.5 shrink-0 ml-1" />}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">
                Opis / Komentarz technika (Opcjonalnie):
              </label>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="np. Widoczne pęknięcie na obudowie przekładni..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCapturedImage(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Anuluj
              </button>
              <button
                type="button"
                onClick={handleConfirmPhoto}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg cursor-pointer transition-all flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Załącz do dokumentacji</span>
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
