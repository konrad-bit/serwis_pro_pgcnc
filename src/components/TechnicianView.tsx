import React, { useState, useEffect } from 'react';
import { 
  Briefcase, 
  MapPin, 
  Phone, 
  Mail,
  Clock, 
  Coins, 
  CheckSquare, 
  Camera, 
  FileText, 
  UserCheck, 
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  Search,
  Filter,
  History,
  User,
  Calendar,
  ChevronDown,
  ChevronUp,
  Info,
  Map as MapIcon,
  Navigation,
  Send,
  ExternalLink,
  Check,
  Plus,
  Trash2,
  Printer,
  Download,
  Wrench,
  Bell,
  Volume2,
  VolumeX,
  ZoomIn,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Users,
  X,
  Settings,
  Sliders,
  Lock,
  KeyRound,
  ShieldCheck,
  Sun,
  Moon,
  List,
  Grid,
  Save,
  AlertCircle,
  Sparkles,
  PenTool,
  DollarSign,
  Building,
  LayoutGrid
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Ticket, Technician, SparePart, UsedPart, isTicketAssignedTo, getTicketTechnicianIds } from '../types';
import SignaturePad from './SignaturePad';
import ServiceProtocolModal from './ServiceProtocolModal';
import CameraCaptureModal from './CameraCaptureModal';
import RequiredPartsEditor from './RequiredPartsEditor';
import TechnicalDrawingsManager from './TechnicalDrawingsManager';
import TechnicalDrawingModal from './TechnicalDrawingModal';
import InspectionChecklistEditor from './InspectionChecklistEditor';
import { generateStructuredPDFReport } from '../utils/pdfGenerator';

// Helper function to convert VAPID public key
function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// Web Push Notification Banner for Technicians
function WebPushBanner({ technicianId }: { technicianId: string }) {
  const [pushSupported, setPushSupported] = React.useState(true);
  const [permission, setPermission] = React.useState<NotificationPermission>('default');
  const [isSubscribed, setIsSubscribed] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushSupported(false);
      return;
    }
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }

    navigator.serviceWorker.ready.then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      setIsSubscribed(!!sub);
    }).catch(() => {});
  }, [technicianId]);

  const handleEnablePush = async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      if (!('Notification' in window)) {
        throw new Error('Przeglądarka nie obsługuje powiadomień.');
      }

      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') {
        throw new Error('Wymagana jest zgoda na powiadomienia w przeglądarce.');
      }

      let registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        registration = await navigator.serviceWorker.register('/sw.js');
      }
      await navigator.serviceWorker.ready;

      const keyRes = await fetch('/api/push/vapid-public-key');
      const { publicKey } = await keyRes.json();
      if (!publicKey) throw new Error('Błąd pobierania klucza VAPID z serwera.');

      const convertedKey = urlBase64ToUint8Array(publicKey);
      let sub = await registration.pushManager.getSubscription();
      if (!sub) {
        sub = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: convertedKey
        });
      }

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ technicianId, subscription: sub })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Błąd zapisywania subskrypcji na serwerze.');
      }

      setIsSubscribed(true);
      setStatusMsg('✅ Powiadomienia w tle aktywne! Będziesz otrzymywać natychmiastowe alerty o nowych zleceniach.');
    } catch (err: any) {
      setStatusMsg(`❌ ${err.message || 'Wystąpił błąd podczas włączania powiadomień.'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleTestPush = async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ technicianId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Błąd wysyłania testu.');
      setStatusMsg(`🔔 Wysłano powiadomienie testowe na Twoje urządzenie!`);
    } catch (err: any) {
      setStatusMsg(`❌ ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDisablePush = async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await sub.unsubscribe();
      }
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ technicianId })
      });
      setIsSubscribed(false);
      setStatusMsg('Wyłączono powiadomienia Web Push.');
    } catch (err: any) {
      setStatusMsg(`❌ ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  if (!pushSupported) {
    return (
      <div className="bg-amber-900/20 border-b border-amber-800/40 px-4 py-2 text-[11px] text-amber-300 flex items-center justify-between">
        <span>⚠️ Powiadomienia Web Push nie są obsługiwane w tej przeglądarce.</span>
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border-b border-slate-800 text-white px-4 py-2.5 text-xs">
      <div className="max-w-md mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${isSubscribed ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
          <div>
            <span className="font-bold text-[11px]">Powiadomienia Web Push w tle: </span>
            <span className="text-[11px] text-slate-300">
              {isSubscribed ? 'Aktywne (Alert przydzielenia zlecenia)' : 'Wyłączone'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
          {!isSubscribed ? (
            <button
              onClick={handleEnablePush}
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold px-3 py-1.5 rounded flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
            >
              <Bell className="w-3.5 h-3.5" />
              {loading ? 'Włączanie...' : 'Włącz alerty w tle'}
            </button>
          ) : (
            <>
              <button
                onClick={handleTestPush}
                disabled={loading}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold px-2.5 py-1.5 rounded flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3 h-3" />
                Testuj alert
              </button>
              <button
                onClick={handleDisablePush}
                disabled={loading}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] px-2 py-1.5 rounded transition cursor-pointer"
              >
                Wyłącz
              </button>
            </>
          )}
        </div>
      </div>
      {statusMsg && (
        <div className="max-w-md mx-auto mt-1.5 text-[10px] text-blue-300 font-medium">
          {statusMsg}
        </div>
      )}
    </div>
  );
}

// Custom hook to load Leaflet from CDN
function useLeaflet() {
  const [loaded, setLoaded] = useState(false);

  React.useEffect(() => {
    if ((window as any).L) {
      setLoaded(true);
      return;
    }

    // Load CSS
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.setAttribute('crossorigin', '');
      document.head.appendChild(link);
    }

    // Load JS
    let script = document.getElementById('leaflet-js') as HTMLScriptElement;
    if (!script) {
      script = document.createElement('script');
      script.id = 'leaflet-js';
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.async = true;
      script.setAttribute('crossorigin', '');
      script.onload = () => {
        setLoaded(true);
      };
      document.body.appendChild(script);
    } else {
      const checkL = setInterval(() => {
        if ((window as any).L) {
          setLoaded(true);
          clearInterval(checkL);
        }
      }, 50);
      return () => clearInterval(checkL);
    }
  }, []);

  return loaded;
}

interface TechnicianMapProps {
  tickets: Ticket[];
  technician: Technician;
  mapFilter: 'MY' | 'ALL' | 'UNASSIGNED';
  selectedTicket: Ticket | null;
  onSelectTicket: (ticket: Ticket | null) => void;
}

function TechnicianMap({
  tickets,
  technician,
  mapFilter,
  selectedTicket,
  onSelectTicket
}: TechnicianMapProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mapInstanceRef = React.useRef<any>(null);
  const isLoaded = useLeaflet();

  // Filters tickets based on filter type
  const mapTickets = React.useMemo(() => {
    return tickets.filter(t => {
      // Must have lat and lng
      if (t.lat === undefined || t.lng === undefined) return false;
      
      // We exclude resolved and closed tickets to keep map clear
      const isActive = ['NEW', 'ASSIGNED', 'IN_PROGRESS'].includes(t.status);
      if (!isActive) return false;

      if (mapFilter === 'MY') {
        return isTicketAssignedTo(t, technician.id);
      } else if (mapFilter === 'UNASSIGNED') {
        return getTicketTechnicianIds(t).length === 0 || t.status === 'NEW';
      }
      return true; // 'ALL' active tickets
    });
  }, [tickets, mapFilter, technician.id]);

  React.useEffect(() => {
    if (!isLoaded || !containerRef.current) return;

    // Destroy existing instance
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const L = (window as any).L;
    if (!L) return;

    // Center map on technician's current location or fallback (Warsaw)
    const startLat = technician.currentLocation?.lat || 52.0693;
    const startLng = technician.currentLocation?.lng || 19.4803;
    const zoomLevel = technician.currentLocation?.lat ? 10 : 6;

    const map = L.map(containerRef.current).setView([startLat, startLng], zoomLevel);
    mapInstanceRef.current = map;

    // OpenStreetMap layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    // 1. Draw Technician Current Location Marker (🛠️)
    const techLat = technician.currentLocation?.lat;
    const techLng = technician.currentLocation?.lng;
    if (techLat !== undefined && techLng !== undefined) {
      const techIcon = L.divIcon({
        className: 'custom-tech-marker',
        html: `<div style="background-color: #2563EB; border: 3px solid white; border-radius: 50%; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.35);"><span style="font-size: 16px;">🛠️</span></div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18]
      });

      const techMarker = L.marker([techLat, techLng], { icon: techIcon }).addTo(map);
      techMarker.bindTooltip("<b>Twoja lokalizacja</b>", { permanent: false, direction: 'top' });
    }

    // 2. Draw Ticket Markers
    mapTickets.forEach(t => {
      if (t.lat === undefined || t.lng === undefined) return;

      const isMyTicket = isTicketAssignedTo(t, technician.id);
      const isUnassigned = getTicketTechnicianIds(t).length === 0 || t.status === 'NEW';
      
      // Determine marker colors and emojis
      let markerColor = '#94A3B8'; // default slate grey for others
      let emoji = '⚙️';
      if (isMyTicket) {
        markerColor = '#10B981'; // emerald green for my ticket
        emoji = '📌';
      } else if (isUnassigned) {
        markerColor = '#F59E0B'; // amber/yellow for unassigned
        emoji = '⚠️';
      }

      const ticketIcon = L.divIcon({
        className: 'custom-ticket-marker',
        html: `<div style="background-color: ${markerColor}; border: 2.5px solid white; border-radius: 50%; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 6px rgba(0,0,0,0.2);"><span style="font-size: 14px;">${emoji}</span></div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const marker = L.marker([t.lat, t.lng], { icon: ticketIcon }).addTo(map);
      
      // On click, select ticket
      marker.on('click', () => {
        onSelectTicket(t);
      });

      // Bind simple tooltip with company name
      marker.bindTooltip(`<b>${t.id}: ${t.companyName}</b><br/><span style="font-size: 10px; color: #475569;">${t.address}</span>`, { direction: 'top' });
    });

    // Fit map bounds if there are tickets
    if (mapTickets.length > 0) {
      try {
        const points = mapTickets.map(t => [t.lat!, t.lng!]);
        if (techLat !== undefined && techLng !== undefined) {
          points.push([techLat, techLng]);
        }
        const bounds = L.latLngBounds(points);
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
      } catch (err) {
        console.error("Error setting map bounds:", err);
      }
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [isLoaded, mapTickets, technician, onSelectTicket]);

  return (
    <div className="w-full h-80 rounded-xl overflow-hidden border border-slate-200 relative bg-slate-100 shadow-inner">
      {!isLoaded && (
        <div className="absolute inset-0 bg-slate-900/10 flex flex-col items-center justify-center text-slate-600 z-50 space-y-2">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-[10px] font-bold">Inicjalizacja mapy Leaflet...</p>
        </div>
      )}
      <div ref={containerRef} className="w-full h-full animate-fadeIn" />
    </div>
  );
}

interface TechnicianViewProps {
  tickets: Ticket[];
  technicians: Technician[];
  technician: Technician;
  spareParts: SparePart[];
  onUpdateTicketStatus: (ticketId: string, statusData: any) => Promise<any>;
  onLogOut: () => void;
  currentUser?: any;
  onRefreshData?: () => Promise<void>;
}

export default function TechnicianView({
  tickets,
  technicians = [],
  technician,
  spareParts = [],
  onUpdateTicketStatus,
  onLogOut,
  currentUser,
  onRefreshData
}: TechnicianViewProps) {
  // Navigation tabs (added 'settings' tab)
  const [activeTab, setActiveTab] = useState<'current' | 'my-completed' | 'global-history' | 'map' | 'settings'>(() => {
    return (localStorage.getItem('pgcnc_tech_default_tab') as any) || 'current';
  });

  // View Customization & Preferences states
  const [viewLayout, setViewLayout] = useState<'detailed' | 'compact'>(() => {
    return (localStorage.getItem('pgcnc_tech_view_layout') as 'detailed' | 'compact') || 'detailed';
  });
  const [highContrast, setHighContrast] = useState<boolean>(() => {
    return localStorage.getItem('pgcnc_tech_high_contrast') === 'true';
  });
  const [defaultLandingTab, setDefaultLandingTab] = useState<string>(() => {
    return localStorage.getItem('pgcnc_tech_default_tab') || 'current';
  });
  const [defaultSorting, setDefaultSorting] = useState<'priority' | 'newest' | 'address'>(() => {
    return (localStorage.getItem('pgcnc_tech_sorting') as 'priority' | 'newest' | 'address') || 'priority';
  });
  const [soundNotifications, setSoundNotifications] = useState<boolean>(() => {
    return localStorage.getItem('pgcnc_tech_sound') !== 'false';
  });

  // Saved default digital signature
  const [savedSignature, setSavedSignature] = useState<string>(() => {
    return localStorage.getItem(`pgcnc_tech_signature_${technician.id}`) || '';
  });

  // Password Change States
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Profile Management & GPS States
  const [profileName, setProfileName] = useState(technician.name || '');
  const [profilePhone, setProfilePhone] = useState(technician.phone || '');
  const [profileEmail, setProfileEmail] = useState(technician.email || '');
  const [profileStatus, setProfileStatus] = useState<'AVAILABLE' | 'ON_SITE' | 'OFFLINE'>(technician.status || 'AVAILABLE');
  const [profileLocation, setProfileLocation] = useState(technician.currentLocation?.address || 'Warszawa');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // GPS Device Tracking
  const [isFetchingGps, setIsFetchingGps] = useState(false);
  const [gpsStatusMessage, setGpsStatusMessage] = useState<string | null>(null);
  const [autoGpsEnabled, setAutoGpsEnabled] = useState<boolean>(() => {
    return localStorage.getItem('pgcnc_tech_auto_gps') === 'true';
  });

  // Device Geolocation GPS Fetcher
  const handleFetchDeviceGps = async () => {
    if (!navigator.geolocation) {
      setGpsStatusMessage('Urządzenie / przeglądarka nie posiada modułu geolokalizacji GPS.');
      return;
    }

    setIsFetchingGps(true);
    setGpsStatusMessage('Łączenie z GPS urządzenia...');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const accuracy = Math.round(position.coords.accuracy);

        try {
          const res = await fetch(`/api/technicians/${technician.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              currentLocation: {
                lat,
                lng,
                address: profileLocation || technician.currentLocation?.address || 'Lokalizacja GPS z urządzenia',
                lastGpsUpdate: new Date().toISOString()
              }
            })
          });

          if (res.ok) {
            setGpsStatusMessage(`✅ Zaktualizowano GPS: [${lat}, ${lng}] (Dokładność: ±${accuracy}m)`);
            if (onRefreshData) await onRefreshData();
          } else {
            setGpsStatusMessage(`Odczytano pozycję GPS: [${lat}, ${lng}] ±${accuracy}m`);
          }
        } catch (err) {
          setGpsStatusMessage(`Pobrano współrzędne GPS: [${lat}, ${lng}] ±${accuracy}m`);
        } finally {
          setIsFetchingGps(false);
        }
      },
      (error) => {
        setIsFetchingGps(false);
        let msg = 'Nie udało się pobrać pozycji GPS.';
        if (error.code === error.PERMISSION_DENIED) {
          msg = 'Dostęp do GPS zablokowany. Zezwól na geolokalizację w przeglądarce.';
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          msg = 'Sygnał GPS jest niedostępny. Włącz GPS w usunięciu/telefonie.';
        } else if (error.code === error.TIMEOUT) {
          msg = 'Upłynął czas oczekiwania na sygnał GPS.';
        }
        setGpsStatusMessage(`⚠️ ${msg}`);
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    );
  };

  // Background Auto GPS interval
  useEffect(() => {
    if (!autoGpsEnabled) return;

    const interval = setInterval(() => {
      if (navigator.geolocation && technician.status !== 'OFFLINE') {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lat = Number(pos.coords.latitude.toFixed(6));
            const lng = Number(pos.coords.longitude.toFixed(6));
            fetch(`/api/technicians/${technician.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                currentLocation: {
                  lat,
                  lng,
                  address: profileLocation || technician.currentLocation?.address || 'GPS na żywo',
                  lastGpsUpdate: new Date().toISOString()
                }
              })
            }).then(() => {
              if (onRefreshData) onRefreshData();
            }).catch(() => {});
          },
          () => {},
          { enableHighAccuracy: true, timeout: 10000 }
        );
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [autoGpsEnabled, technician.id, technician.status, profileLocation, onRefreshData]);

  // Sync profile state if technician prop updates
  useEffect(() => {
    if (technician) {
      setProfileName(technician.name || '');
      setProfilePhone(technician.phone || '');
      setProfileEmail(technician.email || '');
      setProfileStatus(technician.status || 'AVAILABLE');
      if (technician.currentLocation?.address) {
        setProfileLocation(technician.currentLocation.address);
      }
    }
  }, [technician]);

  // Map Filter and Selection states
  const [mapFilter, setMapFilter] = useState<'MY' | 'ALL' | 'UNASSIGNED'>('MY');
  const [selectedMapTicket, setSelectedMapTicket] = useState<Ticket | null>(null);
  const [applyMessage, setApplyMessage] = useState('Jestem w okolicy i mogę podjąć to zlecenie. Proszę o przypisanie.');
  const [isSubmittingApply, setIsSubmittingApply] = useState(false);
  const [applySuccess, setApplySuccess] = useState(false);

  // Search & Filter states for global history
  const [historySearch, setHistorySearch] = useState('');
  const [historyTypeFilter, setHistoryTypeFilter] = useState('ALL');
  const [historyTechFilter, setHistoryTechFilter] = useState('ALL'); // 'ALL', 'OTHERS', 'MY'
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);

  // Search state for technician's completed tickets
  const [mySearch, setMySearch] = useState('');

  // Machine verification state (S/N or order ID)
  const [verifySerialNumber, setVerifySerialNumber] = useState('');

  // Accordion state to show active machine history
  const [showActiveMachineHistory, setShowActiveMachineHistory] = useState(false);

  // Serial number of the machine
  const getTicketSerialNumber = (t: Ticket): string => {
    if (t.machineSerialNumber) return t.machineSerialNumber;
    const digits = t.id.replace(/\D/g, '');
    const paddedDigits = digits.padStart(4, '0').slice(-4);
    const year = t.machineProductionYear ? String(t.machineProductionYear) : '2025';
    return `${paddedDigits}${year}`;
  };

  // Identification number for ticket: S/ticket_id/machine_serial_number
  const getTicketIdentificationNumber = (t: Ticket): string => {
    const sn = getTicketSerialNumber(t);
    return `S/${t.id}/${sn}`;
  };

  // Find assigned tickets
  const assignedTickets = tickets.filter(t => isTicketAssignedTo(t, technician.id));
  const activeTicket = assignedTickets.find(t => t.status === 'IN_PROGRESS' || t.status === 'ASSIGNED');

  // Form states for active job
  const [solution, setSolution] = useState('');
  const [workTime, setWorkTime] = useState('60'); // default 1 hour
  const [materialsCost, setMaterialsCost] = useState('0');
  const [travelDistance, setTravelDistance] = useState('0');
  const [customServiceCost, setCustomServiceCost] = useState('0');
  const [usedParts, setUsedParts] = useState<UsedPart[]>([]);
  const [protocolDate, setProtocolDate] = useState(new Date().toISOString().split('T')[0]);
  const [protocolLocation, setProtocolLocation] = useState('Warszawa');
  const [showProtocolPreview, setShowProtocolPreview] = useState(false);
  const [viewingProtocolTicket, setViewingProtocolTicket] = useState<Ticket | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);
  const [signature, setSignature] = useState(() => {
    return localStorage.getItem(`pgcnc_tech_signature_${technician.id}`) || '';
  });
  const [techIsRemoteHelp, setTechIsRemoteHelp] = useState(false);

  // Settings Actions Handlers
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!newPasswordInput || newPasswordInput.trim().length < 3) {
      setPasswordFeedback({ type: 'error', text: 'Nowe hasło musi mieć co najmniej 3 znaki.' });
      return;
    }

    if (newPasswordInput !== confirmPasswordInput) {
      setPasswordFeedback({ type: 'error', text: 'Nowe hasło i powtórzone nowe hasło nie są zgodne.' });
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await fetch('/api/users/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser?.id,
          email: profileEmail || technician.email,
          currentPassword: currentPasswordInput,
          newPassword: newPasswordInput
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Nie udało się zmienić hasła.');
      }

      setPasswordFeedback({ type: 'success', text: data.message || 'Hasło zostało pomyślnie zmienione!' });
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setConfirmPasswordInput('');
      if (onRefreshData) await onRefreshData();
    } catch (err: any) {
      setPasswordFeedback({ type: 'error', text: err.message || 'Wystąpił błąd podczas zmiany hasła.' });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    setIsSavingProfile(true);

    try {
      const addressChanged = profileLocation !== technician.currentLocation?.address;
      const res = await fetch(`/api/technicians/${technician.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profileName,
          phone: profilePhone,
          email: profileEmail,
          status: profileStatus,
          forceGeocode: addressChanged,
          currentLocation: {
            address: profileLocation,
            lat: technician.currentLocation?.lat,
            lng: technician.currentLocation?.lng
          }
        })
      });

      if (!res.ok) {
        throw new Error('Nie udało się zapisać danych profilu.');
      }

      const updatedTech = await res.json();

      // Sync name/email to user account if exists
      if (currentUser?.id) {
        await fetch(`/api/users/${currentUser.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: profileName,
            email: profileEmail
          })
        }).catch(() => {});
      }

      setProfileFeedback({
        type: 'success',
        text: `Dane i lokalizacja [${updatedTech.currentLocation?.lat}, ${updatedTech.currentLocation?.lng}] zostały pomyślnie zaktualizowane!`
      });
      if (onRefreshData) await onRefreshData();
    } catch (err: any) {
      setProfileFeedback({ type: 'error', text: err.message || 'Błąd zapisu danych profilu.' });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleQuickStatusChange = async (newStatus: 'AVAILABLE' | 'ON_SITE' | 'OFFLINE') => {
    setProfileStatus(newStatus);
    try {
      await fetch(`/api/technicians/${technician.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (onRefreshData) await onRefreshData();
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const playTestChime = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch (e) {
      console.log('Audio test error:', e);
    }
  };

  const handleSaveDefaultSignature = (sigDataUrl: string) => {
    setSavedSignature(sigDataUrl);
    localStorage.setItem(`pgcnc_tech_signature_${technician.id}`, sigDataUrl);
    setSignature(sigDataUrl);
  };
  const [techRemoteHelpType, setTechRemoteHelpType] = useState<'PHONE' | 'REMOTE_CONNECTION'>('PHONE');
  const [techRemoteHelpDetails, setTechRemoteHelpDetails] = useState('');
  const [completing, setCompleting] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);

  // Selector state for used parts selection
  const [selectedPartId, setSelectedPartId] = useState('');
  const [selectedPartQty, setSelectedPartQty] = useState('1');

  const handleAddUsedPart = () => {
    if (!selectedPartId) return;
    const part = spareParts.find(p => p.id === selectedPartId);
    if (!part) return;

    const qty = Number(selectedPartQty);
    if (qty <= 0) return;

    const existingIndex = usedParts.findIndex(item => item.partId === part.id);
    if (existingIndex !== -1) {
      const updated = [...usedParts];
      updated[existingIndex].quantity += qty;
      setUsedParts(updated);
    } else {
      const newItem: UsedPart = {
        partId: part.id,
        name: part.name,
        sku: part.sku,
        priceNetto: part.priceNetto,
        purchasePriceNetto: part.purchasePriceNetto,
        quantity: qty,
        unit: part.unit || 'szt.'
      };
      setUsedParts([...usedParts, newItem]);
    }

    setSelectedPartId('');
    setSelectedPartQty('1');
  };

  const handleRemoveUsedPart = (partId: string) => {
    setUsedParts(usedParts.filter(item => item.partId !== partId));
  };

  const handleUpdateUsedPartQty = (partId: string, delta: number) => {
    const updated = usedParts.map(item => {
      if (item.partId === partId) {
        const newQty = item.quantity + delta;
        return { ...item, quantity: newQty > 0 ? newQty : 1 };
      }
      return item;
    });
    setUsedParts(updated);
  };

  // Dynamic cost calculations based on the protocol requirements
  const travelRate = 2.00; // 2.00 PLN per km
  const isWarranty = activeTicket?.serviceType === 'WARRANTY';
  const calculatedPartsCost = usedParts.reduce((sum, item) => {
    const partPrice = isWarranty 
      ? (item.purchasePriceNetto !== undefined && item.purchasePriceNetto > 0 ? item.purchasePriceNetto : item.priceNetto)
      : item.priceNetto;
    return sum + partPrice * item.quantity;
  }, 0);
  const calculatedTravelCost = Number(travelDistance || 0) * travelRate;
  const calculatedLaborCost = activeTicket ? (Number(workTime || 0) / 60) * technician.hourlyRate : 0;
  
  const calculatedTotalNetto = calculatedLaborCost + calculatedPartsCost + calculatedTravelCost + Number(customServiceCost || 0);
  const calculatedTotalBrutto = calculatedTotalNetto * 1.23; // 23% VAT in Poland
  
  const calculatedCost = calculatedTotalNetto;

  // Handlers for equipment damage camera capture
  const handleCapturePhoto = async (photoDataUrl: string, caption?: string, category?: string) => {
    setPhotos(prev => [...prev, photoDataUrl]);

    if (activeTicket) {
      const updatedAttachments = [...(activeTicket.attachments || []), photoDataUrl];
      const catLabel = category === 'USZKODZENIE' ? 'Uszkodzenie sprzętu' 
        : category === 'CZESC' ? 'Wymieniona część' 
        : category === 'TABLICZKA' ? 'Tabliczka znamionowa' 
        : 'Po naprawie';
      
      const noteText = `Dodano zdjęcie uszkodzenia/dokumentacji [${catLabel}]${caption ? `: ${caption}` : ''}`;

      try {
        await onUpdateTicketStatus(activeTicket.id, {
          attachments: updatedAttachments,
          historyNote: noteText,
          actorName: `Serwisant (${technician.name})`
        });
      } catch (err) {
        console.error("Błąd zapisu zdjęcia do zgłoszenia:", err);
      }
    }
  };

  const handleRemovePhoto = async (indexToRemove: number) => {
    const updatedPhotos = photos.filter((_, idx) => idx !== indexToRemove);
    setPhotos(updatedPhotos);

    if (activeTicket) {
      try {
        await onUpdateTicketStatus(activeTicket.id, {
          attachments: updatedPhotos,
          historyNote: `Usunięto zdjęcie z dokumentacji zgłoszenia.`,
          actorName: `Serwisant (${technician.name})`
        });
      } catch (err) {
        console.error("Błąd usuwania zdjęcia:", err);
      }
    }
  };

  // Default protocol location to active ticket address city & load existing attachments
  React.useEffect(() => {
    if (activeTicket) {
      const city = activeTicket.address.split(',')[0]?.trim() || 'Warszawa';
      setProtocolLocation(city);
      if (activeTicket.attachments && activeTicket.attachments.length > 0) {
        setPhotos(activeTicket.attachments);
      } else {
        setPhotos([]);
      }
    } else {
      setPhotos([]);
    }
  }, [activeTicket?.id]);

  // Filter lists
  const completedTicketsGlobal = tickets.filter(t => ['RESOLVED', 'CLOSED'].includes(t.status));
  const myCompletedTickets = completedTicketsGlobal.filter(t => isTicketAssignedTo(t, technician.id));
  const myCompletedCount = myCompletedTickets.length;

  const filteredMyCompletedTickets = myCompletedTickets.filter(t => {
    const query = mySearch.toLowerCase().trim();
    if (!query) return true;
    return (
      t.id.toLowerCase().includes(query) ||
      t.companyName.toLowerCase().includes(query) ||
      t.address.toLowerCase().includes(query) ||
      (t.description || '').toLowerCase().includes(query) ||
      (t.solution || '').toLowerCase().includes(query) ||
      getTicketSerialNumber(t).includes(query) ||
      getTicketIdentificationNumber(t).toLowerCase().includes(query)
    );
  });

  const activeMachineSerialNumber = activeTicket ? getTicketSerialNumber(activeTicket) : '';
  const activeMachineHistoryTickets = activeTicket
    ? tickets.filter(t => {
        if (t.id === activeTicket.id) return false;
        const sn = getTicketSerialNumber(t);
        const activeSn = activeMachineSerialNumber;
        const orderDigits = t.id.replace(/\D/g, '').padStart(4, '0').slice(-4);
        const activeOrderDigits = activeTicket.id.replace(/\D/g, '').padStart(4, '0').slice(-4);
        return sn === activeSn || orderDigits === activeOrderDigits;
      })
    : [];

  const verifiedTickets = verifySerialNumber.trim()
    ? tickets.filter(t => {
        const query = verifySerialNumber.trim().toLowerCase();
        const sn = getTicketSerialNumber(t).toLowerCase();
        const idNum = getTicketIdentificationNumber(t).toLowerCase();
        const orderDigits = t.id.replace(/\D/g, '').padStart(4, '0').slice(-4).toLowerCase();
        return sn === query || orderDigits === query || sn.includes(query) || idNum.includes(query);
      })
    : [];

  const filteredGlobalHistory = completedTicketsGlobal.filter(t => {
    // Search filter
    const query = historySearch.toLowerCase().trim();
    const matchesSearch = !query || 
      t.id.toLowerCase().includes(query) ||
      t.companyName.toLowerCase().includes(query) ||
      t.address.toLowerCase().includes(query) ||
      (t.description || '').toLowerCase().includes(query) ||
      (t.solution || '').toLowerCase().includes(query);

    // Type filter
    const matchesType = historyTypeFilter === 'ALL' || t.serviceType === historyTypeFilter;

    // Tech filter
    let matchesTech = true;
    if (historyTechFilter === 'MY') {
      matchesTech = isTicketAssignedTo(t, technician.id);
    } else if (historyTechFilter === 'OTHERS') {
      matchesTech = !isTicketAssignedTo(t, technician.id);
    }

    return matchesSearch && matchesType && matchesTech;
  });

  const handleStartJob = async (ticketId: string) => {
    setSavingStatus(true);
    try {
      await onUpdateTicketStatus(ticketId, {
        status: 'IN_PROGRESS',
        historyNote: `Serwisant rozpoczął prace naprawcze na obiekcie u klienta.`,
        actorName: `Serwisant (${technician.name})`
      });
    } catch (err) {
      console.error(err);
    } finally {
      setSavingStatus(false);
    }
  };

  const handleApplyForTicket = async (ticket: Ticket) => {
    if (isSubmittingApply) return;
    setIsSubmittingApply(true);
    setApplySuccess(false);

    try {
      const addedNote = `[Zgłoszenie chęci wykonania od: ${technician.name}]: ${applyMessage}`;
      const updatedTechNotes = ticket.techNotes
        ? `${ticket.techNotes}\n${addedNote}`
        : addedNote;
      const hNote = `${technician.name} zgłosił chęć podjęcia tego zlecenia (był w okolicy).`;

      await onUpdateTicketStatus(ticket.id, {
        techNotes: updatedTechNotes,
        hasAssignmentRequest: true,
        assignmentRequestMessage: applyMessage,
        assignmentRequestTechId: technician.id,
        assignmentRequestTechName: technician.name,
        historyNote: hNote,
        actorName: `Serwisant (${technician.name})`
      });

      setApplySuccess(true);
      // Let the success state persist for a bit
    } catch (err) {
      console.error("Error applying for ticket:", err);
    } finally {
      setIsSubmittingApply(false);
    }
  };

  const handleCompleteJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;
    if (!solution.trim()) {
      alert("Proszę wpisać opis wykonanych prac naprawczych.");
      return;
    }
    
    const finalSignature = techIsRemoteHelp ? (signature || "PODPISANO ZDALNIE") : signature;
    if (!finalSignature) {
      alert("Proszę podpisać protokół końcowy bezpośrednio na ekranie.");
      return;
    }

    setCompleting(true);
    try {
      const historyNoteText = techIsRemoteHelp 
        ? `Serwisant rozwiązał zgłoszenie za pomocą pomocy zdalnej (${techRemoteHelpType === 'PHONE' ? 'Rozmowa telefoniczna' : 'Połączenie zdalne'}).`
        : `Serwisant pomyślnie usunął awarię. Protokół końcowy został podpisany na ekranie urządzenia mobilnego.`;

      await onUpdateTicketStatus(activeTicket.id, {
        status: 'RESOLVED',
        solution,
        workTimeMinutes: Number(workTime),
        materialsCost: calculatedPartsCost,
        usedParts,
        travelDistance: Number(travelDistance),
        customServiceCost: Number(customServiceCost),
        protocolDate,
        protocolLocation,
        signature: finalSignature,
        attachments: photos,
        isRemoteHelp: techIsRemoteHelp,
        remoteHelpType: techIsRemoteHelp ? techRemoteHelpType : undefined,
        remoteHelpDetails: techIsRemoteHelp ? techRemoteHelpDetails : undefined,
        historyNote: historyNoteText,
        actorName: `Serwisant (${technician.name})`
      });

      // Clear states
      setSolution('');
      setWorkTime('60');
      setMaterialsCost('0');
      setTravelDistance('0');
      setCustomServiceCost('0');
      setUsedParts([]);
      setProtocolDate(new Date().toISOString().split('T')[0]);
      setPhotos([]);
      setSignature('');
      setTechIsRemoteHelp(false);
      setTechRemoteHelpType('PHONE');
      setTechRemoteHelpDetails('');
      
      // Auto switch to My Completed tab to see results
      setActiveTab('my-completed');
    } catch (err) {
      console.error(err);
    } finally {
      setCompleting(false);
    }
  };

  // Capture simulated photos
  const handleSimulatePhoto = () => {
    const mockRepairPhotos = [
      "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMjAwIiB2aWV3Qm94PSIwIDAgMzAwIDIwMCI+PHJlY3Qgd2lkdGg9IjMwMCIgaGVpZ2h0PSIyMDAiIGZpbGw9IiM0NzU1NjkiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1zaXplPSIyNCIgZmlsbD0id2hpdGUiIGZvbnQtZmFtaWx5PSJzYW5zLXNlcmlmIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj7imqEgTkFQUkFXSU9OTzwvdGV4dD48L3N2Zz4=",
      "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMjAwIiB2aWV3Qm94PSIwIDAgMzAwIDIwMCI+PHJlY3Qgd2lkdGg9IjMwMCIgaGVpZ2h0PSIyMDAiIGZpbGw9IiMxZTM5OGEiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1zaXplPSIyNCIgZmlsbD0id2hpdGUiIGZvbnQtZmFtaWx5PSJzYW5zLXNlcmlmIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj7im6EgT0tSRVMgUFI8L3RleHQ+PC9zdmc+"
    ];
    const randomImg = mockRepairPhotos[Math.floor(Math.random() * mockRepairPhotos.length)];
    setPhotos(prev => [...prev, randomImg]);
  };

  // Helper functions
  const getTechName = (techId: string | null) => {
    if (!techId) return 'Brak przypisania';
    const tc = technicians.find(t => t.id === techId);
    return tc ? tc.name : techId;
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('pl-PL', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  const getServiceTypeLabel = (type?: string) => {
    switch (type) {
      case 'WARRANTY': return 'Gwarancja';
      case 'POST_WARRANTY': return 'Pogwarancyjny';
      case 'PERIODIC_INSPECTION': return 'Przegląd okresowy';
      default: return 'Serwis';
    }
  };

  const getServiceTypeBadgeColor = (type?: string) => {
    switch (type) {
      case 'WARRANTY': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'POST_WARRANTY': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'PERIODIC_INSPECTION': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col select-none">
      
      {/* Mobile-oriented top bar */}
      <header className="bg-slate-900 p-4 border-b border-slate-850 flex items-center justify-between text-white shadow-sm shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="p-1 bg-white rounded-lg border border-slate-700 flex items-center justify-center">
            <img 
              src="/pgcnc-logo.jpg" 
              alt="PGCNC Logo" 
              className="h-6 w-auto max-w-[100px] object-contain rounded" 
              referrerPolicy="no-referrer" 
            />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight font-display">Portal Mobilny Serwisanta PGCNC</h1>
            <p className="text-[9px] text-slate-400">Serwisant: <strong className="text-blue-400">{technician.name}</strong></p>
          </div>
        </div>

        <button
          onClick={onLogOut}
          className="text-[10px] bg-slate-800 hover:bg-black text-slate-300 hover:text-white px-2.5 py-1.5 rounded border border-slate-700 font-bold transition-colors cursor-pointer"
        >
          Wyloguj
        </button>
      </header>

      {/* Web Push Notification Status & Control Banner */}
      <WebPushBanner technicianId={technician.id} />


      {/* Polish Tabbed Navigation Bar */}
      <div className="bg-white border-b border-slate-200 shadow-xs sticky top-0 z-40 shrink-0">
        <div className="max-w-md mx-auto grid grid-cols-5 gap-1 p-1.5 sm:p-2">
          <button
            onClick={() => setActiveTab('current')}
            className={`flex flex-col items-center justify-center py-2 px-0.5 rounded-lg text-[9px] sm:text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'current'
                ? 'bg-blue-50 text-blue-600 border border-blue-200'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Smartphone className="w-4 h-4 mb-0.5" />
            <span className="truncate">Aktywne</span>
          </button>
          
          <button
            onClick={() => {
              setActiveTab('my-completed');
              setExpandedTicketId(null);
            }}
            className={`flex flex-col items-center justify-center py-2 px-0.5 rounded-lg text-[9px] sm:text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'my-completed'
                ? 'bg-blue-50 text-blue-600 border border-blue-200'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <CheckSquare className="w-4 h-4 mb-0.5" />
            <span className="truncate">Moje ({myCompletedCount})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('global-history');
              setExpandedTicketId(null);
            }}
            className={`flex flex-col items-center justify-center py-2 px-0.5 rounded-lg text-[9px] sm:text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'global-history'
                ? 'bg-blue-50 text-blue-600 border border-blue-200'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <History className="w-4 h-4 mb-0.5" />
            <span className="truncate">Weryfikacja</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('map');
              setSelectedMapTicket(null);
              setApplySuccess(false);
            }}
            className={`flex flex-col items-center justify-center py-2 px-0.5 rounded-lg text-[9px] sm:text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'map'
                ? 'bg-blue-50 text-blue-600 border border-blue-200'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <MapIcon className="w-4 h-4 mb-0.5" />
            <span className="truncate">Mapa</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('settings');
            }}
            className={`flex flex-col items-center justify-center py-2 px-0.5 rounded-lg text-[9px] sm:text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-blue-50 text-blue-600 border border-blue-200'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Settings className="w-4 h-4 mb-0.5" />
            <span className="truncate">Ustawienia</span>
          </button>
        </div>
      </div>

      {/* Main flow wrapper */}
      <main className="flex-1 max-w-md w-full mx-auto p-4 space-y-6 overflow-y-auto">
        
        {/* TAB 1: ACTIVE ASSIGNED TICKET */}
        {activeTab === 'current' && (
          <div className="space-y-4">
            
            {/* Basic technician stats */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex justify-between items-center text-xs shadow-sm">
              <div>
                <p className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">Twój status operacyjny:</p>
                <p className="font-bold text-emerald-600 flex items-center gap-1 mt-0.5">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                  GOTOWY / ONLINE
                </p>
              </div>
              <div className="text-right">
                <p className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">Stawka godzinowa:</p>
                <p className="font-mono font-bold text-slate-950 mt-0.5">{technician.hourlyRate} PLN / h</p>
              </div>
            </div>

            {activeTicket ? (
              <div className="space-y-4">
                {/* Ticket General Info card */}
                <div className={`bg-white border border-slate-200 rounded-xl p-5 space-y-3.5 relative overflow-hidden shadow-sm ${activeTicket.isOptimistic ? 'opacity-75 bg-amber-50/10 border-amber-300' : ''}`}>
                  <div className="absolute top-0 right-0 bg-blue-600 text-white font-mono text-[9px] font-bold px-2.5 py-1 rounded-bl-lg uppercase tracking-wider animate-pulse">
                    Zlecenie w toku
                  </div>

                  <div>
                    <span className="font-mono font-bold text-xs text-blue-600 tracking-wider bg-blue-50 px-2 py-0.5 rounded border border-blue-150">{activeTicket.id}</span>
                    {activeTicket.isOptimistic && (
                      <span className="ml-2 font-mono text-[9px] text-amber-700 bg-amber-100/50 px-1.5 py-0.5 rounded border border-amber-300 font-bold inline-flex items-center gap-1 animate-pulse">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping"></span>
                        ZAPISYWANIE...
                      </span>
                    )}
                    <h3 className="font-bold text-base text-slate-950 mt-2.5 leading-tight font-display">{activeTicket.companyName}</h3>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span className="font-medium text-slate-700">{activeTicket.address}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="font-medium text-slate-700">{activeTicket.contactPhone}</span>
                    </p>
                    {activeTicket.contactEmail && (
                      <p className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="font-medium text-slate-700">{activeTicket.contactEmail}</span>
                      </p>
                    )}
                    {activeTicket.serviceType && (
                      <p className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Typ zgłoszenia:</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getServiceTypeBadgeColor(activeTicket.serviceType)}`}>
                          {getServiceTypeLabel(activeTicket.serviceType)}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                    <p className="text-[10px] text-slate-400 tracking-wider font-bold uppercase">Opis awarii:</p>
                    <p className="text-xs text-slate-700 leading-relaxed italic">
                      "{activeTicket.description}"
                    </p>
                  </div>

                  {activeTicket.coordinatorNotes && (
                    <div className="p-3.5 rounded-lg bg-blue-50 border border-blue-100 space-y-1">
                      <p className="text-[10px] text-blue-600 uppercase tracking-wider font-bold">Wskazówki / Notatki koordynatora:</p>
                      <p className="text-xs text-blue-900 leading-relaxed font-semibold">
                        {activeTicket.coordinatorNotes}
                      </p>
                    </div>
                  )}

                  {/* Konieczne części do wykonania u klienta */}
                  <RequiredPartsEditor
                    description={activeTicket.requiredPartsDescription || ''}
                    onChangeDescription={() => {}}
                    partsList={activeTicket.requiredPartsList || []}
                    onChangePartsList={() => {}}
                    sparePartsCatalog={spareParts}
                    readOnly={true}
                  />

                  {/* Rysunki Techniczne PDF */}
                  <TechnicalDrawingsManager
                    drawings={activeTicket.technicalDrawings || []}
                    ticketTitle={`${activeTicket.id} - ${activeTicket.companyName}`}
                    readOnly={true}
                  />

                  {/* Interaktywny Protokół Geometrii i Odczytów CNC */}
                  <div className="pt-2">
                    <InspectionChecklistEditor
                      ticket={activeTicket}
                      onSaveChecklist={async (ticketId, checklist) => {
                        await onUpdateTicketStatus(ticketId, {
                          inspectionChecklist: checklist,
                          historyNote: `Serwisant zaktualizował interaktywną kartę przeglądu CNC (Zaliczone: ${checklist.filter(c => c.passed).length}/${checklist.length}).`,
                          actorName: technician.name || 'Serwisant'
                        });
                      }}
                      readOnly={false}
                      isAdmin={false}
                    />
                  </div>

                  {/* Status workflow trigger button */}
                  {activeTicket.status === 'ASSIGNED' && (
                    <button
                      type="button"
                      disabled={savingStatus}
                      onClick={() => handleStartJob(activeTicket.id)}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2.5 px-4 rounded-lg shadow-sm cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wider transition-all"
                    >
                      {savingStatus ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <>
                          <span>Rozpocznij zlecenie (Dojechałem)</span>
                          <Clock className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  )}

                  {activeTicket.status === 'IN_PROGRESS' && (
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-center text-xs text-amber-800 font-bold flex items-center justify-center gap-1.5 animate-pulse">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>Bieżący status zadania: W TRAKCIE NAPRAWY</span>
                    </div>
                  )}

                  {/* Accordion / Collapsible section for Machine History */}
                  <div className="border-t border-slate-100 pt-4 mt-3 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex flex-col gap-1 items-start">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-bold uppercase text-slate-400 w-24">ID Zgłoszenia:</span>
                          <span className="font-mono font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-100 text-[11px]">
                            {getTicketIdentificationNumber(activeTicket)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-bold uppercase text-slate-400 w-24">Urządzenie S/N:</span>
                          <span className="font-mono font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 text-[11px]">
                            {activeMachineSerialNumber}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowActiveMachineHistory(!showActiveMachineHistory)}
                        className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>{showActiveMachineHistory ? "Ukryj wcześniejsze prace" : "Wymień wcześniejsze prace"}</span>
                      </button>
                    </div>

                    <AnimatePresence>
                      {showActiveMachineHistory && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden space-y-3"
                        >
                          <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3.5 space-y-3 max-h-96 overflow-y-auto">
                            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1">
                              <Info className="w-3.5 h-3.5 text-blue-500" />
                              <span>Historia napraw urządzenia ({activeMachineHistoryTickets.length})</span>
                            </h4>
                            
                            {activeMachineHistoryTickets.length === 0 ? (
                              <p className="text-[11px] text-slate-500 italic">
                                Brak wcześniejszych zgłoszeń serwisowych dla tej maszyny.
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {activeMachineHistoryTickets.map(histTicket => {
                                  const histTechName = getTechName(histTicket.assignedTechnicianId);
                                  return (
                                    <div key={histTicket.id} className="bg-white border border-slate-150 rounded-lg p-2.5 space-y-2 shadow-xs">
                                      <div className="flex justify-between items-start gap-1">
                                        <span className="font-mono font-bold text-[9px] text-blue-600 bg-blue-50 px-1 py-0.5 rounded border border-blue-100">
                                          {histTicket.id}
                                        </span>
                                        <span className="text-[9px] text-slate-400 font-semibold flex items-center gap-1">
                                          <Calendar className="w-2.5 h-2.5" />
                                          {formatDate(histTicket.updatedAt || histTicket.createdAt)}
                                        </span>
                                      </div>

                                      <div className="space-y-1">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          {histTicket.serviceType && (
                                            <span className={`text-[8px] font-bold px-1 py-0.5 rounded border ${getServiceTypeBadgeColor(histTicket.serviceType)}`}>
                                              {getServiceTypeLabel(histTicket.serviceType)}
                                            </span>
                                          )}
                                          {histTicket.isRemoteHelp && (
                                            <span className="text-[8px] font-black bg-violet-150 text-violet-800 border border-violet-200 px-1 py-0.5 rounded">
                                              Zdalnie: {histTicket.remoteHelpType === 'PHONE' ? 'Telefon' : 'Połączenie'}
                                            </span>
                                          )}
                                          <span className={`text-[8px] font-extrabold px-1 py-0.5 rounded ${
                                            histTicket.status === 'RESOLVED' || histTicket.status === 'CLOSED'
                                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                              : 'bg-amber-50 text-amber-700 border border-amber-100'
                                          }`}>
                                            {histTicket.status === 'RESOLVED' || histTicket.status === 'CLOSED' ? 'Zrealizowano' : 'W toku'}
                                          </span>
                                        </div>
                                        
                                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Zgłaszany problem:</p>
                                        <p className="text-[11px] text-slate-700 leading-normal italic bg-slate-50 p-2 rounded border border-slate-100">
                                          "{histTicket.description}"
                                        </p>

                                        {histTicket.coordinatorNotes && (
                                          <div className="mt-2 bg-blue-50 border border-blue-100 p-2 rounded">
                                            <p className="text-[9px] font-bold text-blue-600 uppercase tracking-wider">Wskazówki / Notatki koordynatora:</p>
                                            <p className="text-[10px] text-blue-900 leading-normal font-semibold">
                                              {histTicket.coordinatorNotes}
                                            </p>
                                          </div>
                                        )}

                                        {histTicket.solution && (
                                          <>
                                            <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Wykonane prace / Naprawa:</p>
                                            <p className="text-[11px] text-slate-800 leading-normal bg-emerald-50 border border-emerald-100 p-2 rounded">
                                              "{histTicket.solution}"
                                            </p>
                                          </>
                                        )}
                                      </div>

                                      <div className="border-t border-slate-100 pt-1.5 flex justify-between items-center text-[10px] text-slate-500 font-medium">
                                        <span>Serwisant: <strong className="text-slate-700">{histTechName}</strong></span>
                                        {histTicket.workTimeMinutes > 0 && (
                                          <span>Czas: <strong className="text-slate-700 font-mono">{histTicket.workTimeMinutes} min</strong></span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* EQUIPMENT DAMAGE & SERVICE PHOTO DOCUMENTATION BOX */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-white shadow-md space-y-3 mt-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2.5 bg-blue-600/30 text-blue-400 rounded-xl border border-blue-500/20">
                          <Camera className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-extrabold text-xs text-white uppercase tracking-wider flex items-center gap-2">
                            <span>Zdjęcia Uszkodzeń i Sprzętu</span>
                            <span className="bg-blue-600 text-white font-bold text-[9px] px-2 py-0.5 rounded-full">
                              {photos.length} {photos.length === 1 ? 'zdjęcie' : 'zdjęcia'}
                            </span>
                          </h4>
                          <p className="text-[10px] text-slate-400">
                            Zrób zdjęcie awarii przed lub po naprawie aparatem urządzenia
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsCameraModalOpen(true)}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs py-2 px-3.5 rounded-xl shadow cursor-pointer transition-all flex items-center gap-2 active:scale-95"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Aparat / Dodaj Zdjęcie</span>
                      </button>
                    </div>

                    {/* Gallery Grid */}
                    {photos.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                        {photos.map((pUrl, idx) => (
                          <div key={idx} className="group relative aspect-video bg-slate-950 border border-slate-800 rounded-lg overflow-hidden shadow-xs">
                            <img
                              src={pUrl}
                              alt={`Zdjęcie uszkodzenia ${idx + 1}`}
                              className="w-full h-full object-cover transition-transform group-hover:scale-105"
                              referrerPolicy="no-referrer"
                            />
                            <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => setPreviewPhotoUrl(pUrl)}
                                className="p-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full transition-transform active:scale-90 cursor-pointer"
                                title="Powiększ zdjęcie"
                              >
                                <ZoomIn className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(idx)}
                                className="p-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-full transition-transform active:scale-90 cursor-pointer"
                                title="Usuń zdjęcie"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <span className="absolute bottom-1 left-1 bg-black/80 text-[8px] font-bold text-slate-300 px-1.5 py-0.5 rounded border border-white/10">
                              #{idx + 1}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="border border-dashed border-slate-800 bg-slate-950/50 rounded-xl p-3 text-center text-[11px] text-slate-400 flex items-center justify-center gap-2">
                        <Camera className="w-4 h-4 text-slate-500" />
                        <span>Brak załączonych zdjęć uszkodzeń. Kliknij przycisk powyżej, aby użyć aparatu urządzenia.</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* PROTOCOL COMPLETION FORM (VISIBLE ONLY ON IN_PROGRESS) */}
                {activeTicket.status === 'IN_PROGRESS' && (
                  <form onSubmit={handleCompleteJob} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
                    <h4 className="font-bold text-sm border-b border-slate-100 pb-2 text-slate-900 flex items-center gap-1.5 font-display">
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                      Protokół Końcowy Zgłoszenia
                    </h4>

                    {/* Pomoc Zdalna Toggle for Technician */}
                    <div className="bg-violet-50/50 border border-violet-100 p-4 rounded-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="block text-xs font-bold text-violet-800">
                            Pomoc Zdalna (Naprawa bez wyjazdu)
                          </span>
                          <span className="block text-[10px] text-violet-600">
                            Zaznacz, jeśli sprawę rozwiązano przez telefon lub zdalnie
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTechIsRemoteHelp(!techIsRemoteHelp)}
                          className={`w-11 h-6 rounded-full transition-colors flex items-center p-0.5 cursor-pointer ${
                            techIsRemoteHelp ? 'bg-violet-600' : 'bg-slate-300'
                          }`}
                        >
                          <div className={`w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${
                            techIsRemoteHelp ? 'translate-x-5' : 'translate-x-0'
                          }`} />
                        </button>
                      </div>

                      {techIsRemoteHelp && (
                        <div className="space-y-3 pt-2.5 border-t border-violet-100/60">
                          <div>
                            <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                              Metoda pomocy zdalnej
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setTechRemoteHelpType('PHONE')}
                                className={`py-1.5 px-2 text-center text-[11px] font-bold rounded-md border transition-all cursor-pointer ${
                                  techRemoteHelpType === 'PHONE'
                                    ? 'bg-violet-600 text-white border-violet-700'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                }`}
                              >
                                Rozmowa telefoniczna
                              </button>
                              <button
                                type="button"
                                onClick={() => setTechRemoteHelpType('REMOTE_CONNECTION')}
                                className={`py-1.5 px-2 text-center text-[11px] font-bold rounded-md border transition-all cursor-pointer ${
                                  techRemoteHelpType === 'REMOTE_CONNECTION'
                                    ? 'bg-violet-600 text-white border-violet-700'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                }`}
                              >
                                Połączenie zdalne
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                              Krótkie szczegóły pomocy zdalnej (np. rozmowa z, IP PLC, AnyDesk)
                            </label>
                            <input
                              type="text"
                              value={techRemoteHelpDetails}
                              onChange={(e) => setTechRemoteHelpDetails(e.target.value)}
                              placeholder="np. zrestartowano sterownik, instrukcje telefoniczne"
                              className="w-full text-xs border border-violet-200 bg-white rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-violet-500/20 text-violet-950"
                            />
                          </div>
                          
                          <div className="p-2.5 bg-violet-100/30 rounded-lg text-[10px] text-violet-800 font-medium leading-normal">
                            💡 Ponieważ to naprawa zdalna, podpis klienta nie jest wymagany na obiekcie. Protokół zostanie zatwierdzony i podpisany jako "ZDALNIE".
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Rozwiązanie i wykonane czynności <span className="text-rose-500">*</span>
                      </label>
                      <textarea
                        required
                        rows={3}
                        value={solution}
                        onChange={(e) => setSolution(e.target.value)}
                        placeholder="Opisz co zostało naprawione, jakie części wymieniono..."
                        className="w-full text-xs border border-slate-200 bg-slate-50/50 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          Czas pracy (minut)
                        </label>
                        <input
                          type="number"
                          required
                          min={10}
                          step={10}
                          value={workTime}
                          onChange={(e) => setWorkTime(e.target.value)}
                          className="w-full text-xs border border-slate-200 bg-slate-50/50 rounded-lg p-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                          <Coins className="w-3 h-3 text-amber-600" />
                          Dystans dojazdu (km)
                        </label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={travelDistance}
                          onChange={(e) => setTravelDistance(e.target.value)}
                          className="w-full text-xs border border-slate-200 bg-slate-50/50 rounded-lg p-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                          Inne koszty (PLN)
                        </label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={customServiceCost}
                          onChange={(e) => setCustomServiceCost(e.target.value)}
                          placeholder="np. nocleg, parking"
                          className="w-full text-xs border border-slate-200 bg-slate-50/50 rounded-lg p-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Miejscowość sporządzenia
                        </label>
                        <input
                          type="text"
                          required
                          value={protocolLocation}
                          onChange={(e) => setProtocolLocation(e.target.value)}
                          placeholder="np. Warszawa"
                          className="w-full text-xs border border-slate-200 bg-slate-50/50 rounded-lg p-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Data sporządzenia
                        </label>
                        <input
                          type="date"
                          required
                          value={protocolDate}
                          onChange={(e) => setProtocolDate(e.target.value)}
                          className="w-full text-xs border border-slate-200 bg-slate-50/50 rounded-lg p-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>
                    </div>

                    {/* SPARE PARTS SELECTOR & LIST */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2">
                        <Wrench className="w-4 h-4 text-blue-600" />
                        <span className="text-xs font-bold text-slate-900">Użyte Części Zamienne z bazy</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <div className="sm:col-span-8">
                          <select
                            value={selectedPartId}
                            onChange={(e) => setSelectedPartId(e.target.value)}
                            className="w-full text-xs border border-slate-200 bg-white rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium text-slate-950"
                          >
                            <option value="">-- Wybierz część zamienną --</option>
                            {(spareParts || []).map((part) => (
                              <option key={part.id} value={part.id}>
                                {part.name} (SKU: {part.sku}) - {part.priceNetto.toFixed(2)} PLN/{part.unit || 'szt.'} [stan: {part.stock || 0}]
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <input
                            type="number"
                            min="1"
                            value={selectedPartQty}
                            onChange={(e) => setSelectedPartQty(e.target.value)}
                            placeholder="Ilość"
                            className="w-full text-xs border border-slate-200 bg-white rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-center font-medium text-slate-950"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <button
                            type="button"
                            onClick={handleAddUsedPart}
                            disabled={!selectedPartId}
                            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Dodaj
                          </button>
                        </div>
                      </div>

                      {/* Chosen used parts table */}
                      {usedParts.length > 0 ? (
                        <div className="overflow-x-auto border border-slate-100 rounded-lg bg-white mt-2">
                          <table className="w-full text-left text-[11px] border-collapse">
                            <thead>
                              <tr className="bg-slate-50/80 border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider text-[8px]">
                                <th className="py-1.5 px-2">Część (SKU)</th>
                                <th className="py-1.5 px-2 text-right">Cena Netto</th>
                                <th className="py-1.5 px-2 text-center">Ilość</th>
                                <th className="py-1.5 px-2 text-right">Suma Netto</th>
                                <th className="py-1.5 px-2 text-right">Usuń</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                              {usedParts.map((item) => {
                                const itemPrice = isWarranty 
                                  ? (item.purchasePriceNetto !== undefined && item.purchasePriceNetto > 0 ? item.purchasePriceNetto : item.priceNetto)
                                  : item.priceNetto;
                                const itemValue = itemPrice * item.quantity;

                                return (
                                  <tr key={item.partId} className="hover:bg-slate-50/50">
                                    <td className="py-2 px-2 font-bold text-slate-900">{item.name} <span className="text-slate-400 font-mono text-[9px]">({item.sku})</span></td>
                                    <td className="py-2 px-2 text-right text-slate-900 font-semibold">
                                      {itemPrice.toFixed(2)} PLN
                                      {isWarranty && <span className="text-[8px] text-slate-400 block font-normal">(zakup / gwarancja)</span>}
                                    </td>
                                    <td className="py-2 px-2 text-center">
                                      <div className="flex items-center justify-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleUpdateUsedPartQty(item.partId, -1)}
                                          className="w-4 h-4 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded flex items-center justify-center text-[11px] cursor-pointer"
                                        >
                                          -
                                        </button>
                                        <span className="font-bold font-mono text-xs">{item.quantity} {item.unit || 'szt.'}</span>
                                        <button
                                          type="button"
                                          onClick={() => handleUpdateUsedPartQty(item.partId, 1)}
                                          className="w-4 h-4 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded flex items-center justify-center text-[11px] cursor-pointer"
                                        >
                                          +
                                        </button>
                                      </div>
                                    </td>
                                    <td className="py-2 px-2 text-right font-bold text-blue-600">{itemValue.toFixed(2)} PLN</td>
                                    <td className="py-2 px-2 text-right">
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveUsedPart(item.partId)}
                                        className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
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
                      ) : (
                        <p className="text-[10px] text-slate-400 text-center py-2 italic font-medium">
                          Brak wybranych części zamiennych. Wprowadź pozycje powyżej jeśli były wykorzystane.
                        </p>
                      )}
                    </div>

                    {/* DETAILED COST SUMMARY BOX */}
                    <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-4 space-y-2.5 text-xs font-medium text-slate-700">
                      <div className="flex items-center gap-1 border-b border-blue-150 pb-1.5">
                        <Coins className="w-4 h-4 text-blue-600" />
                        <span className="font-bold text-slate-900">Szczegółowa kalkulacja kosztów (VAT 23%):</span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span>Robocizna ({workTime} min x {(technician.hourlyRate).toFixed(2)} PLN/h):</span>
                        <span className="font-mono">{calculatedLaborCost.toFixed(2)} PLN</span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span>Dojazd ({travelDistance} km x 2.00 PLN/km):</span>
                        <span className="font-mono">{calculatedTravelCost.toFixed(2)} PLN</span>
                      </div>

                      <div className="flex justify-between">
                        <span>Części zamienne netto:</span>
                        <span className="font-mono">{calculatedPartsCost.toFixed(2)} PLN</span>
                      </div>

                      {Number(customServiceCost) > 0 && (
                        <div className="flex justify-between">
                          <span>Inne koszty netto:</span>
                          <span className="font-mono">{Number(customServiceCost).toFixed(2)} PLN</span>
                        </div>
                      )}

                      <div className="h-px bg-blue-100 my-1" />

                      <div className="flex justify-between text-slate-900 font-bold">
                        <span>SUMA NETTO:</span>
                        <span className="font-mono">{calculatedTotalNetto.toFixed(2)} PLN</span>
                      </div>

                      <div className="flex justify-between text-[11px] text-slate-500 font-bold">
                        <span>Podatek VAT (23%):</span>
                        <span className="font-mono">{(calculatedTotalNetto * 0.23).toFixed(2)} PLN</span>
                      </div>

                      <div className="flex justify-between text-blue-900 font-extrabold text-sm border-t border-blue-100/70 pt-1.5">
                        <span>ŁĄCZNIE BRUTTO:</span>
                        <span className="font-mono text-blue-700">{calculatedTotalBrutto.toFixed(2)} PLN</span>
                      </div>
                    </div>

                    {/* Preview & PDF Report Buttons */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setShowProtocolPreview(true)}
                        className="bg-slate-800 hover:bg-slate-900 text-white py-2.5 px-3 rounded-lg text-xs font-bold shadow transition-colors cursor-pointer flex items-center justify-center gap-1.5 uppercase tracking-wider"
                      >
                        <FileText className="w-4 h-4 text-blue-400" />
                        Podgląd protokołu
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const activeDraftTicket: Ticket = {
                            ...activeTicket,
                            solution: solution,
                            workTimeMinutes: Number(workTime) || 0,
                            travelDistance: Number(travelDistance) || 0,
                            customServiceCost: Number(customServiceCost) || 0,
                            usedParts: usedParts,
                            signature: signature,
                            serviceType: isWarranty ? 'WARRANTY' : (activeTicket.serviceType || 'POST_WARRANTY')
                          };
                          generateStructuredPDFReport(activeDraftTicket, technician, spareParts);
                        }}
                        className="bg-blue-600 hover:bg-blue-700 text-white py-2.5 px-3 rounded-lg text-xs font-bold shadow transition-colors cursor-pointer flex items-center justify-center gap-1.5 uppercase tracking-wider"
                      >
                        <Download className="w-4 h-4" />
                        Generuj PDF
                      </button>
                    </div>

                    {/* Upload on-site completed documentation photo */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                        <span>Zdjęcia uszkodzeń i wykonanych prac ({photos.length})</span>
                        <span className="text-[9px] text-blue-600 font-semibold">Aparat na żywo</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsCameraModalOpen(true)}
                        className="w-full border-2 border-dashed border-blue-300 bg-blue-50/60 hover:bg-blue-100/80 rounded-xl p-3 flex items-center justify-center gap-2 text-xs text-blue-900 font-bold transition-all cursor-pointer shadow-2xs active:scale-[0.99]"
                      >
                        <Camera className="w-5 h-5 text-blue-600" />
                        <span>Otwórz Aparat Urządzenia (Rób Zdjęcie Uszkodzenia)</span>
                      </button>

                      {photos.length > 0 && (
                        <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 border border-slate-200 p-2.5 rounded-xl bg-slate-50">
                          {photos.map((p, idx) => (
                            <div key={idx} className="group relative aspect-video bg-slate-900 rounded-lg overflow-hidden shadow-xs border border-slate-200">
                              <img src={p} alt={`Dokumentacja ${idx + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                              <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPreviewPhotoUrl(p)}
                                  className="p-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full transition-transform active:scale-90 cursor-pointer"
                                  title="Powiększ"
                                >
                                  <ZoomIn className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemovePhoto(idx)}
                                  className="p-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-full transition-transform active:scale-90 cursor-pointer"
                                  title="Usuń"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Touch Signature pad */}
                    {!techIsRemoteHelp ? (
                      <SignaturePad
                        onSave={(base64) => setSignature(base64)}
                        defaultValue={signature}
                      />
                    ) : (
                      <div className="border border-dashed border-violet-250 bg-violet-50/30 rounded-xl p-4 text-center space-y-1">
                        <p className="text-xs font-extrabold text-violet-800">Podpis klienta pominięty</p>
                        <p className="text-[10px] text-slate-500 font-medium">Zatwierdzenie zdalne przez technika zastępuje fizyczny podpis na obiekcie.</p>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={completing || !solution.trim() || (!techIsRemoteHelp && !signature)}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold py-3 px-4 rounded-lg shadow-sm cursor-pointer flex items-center justify-center gap-1.5 uppercase tracking-wider transition-colors"
                    >
                      {completing ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <>
                          <span>Zatwierdź i Wyślij Protokół</span>
                          <CheckCircle2 className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4 shadow-sm">
                <div className="w-12 h-12 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center mx-auto animate-bounce">
                  <Briefcase className="w-6 h-6 text-slate-400" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm font-display">Brak aktywnych zadań</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">Nie przydzielono Ci w tej chwili żadnego aktywnego zgłoszenia serwisowego. Odpocznij chwilę lub zgłoś się do Koordynatora!</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MY COMPLETED TICKETS */}
        {activeTab === 'my-completed' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <h3 className="font-bold text-sm text-slate-950 flex items-center gap-2 font-display">
                <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600" />
                <span>Zrealizowane przeze mnie ({myCompletedCount})</span>
              </h3>
              <p className="text-xs text-slate-500">
                Oto spis zgłoszeń serwisowych pomyślnie zrealizowanych przez Ciebie i gotowych do ostatecznego rozliczenia.
              </p>
            </div>

            {/* Completed tickets search option */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search className="w-4 h-4 text-slate-400" />
                </span>
                <input
                  type="text"
                  value={mySearch}
                  onChange={(e) => setMySearch(e.target.value)}
                  placeholder="Wyszukaj w zrealizowanych (firma, adres, usterka)..."
                  className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 bg-slate-50 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="space-y-3">
              {myCompletedTickets.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                  Brak zarejestrowanych zrealizowanych prac w Twojej historii.
                </div>
              ) : filteredMyCompletedTickets.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                  Brak zgłoszeń spełniających kryteria wyszukiwania.
                </div>
              ) : (
                filteredMyCompletedTickets.map(t => {
                  const isExpanded = expandedTicketId === t.id;
                  return (
                    <div key={t.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3 transition-all hover:border-slate-300">
                      <div className="flex justify-between items-start gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                              {t.id}
                            </span>
                            <span className="font-mono text-[9px] text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-100 font-bold" title="Identyfikator zgłoszenia">
                              {getTicketIdentificationNumber(t)}
                            </span>
                            <span className="font-mono text-[9px] text-slate-600 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200/60 font-semibold" title="Numer seryjny maszyny">
                              S/N: {getTicketSerialNumber(t)}
                            </span>
                            {t.serviceType && (
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${getServiceTypeBadgeColor(t.serviceType)}`}>
                                {getServiceTypeLabel(t.serviceType)}
                              </span>
                            )}
                          </div>
                          <h4 className="font-bold text-sm text-slate-950 font-display leading-tight">{t.companyName}</h4>
                          <p className="text-[10px] text-slate-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            {t.address}
                          </p>
                        </div>

                        <div className="text-right text-[10px] text-slate-400 shrink-0 space-y-1">
                          <p className="font-semibold flex items-center gap-1 justify-end">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {formatDate(t.updatedAt || t.createdAt)}
                          </p>
                          <span className="inline-block px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 font-extrabold text-[9px]">
                            Wykonano
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-2 flex items-center justify-between text-xs">
                        <p className="text-[10px] text-slate-500 italic line-clamp-1 max-w-[70%]">
                          Rozwiązanie: "{t.solution || 'Brak wpisu'}"
                        </p>
                        <button
                          onClick={() => setExpandedTicketId(isExpanded ? null : t.id)}
                          className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              <span>Zwiń</span>
                              <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              <span>Szczegóły</span>
                              <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="bg-slate-50 border border-slate-150 rounded-lg p-3 text-xs space-y-2.5 animate-fade-in">
                          <div>
                            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Twój opis wykonanych prac:</p>
                            <p className="text-slate-800 font-semibold mt-0.5 italic bg-white p-2.5 rounded border border-slate-200">
                              "{t.solution}"
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-500 font-semibold">
                            <p className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              Czas: <span className="text-slate-900 font-mono font-bold">{t.workTimeMinutes || 0} min</span>
                            </p>
                            <p className="flex items-center gap-1">
                              <Coins className="w-3.5 h-3.5 text-emerald-600" />
                              Materiały: <span className="text-slate-900 font-mono font-bold">{t.materialsCost || 0} PLN</span>
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setViewingProtocolTicket(t)}
                              className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold py-2 px-3 rounded-lg border border-slate-200 transition-colors cursor-pointer flex items-center justify-center gap-1"
                            >
                              <FileText className="w-3.5 h-3.5 text-blue-600" />
                              Pokaż protokół
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const techObj = technicians.find(tc => tc.id === t.assignedTechnicianId) || technician;
                                generateStructuredPDFReport(t, techObj, spareParts);
                              }}
                              className="bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold py-2 px-3 rounded-lg shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Raport PDF
                            </button>
                          </div>

                          {t.attachments && t.attachments.length > 0 && (
                            <div>
                              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mb-1">Zdjęcia dokumentacyjne:</p>
                              <div className="grid grid-cols-3 gap-1.5">
                                {t.attachments.map((img, idx) => (
                                  <div key={idx} className="aspect-video rounded overflow-hidden border border-slate-200 bg-white">
                                    <img src={img} alt="Zrealizowane prace" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {t.clientFeedback && (
                            <div className="border-t border-slate-200/60 pt-2">
                              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider text-amber-600">Ocena od odbiorcy:</p>
                              <div className="flex items-center gap-1 mt-0.5">
                                <span className="text-amber-500 font-bold text-xs">{'★'.repeat(t.rating || 0)}{'☆'.repeat(5 - (t.rating || 0))}</span>
                                <span className="text-slate-700 italic">"{t.clientFeedback}"</span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 3: GLOBAL COMPLETED SERVICES HISTORY (WORK VERIFICATION ENGINE) */}
        {activeTab === 'global-history' && (
          <div className="space-y-4">
            
            {/* Context instruction header */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <h3 className="font-bold text-sm text-slate-950 flex items-center gap-2 font-display">
                <History className="w-4.5 h-4.5 text-blue-600" />
                <span>Weryfikacja Historyczna Prac</span>
              </h3>
              <p className="text-xs text-slate-500">
                Wyszukuj i analizuj historię serwisów (także innych techników) w celu weryfikacji wcześniejszych zgłoszeń na danym obiekcie.
              </p>
            </div>

            {/* Machine Serial Number Verification Tool */}
            <div className="bg-slate-900 border border-slate-800 text-white rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-600 rounded-lg shrink-0">
                  <Smartphone className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h4 className="text-sm font-bold tracking-tight">Weryfikator konkretnej maszyny po S/N</h4>
                  <p className="text-[10px] text-slate-400">Wpisz 4 cyfry zlecenia oraz rok produkcji, np. <span className="font-mono text-blue-400 font-bold">10322026</span></p>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={verifySerialNumber}
                  onChange={(e) => setVerifySerialNumber(e.target.value)}
                  placeholder="Weryfikuj S/N (np. 10322026 lub 1032)..."
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
                {verifySerialNumber && (
                  <button
                    onClick={() => setVerifySerialNumber('')}
                    className="bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs font-bold px-3 py-2 rounded-lg transition-colors cursor-pointer"
                  >
                    Wyczyść
                  </button>
                )}
              </div>

              <AnimatePresence>
                {verifySerialNumber.trim() && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="bg-slate-850/50 border border-slate-800 rounded-lg p-3 space-y-3 overflow-hidden"
                  >
                    <h5 className="text-xs font-bold text-blue-400 flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5" />
                      Wyniki weryfikacji dla zapytania "{verifySerialNumber}":
                    </h5>

                    {verifiedTickets.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">Brak maszyn/zleceń o tym numerze seryjnym w bazie serwisowej.</p>
                    ) : (
                      <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                        {/* Show general info about the machine */}
                        <div className="bg-slate-800 p-2.5 rounded border border-slate-700 text-[11px] space-y-1">
                          <p className="font-bold text-white flex items-center justify-between flex-wrap gap-1">
                            <span>Maszyna S/N: <strong className="text-blue-400 font-mono">{getTicketSerialNumber(verifiedTickets[0])}</strong></span>
                            <span className="text-[9px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded uppercase font-semibold">
                              Klient: {verifiedTickets[0].companyName}
                            </span>
                          </p>
                          <p className="text-slate-300"><span className="text-slate-400">Adres:</span> {verifiedTickets[0].address}</p>
                          <p className="text-slate-300"><span className="text-slate-400">Kontakt:</span> {verifiedTickets[0].contactPhone}</p>
                        </div>

                        <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Historia i zgłaszane problemy:</p>
                        <div className="space-y-2">
                          {verifiedTickets.map(vt => {
                            const vtTechName = getTechName(vt.assignedTechnicianId);
                            return (
                              <div key={vt.id} className="bg-slate-800/80 border border-slate-750 rounded p-2.5 text-xs space-y-1.5">
                                <div className="flex justify-between items-center text-[10px] flex-wrap gap-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono font-bold text-blue-400 bg-blue-950/50 px-1.5 py-0.5 rounded border border-blue-900/40">{vt.id}</span>
                                    <span className="font-mono text-[9px] text-purple-300 bg-purple-950/30 px-1.5 py-0.5 rounded border border-purple-900/30 font-bold" title="Identyfikator zgłoszenia">
                                      {getTicketIdentificationNumber(vt)}
                                    </span>
                                  </div>
                                  <span className="text-slate-400">{formatDate(vt.updatedAt || vt.createdAt)}</span>
                                </div>
                                <p className="text-slate-300 italic"><span className="text-slate-400 font-semibold not-italic">Problem:</span> "{vt.description}"</p>
                                {vt.solution ? (
                                  <p className="text-emerald-300 bg-emerald-950/20 p-1.5 rounded border border-emerald-900/30"><span className="text-emerald-400 font-semibold">Wykonane prace:</span> "{vt.solution}"</p>
                                ) : (
                                  <p className="text-amber-300 bg-amber-950/20 p-1.5 rounded border border-amber-900/30"><span className="text-amber-400 font-semibold">Bieżący status:</span> {vt.status === 'IN_PROGRESS' ? 'W naprawie' : 'Oczekuje'}</p>
                                )}
                                <div className="flex justify-between text-[9px] text-slate-400">
                                  <span>Serwisant: <strong>{vtTechName}</strong></span>
                                  {vt.workTimeMinutes > 0 && <span>Czas: {vt.workTimeMinutes} min</span>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Live Search and Filter form */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search className="w-4 h-4 text-slate-400" />
                </span>
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Filtruj (firma, adres, usterka, nr)..."
                  className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 bg-slate-50 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Typ zgłoszenia:</label>
                  <select
                    value={historyTypeFilter}
                    onChange={(e) => setHistoryTypeFilter(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700 font-bold"
                  >
                    <option value="ALL">Wszystkie typy</option>
                    <option value="WARRANTY">Gwarancja</option>
                    <option value="POST_WARRANTY">Pogwarancyjny</option>
                    <option value="PERIODIC_INSPECTION">Przegląd okresowy</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Technik:</label>
                  <select
                    value={historyTechFilter}
                    onChange={(e) => setHistoryTechFilter(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700 font-bold"
                  >
                    <option value="ALL">Wszyscy technicy</option>
                    <option value="OTHERS">Inni serwisanci</option>
                    <option value="MY">Tylko moje</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Results feed */}
            <div className="space-y-3">
              {filteredGlobalHistory.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500 shadow-sm">
                  Nie znaleziono zamkniętych zgłoszeń w bazie spełniających te filtry.
                </div>
              ) : (
                filteredGlobalHistory.map(t => {
                  const isExpanded = expandedTicketId === t.id;
                  const techName = getTechName(t.assignedTechnicianId);
                  const isMyWork = t.assignedTechnicianId === technician.id;
                  
                  return (
                    <div key={t.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3 transition-all hover:border-slate-300">
                      <div className="flex justify-between items-start gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                              {t.id}
                            </span>
                            {t.serviceType && (
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${getServiceTypeBadgeColor(t.serviceType)}`}>
                                {getServiceTypeLabel(t.serviceType)}
                              </span>
                            )}
                          </div>
                          <h4 className="font-bold text-sm text-slate-950 font-display leading-tight">{t.companyName}</h4>
                          <p className="text-[10px] text-slate-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            {t.address}
                          </p>
                        </div>

                        <div className="text-right text-[10px] text-slate-400 shrink-0 space-y-1">
                          <p className="font-semibold flex items-center gap-1 justify-end">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {formatDate(t.updatedAt || t.createdAt)}
                          </p>
                          <span className={`inline-block px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${
                            isMyWork 
                              ? 'bg-blue-50 text-blue-700 border border-blue-150' 
                              : 'bg-amber-50 text-amber-700 border border-amber-150'
                          }`}>
                            {isMyWork ? 'Moje' : techName}
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-2 flex items-center justify-between text-xs">
                        <p className="text-[10px] text-slate-500 italic line-clamp-1 max-w-[70%]">
                          Awaria: "{t.description}"
                        </p>
                        <button
                          onClick={() => setExpandedTicketId(isExpanded ? null : t.id)}
                          className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              <span>Zwiń</span>
                              <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              <span>Szczegóły</span>
                              <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="bg-slate-50 border border-slate-150 rounded-lg p-3 text-xs space-y-2.5 animate-fade-in">
                          <div>
                            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Opis pierwotnego problemu:</p>
                            <p className="text-slate-700 mt-0.5 leading-relaxed bg-white p-2.5 rounded border border-slate-200">
                              {t.description}
                            </p>
                          </div>

                          <div className="border-t border-slate-200/50 pt-2">
                            <p className="text-[9px] text-emerald-700 font-bold uppercase tracking-wider">Zastosowane rozwiązanie serwisowe:</p>
                            <p className="text-slate-800 font-bold mt-0.5 leading-relaxed bg-emerald-50 border border-emerald-100 p-2.5 rounded italic">
                              "{t.solution || 'Brak wpisanego opisu rozwiązania.'}"
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-2 border-t border-slate-200/50 pt-2 text-[10px] text-slate-500 font-semibold">
                            <p>Wykonawca: <strong className="text-slate-900 font-medium">{techName}</strong></p>
                            <p>Czas pracy: <strong className="text-slate-900 font-mono">{t.workTimeMinutes || 0} min</strong></p>
                          </div>

                          {t.attachments && t.attachments.length > 0 && (
                            <div className="border-t border-slate-200/50 pt-2">
                              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mb-1">Zdjęcia z tamtych prac:</p>
                              <div className="grid grid-cols-3 gap-1.5">
                                {t.attachments.map((img, i) => (
                                  <div key={i} className="aspect-video rounded overflow-hidden border border-slate-200 bg-white">
                                    <img src={img} alt="Dokumentacja fotograficzna" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {t.clientFeedback && (
                            <div className="border-t border-slate-200/50 pt-2">
                              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider text-amber-600">Ocena i feedback klienta:</p>
                              <div className="flex items-center gap-1 mt-0.5 bg-amber-500/5 p-2 rounded border border-amber-500/10">
                                <span className="text-amber-500 font-bold text-xs">{'★'.repeat(t.rating || 0)}{'☆'.repeat(5 - (t.rating || 0))}</span>
                                <p className="text-slate-700 italic ml-1">"{t.clientFeedback}"</p>
                              </div>
                            </div>
                          )}

                          <div className="border-t border-slate-200/50 pt-2.5 flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setViewingProtocolTicket(t)}
                              className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold py-1.5 px-3 rounded-lg border border-slate-200 transition-colors cursor-pointer flex items-center justify-center gap-1"
                            >
                              <FileText className="w-3.5 h-3.5 text-blue-600" />
                              Protokół
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const techObj = technicians.find(tc => tc.id === t.assignedTechnicianId) || technician;
                                generateStructuredPDFReport(t, techObj, spareParts);
                              }}
                              className="bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold py-1.5 px-3 rounded-lg shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Pobierz Raport PDF
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 4: MAP VIEW */}
        {activeTab === 'map' && (
          <div className="space-y-4 animate-fade-in pb-10">
            {/* Quick Map Intro Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
                  <MapIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider font-display">Mapa Zgłoszeń i Nawigacja</h3>
                  <p className="text-[10px] text-slate-500 font-medium">Lokalizuj swoje zlecenia, sprawdzaj nieprzypisane w okolicy i wyznaczaj trasy.</p>
                </div>
              </div>
            </div>

            {/* Floating Filter Selector */}
            <div className="bg-white border border-slate-200 rounded-xl p-2 shadow-xs grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => {
                  setMapFilter('MY');
                  setSelectedMapTicket(null);
                }}
                className={`py-2 px-1 text-center text-[10px] font-extrabold rounded-lg border transition-all cursor-pointer ${
                  mapFilter === 'MY'
                    ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                    : 'bg-white text-slate-600 border-transparent hover:bg-slate-50'
                }`}
              >
                Moje przypisane
              </button>
              <button
                type="button"
                onClick={() => {
                  setMapFilter('UNASSIGNED');
                  setSelectedMapTicket(null);
                }}
                className={`py-2 px-1 text-center text-[10px] font-extrabold rounded-lg border transition-all cursor-pointer ${
                  mapFilter === 'UNASSIGNED'
                    ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
                    : 'bg-white text-slate-600 border-transparent hover:bg-slate-50'
                }`}
              >
                Nieprzypisane
              </button>
              <button
                type="button"
                onClick={() => {
                  setMapFilter('ALL');
                  setSelectedMapTicket(null);
                }}
                className={`py-2 px-1 text-center text-[10px] font-extrabold rounded-lg border transition-all cursor-pointer ${
                  mapFilter === 'ALL'
                    ? 'bg-slate-800 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-600 border-transparent hover:bg-slate-50'
                }`}
              >
                Wszystkie aktywne
              </button>
            </div>

            {/* Quick GPS Refresh Bar on Map */}
            <div className="flex items-center justify-between p-2.5 bg-blue-50/80 border border-blue-200/60 rounded-xl text-xs text-blue-900 font-medium">
              <div className="flex items-center gap-2">
                <Navigation className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="font-bold text-[11px]">
                  Baza: {technician.currentLocation?.address || 'Brak'} ({technician.currentLocation?.lat ?? '—'}, {technician.currentLocation?.lng ?? '—'})
                </span>
              </div>
              <button
                type="button"
                onClick={handleFetchDeviceGps}
                disabled={isFetchingGps}
                className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg font-bold text-[10px] flex items-center gap-1 cursor-pointer transition-colors"
              >
                {isFetchingGps ? (
                  <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <Navigation className="w-3 h-3" />
                )}
                <span>Odśwież GPS</span>
              </button>
            </div>

            {/* Map Component Container */}
            <TechnicianMap
              tickets={tickets}
              technician={technician}
              mapFilter={mapFilter}
              selectedTicket={selectedMapTicket}
              onSelectTicket={(ticket) => {
                setSelectedMapTicket(ticket);
                setApplySuccess(false);
              }}
            />

            {/* Ticket Bottom Drawer / Info Card */}
            {selectedMapTicket ? (
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3.5 animate-slide-up">
                <div className="flex justify-between items-start gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-bold text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                        {selectedMapTicket.id}
                      </span>
                      {selectedMapTicket.serviceType && (
                        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded border ${getServiceTypeBadgeColor(selectedMapTicket.serviceType)}`}>
                          {getServiceTypeLabel(selectedMapTicket.serviceType)}
                        </span>
                      )}
                      {selectedMapTicket.priority === 'CRITICAL' && (
                        <span className="text-[8px] font-bold bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded">
                          PILNE
                        </span>
                      )}
                    </div>
                    <h4 className="font-bold text-sm text-slate-950 leading-tight font-display">{selectedMapTicket.companyName}</h4>
                    <p className="text-[10px] text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span>{selectedMapTicket.address}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedMapTicket(null)}
                    className="text-[10px] font-bold text-slate-400 hover:text-slate-600 p-1 bg-slate-50 border border-slate-150 rounded"
                  >
                    Zamknij X
                  </button>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg text-[11px] text-slate-600 italic">
                  "{selectedMapTicket.description}"
                </div>

                {/* Google Maps Route Button */}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(selectedMapTicket.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold py-2.5 px-4 rounded-lg shadow-sm cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wider transition-all"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Wyznacz trasę (Google Maps)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                {/* Assignment Application Section for Unassigned Ticket */}
                {(selectedMapTicket.assignedTechnicianId === null || selectedMapTicket.status === 'NEW') && (
                  <div className="pt-3.5 border-t border-dashed border-slate-200 space-y-3">
                    <div className="bg-violet-50 border border-violet-150 rounded-lg p-3 space-y-1.5">
                      <p className="text-[10px] font-bold text-violet-800 uppercase tracking-wider flex items-center gap-1">
                        <span className="w-2 h-2 bg-violet-600 rounded-full animate-ping"></span>
                        Zgłoszenie wolne do wzięcia!
                      </p>
                      <p className="text-[10px] text-violet-700 font-medium leading-relaxed">
                        To zgłoszenie nie jest przypisane do żadnego serwisanta. Jeśli jesteś w okolicy, wyślij zgłoszenie chęci obsługi do koordynatora.
                      </p>
                    </div>

                    {applySuccess ? (
                      <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-lg text-xs font-bold flex items-center gap-1.5 animate-fadeIn">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Pomyślnie wysłano zgłoszenie chęci wykonania do koordynatora!</span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <label className="block text-[9px] font-extrabold text-slate-500 uppercase tracking-wider">
                          Krótka wiadomość do koordynatora
                        </label>
                        <textarea
                          rows={2}
                          value={applyMessage}
                          onChange={(e) => setApplyMessage(e.target.value)}
                          placeholder="np. Jestem 5km stąd, mogę tam podjechać po aktualnym zleceniu."
                          className="w-full text-xs border border-slate-200 rounded-lg p-2 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800"
                        />
                        <button
                          type="button"
                          disabled={isSubmittingApply}
                          onClick={() => handleApplyForTicket(selectedMapTicket)}
                          className="w-full bg-violet-600 hover:bg-violet-700 disabled:bg-slate-150 disabled:text-slate-400 text-white text-[11px] font-extrabold py-2.5 px-4 rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-2 uppercase tracking-widest transition-all"
                        >
                          {isSubmittingApply ? (
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" />
                              <span>Zgłoś chęć podjęcia zlecenia</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-8 text-center space-y-1.5">
                <MapPin className="w-6 h-6 text-slate-400 mx-auto" />
                <p className="text-xs font-bold text-slate-800">Kliknij znacznik na mapie</p>
                <p className="text-[10px] text-slate-500">Wybierz dowolną pinezkę na mapie, aby wyznaczyć trasę lub zgłosić gotowość podjęcia wolnego zlecenia.</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: TECHNICIAN SETTINGS & VIEW CUSTOMIZATION PANEL */}
        {activeTab === 'settings' && (
          <div className="space-y-6 animate-fadeIn pb-12">
            
            {/* Header Profile Badge */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-800 text-white p-5 rounded-2xl shadow-md border border-slate-700 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full filter blur-2xl pointer-events-none"></div>
              <div className="flex items-center gap-3.5 relative z-10">
                <div className="w-12 h-12 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center shrink-0 shadow-inner">
                  <User className="w-6 h-6 text-blue-300" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold font-display text-white">{profileName || technician.name}</h2>
                    <span className="text-[9px] font-bold uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-400/30 px-2 py-0.5 rounded-full">
                      Serwisant PGCNC
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 font-medium">{profileEmail || technician.email}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5 font-mono">ID: {technician.id} • Tel: {profilePhone || technician.phone}</p>
                </div>
              </div>

              {/* Quick Status Switches */}
              <div className="mt-4 pt-3.5 border-t border-slate-700/80">
                <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-2">Szybka zmiana statusu w terenie:</p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickStatusChange('AVAILABLE')}
                    className={`py-2 px-2 rounded-xl text-[10px] font-bold transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                      profileStatus === 'AVAILABLE'
                        ? 'bg-emerald-500 text-white border-emerald-400 shadow-xs'
                        : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse"></span>
                    <span>Dostępny</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickStatusChange('ON_SITE')}
                    className={`py-2 px-2 rounded-xl text-[10px] font-bold transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                      profileStatus === 'ON_SITE'
                        ? 'bg-amber-500 text-white border-amber-400 shadow-xs'
                        : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-200"></span>
                    <span>Na obiekcie</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickStatusChange('OFFLINE')}
                    className={`py-2 px-2 rounded-xl text-[10px] font-bold transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                      profileStatus === 'OFFLINE'
                        ? 'bg-rose-600 text-white border-rose-500 shadow-xs'
                        : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-rose-300"></span>
                    <span>Niedostępny</span>
                  </button>
                </div>
              </div>
            </div>

            {/* SECTION A: WIDOK I APLIKACJA (View Customization & Layout Settings) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Sliders className="w-5 h-5 text-blue-600 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-display">Dostosowanie Widoku Aplikacji</h3>
                  <p className="text-[11px] text-slate-500">Ustawienia wyświetlania, układu kart i alertów</p>
                </div>
              </div>

              {/* View Compactness / Layout */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">Układ kart zleceń:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setViewLayout('detailed');
                      localStorage.setItem('pgcnc_tech_view_layout', 'detailed');
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      viewLayout === 'detailed'
                        ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold ring-1 ring-blue-500/30'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Grid className="w-4 h-4 text-blue-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold">Pełne karty</p>
                      <p className="text-[10px] text-slate-500 font-normal">Standardowy widok z informacjami</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setViewLayout('compact');
                      localStorage.setItem('pgcnc_tech_view_layout', 'compact');
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      viewLayout === 'compact'
                        ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold ring-1 ring-blue-500/30'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <List className="w-4 h-4 text-blue-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold">Zwięzła lista</p>
                      <p className="text-[10px] text-slate-500 font-normal">Kompaktowy podgląd w terenie</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* High Contrast Mode Toggle */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="space-y-0.5 pr-2">
                  <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                    Tryb wysokiego kontrastu (Słońce w terenie)
                  </p>
                  <p className="text-[10px] text-slate-500">Mocniejsze krawędzie i wysoki kontrast widoczny w pełnym słońcu.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !highContrast;
                    setHighContrast(next);
                    localStorage.setItem('pgcnc_tech_high_contrast', String(next));
                  }}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 flex items-center shrink-0 cursor-pointer ${
                    highContrast ? 'bg-blue-600 justify-end' : 'bg-slate-300 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-md"></span>
                </button>
              </div>

              {/* Default Landing Tab & Sorting */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Domyślna zakładka po zalogowaniu:</label>
                  <select
                    value={defaultLandingTab}
                    onChange={(e) => {
                      setDefaultLandingTab(e.target.value);
                      localStorage.setItem('pgcnc_tech_default_tab', e.target.value);
                    }}
                    className="w-full text-xs font-medium border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="current">📱 Aktywne zgłoszenie</option>
                    <option value="my-completed">✅ Moje wykonane zlecenia</option>
                    <option value="global-history">🔍 Weryfikacja bazy maszyn</option>
                    <option value="map">🗺️ Mapa serwisowa zgłoszeń</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Domyślne sortowanie zgłoszeń:</label>
                  <select
                    value={defaultSorting}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      setDefaultSorting(val);
                      localStorage.setItem('pgcnc_tech_sorting', val);
                    }}
                    className="w-full text-xs font-medium border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="priority">🚨 Priorytet (Pilne najpierw)</option>
                    <option value="newest">📅 Data zgłoszenia (Najnowsze)</option>
                    <option value="address">📍 Nazwa firmy / Miejscowość</option>
                  </select>
                </div>
              </div>

              {/* Sound Notifications Toggle */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="space-y-0.5 pr-2">
                  <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-blue-600 shrink-0" />
                    Sygnał dźwiękowy nowych zgłoszeń
                  </p>
                  <p className="text-[10px] text-slate-500">Dźwiękowy sygnał informujący o przydzieleniu nowego zlecenia.</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={playTestChime}
                    className="text-[10px] font-bold bg-white text-slate-700 hover:bg-slate-100 border border-slate-300 px-2 py-1 rounded-lg cursor-pointer"
                  >
                    Testuj sound
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !soundNotifications;
                      setSoundNotifications(next);
                      localStorage.setItem('pgcnc_tech_sound', String(next));
                    }}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 flex items-center shrink-0 cursor-pointer ${
                      soundNotifications ? 'bg-blue-600 justify-end' : 'bg-slate-300 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-md"></span>
                  </button>
                </div>
              </div>
            </div>

            {/* SECTION B: ZMIANA HASŁA (Change Password) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Lock className="w-5 h-5 text-blue-600 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-display">Bezpieczeństwo i Zmiana Hasła</h3>
                  <p className="text-[11px] text-slate-500">Zmień hasło do swojego konta w serwisie PGCNC</p>
                </div>
              </div>

              {passwordFeedback && (
                <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  passwordFeedback.type === 'success' 
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                  {passwordFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{passwordFeedback.text}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Obecne hasło:</label>
                  <div className="relative">
                    <input
                      type={showCurrentPass ? 'text' : 'password'}
                      value={currentPasswordInput}
                      onChange={(e) => setCurrentPasswordInput(e.target.value)}
                      placeholder="Wpisz dotychczasowe hasło"
                      className="w-full text-xs font-medium border border-slate-300 rounded-xl pl-3 pr-10 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-slate-50 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPass(!showCurrentPass)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Nowe hasło:</label>
                    <div className="relative">
                      <input
                        type={showNewPass ? 'text' : 'password'}
                        value={newPasswordInput}
                        onChange={(e) => setNewPasswordInput(e.target.value)}
                        placeholder="Min. 3 znaki"
                        className="w-full text-xs font-medium border border-slate-300 rounded-xl pl-3 pr-10 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-slate-50 focus:bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPass(!showNewPass)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Powtórz nowe hasło:</label>
                    <input
                      type="password"
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      placeholder="Powtórz nowe hasło"
                      className="w-full text-xs font-medium border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-slate-50 focus:bg-white"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isChangingPassword || !newPasswordInput}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isChangingPassword ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                        <span>Zapisywanie nowego hasła...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4" />
                        <span>Zatwierdź Zmianę Hasła</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* SECTION C: EDYCJA DANYCH KONTAKTOWYCH I BAZY (Account Profile) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <UserCheck className="w-5 h-5 text-blue-600 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-display">Dane Osobowe i Baza Serwisowa</h3>
                  <p className="text-[11px] text-slate-500">Zarządzaj swoimi danymi kontaktowymi w systemie</p>
                </div>
              </div>

              {profileFeedback && (
                <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  profileFeedback.type === 'success' 
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                  {profileFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{profileFeedback.text}</span>
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Imię i Nazwisko:</label>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full text-xs font-medium border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-slate-50 focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Telefon kontaktowy:</label>
                    <input
                      type="text"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      placeholder="+48 500 000 000"
                      className="w-full text-xs font-medium border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-slate-50 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Adres e-mail:</label>
                    <input
                      type="email"
                      value={profileEmail}
                      onChange={(e) => setProfileEmail(e.target.value)}
                      placeholder="serwisant@pgcnc.pl"
                      className="w-full text-xs font-medium border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-slate-50 focus:bg-white"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="block text-xs font-bold text-slate-700">Miejscowość startowa / Baza serwisowa:</label>
                    <span className="text-[10px] text-slate-500 font-mono bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      GPS: {technician.currentLocation?.lat ?? '—'}, {technician.currentLocation?.lng ?? '—'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={profileLocation}
                      onChange={(e) => setProfileLocation(e.target.value)}
                      placeholder="np. Poznań, ul. Główna 45 lub Wrocław"
                      className="w-full text-xs font-medium border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-slate-50 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleFetchDeviceGps}
                      disabled={isFetchingGps}
                      title="Pobierz pozycję GPS z nadajnika telefonu / urządzenia"
                      className="px-3 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {isFetchingGps ? (
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                      ) : (
                        <Navigation className="w-4 h-4 text-white" />
                      )}
                      <span className="hidden sm:inline">Pobierz GPS</span>
                    </button>
                  </div>

                  <p className="text-[10px] text-slate-500">
                    Wpisanie nazwy miasta (np. Poznań, Wrocław, Gdańsk, Katowice) automatycznie przydzieli odpowiednie współrzędne na mapie dyspozytora.
                  </p>

                  {gpsStatusMessage && (
                    <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-[11px] font-medium flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>{gpsStatusMessage}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 mt-2">
                    <div className="space-y-0.5 pr-2">
                      <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Navigation className="w-3.5 h-3.5 text-emerald-600 shrink-0 animate-pulse" />
                        Automatyczna synchronizacja GPS w tle (co 60 sek.)
                      </p>
                      <p className="text-[10px] text-slate-500">Przesyła na żywo położenie serwisanta z telefonu bezpośrednio do dyspozytora i mapy.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !autoGpsEnabled;
                        setAutoGpsEnabled(next);
                        localStorage.setItem('pgcnc_tech_auto_gps', String(next));
                      }}
                      className={`w-11 h-6 rounded-full transition-colors p-0.5 flex items-center shrink-0 cursor-pointer ${
                        autoGpsEnabled ? 'bg-emerald-600 justify-end' : 'bg-slate-300 justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-md"></span>
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="w-full py-2.5 bg-slate-900 hover:bg-black disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSavingProfile ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                        <span>Zapisywanie danych...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>Zapisz Dane Profilowe</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* SECTION D: ZAPISANY PODPIS CYFROWY (Default Saved Signature) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <PenTool className="w-5 h-5 text-blue-600 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-display">Domyślny Podpis Cyfrowy</h3>
                  <p className="text-[11px] text-slate-500">Podpis składany automatycznie przy wypełnianiu protokołu prac</p>
                </div>
              </div>

              {savedSignature ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-2">Twój zapisany podpis:</p>
                    <img src={savedSignature} alt="Podpis Serwisanta" className="max-h-20 mx-auto object-contain bg-white rounded border border-slate-200 p-1" />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSavedSignature('');
                      localStorage.removeItem(`pgcnc_tech_signature_${technician.id}`);
                    }}
                    className="w-full py-2 border border-rose-200 text-rose-600 hover:bg-rose-50 rounded-xl font-bold text-xs transition-colors cursor-pointer"
                  >
                    Zmień / Usuń Zapisany Podpis
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600">Złóż podpis poniżej, aby zdefiniować wzór do szybkich odbiorów technicznych:</p>
                  <SignaturePad
                    onSave={handleSaveDefaultSignature}
                    onClear={() => {}}
                  />
                </div>
              )}
            </div>

          </div>
        )}

      </main>

      {/* SERVICE PROTOCOLS SCREEN MODALS */}
      {showProtocolPreview && activeTicket && (
        <ServiceProtocolModal
          isOpen={showProtocolPreview}
          onClose={() => setShowProtocolPreview(false)}
          ticket={{
            ...activeTicket,
            solution: solution,
            workTimeMinutes: Number(workTime),
            materialsCost: calculatedPartsCost,
            usedParts: usedParts,
            travelDistance: Number(travelDistance),
            customServiceCost: Number(customServiceCost),
            protocolDate: protocolDate,
            protocolLocation: protocolLocation,
            signature: signature || "PODPIS SERWISANTA (PODGLĄD)",
          }}
          spareParts={spareParts}
          technicians={technicians}
          isEditable={false}
        />
      )}

      {viewingProtocolTicket && (
        <ServiceProtocolModal
          isOpen={!!viewingProtocolTicket}
          onClose={() => setViewingProtocolTicket(null)}
          ticket={viewingProtocolTicket}
          spareParts={spareParts}
          technicians={technicians}
          isEditable={false}
        />
      )}

      {/* Photo Lightbox Fullscreen Preview Modal */}
      {previewPhotoUrl && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn" onClick={() => setPreviewPhotoUrl(null)}>
          <div className="relative max-w-4xl max-h-[90vh] w-full flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
            <img
              src={previewPhotoUrl}
              alt="Powiększone zdjęcie uszkodzonego sprzętu"
              className="max-h-[85vh] w-auto max-w-full object-contain rounded-2xl shadow-2xl border border-slate-800"
              referrerPolicy="no-referrer"
            />
            <button
              type="button"
              onClick={() => setPreviewPhotoUrl(null)}
              className="absolute -top-3 -right-3 bg-rose-600 hover:bg-rose-500 text-white p-2 rounded-full shadow-lg cursor-pointer transition-transform active:scale-95"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Camera Capture Modal for Equipment Damage Photos */}
      <CameraCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapturePhoto={handleCapturePhoto}
      />
    </div>
  );
}
