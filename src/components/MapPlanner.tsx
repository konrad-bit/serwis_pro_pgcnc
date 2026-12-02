import React, { useState, useEffect, useRef } from 'react';
import { 
  APIProvider, 
  Map, 
  AdvancedMarker, 
  InfoWindow, 
  Pin, 
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary
} from '@vis.gl/react-google-maps';
import { 
  MapPin, 
  User, 
  Truck, 
  Navigation, 
  Layers, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Clock, 
  CreditCard,
  UserPlus,
  Play,
  RotateCcw,
  Sparkles,
  Info
} from 'lucide-react';
import { Ticket, Technician, Priority, TicketStatus, isTicketAssignedTo } from '../types';

// Read API key from Vite defines or env
const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  '';

const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY' && API_KEY.trim() !== '';

// Custom hook to load Leaflet from CDN
function useLeaflet() {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if ((window as any).L) {
      setLoaded(true);
      return;
    }

    // Load CSS if not already loaded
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

interface LeafletMapProps {
  filteredTickets: Ticket[];
  technicians: Technician[];
  stops: any[];
  onTicketClick: (id: string) => void;
  onTechClick: (id: string) => void;
  getCategoryColor: (serviceType?: string, paymentStatus?: string) => string;
}

function LeafletMap({ 
  filteredTickets, 
  technicians, 
  stops, 
  onTicketClick, 
  onTechClick, 
  getCategoryColor 
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const isLoaded = useLeaflet();

  useEffect(() => {
    if (!isLoaded || !containerRef.current) return;

    // Destroy existing instance if it exists
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const L = (window as any).L;
    if (!L) return;

    // Initialize map centered on Poland
    const map = L.map(containerRef.current).setView([52.0693, 19.4803], 6);
    mapInstanceRef.current = map;

    // OpenStreetMap default layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    // Render Ticket Markers
    filteredTickets.forEach(t => {
      if (t.lat === undefined || t.lng === undefined) return;
      const color = getCategoryColor(t.serviceType, t.paymentStatus);
      
      const marker = L.circleMarker([t.lat, t.lng], {
        radius: 8,
        fillColor: color,
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.95
      }).addTo(map);

      marker.on('click', () => {
        onTicketClick(t.id);
      });
    });

    // Render Technician Markers
    technicians.forEach(tc => {
      const lat = tc.currentLocation?.lat;
      const lng = tc.currentLocation?.lng;
      if (lat === undefined || lng === undefined) return;

      const color = tc.status === 'AVAILABLE' ? '#10B981' : '#F59E0B';
      
      const techIcon = L.divIcon({
        className: 'custom-leaflet-tech',
        html: `<div style="background-color: white; border: 2.5px solid ${color}; border-radius: 50%; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 6px rgba(0,0,0,0.16);"><span style="font-size: 14px;">🛠️</span></div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const marker = L.marker([lat, lng], { icon: techIcon }).addTo(map);
      marker.on('click', () => {
        onTechClick(tc.id);
      });
    });

    // Draw active polyline if routing stops are present
    if (stops && stops.length > 1) {
      const latlngs = stops.map(s => [s.lat, s.lng]);
      
      // Draw a clean, thick dashed line representing routing
      L.polyline(latlngs, {
        color: '#2563EB', // Blue-600
        weight: 4,
        opacity: 0.8,
        dashArray: '6, 12'
      }).addTo(map);

      // Fit bounds with comfortable padding
      try {
        const bounds = L.latLngBounds(latlngs);
        map.fitBounds(bounds, { padding: [50, 50] });
      } catch (e) {
        console.error("Leaflet fitBounds error:", e);
      }
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [isLoaded, filteredTickets, technicians, stops]);

  return (
    <div className="w-full h-full relative">
      {!isLoaded && (
        <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center text-white z-50 space-y-3">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs font-semibold text-slate-400">Ładowanie bezpłatnej mapy OpenStreetMap...</p>
        </div>
      )}
      <div ref={containerRef} className="w-full h-full" style={{ minHeight: '100%' }} />
    </div>
  );
}

interface MapPlannerProps {
  tickets: Ticket[];
  technicians: Technician[];
  onUpdateTicket: (ticketId: string, statusData: any) => Promise<any>;
  sessionName: string;
}

export default function MapPlanner({ tickets, technicians, onUpdateTicket, sessionName }: MapPlannerProps) {
  // Map settings
  const [selectedTechId, setSelectedTechId] = useState<string>('ALL');
  const [selectedTicketType, setSelectedTicketType] = useState<string>('ALL');
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState<string>('ALL');
  const [activeRoutePoints, setActiveRoutePoints] = useState<{ lat: number; lng: number }[]>([]);
  const [optimizedRouteIds, setOptimizedRouteIds] = useState<string[]>([]);
  
  // Quick test loader for random tickets
  const [isGenerating, setIsGenerating] = useState(false);

  // Advanced Marker tracking
  const [clickedTicketId, setClickedTicketId] = useState<string | null>(null);
  const [clickedTechId, setClickedTechId] = useState<string | null>(null);

  // Filter tickets to display
  const filteredTickets = tickets.filter(t => {
    // Coordinate guard
    if (t.lat === undefined || t.lng === undefined) return false;

    // Filter by Technician
    if (selectedTechId !== 'ALL' && !isTicketAssignedTo(t, selectedTechId)) {
      return false;
    }

    // Filter by Type
    if (selectedTicketType !== 'ALL' && t.serviceType !== selectedTicketType) {
      return false;
    }

    // Filter by Payment status
    if (selectedPaymentFilter !== 'ALL' && t.paymentStatus !== selectedPaymentFilter) {
      return false;
    }

    return true;
  });

  // Category statistics helper
  const stats = {
    warranty: tickets.filter(t => t.serviceType === 'WARRANTY').length,
    postWarrantyPaid: tickets.filter(t => t.serviceType === 'POST_WARRANTY' && t.paymentStatus === 'PAID').length,
    postWarrantyUnpaid: tickets.filter(t => t.serviceType === 'POST_WARRANTY' && t.paymentStatus === 'UNPAID').length,
    inspectionPaid: tickets.filter(t => t.serviceType === 'PERIODIC_INSPECTION' && t.paymentStatus === 'PAID').length,
    inspectionUnpaid: tickets.filter(t => t.serviceType === 'PERIODIC_INSPECTION' && t.paymentStatus === 'UNPAID').length,
    total: tickets.length
  };

  // Helper to determine marker pin color
  const getCategoryColor = (serviceType?: string, paymentStatus?: string) => {
    if (serviceType === 'WARRANTY') return '#10B981'; // Emerald Green
    if (serviceType === 'POST_WARRANTY') {
      return paymentStatus === 'PAID' ? '#3B82F6' : '#EF4444'; // Blue if paid, Red if unpaid
    }
    if (serviceType === 'PERIODIC_INSPECTION') {
      return paymentStatus === 'PAID' ? '#06B6D4' : '#F97316'; // Cyan if paid, Orange if unpaid
    }
    return '#64748B'; // Gray fallback
  };

  // Get active route stops for chosen technician
  const getActiveTechnicianStops = () => {
    if (selectedTechId === 'ALL') return [];
    const tech = technicians.find(t => t.id === selectedTechId);
    if (!tech) return [];

    // Stops are the technician's home location, followed by assigned tickets
    const assignedTickets = tickets.filter(t => isTicketAssignedTo(t, selectedTechId) && t.status !== 'CLOSED' && t.status !== 'RESOLVED');
    
    // Sort assigned tickets by optimized list if present
    const orderedTickets = [...assignedTickets].sort((a, b) => {
      const idxA = optimizedRouteIds.indexOf(a.id);
      const idxB = optimizedRouteIds.indexOf(b.id);
      if (idxA === -1 && idxB === -1) return 0;
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });

    return [
      { 
        id: 'START', 
        name: `Baza: ${tech.name}`, 
        address: tech.currentLocation.address, 
        lat: tech.currentLocation.lat, 
        lng: tech.currentLocation.lng, 
        type: 'BASE',
        serviceType: undefined,
        paymentStatus: undefined,
        priority: undefined
      },
      ...orderedTickets.map(t => ({
        id: t.id,
        name: t.companyName,
        address: t.address,
        lat: t.lat || 0,
        lng: t.lng || 0,
        type: 'TICKET',
        serviceType: t.serviceType,
        paymentStatus: t.paymentStatus,
        priority: t.priority
      }))
    ];
  };

  const stops = getActiveTechnicianStops();

  // Draw Polylines and calculate distance / travel time
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Radius of earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c; // Distance in km
  };

  // Calculate cumulative distance for the active route stops
  const getRouteStats = () => {
    if (stops.length < 2) return { distance: 0, duration: 0 };
    let totalDist = 0;
    for (let i = 0; i < stops.length - 1; i++) {
      totalDist += calculateDistance(stops[i].lat, stops[i].lng, stops[i + 1].lat, stops[i + 1].lng);
    }
    // Assume average speed 65 km/h for intercity serivcing + 20 mins delay per stop
    const travelHours = totalDist / 65;
    const workHours = (stops.length - 1) * 1.5; // 1.5h on site average
    return {
      distance: Math.round(totalDist),
      duration: Math.round((travelHours + workHours) * 10) / 10
    };
  };

  const routeStats = getRouteStats();

  // Optimise route using Nearest Neighbor algorithm from technician's base
  const optimizeRoute = () => {
    if (selectedTechId === 'ALL') return;
    const tech = technicians.find(t => t.id === selectedTechId);
    if (!tech) return;

    const assignedTickets = tickets.filter(t => t.assignedTechnicianId === selectedTechId && t.status !== 'CLOSED' && t.status !== 'RESOLVED');
    if (assignedTickets.length <= 1) return;

    let unvisited = [...assignedTickets];
    let currentLat = tech.currentLocation.lat;
    let currentLng = tech.currentLocation.lng;
    const pathIds: string[] = [];

    while (unvisited.length > 0) {
      let nearestIdx = 0;
      let minDist = Infinity;

      for (let i = 0; i < unvisited.length; i++) {
        const ticket = unvisited[i];
        if (ticket.lat !== undefined && ticket.lng !== undefined) {
          const d = calculateDistance(currentLat, currentLng, ticket.lat, ticket.lng);
          if (d < minDist) {
            minDist = d;
            nearestIdx = i;
          }
        }
      }

      const nextStop = unvisited[nearestIdx];
      pathIds.push(nextStop.id);
      currentLat = nextStop.lat || currentLat;
      currentLng = nextStop.lng || currentLng;
      unvisited.splice(nearestIdx, 1);
    }

    setOptimizedRouteIds(pathIds);
  };

  // Reset route stops ordering
  const resetRouteOptimization = () => {
    setOptimizedRouteIds([]);
  };

  // Quick ticket creation on-map to test real geocoding and live routing
  const handleRandomTicketCreation = async (city: string) => {
    setIsGenerating(true);
    const mockCompanies = ["EuroPlast", "StalProd S.A.", "InduTech Sp. z o.o.", "Bravia s.c.", "LaserPrecision"];
    const mockDescriptions = [
      "Zgłoszenie przeglądu rocznego kompresora śrubowego.",
      "Diagnostyka prasy hydraulicznej - głośna praca pompy.",
      "Przełożenie sterownika PLC na nową szafę sterowniczą.",
      "Awaria czujników optycznych na podajniku taśmowym."
    ];
    const citiesCoords: Record<string, { lat: number, lng: number, address: string }> = {
      Warszawa: { lat: 52.2297, lng: 21.0122, address: "Aleje Jerozolimskie, Warszawa" },
      Poznań: { lat: 52.4064, lng: 16.9252, address: "Głogowska, Poznań" },
      Wrocław: { lat: 51.1079, lng: 17.0385, address: "Karkonoska, Wrocław" },
      Kraków: { lat: 50.0647, lng: 19.9450, address: "Zakopiańska, Kraków" },
      Gdańsk: { lat: 54.3520, lng: 18.6466, address: "Grunwaldzka, Gdańsk" }
    };

    const target = citiesCoords[city];
    const company = mockCompanies[Math.floor(Math.random() * mockCompanies.length)];
    const desc = mockDescriptions[Math.floor(Math.random() * mockDescriptions.length)];
    const serviceType = ['WARRANTY', 'POST_WARRANTY', 'PERIODIC_INSPECTION'][Math.floor(Math.random() * 3)];
    const paymentStatus = serviceType === 'WARRANTY' ? 'N/A' : (Math.random() > 0.5 ? 'PAID' : 'UNPAID');

    try {
      await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: `${company} (${city})`,
          nip: Math.floor(Math.random() * 9000000000 + 1000000000).toString(),
          address: target.address,
          contactPhone: "+48 500 " + Math.floor(Math.random() * 900000 + 100000),
          description: desc,
          priority: ['MEDIUM', 'HIGH', 'CRITICAL'][Math.floor(Math.random() * 3)] as Priority,
          serviceType,
          paymentStatus,
          lat: target.lat + (Math.random() - 0.5) * 0.08, // random offset around city
          lng: target.lng + (Math.random() - 0.5) * 0.08,
          source: 'PHONE',
          actorName: `Menedżer Mapy (${sessionName})`
        })
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Fast on-map assignment handler
  const handleMapAssign = async (ticketId: string, techId: string) => {
    try {
      await onUpdateTicket(ticketId, {
        assignedTechnicianId: techId === 'NONE' ? null : techId,
        status: techId === 'NONE' ? 'NEW' : 'ASSIGNED',
        actorName: `Menedżer Mapy (${sessionName})`,
        historyNote: techId === 'NONE' ? 'Wycofano przypisanie serwisanta z poziomu mapy.' : `Przypisano serwisanta z poziomu mapy planowania wyjazdów.`
      });
      setClickedTicketId(null);
    } catch (err) {
      console.error(err);
    }
  };

  // Fast on-map category adjustment
  const handleMapCategoryChange = async (ticketId: string, updates: Partial<Ticket>) => {
    try {
      await onUpdateTicket(ticketId, {
        ...updates,
        actorName: `Menedżer Mapy (${sessionName})`,
        historyNote: `Zaktualizowano klasyfikację finansową z poziomu mapy: Typ: ${updates.serviceType || 'brak'}, Płatność: ${updates.paymentStatus || 'brak'}.`
      });
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col lg:flex-row h-[720px]">
      
      {/* SIDEBAR: Controls, Legend, Stop List & Optimal Routes */}
      <div className="w-full lg:w-[380px] border-r border-slate-200 p-5 flex flex-col justify-between overflow-y-auto shrink-0 bg-slate-50">
        
        <div className="space-y-5">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5 font-display">
              <Navigation className="w-4 h-4 text-blue-600" />
              Dysponowanie i Trasy
            </h3>
            <p className="text-[10px] text-slate-400 font-medium">Filtruj zgłoszenia według technika lub typu zlecenia.</p>
          </div>

          {/* Quick Filters Group */}
          <div className="space-y-3.5 bg-white p-3.5 rounded-lg border border-slate-200/60 shadow-sm">
            
            {/* Technician Selection */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Filtruj według Serwisanta</label>
              <select
                value={selectedTechId}
                onChange={(e) => {
                  setSelectedTechId(e.target.value);
                }}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded p-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 font-semibold"
              >
                <option value="ALL">-- Wszyscy serwisanci (Cała Polska) --</option>
                {technicians.map(tc => (
                  <option key={tc.id} value={tc.id}>{tc.name} ({tc.status === 'AVAILABLE' ? 'Wolny' : 'U klienta'})</option>
                ))}
              </select>
            </div>

            {/* Ticket type division */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Typ zlecenia</label>
                <select
                  value={selectedTicketType}
                  onChange={(e) => setSelectedTicketType(e.target.value)}
                  className="w-full text-[11px] bg-slate-50 border border-slate-200 rounded p-1 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
                >
                  <option value="ALL">Wszystkie</option>
                  <option value="WARRANTY">Gwarancja</option>
                  <option value="POST_WARRANTY">Pogwarancyjne</option>
                  <option value="PERIODIC_INSPECTION">Przegląd</option>
                </select>
              </div>

              <div>
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Status płatności</label>
                <select
                  value={selectedPaymentFilter}
                  onChange={(e) => setSelectedPaymentFilter(e.target.value)}
                  className="w-full text-[11px] bg-slate-50 border border-slate-200 rounded p-1 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
                >
                  <option value="ALL">Wszystkie</option>
                  <option value="PAID">Opłacone</option>
                  <option value="UNPAID">Nieopłacone</option>
                  <option value="N/A">Brak (N/A)</option>
                </select>
              </div>
            </div>

          </div>

          {/* ACTIVE ROUTE / STOP LIST IF SPECIFIC TECHNICIAN SELECTED */}
          {selectedTechId !== 'ALL' ? (
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Planowany dziennik trasy ({stops.length - 1} stopów)</span>
                {stops.length > 2 && (
                  <div className="flex gap-1.5">
                    <button 
                      onClick={optimizeRoute}
                      title="Optymalizuj trasę automatycznie (Komwojażer)"
                      className="text-[10px] bg-blue-600 hover:bg-blue-700 text-white font-bold py-0.5 px-1.5 rounded flex items-center gap-0.5 shadow-sm transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Optymalizuj
                    </button>
                    {optimizedRouteIds.length > 0 && (
                      <button 
                        onClick={resetRouteOptimization}
                        title="Przywróć pierwotną kolejność"
                        className="text-[10px] bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-0.5 px-1.5 rounded flex items-center gap-0.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    )}
                  </div>
                )}
              </div>

              {stops.length <= 1 ? (
                <div className="border border-dashed border-slate-200 rounded-lg p-6 text-center text-[11px] text-slate-400 bg-white">
                  Brak aktywnych przypisań do obsłużenia dla tego technika na mapie. Przypisz zgłoszenie poniżej lub kliknij punkt, aby dokonać przydziału.
                </div>
              ) : (
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {/* Route stop list with visual connection line */}
                  <div className="relative pl-5 space-y-3 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[1.5px] before:bg-slate-300">
                    {stops.map((stop, i) => (
                      <div key={stop.id} className="relative text-[11px] leading-tight">
                        {/* Stop bubble indicator */}
                        <div className={`absolute -left-[22px] top-0.5 w-3.5 h-3.5 rounded-full border-2 bg-white flex items-center justify-center font-bold text-[8px] ${
                          stop.type === 'BASE' ? 'border-indigo-600 text-indigo-600' : 'border-blue-500 text-blue-500'
                        }`}>
                          {i === 0 ? 'B' : i}
                        </div>
                        
                        <div className="font-semibold text-slate-800 flex items-center justify-between gap-1.5">
                          <span className="truncate">{stop.name}</span>
                          {stop.priority && (
                            <span className={`text-[8px] px-1 rounded font-extrabold shrink-0 ${
                              stop.priority === 'CRITICAL' ? 'bg-rose-100 text-rose-800 animate-pulse' :
                              stop.priority === 'HIGH' ? 'bg-orange-100 text-orange-800' : 'bg-slate-100 text-slate-600'
                            }`}>{stop.priority}</span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">{stop.address}</p>
                      </div>
                    ))}
                  </div>

                  {/* Estimated Route Totals */}
                  <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-lg text-[11px] text-blue-900 grid grid-cols-2 gap-1 font-semibold shadow-sm mt-3">
                    <div className="flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>Łączna trasa: <strong>{routeStats.distance} km</strong></span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>Szac. czas pracy: <strong>{routeStats.duration} h</strong></span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* GENERAL MAP LEGEND */
            <div className="space-y-3">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Legenda i typy zgłoszeń</span>
              <div className="bg-white p-3.5 rounded-lg border border-slate-200/60 shadow-sm space-y-2.5 text-xs font-semibold text-slate-700">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
                    <span>Gwarancyjne (Bezpłatne)</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold bg-slate-100 px-1.5 py-0.5 rounded">{stats.warranty}</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0"></span>
                    <span>Pogwarancyjne - Opłacone</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold bg-slate-100 px-1.5 py-0.5 rounded">{stats.postWarrantyPaid}</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0"></span>
                    <span className="text-rose-700">Pogwarancyjne - Nieopłacone</span>
                  </div>
                  <span className="text-[10px] text-rose-700 font-bold bg-rose-50 px-1.5 py-0.5 rounded">{stats.postWarrantyUnpaid}</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 shrink-0"></span>
                    <span>Przegląd okresowy - Opłacony</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold bg-slate-100 px-1.5 py-0.5 rounded">{stats.inspectionPaid}</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0"></span>
                    <span className="text-orange-700">Przegląd okresowy - Nieopłacony</span>
                  </div>
                  <span className="text-[10px] text-orange-700 font-bold bg-orange-50 px-1.5 py-0.5 rounded">{stats.inspectionUnpaid}</span>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* DEMO / TESTING STATIONS FOR COORDINATOR TRIP PLANNING */}
        <div className="mt-6 border-t border-slate-200/80 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Szybkie testowanie (Polskie miasta)</span>
            {isGenerating && <div className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>}
          </div>
          <div className="grid grid-cols-5 gap-1">
            {['Warszawa', 'Poznań', 'Wrocław', 'Kraków', 'Gdańsk'].map(city => (
              <button
                key={city}
                disabled={isGenerating}
                onClick={() => handleRandomTicketCreation(city)}
                className="text-[9px] font-bold bg-white hover:bg-blue-600 border border-slate-200 hover:border-blue-600 hover:text-white py-1 px-1 text-center rounded transition-all cursor-pointer shadow-sm truncate"
                title={`Generuj losowe zgłoszenie testowe w lokalizacji: ${city}`}
              >
                {city}
              </button>
            ))}
          </div>
          <p className="text-[8px] text-slate-400 leading-tight">Kliknij miasto, aby natychmiast utworzyć losowe zgłoszenie o określonej kategorii serwisowo-płatniczej i automatycznie przypisać je do mapy.</p>
        </div>

      </div>

      {/* MAP VIEWER PORTAL: Render Google Map with Custom Elements */}
      <div className="flex-1 relative bg-slate-100 min-h-[400px] h-full" style={{ minHeight: '100%' }}>
        {hasValidKey ? (
          <APIProvider apiKey={API_KEY} version="weekly">
            <Map
              defaultCenter={{ lat: 52.0693, lng: 19.4803 }} // Centered on Poland
              defaultZoom={6}
              mapId="SERVICE_PLANNER_MAP_ID"
              style={{ width: '100%', height: '100%' }}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            >
              
              {/* RENDER TICKETS AS ADVANCED MARKERS */}
              {filteredTickets.map(t => {
                const color = getCategoryColor(t.serviceType, t.paymentStatus);
                const isActive = clickedTicketId === t.id;
                
                return (
                  <AdvancedMarker
                    key={t.id}
                    position={{ lat: t.lat || 52.0, lng: t.lng || 19.0 }}
                    title={`${t.id}: ${t.companyName}`}
                    onClick={() => {
                      setClickedTicketId(t.id);
                      setClickedTechId(null);
                    }}
                  >
                    <Pin 
                      background={color} 
                      borderColor="#ffffff" 
                      glyphColor="#ffffff" 
                      scale={isActive ? 1.3 : 1.0}
                    />
                  </AdvancedMarker>
                );
              })}

              {/* RENDER TECHNICIANS LIVE GPS LOCATIONS */}
              {technicians.map(tc => {
                const isActive = clickedTechId === tc.id;
                return (
                  <AdvancedMarker
                    key={tc.id}
                    position={{ lat: tc.currentLocation.lat, lng: tc.currentLocation.lng }}
                    title={`Serwisant: ${tc.name}`}
                    onClick={() => {
                      setClickedTechId(tc.id);
                      setClickedTicketId(null);
                    }}
                  >
                    <div className={`p-1.5 rounded-full border-2 bg-white shadow-md flex items-center justify-center transition-transform hover:scale-110 ${
                      tc.status === 'AVAILABLE' ? 'border-emerald-500' : 'border-amber-500'
                    }`} style={{ width: '36px', height: '36px' }}>
                      <Truck className={`w-5 h-5 ${tc.status === 'AVAILABLE' ? 'text-emerald-600' : 'text-amber-600'}`} />
                    </div>
                  </AdvancedMarker>
                );
              })}

              {/* INFO WINDOW FOR ACTIVE CLICKED TICKET */}
              {clickedTicketId && (() => {
                const ticket = tickets.find(t => t.id === clickedTicketId);
                if (!ticket) return null;
                
                return (
                  <InfoWindow
                    position={{ lat: ticket.lat || 52.0, lng: ticket.lng || 19.0 }}
                    onCloseClick={() => setClickedTicketId(null)}
                  >
                    <div className="p-1 max-w-[280px] text-slate-800 space-y-2.5 font-sans">
                      <div>
                        <div className="flex justify-between items-center">
                          <span className="font-mono text-[10px] font-extrabold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded border border-blue-200">{ticket.id}</span>
                          <span className={`text-[9px] font-extrabold px-1.5 rounded ${
                            ticket.status === 'NEW' ? 'bg-sky-100 text-sky-800' :
                            ticket.status === 'ASSIGNED' ? 'bg-purple-100 text-purple-800' :
                            ticket.status === 'IN_PROGRESS' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                          }`}>{ticket.status}</span>
                        </div>
                        <h4 className="font-bold text-xs mt-1 text-slate-900 leading-tight">{ticket.companyName}</h4>
                        <p className="text-[9px] text-slate-400 font-semibold mt-0.5">{ticket.address}</p>
                      </div>

                      <div className="text-[10px] border-y border-slate-100 py-1.5 space-y-1.5 font-medium">
                        <p className="text-slate-600 leading-relaxed line-clamp-2">Opis: <span className="text-slate-800 font-semibold">{ticket.description}</span></p>
                        
                        {/* Ticket categories adjustment select buttons */}
                        <div className="space-y-1">
                          <span className="block text-[8px] font-bold text-slate-400 uppercase">Zmień typ zgłoszenia:</span>
                          <div className="grid grid-cols-3 gap-1">
                            {(['WARRANTY', 'POST_WARRANTY', 'PERIODIC_INSPECTION'] as const).map(type => (
                              <button
                                key={type}
                                onClick={() => handleMapCategoryChange(ticket.id, { 
                                  serviceType: type,
                                  paymentStatus: type === 'WARRANTY' ? 'N/A' : ticket.paymentStatus === 'N/A' ? 'UNPAID' : ticket.paymentStatus
                                })}
                                className={`text-[8px] font-bold py-0.5 px-0.5 rounded text-center border transition-all cursor-pointer ${
                                  ticket.serviceType === type 
                                    ? 'bg-blue-600 text-white border-blue-700' 
                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                                }`}
                              >
                                {type === 'WARRANTY' ? 'Gwarancja' : type === 'POST_WARRANTY' ? 'Pogwar.' : 'Przegląd'}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Payment status select buttons */}
                        {ticket.serviceType !== 'WARRANTY' && (
                          <div className="space-y-1">
                            <span className="block text-[8px] font-bold text-slate-400 uppercase">Zmień status płatności:</span>
                            <div className="grid grid-cols-2 gap-1">
                              {(['PAID', 'UNPAID'] as const).map(status => (
                                <button
                                  key={status}
                                  onClick={() => handleMapCategoryChange(ticket.id, { paymentStatus: status })}
                                  className={`text-[8px] font-bold py-0.5 px-1 rounded text-center border transition-all cursor-pointer ${
                                    ticket.paymentStatus === status 
                                      ? 'bg-emerald-600 text-white border-emerald-700' 
                                      : 'bg-slate-50 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {status === 'PAID' ? 'Opłacone' : 'Nieopłacone'}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                      </div>

                      {/* ASSIGN TECHNICIAN DIRECT FROM MAP */}
                      <div className="space-y-1">
                        <span className="block text-[8px] font-bold text-slate-400 uppercase">Zmień dyspozytora (Serwisanta):</span>
                        <select
                          value={ticket.assignedTechnicianId || 'NONE'}
                          onChange={(e) => handleMapAssign(ticket.id, e.target.value)}
                          className="w-full text-[10px] bg-slate-50 border border-slate-200 rounded p-1 focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold"
                        >
                          <option value="NONE">-- Brak przypisania --</option>
                          {technicians.map(tc => (
                            <option key={tc.id} value={tc.id}>{tc.name}</option>
                          ))}
                        </select>
                      </div>

                    </div>
                  </InfoWindow>
                );
              })()}

              {/* INFO WINDOW FOR ACTIVE CLICKED TECHNICIAN */}
              {clickedTechId && (() => {
                const tech = technicians.find(t => t.id === clickedTechId);
                if (!tech) return null;
                const assignedCount = tickets.filter(t => isTicketAssignedTo(t, tech.id) && t.status !== 'CLOSED').length;
                return (
                  <InfoWindow
                    position={{ lat: tech.currentLocation.lat, lng: tech.currentLocation.lng }}
                    onCloseClick={() => setClickedTechId(null)}
                  >
                    <div className="p-1 max-w-[240px] text-slate-800 space-y-2 font-sans">
                      <div className="flex justify-between items-center">
                        <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${
                          tech.status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>{tech.status === 'AVAILABLE' ? 'WOLNY' : 'W PRACY'}</span>
                        <span className="text-[9px] text-slate-400 font-bold">Stawka: {tech.hourlyRate} zł/h</span>
                      </div>

                      <div>
                        <h4 className="font-bold text-xs text-slate-900 leading-tight flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-blue-500" />
                          {tech.name}
                        </h4>
                        <p className="text-[10px] text-slate-500 mt-0.5 font-medium flex items-center justify-between">
                          <span>📍 {tech.currentLocation.address}</span>
                          <span className="font-mono text-[9px] text-slate-400">[{tech.currentLocation.lat}, {tech.currentLocation.lng}]</span>
                        </p>
                      </div>

                      <div className="text-[10px] bg-slate-50 p-2 rounded border border-slate-200/50 space-y-1">
                        <p className="font-bold">Kontakt: <span className="font-mono text-slate-700">{tech.phone}</span></p>
                        <p className="font-bold">Aktywne zlecenia: <span className="text-blue-600">{assignedCount} otwartych</span></p>
                      </div>

                      <button
                        onClick={() => {
                          setSelectedTechId(tech.id);
                          setClickedTechId(null);
                        }}
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] py-1 px-2 rounded transition-all uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer shadow-sm"
                      >
                        <Navigation className="w-3 h-3" />
                        Planuj trasę serwisanta
                      </button>
                    </div>
                  </InfoWindow>
                );
              })()}

            </Map>
          </APIProvider>
        ) : (
          <div className="w-full h-full relative">
            <LeafletMap
              filteredTickets={filteredTickets}
              technicians={technicians}
              stops={stops}
              onTicketClick={(id: string) => {
                setClickedTicketId(id);
                setClickedTechId(null);
              }}
              onTechClick={(id: string) => {
                setClickedTechId(id);
                setClickedTicketId(null);
              }}
              getCategoryColor={getCategoryColor}
            />

            {/* INFO WINDOW FOR ACTIVE CLICKED TICKET IN LEAFLET */}
            {clickedTicketId && (() => {
              const ticket = tickets.find(t => t.id === clickedTicketId);
              if (!ticket) return null;
              
              return (
                <div className="absolute top-4 right-4 z-[1000] w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-4 space-y-3 font-sans max-h-[90%] overflow-y-auto animate-fade-in">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <span className="font-mono text-[10px] font-extrabold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded border border-blue-200">{ticket.id}</span>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[9px] font-extrabold px-1.5 rounded ${
                        ticket.status === 'NEW' ? 'bg-sky-100 text-sky-800' :
                        ticket.status === 'ASSIGNED' ? 'bg-purple-100 text-purple-800' :
                        ticket.status === 'IN_PROGRESS' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                      }`}>{ticket.status}</span>
                      <button onClick={() => setClickedTicketId(null)} className="text-slate-400 hover:text-slate-600 text-xs font-bold font-sans">✕</button>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-xs text-slate-900 leading-tight">{ticket.companyName}</h4>
                    <p className="text-[9px] text-slate-400 font-semibold mt-0.5">{ticket.address}</p>
                  </div>

                  <div className="text-[10px] border-b border-slate-100 pb-2.5 space-y-1.5 font-medium text-slate-700">
                    <p className="leading-relaxed line-clamp-3">Opis: <span className="text-slate-800 font-semibold">{ticket.description}</span></p>
                    
                    {/* Ticket categories adjustment select buttons */}
                    <div className="space-y-1">
                      <span className="block text-[8px] font-bold text-slate-400 uppercase">Zmień typ zgłoszenia:</span>
                      <div className="grid grid-cols-3 gap-1">
                        {(['WARRANTY', 'POST_WARRANTY', 'PERIODIC_INSPECTION'] as const).map(type => (
                          <button
                            key={type}
                            onClick={() => handleMapCategoryChange(ticket.id, { 
                              serviceType: type,
                              paymentStatus: type === 'WARRANTY' ? 'N/A' : ticket.paymentStatus === 'N/A' ? 'UNPAID' : ticket.paymentStatus
                            })}
                            className={`text-[8px] font-bold py-0.5 px-0.5 rounded text-center border transition-all cursor-pointer ${
                              ticket.serviceType === type 
                                ? 'bg-blue-600 text-white border-blue-700' 
                                : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                          >
                            {type === 'WARRANTY' ? 'Gwarancja' : type === 'POST_WARRANTY' ? 'Pogwar.' : 'Przegląd'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Payment status select buttons */}
                    {ticket.serviceType !== 'WARRANTY' && (
                      <div className="space-y-1">
                        <span className="block text-[8px] font-bold text-slate-400 uppercase">Zmień status płatności:</span>
                        <div className="grid grid-cols-2 gap-1">
                          {(['PAID', 'UNPAID'] as const).map(status => (
                            <button
                              key={status}
                              onClick={() => handleMapCategoryChange(ticket.id, { paymentStatus: status })}
                              className={`text-[8px] font-bold py-0.5 px-1 rounded text-center border transition-all cursor-pointer ${
                                ticket.paymentStatus === status 
                                  ? 'bg-emerald-600 text-white border-emerald-700' 
                                  : 'bg-slate-50 text-slate-600 border-slate-200'
                              }`}
                            >
                              {status === 'PAID' ? 'Opłacone' : 'Nieopłacone'}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* ASSIGN TECHNICIAN DIRECT FROM MAP */}
                  <div className="space-y-1">
                    <span className="block text-[8px] font-bold text-slate-400 uppercase">Zmień dyspozytora (Serwisanta):</span>
                    <select
                      value={ticket.assignedTechnicianId || 'NONE'}
                      onChange={(e) => handleMapAssign(ticket.id, e.target.value)}
                      className="w-full text-[10px] bg-slate-50 border border-slate-200 rounded p-1 focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold"
                    >
                      <option value="NONE">-- Brak przypisania --</option>
                      {technicians.map(tc => (
                        <option key={tc.id} value={tc.id}>{tc.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })()}

            {/* INFO WINDOW FOR ACTIVE CLICKED TECHNICIAN IN LEAFLET */}
            {clickedTechId && (() => {
              const tech = technicians.find(t => t.id === clickedTechId);
              if (!tech) return null;
              const assignedCount = tickets.filter(t => isTicketAssignedTo(t, tech.id) && t.status !== 'CLOSED').length;
              
              return (
                <div className="absolute top-4 right-4 z-[1000] w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-4 space-y-3 font-sans animate-fade-in">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${
                      tech.status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>{tech.status === 'AVAILABLE' ? 'WOLNY' : 'W PRACY'}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] text-slate-400 font-bold">Stawka: {tech.hourlyRate} zł/h</span>
                      <button onClick={() => setClickedTechId(null)} className="text-slate-400 hover:text-slate-600 text-xs font-bold font-sans">✕</button>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-xs text-slate-900 leading-tight flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-blue-500" />
                      {tech.name}
                    </h4>
                    <p className="text-[10px] text-slate-400 mt-0.5 font-medium">{tech.currentLocation.address}</p>
                  </div>

                  <div className="text-[10px] bg-slate-50 p-2 rounded border border-slate-200/50 space-y-1">
                    <p className="font-bold">Kontakt: <span className="font-mono text-slate-700">{tech.phone}</span></p>
                    <p className="font-bold">Aktywne zlecenia: <span className="text-blue-600">{assignedCount} otwartych</span></p>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedTechId(tech.id);
                      setClickedTechId(null);
                    }}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] py-1.5 px-2 rounded transition-all uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer shadow-sm"
                  >
                    <Navigation className="w-3 h-3" />
                    Planuj trasę serwisanta
                  </button>
                </div>
              );
            })()}

            {/* Badge indicating OpenStreetMap is in use */}
            <div className="absolute bottom-2 left-2 z-[1000] bg-slate-900/80 backdrop-blur-xs text-white text-[9px] font-bold px-2 py-1 rounded border border-slate-800 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              OSM Free Mode (Brak API)
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
