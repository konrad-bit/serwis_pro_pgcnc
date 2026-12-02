import React, { useState, useEffect } from 'react';
import { Ticket, Technician, NotificationLog, UserSession, UserRole, AppUser, AppConfig, SparePart, MaintenanceSchedule, RmaClaim, WarrantyClaimInfo, InspectionChecklistItem } from './types';
import LoginScreen from './components/LoginScreen';
import ClientForm from './components/ClientForm';
import CoordinatorView from './components/CoordinatorView';
import TechnicianView from './components/TechnicianView';
import AdminView from './components/AdminView';
import { getOfflineState, saveOfflineState, queueOfflineAction, getOfflineQueue, removeOfflineAction } from './db/indexedDB';

export default function App() {
  // Navigation & Authentication states
  const [session, setSession] = useState<UserSession | null>(null);
  const [isClientPortal, setIsClientPortal] = useState(false);

  // Application Data States
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [spareParts, setSpareParts] = useState<SparePart[]>([]);
  const [maintenanceSchedules, setMaintenanceSchedules] = useState<MaintenanceSchedule[]>([]);
  const [rmaClaims, setRmaClaims] = useState<RmaClaim[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [config, setConfig] = useState<AppConfig>({
    allowAutomaticAssignment: false,
    enableSmsNotifications: true,
    enableEmailNotifications: true,
    require2FAForAdmin: true,
    defaultHourlyRate: 150,
    maintenanceMode: false
  });
  const [backupInfo, setBackupInfo] = useState({
    lastAutoBackup: new Date().toISOString(),
    lastOneDriveSync: new Date().toISOString(),
    oneDriveConnected: true,
    backupFiles: [] as string[]
  });
  const [billingStats, setBillingStats] = useState({
    totalBilled: 0,
    totalPending: 0,
    totalHours: 0,
    totalMaterials: 0,
    currency: "PLN"
  });

  // Global loading
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Sync queued offline actions back to the server
  const syncOfflineQueue = async () => {
    const queue = await getOfflineQueue();
    if (queue.length === 0) return;

    console.log(`[Offline Sync] Found ${queue.length} pending actions to synchronize.`);
    let syncSuccessCount = 0;

    for (const action of queue) {
      try {
        if (action.type === "ADD_TICKET") {
          const res = await fetch('/api/tickets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(action.payload)
          });
          if (res.ok) {
            await removeOfflineAction(action.id);
            syncSuccessCount++;
          }
        } else if (action.type === "UPDATE_TICKET") {
          const { ticketId, statusData } = action.payload;
          const res = await fetch(`/api/tickets/${ticketId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(statusData)
          });
          if (res.ok) {
            await removeOfflineAction(action.id);
            syncSuccessCount++;
          }
        } else if (action.type === "RATE_TICKET") {
          const { ticketId, rating, feedback } = action.payload;
          const res = await fetch(`/api/tickets/${ticketId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              status: 'CLOSED',
              rating,
              clientFeedback: feedback,
              billingStatus: 'BILLED',
              historyNote: `Klient potwierdził pomyślne usunięcie awarii i wystawił ocenę końcową: ${rating}/5 gwiazdek.`,
              actorName: 'Klient (Odbiorca)'
            })
          });
          if (res.ok) {
            await removeOfflineAction(action.id);
            syncSuccessCount++;
          }
        }
      } catch (err) {
        console.error(`[Offline Sync] Sync failed for action ${action.id}:`, err);
        break; // Stop syncing for now and try again later
      }
    }

    if (syncSuccessCount > 0) {
      console.log(`[Offline Sync] Synced ${syncSuccessCount} actions successfully.`);
      await refreshData();
    }
  };

  const safeFetchJson = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`HTTP error ${res.status}`);
    }
    const contentType = res.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      throw new Error("Response is not JSON");
    }
    return res.json();
  };

  // Fetch all states from the Express full-stack backend
  const refreshData = async () => {
    try {
      const [ticketsRes, techsRes, notifsRes, backupsRes, billingRes, usersRes, configRes, sparePartsRes, schedulesRes, rmaRes] = await Promise.all([
        safeFetchJson('/api/tickets'),
        safeFetchJson('/api/technicians'),
        safeFetchJson('/api/notifications'),
        safeFetchJson('/api/backups'),
        safeFetchJson('/api/billing/stats'),
        safeFetchJson('/api/users'),
        safeFetchJson('/api/config'),
        safeFetchJson('/api/spare-parts'),
        safeFetchJson('/api/maintenance-schedules').catch(() => []),
        safeFetchJson('/api/rma-claims').catch(() => [])
      ]);

      setTickets(ticketsRes);
      setTechnicians(techsRes);
      setNotifications(notifsRes);
      setBackupInfo(backupsRes);
      setBillingStats(billingRes);
      setUsers(usersRes);
      setConfig(configRes);
      setSpareParts(sparePartsRes || []);
      setMaintenanceSchedules(schedulesRes || []);
      setRmaClaims(rmaRes || []);

      // Cache state in IndexedDB for offline use
      const stateToCache = {
        tickets: ticketsRes,
        technicians: techsRes,
        notifications: notifsRes,
        backupStatus: backupsRes,
        users: usersRes,
        config: configRes,
        spareParts: sparePartsRes || []
      };
      await saveOfflineState(stateToCache as any);
    } catch (err) {
      console.warn("Unable to fetch fresh data from server, using offline cache fallback:", err instanceof Error ? err.message : err);
      const offlineState = await getOfflineState();
      if (offlineState) {
        console.log("[IndexedDB] Loaded offline state fallback:", offlineState);
        if (offlineState.tickets) setTickets(offlineState.tickets);
        if (offlineState.technicians) setTechnicians(offlineState.technicians);
        if (offlineState.notifications) setNotifications(offlineState.notifications);
        if (offlineState.backupStatus) setBackupInfo(offlineState.backupStatus);
        if (offlineState.users) setUsers(offlineState.users);
        if (offlineState.config) setConfig(offlineState.config);
        if (offlineState.spareParts) setSpareParts(offlineState.spareParts);
      }
    } finally {
      setLoading(false);
    }
  };

  // Track network connection online/offline events
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Sync on mount if already online
    if (navigator.onLine) {
      syncOfflineQueue();
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Real-time synchronization via WebSockets with safe polling fallback
  useEffect(() => {
    // Initial data fetch
    refreshData();

    let socket: WebSocket | null = null;
    let reconnectTimeout: any = null;
    let fallbackPollInterval: any = null;
    let delay = 2000;
    let isConnected = false;

    // Start fallback polling if not connected (runs every 5 seconds)
    fallbackPollInterval = setInterval(() => {
      if (!isConnected) {
        refreshData();
      }
    }, 5000);

    const connect = () => {
      try {
        const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const wsUrl = `${wsProtocol}//${window.location.host}/ws`;
        
        socket = new WebSocket(wsUrl);

        socket.onopen = () => {
          isConnected = true;
          delay = 2000; // Reset reconnect delay
          refreshData();
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === "DATA_UPDATED") {
              refreshData();
            }
          } catch (e) {
            console.error("[WebSocket] Failed to parse message:", e);
          }
        };

        socket.onclose = () => {
          isConnected = false;
          scheduleReconnect();
        };

        socket.onerror = () => {
          isConnected = false;
          socket?.close();
        };
      } catch (err) {
        isConnected = false;
        scheduleReconnect();
      }
    };

    const scheduleReconnect = () => {
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      reconnectTimeout = setTimeout(() => {
        connect();
        // Exponential backoff
        delay = Math.min(delay * 2, 16000);
      }, delay);
    };

    connect();

    // Cleanup on component unmount
    return () => {
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
      if (fallbackPollInterval) {
        clearInterval(fallbackPollInterval);
      }
    };
  }, []);

  // Post new ticket (Client / Coordinator phone intake)
  const handleRegisterTicket = async (ticketData: any) => {
    if (!navigator.onLine) {
      // Offline mode
      const offlineId = `TKT-OFFLINE-${Date.now()}`;
      const newTicket = {
        id: offlineId,
        ...ticketData,
        status: 'NEW',
        createdAt: new Date().toISOString(),
        history: [{
          date: new Date().toISOString(),
          status: 'NEW',
          note: 'Zgłoszenie utworzone w trybie offline.',
          actor: ticketData.reportedBy || 'Klient'
        }]
      };

      // Update state optimistically
      const updatedTickets = [newTicket, ...tickets];
      setTickets(updatedTickets);

      // Save offline state
      const offlineState = await getOfflineState();
      if (offlineState) {
        offlineState.tickets = updatedTickets;
        await saveOfflineState(offlineState as any);
      }

      // Queue offline action
      await queueOfflineAction("ADD_TICKET", ticketData);

      alert("Pracujesz w trybie offline. Zgłoszenie zostało zapisane lokalnie i zostanie przesłane automatycznie po odzyskaniu połączenia.");
      return newTicket;
    }

    // Online Mode - Optimistic UI Update
    const tempId = `TKT-TEMP-${Date.now()}`;
    const coords = ticketData.lat && ticketData.lng 
      ? { lat: Number(ticketData.lat), lng: Number(ticketData.lng) }
      : { lat: 52.2297, lng: 21.0122 }; // default to Warsaw

    const optimisticTicket = {
      id: tempId,
      companyName: ticketData.companyName || "Nienazwana firma",
      nip: ticketData.nip || "Brak NIP",
      address: ticketData.address || "Brak adresu",
      contactPhone: ticketData.contactPhone || "Brak kontaktu",
      description: ticketData.description || "Brak opisu",
      priority: ticketData.priority || "MEDIUM",
      status: "NEW",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      assignedTechnicianId: null,
      attachments: ticketData.attachments || [],
      history: [
        {
          id: `H-TEMP-${Date.now()}`,
          timestamp: new Date().toISOString(),
          status: "NEW",
          note: ticketData.source === "PHONE" 
            ? "Zgłoszenie rejestrowane telefonicznie (zapisywanie...)" 
            : "Zgłoszenie rejestrowane online (zapisywanie...)",
          actor: ticketData.actorName || "Klient"
        }
      ],
      solution: null,
      signature: null,
      workTimeMinutes: 0,
      materialsCost: 0,
      billingStatus: "PENDING",
      rating: null,
      clientFeedback: null,
      serviceType: ticketData.serviceType || "WARRANTY",
      paymentStatus: ticketData.paymentStatus || (ticketData.serviceType === "WARRANTY" ? "N/A" : "UNPAID"),
      machineProductionYear: ticketData.machineProductionYear ? Number(ticketData.machineProductionYear) : 2025,
      machineSerialNumber: ticketData.machineSerialNumber || undefined,
      lat: coords.lat,
      lng: coords.lng,
      isOptimistic: true
    };

    const previousTickets = [...tickets];
    setTickets([optimisticTicket, ...tickets]);

    try {
      const response = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ticketData)
      });
      const data = await response.json();
      
      // Replace the optimistic ticket with the real saved ticket from the backend
      setTickets(prev => prev.map(t => t.id === tempId ? data : t));
      
      // Update local storage cache
      const updatedTickets = [data, ...previousTickets];
      const offlineState = await getOfflineState();
      if (offlineState) {
        offlineState.tickets = updatedTickets;
        await saveOfflineState(offlineState as any);
      }
      return data;
    } catch (err) {
      console.error("Error registering ticket (rolling back):", err);
      // Rollback on network failure
      setTickets(previousTickets);
      throw err;
    }
  };

  // Assign technician or team of technicians to a ticket
  const handleAssignTicket = async (ticketId: string, technicianIdParam: string | string[]) => {
    let techIds: string[] = [];
    if (Array.isArray(technicianIdParam)) {
      techIds = technicianIdParam.filter(id => id && id !== 'unassigned' && id !== 'NONE');
    } else if (technicianIdParam && technicianIdParam !== 'unassigned' && technicianIdParam !== 'NONE') {
      techIds = [technicianIdParam];
    }

    const newTechId = techIds[0] || null;
    const newStatus = techIds.length > 0 ? 'ASSIGNED' : 'NEW';
    const actorName = session ? session.name : 'Koordynator';

    if (!navigator.onLine) {
      // Offline mode
      const updatedTickets = tickets.map(t => {
        if (t.id === ticketId) {
          const history = [...(t.history || [])];
          history.push({
            date: new Date().toISOString(),
            status: newStatus as any,
            note: `Przypisywanie serwisantów (${techIds.length}) (Tryb offline).`,
            actor: actorName
          });
          return {
            ...t,
            assignedTechnicianId: newTechId,
            assignedTechnicianIds: techIds,
            status: newStatus,
            history
          };
        }
        return t;
      });

      const updatedTechs = technicians.map(tech => {
        if (techIds.includes(tech.id)) {
          return { ...tech, activeTicketId: ticketId, status: 'ON_SITE' };
        } else if (tech.activeTicketId === ticketId) {
          return { ...tech, activeTicketId: null, status: 'AVAILABLE' };
        }
        return tech;
      });

      setTickets(updatedTickets as any);
      setTechnicians(updatedTechs as any);

      // Save offline state
      const offlineState = await getOfflineState();
      if (offlineState) {
        offlineState.tickets = updatedTickets as any;
        offlineState.technicians = updatedTechs as any;
        await saveOfflineState(offlineState as any);
      }

      // Queue offline actions
      await queueOfflineAction("UPDATE_TICKET", {
        ticketId,
        statusData: {
          assignedTechnicianId: newTechId,
          assignedTechnicianIds: techIds,
          status: newStatus,
          actorName
        }
      });

      alert("Zlecenie zostało przypisane lokalnie w trybie offline. Dane zostaną zsynchronizowane po odzyskaniu połączenia.");
      return;
    }

    // Online Mode - Optimistic UI Update
    const previousTickets = [...tickets];
    const previousTechnicians = [...technicians];

    const updatedTickets = tickets.map(t => {
      if (t.id === ticketId) {
        const history = [...(t.history || [])];
        history.push({
          id: `H-TEMP-${Date.now()}`,
          timestamp: new Date().toISOString(),
          status: newStatus as any,
          note: `Przypisywanie serwisantów (${techIds.length}) (zapisywanie...).`,
          actor: actorName
        });
        return {
          ...t,
          assignedTechnicianId: newTechId,
          assignedTechnicianIds: techIds,
          status: newStatus,
          history,
          isOptimistic: true
        };
      }
      return t;
    });

    const updatedTechs = technicians.map(tech => {
      if (techIds.includes(tech.id)) {
        return { ...tech, activeTicketId: ticketId, status: 'ON_SITE' };
      } else if (tech.activeTicketId === ticketId) {
        return { ...tech, activeTicketId: null, status: 'AVAILABLE' };
      }
      return tech;
    });

    setTickets(updatedTickets as any);
    setTechnicians(updatedTechs as any);

    try {
      // Step 1: Assign technician ids and change status in ticket
      await fetch(`/api/tickets/${ticketId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignedTechnicianId: newTechId,
          assignedTechnicianIds: techIds,
          status: newStatus,
          actorName
        })
      });

      // Step 2: Update technician statuses
      for (const tech of technicians) {
        if (techIds.includes(tech.id)) {
          await fetch(`/api/technicians/${tech.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ activeTicketId: ticketId, status: 'ON_SITE' })
          });
        } else if (tech.activeTicketId === ticketId) {
          await fetch(`/api/technicians/${tech.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ activeTicketId: null, status: 'AVAILABLE' })
          });
        }
      }

      await refreshData();
    } catch (err) {
      console.error("Error assigning ticket (rolling back):", err);
      // Rollback to known-good state
      setTickets(previousTickets);
      setTechnicians(previousTechnicians);
      throw err;
    }
  };

  // Update ticket (Serwisant workflow)
  const handleUpdateTicketStatus = async (ticketId: string, statusData: any) => {
    if (!navigator.onLine) {
      const updatedTickets = tickets.map(t => {
        if (t.id === ticketId) {
          const history = [...(t.history || [])];
          history.push({
            date: new Date().toISOString(),
            status: statusData.status,
            note: statusData.note || `Aktualizacja statusu (Tryb offline).`,
            actor: statusData.actorName || 'Serwisant'
          });
          return {
            ...t,
            ...statusData,
            history
          };
        }
        return t;
      });

      let updatedTechs = [...technicians];
      if (statusData.status === 'RESOLVED') {
        const ticket = tickets.find(t => t.id === ticketId);
        if (ticket && ticket.assignedTechnicianId) {
          updatedTechs = technicians.map(tech => {
            if (tech.id === ticket.assignedTechnicianId) {
              return { ...tech, activeTicketId: null, status: 'AVAILABLE' };
            }
            return tech;
          });
        }
      }

      setTickets(updatedTickets as any);
      setTechnicians(updatedTechs as any);

      const offlineState = await getOfflineState();
      if (offlineState) {
        offlineState.tickets = updatedTickets as any;
        offlineState.technicians = updatedTechs as any;
        await saveOfflineState(offlineState as any);
      }

      await queueOfflineAction("UPDATE_TICKET", { ticketId, statusData });

      alert("Zaktualizowano status lokalnie w trybie offline. Zostanie zsynchronizowany po powrocie do sieci.");
      return { id: ticketId, ...statusData };
    }

    // Online Mode - Optimistic UI Update
    const previousTickets = [...tickets];
    const previousTechnicians = [...technicians];

    const updatedTickets = tickets.map(t => {
      if (t.id === ticketId) {
        const history = [...(t.history || [])];
        history.push({
          id: `H-TEMP-${Date.now()}`,
          timestamp: new Date().toISOString(),
          status: statusData.status || t.status,
          note: statusData.note || statusData.historyNote || `Aktualizacja statusu (zapisywanie...).`,
          actor: statusData.actorName || 'Serwisant'
        });
        return {
          ...t,
          ...statusData,
          history,
          isOptimistic: true
        };
      }
      return t;
    });

    let updatedTechs = [...technicians];
    if (statusData.status === 'RESOLVED') {
      const ticket = tickets.find(t => t.id === ticketId);
      if (ticket && ticket.assignedTechnicianId) {
        updatedTechs = technicians.map(tech => {
          if (tech.id === ticket.assignedTechnicianId) {
            return { ...tech, activeTicketId: null, status: 'AVAILABLE' };
          }
          return tech;
        });
      }
    }

    setTickets(updatedTickets as any);
    setTechnicians(updatedTechs as any);

    try {
      const response = await fetch(`/api/tickets/${ticketId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(statusData)
      });
      const updatedTicket = await response.json();

      // If resolved, clean technician active assignment status
      if (statusData.status === 'RESOLVED' && updatedTicket.assignedTechnicianId) {
        await fetch(`/api/technicians/${updatedTicket.assignedTechnicianId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            activeTicketId: null,
            status: 'AVAILABLE'
          })
        });
      }

      await refreshData();
      return updatedTicket;
    } catch (err) {
      console.error("Error updating ticket (rolling back):", err);
      // Rollback to known-good state
      setTickets(previousTickets);
      setTechnicians(previousTechnicians);
      throw err;
    }
  };

  // Update technician hourly rates (Admin panel rules)
  const handleUpdateTechnicianRate = async (id: string, rate: number) => {
    try {
      await fetch(`/api/technicians/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hourlyRate: rate })
      });
      await refreshData();
    } catch (err) {
      console.error("Error updating hourly rate:", err);
      throw err;
    }
  };

  const handleCreateUser = async (userData: Partial<AppUser>) => {
    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      });
      const data = await response.json();
      await refreshData();
      return data;
    } catch (err) {
      console.error("Error creating user:", err);
      throw err;
    }
  };

  const handleUpdateUser = async (id: string, userData: Partial<AppUser>) => {
    try {
      const response = await fetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      });
      const data = await response.json();
      await refreshData();
      return data;
    } catch (err) {
      console.error("Error updating user:", err);
      throw err;
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      await fetch(`/api/users/${id}`, {
        method: 'DELETE'
      });
      await refreshData();
    } catch (err) {
      console.error("Error deleting user:", err);
      throw err;
    }
  };

  const handleUpdateConfig = async (configData: Partial<AppConfig>) => {
    try {
      const response = await fetch('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(configData)
      });
      const data = await response.json();
      await refreshData();
      return data;
    } catch (err) {
      console.error("Error updating config:", err);
      throw err;
    }
  };

  // Client confirms/rates resolved ticket
  const handleRateAndCloseTicket = async (ticketId: string, rating: number, feedback: string) => {
    if (!navigator.onLine) {
      const updatedTickets = tickets.map(t => {
        if (t.id === ticketId) {
          const history = [...(t.history || [])];
          history.push({
            date: new Date().toISOString(),
            status: 'CLOSED',
            note: `Klient potwierdził pomyślne usunięcie awarii i wystawił ocenę końcową: ${rating}/5 gwiazdek.`,
            actor: 'Klient (Odbiorca)'
          });
          return {
            ...t,
            status: 'CLOSED',
            rating,
            clientFeedback: feedback,
            billingStatus: 'BILLED',
            history
          };
        }
        return t;
      });

      setTickets(updatedTickets as any);

      const offlineState = await getOfflineState();
      if (offlineState) {
        offlineState.tickets = updatedTickets as any;
        await saveOfflineState(offlineState as any);
      }

      await queueOfflineAction("RATE_TICKET", { ticketId, rating, feedback });

      alert("Dziękujemy za ocenę! Zgłoszenie zostało zamknięte i ocenione w trybie offline. Dane zostaną zsynchronizowane automatycznie.");
      return;
    }

    // Online Mode - Optimistic UI Update
    const previousTickets = [...tickets];

    const updatedTickets = tickets.map(t => {
      if (t.id === ticketId) {
        const history = [...(t.history || [])];
        history.push({
          id: `H-TEMP-${Date.now()}`,
          timestamp: new Date().toISOString(),
          status: 'CLOSED',
          note: `Klient potwierdził pomyślne usunięcie awarii i wystawił ocenę końcową: ${rating}/5 gwiazdek. (Zapisywanie...)`,
          actor: 'Klient (Odbiorca)'
        });
        return {
          ...t,
          status: 'CLOSED',
          rating,
          clientFeedback: feedback,
          billingStatus: 'BILLED',
          history,
          isOptimistic: true
        };
      }
      return t;
    });

    setTickets(updatedTickets as any);

    try {
      await fetch(`/api/tickets/${ticketId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'CLOSED',
          rating,
          clientFeedback: feedback,
          billingStatus: 'BILLED', // complete billing workflow
          historyNote: `Klient potwierdził pomyślne usunięcie awarii i wystawił ocenę końcową: ${rating}/5 gwiazdek.`,
          actorName: 'Klient (Odbiorca)'
        })
      });
      await refreshData();
    } catch (err) {
      console.error("Error rating ticket (rolling back):", err);
      // Rollback to known-good state
      setTickets(previousTickets);
      throw err;
    }
  };

  // Trigger Excel CSV backup with OneDrive Sync
  const handleSyncOneDrive = async () => {
    try {
      const response = await fetch('/api/backups/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await response.json();
      await refreshData();
      return data;
    } catch (err) {
      console.error("Error syncing OneDrive:", err);
      throw err;
    }
  };

  const handleCreateSparePart = async (partData: any) => {
    try {
      const res = await fetch('/api/spare-parts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partData)
      });
      if (!res.ok) throw new Error("Failed to create spare part");
      await refreshData();
    } catch (err) {
      console.error("Error creating spare part:", err);
      alert("Błąd podczas dodawania części.");
    }
  };

  const handleUpdateSparePart = async (id: string, partData: any) => {
    try {
      const res = await fetch(`/api/spare-parts/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partData)
      });
      if (!res.ok) throw new Error("Failed to update spare part");
      await refreshData();
    } catch (err) {
      console.error("Error updating spare part:", err);
      alert("Błąd podczas aktualizacji części.");
    }
  };

  const handleDeleteSparePart = async (id: string) => {
    try {
      const res = await fetch(`/api/spare-parts/${id}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error("Failed to delete spare part");
      await refreshData();
    } catch (err) {
      console.error("Error deleting spare part:", err);
      alert("Błąd podczas usuwania części.");
    }
  };

  const handleBulkImportSpareParts = async (parts: any[]) => {
    try {
      const res = await fetch('/api/spare-parts/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parts)
      });
      if (!res.ok) throw new Error("Failed to bulk import spare parts");
      const data = await res.json();
      await refreshData();
      return data;
    } catch (err) {
      console.error("Error bulk importing spare parts:", err);
      alert("Błąd podczas importu części.");
      throw err;
    }
  };

  const handleAddSchedule = async (scheduleData: Omit<MaintenanceSchedule, 'id'>) => {
    try {
      const res = await fetch('/api/maintenance-schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(scheduleData)
      });
      if (!res.ok) throw new Error("Failed to add schedule");
      await refreshData();
    } catch (err) {
      console.error("Error adding schedule:", err);
    }
  };

  const handleUpdateSchedule = async (schedule: MaintenanceSchedule) => {
    try {
      const res = await fetch(`/api/maintenance-schedules/${schedule.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(schedule)
      });
      if (!res.ok) throw new Error("Failed to update schedule");
      await refreshData();
    } catch (err) {
      console.error("Error updating schedule:", err);
    }
  };

  const handleCreateInspectionTicket = async (schedule: MaintenanceSchedule) => {
    // Enforce 1 active ticket per machine rule
    const activeTicket = tickets.find(t => {
      if (['RESOLVED', 'CLOSED'].includes(t.status)) return false;
      if (schedule.machineSerialNumber && t.machineSerialNumber) {
        if (schedule.machineSerialNumber.trim().toLowerCase() === t.machineSerialNumber.trim().toLowerCase()) {
          return true;
        }
      }
      if (
        schedule.companyName.trim().toLowerCase() === t.companyName.trim().toLowerCase() &&
        schedule.machineModel.trim().toLowerCase() === t.machineModel.trim().toLowerCase()
      ) {
        return true;
      }
      return false;
    });

    if (activeTicket) {
      alert(`Dla maszyny ${schedule.machineModel} (SN: ${schedule.machineSerialNumber}) istnieje już aktywne zgłoszenie w toku (${activeTicket.id}, status: ${activeTicket.status}). Ograniczenie: Dozwolone jest tylko 1 aktywne zgłoszenie dla danej maszyny w jednym czasie.`);
      return;
    }

    try {
      const ticketData = {
        companyName: schedule.companyName,
        nip: schedule.nip || '',
        address: schedule.address,
        contactPhone: schedule.contactPhone,
        contactEmail: schedule.contactEmail,
        machineModel: schedule.machineModel,
        machineSerialNumber: schedule.machineSerialNumber,
        description: `Planowy przegląd okresowy geometrii, wrzeciona i centralnego smarowania wg Umowy ${schedule.contractNumber || ''}.`,
        serviceType: 'PERIODIC_INSPECTION' as const,
        priority: 'STANDARD' as const,
        assignedTechnicianId: schedule.assignedTechnicianId,
        assignedTechnicianIds: schedule.assignedTechnicianId ? [schedule.assignedTechnicianId] : [],
        inspectionChecklist: [
          { id: 'CHK-1', category: 'GEOMETRY', title: 'Pomiar prostopadłości osi X i Y czujnikiem mikrometrycznym (luz < 0.02mm)', passed: true, valueRecorded: '0.012 mm' },
          { id: 'CHK-2', category: 'GEOMETRY', title: 'Sprawdzenie luźności i stanu śrub kulowych / listew zębatych osi Z', passed: true },
          { id: 'CHK-3', category: 'LUBRICATION', title: 'Inspekcja układu centralnego smarowania, drożność przewodów olejowych', passed: true },
          { id: 'CHK-4', category: 'SPINDLE', title: 'Weryfikacja bicia stożka wrzeciona HSD/Syntec oraz chłodzenia', passed: true, valueRecorded: '24°C' },
          { id: 'CHK-5', category: 'ELECTRICAL', title: 'Pomiar prądów roboczych serwonapędów i kontrola połączeń szafy sterowniczej', passed: true },
          { id: 'CHK-6', category: 'FILTERS', title: 'Czyszczenie / Wymiana filtrów powietrza szafy i układu odciągowego', passed: true },
          { id: 'CHK-7', category: 'SAFETY', title: 'Test wyłączników bezpieczeństwa E-STOP i krańcówek osiowych', passed: true },
          { id: 'CHK-8', category: 'TEST_CUT', title: 'Wykonanie cięcia próbnego programu testowego (Sample Test Program G-code)', passed: true }
        ]
      };

      await handleRegisterTicket(ticketData);
      const nextD = new Date(schedule.nextInspectionDate);
      nextD.setMonth(nextD.getMonth() + (schedule.intervalMonths || 6));
      await handleUpdateSchedule({
        ...schedule,
        nextInspectionDate: nextD.toISOString().split('T')[0],
        status: 'COMPLETED'
      });
    } catch (err) {
      console.error("Error creating inspection ticket:", err);
    }
  };

  const handleAddRmaClaim = async (rmaData: Omit<RmaClaim, 'id' | 'createdAt' | 'updatedAt'>) => {
    try {
      const res = await fetch('/api/rma-claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rmaData)
      });
      if (!res.ok) throw new Error("Failed to add RMA claim");
      await refreshData();
    } catch (err) {
      console.error("Error adding RMA claim:", err);
    }
  };

  const handleUpdateRmaStatus = async (rmaId: string, status: RmaClaim['status'], notes?: string) => {
    try {
      const res = await fetch(`/api/rma-claims/${rmaId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, notes })
      });
      if (!res.ok) throw new Error("Failed to update RMA status");
      await refreshData();
    } catch (err) {
      console.error("Error updating RMA status:", err);
    }
  };

  const handleSaveWarrantyClaim = async (ticketId: string, claimData: WarrantyClaimInfo) => {
    try {
      await handleUpdateTicketStatus(ticketId, {
        warrantyClaim: claimData,
        historyNote: `Zaktualizowano kartę gwarancyjną / reklamacyjną (RMA: ${claimData.claimNumber}). Decyzja: ${claimData.qaDecision}`,
        actorName: claimData.qaInspector || 'Dział Jakości'
      });
    } catch (err) {
      console.error("Error saving warranty claim:", err);
    }
  };

  const handleSaveInspectionChecklist = async (ticketId: string, checklist: InspectionChecklistItem[]) => {
    try {
      await handleUpdateTicketStatus(ticketId, {
        inspectionChecklist: checklist,
        historyNote: `Zaktualizowano protokół karty przeglądu okresowego (Zaliczone: ${checklist.filter(c => c.passed).length}/${checklist.length}).`,
        actorName: 'Serwisant / Inspector'
      });
    } catch (err) {
      console.error("Error saving inspection checklist:", err);
    }
  };

  const handleLogout = () => {
    setSession(null);
    setIsClientPortal(false);
  };

  // Loading indicator
  if (loading && tickets.length === 0) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-300 text-xs mt-4 font-semibold tracking-wider uppercase">Ładowanie systemów PortalPRO...</p>
      </div>
    );
  }

  // SCREEN ROUTING DISPATCHER
  let viewNode;

  // Case A: Client Portal is requested
  if (isClientPortal) {
    viewNode = (
      <ClientForm
        onBackToLogin={() => setIsClientPortal(false)}
        onSubmitTicket={handleRegisterTicket}
        tickets={tickets}
        onRateTicket={handleRateAndCloseTicket}
        config={config}
      />
    );
  } else if (session && session.isAuthenticated) {
    // Case B: Logged in users dashboard view
    switch (session.role) {
      case 'COORDINATOR':
        viewNode = (
          <CoordinatorView
            tickets={tickets}
            technicians={technicians}
            notifications={notifications}
            spareParts={spareParts}
            maintenanceSchedules={maintenanceSchedules}
            rmaClaims={rmaClaims}
            onRefreshSpareParts={refreshData}
            onBulkImportSpareParts={handleBulkImportSpareParts}
            onAssignTicket={handleAssignTicket}
            onRegisterPhoneTicket={handleRegisterTicket}
            onSyncOneDrive={handleSyncOneDrive}
            backupInfo={backupInfo}
            onLogOut={handleLogout}
            sessionName={session.name}
            onUpdateTicket={handleUpdateTicketStatus}
            config={config}
            onAddSchedule={handleAddSchedule}
            onUpdateSchedule={handleUpdateSchedule}
            onCreateInspectionTicket={handleCreateInspectionTicket}
            onAddRmaClaim={handleAddRmaClaim}
            onUpdateRmaStatus={handleUpdateRmaStatus}
            onSaveWarrantyClaim={handleSaveWarrantyClaim}
            onSaveInspectionChecklist={handleSaveInspectionChecklist}
          />
        );
        break;
      case 'TECHNICIAN':
        // Find specific logged in technician instance or fallback
        const loggedTech = technicians.find(t => (session?.technicianId && t.id === session.technicianId) || (session?.email && t.email === session.email)) || technicians[0] || {
          id: session?.technicianId || 'TECH-1',
          name: session?.name || 'Serwisant PGCNC',
          email: session?.email || 'serwisant@pgcnc.pl',
          phone: '+48 500 000 000',
          status: 'AVAILABLE',
          hourlyRate: 150,
          currentLocation: { lat: 52.2297, lng: 21.0122, address: 'Warszawa' },
          activeTicketId: null
        };
        const currentTechUser = users.find(u => u.email === session?.email || u.id === session?.userId);
        viewNode = (
          <TechnicianView
            tickets={tickets}
            technicians={technicians}
            technician={loggedTech}
            spareParts={spareParts}
            onUpdateTicketStatus={handleUpdateTicketStatus}
            onLogOut={handleLogout}
            currentUser={currentTechUser}
            onRefreshData={refreshData}
          />
        );
        break;
      case 'ADMINISTRATOR':
        viewNode = (
          <AdminView
            tickets={tickets}
            technicians={technicians}
            billingStats={billingStats}
            users={users}
            config={config}
            spareParts={spareParts}
            onCreateSparePart={handleCreateSparePart}
            onUpdateSparePart={handleUpdateSparePart}
            onDeleteSparePart={handleDeleteSparePart}
            onBulkImportSpareParts={handleBulkImportSpareParts}
            onUpdateTechnicianRate={handleUpdateTechnicianRate}
            onUpdateUser={handleUpdateUser}
            onCreateUser={handleCreateUser}
            onDeleteUser={handleDeleteUser}
            onUpdateConfig={handleUpdateConfig}
            onLogOut={handleLogout}
          />
        );
        break;
      default:
        viewNode = (
          <LoginScreen
            users={users}
            technicians={technicians}
            config={config}
            onLoginSuccess={setSession}
            onSelectClientPortal={() => setIsClientPortal(true)}
          />
        );
    }
  } else {
    // Case C: Base login selector screen
    viewNode = (
      <LoginScreen
        users={users}
        technicians={technicians}
        config={config}
        onLoginSuccess={setSession}
        onSelectClientPortal={() => setIsClientPortal(true)}
      />
    );
  }

  return (
    <>
      {viewNode}
      {/* Offline/Online Mode Floating Badge */}
      <div className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold shadow-lg transition-all duration-300 ${
        isOnline 
          ? "bg-slate-800/95 text-emerald-400 border border-emerald-500/30 hover:opacity-20 cursor-pointer" 
          : "bg-rose-600 text-white border border-rose-400 animate-pulse"
      }`}>
        <span className={`w-2.5 h-2.5 rounded-full ${isOnline ? "bg-emerald-400 animate-ping" : "bg-rose-200"}`}></span>
        {isOnline ? "Połączony (Online)" : "Brak sieci (Tryb offline)"}
      </div>
    </>
  );
}
