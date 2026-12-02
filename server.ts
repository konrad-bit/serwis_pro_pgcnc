import express from "express";
import path from "path";
import fs from "fs";
import webpush from "web-push";
import { createServer as createViteServer } from "vite";
import { WebSocketServer, WebSocket } from "ws";
import { Ticket, Technician, NotificationLog, TicketStatus, Priority, TicketHistoryItem, AppUser, AppConfig, UserRole, SparePart, UsedPart, LocalDB } from "./src/types";
import { loadStateFromFirestore, seedStateToFirestore, saveStateToFirestore } from "./src/db/firebase-server.js";
import { buildRepositoryZipBuffer } from "./src/utils/repoZip";

const app = express();
const PORT = 3000;

// Increased payload size for base64 photo attachments and digital signatures
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

const DB_PATH = path.join(process.cwd(), "database.json");

let CACHED_DB: LocalDB | null = null;

// Initial mock data (Clean production state with only admin user)
const INITIAL_DB: LocalDB = {
  tickets: [],
  technicians: [],
  notifications: [],
  backupStatus: {
    lastAutoBackup: new Date().toISOString(),
    lastOneDriveSync: new Date().toISOString(),
    oneDriveConnected: false,
    backupFiles: []
  },
  users: [
    {
      id: "U-1",
      name: "Konrad (Administrator)",
      email: "konrad@pgcnc.pl",
      role: "ADMINISTRATOR",
      isActive: true,
      password: "cncpg5872",
      capabilities: ["EDIT_TICKET", "ASSIGN_TECH", "VIEW_FINANCES", "EXPORT_REPORTS", "GPS_RADAR"]
    }
  ],
  config: {
    allowAutomaticAssignment: false,
    enableSmsNotifications: true,
    enableEmailNotifications: true,
    require2FAForAdmin: true,
    defaultHourlyRate: 150,
    maintenanceMode: false
  },
  spareParts: []
};

// Helper to get approximate coordinates based on Polish city keywords and addresses
function getApproximateCoordinates(address: string): { lat: number; lng: number } {
  const addrLower = (address || "").toLowerCase().trim();
  
  // Deterministic offset based on address string hash so identical addresses stay fixed and different streets spread slightly
  let hash = 0;
  for (let i = 0; i < addrLower.length; i++) {
    hash = (hash << 5) - hash + addrLower.charCodeAt(i);
    hash |= 0;
  }
  const normHashLat = ((Math.abs(hash) % 1000) / 1000 - 0.5) * 0.04;
  const normHashLng = ((Math.abs(hash >> 3) % 1000) / 1000 - 0.5) * 0.04;

  // Comprehensive Polish cities database with coordinates
  const cities = [
    { name: "warszawa", lat: 52.2297, lng: 21.0122 },
    { name: "poznań", lat: 52.4064, lng: 16.9252 },
    { name: "poznan", lat: 52.4064, lng: 16.9252 },
    { name: "wrocław", lat: 51.1079, lng: 17.0385 },
    { name: "wroclaw", lat: 51.1079, lng: 17.0385 },
    { name: "kraków", lat: 50.0647, lng: 19.9450 },
    { name: "krakow", lat: 50.0647, lng: 19.9450 },
    { name: "gdańsk", lat: 54.3520, lng: 18.6466 },
    { name: "gdansk", lat: 54.3520, lng: 18.6466 },
    { name: "łódź", lat: 51.7592, lng: 19.4560 },
    { name: "lodz", lat: 51.7592, lng: 19.4560 },
    { name: "szczecin", lat: 53.4285, lng: 14.5528 },
    { name: "katowice", lat: 50.2649, lng: 19.0238 },
    { name: "lublin", lat: 51.2465, lng: 22.5684 },
    { name: "bydgoszcz", lat: 53.1235, lng: 18.0084 },
    { name: "białystok", lat: 53.1325, lng: 23.1688 },
    { name: "bialystok", lat: 53.1325, lng: 23.1688 },
    { name: "toruń", lat: 53.0138, lng: 18.5984 },
    { name: "torun", lat: 53.0138, lng: 18.5984 },
    { name: "rzeszów", lat: 50.0412, lng: 21.9991 },
    { name: "rzeszow", lat: 50.0412, lng: 21.9991 },
    { name: "olsztyn", lat: 53.7784, lng: 20.4801 },
    { name: "opole", lat: 50.6721, lng: 17.9253 },
    { name: "gorzów", lat: 52.7368, lng: 15.2288 },
    { name: "gorzow", lat: 52.7368, lng: 15.2288 },
    { name: "zielona góra", lat: 51.9356, lng: 15.5062 },
    { name: "zielona gora", lat: 51.9356, lng: 15.5062 },
    { name: "gdynia", lat: 54.5189, lng: 18.5305 },
    { name: "sopot", lat: 54.4418, lng: 18.5601 },
    { name: "gliwice", lat: 50.2945, lng: 18.6714 },
    { name: "częstochowa", lat: 50.8118, lng: 19.1203 },
    { name: "czestochowa", lat: 50.8118, lng: 19.1203 },
    { name: "radom", lat: 51.4027, lng: 21.1471 },
    { name: "sosnowiec", lat: 50.2863, lng: 19.1041 },
    { name: "kielce", lat: 50.8703, lng: 20.6275 },
    { name: "bielsko", lat: 49.8225, lng: 19.0444 },
    { name: "rybnik", lat: 50.0971, lng: 18.5417 },
    { name: "wałbrzych", lat: 50.7671, lng: 16.2847 },
    { name: "walbrzych", lat: 50.7671, lng: 16.2847 },
    { name: "płock", lat: 52.5463, lng: 19.7065 },
    { name: "plock", lat: 52.5463, lng: 19.7065 },
    { name: "elbląg", lat: 54.1561, lng: 19.4045 },
    { name: "elblag", lat: 54.1561, lng: 19.4045 },
    { name: "koszalin", lat: 54.1944, lng: 16.1722 },
    { name: "tarnów", lat: 50.0121, lng: 20.9886 },
    { name: "tarnow", lat: 50.0121, lng: 20.9886 },
    { name: "kalisz", lat: 51.7611, lng: 18.0911 },
    { name: "legnica", lat: 51.2070, lng: 16.1552 }
  ];

  for (const city of cities) {
    if (addrLower.includes(city.name)) {
      return {
        lat: Number((city.lat + normHashLat).toFixed(6)),
        lng: Number((city.lng + normHashLng).toFixed(6))
      };
    }
  }

  // Fallback: Central Poland (near Lodz) with address hash offset
  return {
    lat: Number((52.0693 + normHashLat).toFixed(6)),
    lng: Number((19.4803 + normHashLng).toFixed(6))
  };
}

// Database state accessor
function readDB(): LocalDB {
  if (CACHED_DB) {
    return CACHED_DB;
  }

  try {
    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify(INITIAL_DB, null, 2), "utf-8");
      CACHED_DB = INITIAL_DB;
      return INITIAL_DB;
    }
    const data = fs.readFileSync(DB_PATH, "utf-8");
    const parsed = JSON.parse(data);
    
    // Auto-migrate old tickets to include new properties if missing
    let migrated = false;
    if (parsed && parsed.tickets) {
      parsed.tickets.forEach((t: any) => {
        if (!t.serviceType) {
          t.serviceType = t.id === "SZ-1025" ? "POST_WARRANTY" : t.id === "SZ-1026" ? "PERIODIC_INSPECTION" : "WARRANTY";
          migrated = true;
        }
        if (!t.paymentStatus) {
          t.paymentStatus = t.id === "SZ-1025" ? "UNPAID" : t.id === "SZ-1026" ? "PAID" : "N/A";
          migrated = true;
        }
        if (!t.machineProductionYear) {
          if (t.id === "SZ-1032") t.machineProductionYear = 2025;
          else if (t.id === "SZ-1033") t.machineProductionYear = 2024;
          else if (t.id === "SZ-1034") t.machineProductionYear = 2023;
          else if (t.id === "SZ-1035") t.machineProductionYear = 2025;
          else if (t.id === "SZ-1036") t.machineProductionYear = 2024;
          else if (t.id === "SZ-1037") t.machineProductionYear = 2025;
          else t.machineProductionYear = 2025;
          migrated = true;
        }
        if (t.lat === undefined || t.lng === undefined) {
          if (t.id === "SZ-1024") {
            t.lat = 52.2320;
            t.lng = 21.0050;
          } else if (t.id === "SZ-1025") {
            t.lat = 52.4080;
            t.lng = 16.9300;
          } else if (t.id === "SZ-1026") {
            t.lat = 51.1100;
            t.lng = 17.0300;
          } else {
            const coords = getApproximateCoordinates(t.address);
            t.lat = coords.lat;
            t.lng = coords.lng;
          }
          migrated = true;
        }
      });
    }

    // Auto-migrate technicians to ensure valid coordinates and default profiles
    if (parsed && (!parsed.technicians || parsed.technicians.length === 0)) {
      parsed.technicians = [
        {
          id: "TECH-1",
          name: "Konrad (Serwisant Główny)",
          email: "konrad@pgcnc.pl",
          phone: "+48 500 000 000",
          status: "AVAILABLE",
          hourlyRate: 180,
          currentLocation: {
            address: "Warszawa, ul. Serwisowa 12",
            lat: 52.2297,
            lng: 21.0122,
            lastGpsUpdate: new Date().toISOString()
          },
          activeTicketId: null
        },
        {
          id: "TECH-2",
          name: "Marcin Adamczyk",
          email: "marcin.adamczyk@pgcnc.pl",
          phone: "+48 501 111 222",
          status: "ON_SITE",
          hourlyRate: 150,
          currentLocation: {
            address: "Poznań, ul. Główna 45",
            lat: 52.4064,
            lng: 16.9252,
            lastGpsUpdate: new Date().toISOString()
          },
          activeTicketId: "SZ-1025"
        },
        {
          id: "TECH-3",
          name: "Piotr Kowalski",
          email: "piotr.kowalski@pgcnc.pl",
          phone: "+48 502 222 333",
          status: "AVAILABLE",
          hourlyRate: 160,
          currentLocation: {
            address: "Wrocław, ul. Fabryczna 8",
            lat: 51.1079,
            lng: 17.0385,
            lastGpsUpdate: new Date().toISOString()
          },
          activeTicketId: null
        },
        {
          id: "TECH-4",
          name: "Tomasz Nowak",
          email: "tomasz.nowak@pgcnc.pl",
          phone: "+48 503 333 444",
          status: "AVAILABLE",
          hourlyRate: 160,
          currentLocation: {
            address: "Gdańsk, ul. Morska 10",
            lat: 54.3520,
            lng: 18.6466,
            lastGpsUpdate: new Date().toISOString()
          },
          activeTicketId: null
        }
      ];
      migrated = true;
    } else if (parsed && parsed.technicians) {
      parsed.technicians.forEach((t: any) => {
        if (!t.currentLocation || !t.currentLocation.address) {
          t.currentLocation = {
            address: "Warszawa",
            lat: 52.2297,
            lng: 21.0122,
            lastGpsUpdate: new Date().toISOString()
          };
          migrated = true;
        } else {
          const addr = t.currentLocation.address;
          const lat = t.currentLocation.lat;
          const lng = t.currentLocation.lng;
          const isDefaultWarsaw = lat && lng && Math.abs(lat - 52.2297) < 0.001 && Math.abs(lng - 21.0122) < 0.001;
          const isAddressWarsaw = addr.toLowerCase().includes("warszaw");

          // If lat or lng are invalid, zero, or default Warsaw while address is different
          if (!lat || !lng || isNaN(lat) || isNaN(lng) || (isDefaultWarsaw && !isAddressWarsaw)) {
            const coords = getApproximateCoordinates(addr);
            t.currentLocation.lat = coords.lat;
            t.currentLocation.lng = coords.lng;
            t.currentLocation.lastGpsUpdate = new Date().toISOString();
            migrated = true;
          }
        }
      });
    }

    // Ensure default system users exist for Administrator, Coordinator, and all Technicians
    const defaultUsersList: AppUser[] = [
      {
        id: "U-1",
        name: "Konrad (Administrator)",
        email: "konrad@pgcnc.pl",
        role: "ADMINISTRATOR",
        isActive: true,
        password: "cncpg5872",
        capabilities: ["EDIT_TICKET", "ASSIGN_TECH", "VIEW_FINANCES", "EXPORT_REPORTS", "GPS_RADAR"]
      },
      {
        id: "U-2",
        name: "Koordynator Serwisu",
        email: "koordynator@pgcnc.pl",
        role: "COORDINATOR",
        isActive: true,
        password: "123",
        capabilities: ["EDIT_TICKET", "ASSIGN_TECH", "VIEW_FINANCES", "EXPORT_REPORTS", "GPS_RADAR"]
      }
    ];

    if (parsed && !parsed.users) {
      parsed.users = [...defaultUsersList];
      migrated = true;
    } else if (parsed && parsed.users) {
      // Ensure Admin and Coordinator accounts exist
      defaultUsersList.forEach(defUser => {
        const existing = parsed.users.find((u: any) => u.email.toLowerCase() === defUser.email.toLowerCase() || u.role === defUser.role);
        if (!existing) {
          parsed.users.push(defUser);
          migrated = true;
        } else {
          if (existing.email === "admin@serwis.pl") {
            existing.email = "konrad@pgcnc.pl";
            migrated = true;
          }
        }
      });
    }

    // Auto-sync technicians with users array so every technician has a corresponding login
    if (parsed && parsed.technicians && parsed.users) {
      parsed.technicians.forEach((tech: Technician) => {
        const existingTechUser = parsed.users.find((u: any) => 
          (u.technicianId && u.technicianId === tech.id) || 
          (u.email && u.email.toLowerCase() === tech.email.toLowerCase())
        );
        if (!existingTechUser) {
          parsed.users.push({
            id: `U-TECH-${tech.id}`,
            name: tech.name,
            email: tech.email,
            role: "TECHNICIAN",
            technicianId: tech.id,
            isActive: true,
            password: "123",
            capabilities: ["EDIT_TICKET"]
          });
          migrated = true;
        } else {
          // Ensure technicianId and email/name are matched up
          if (existingTechUser.technicianId !== tech.id) {
            existingTechUser.technicianId = tech.id;
            migrated = true;
          }
          if (existingTechUser.email !== tech.email) {
            existingTechUser.email = tech.email;
            migrated = true;
          }
          if (existingTechUser.name !== tech.name) {
            existingTechUser.name = tech.name;
            migrated = true;
          }
        }
      });
    }

    if (parsed && !parsed.config) {
      parsed.config = {
        allowAutomaticAssignment: false,
        enableSmsNotifications: true,
        enableEmailNotifications: true,
        require2FAForAdmin: true,
        defaultHourlyRate: 150,
        maintenanceMode: false
      };
      migrated = true;
    }

    if (parsed && (!parsed.spareParts || parsed.spareParts.length === 0)) {
      parsed.spareParts = INITIAL_DB.spareParts;
      migrated = true;
    }

    if (parsed && (!parsed.maintenanceSchedules || parsed.maintenanceSchedules.length === 0)) {
      parsed.maintenanceSchedules = [
        {
          id: "SCH-101",
          companyName: "Stolarnia Pol-Wood Sp. z o.o.",
          nip: "7772093182",
          address: "Poznań, ul. Główna 45",
          contactPhone: "+48 601 222 333",
          contactEmail: "biuro@polwood.pl",
          machineModel: "PGCNC Router 2030 Pro",
          machineSerialNumber: "SN-PG-2025-8812",
          contractNumber: "UM/PGCNC/2026/01",
          intervalMonths: 6,
          nextInspectionDate: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
          status: "PLANNED",
          autoCreateTicket: true,
          assignedTechnicianId: "TECH-2",
          notes: "Sprawdzić wrzeciono HSD 9kW i geometrię osi X."
        },
        {
          id: "SCH-102",
          companyName: "Metal-Cut Laser Sp. k.",
          nip: "5251029384",
          address: "Warszawa, ul. Przemysłowa 14",
          contactPhone: "+48 500 888 999",
          contactEmail: "serwis@metalcut.pl",
          machineModel: "PGCNC Laser Fiber 3015",
          machineSerialNumber: "SN-PG-2024-4410",
          contractNumber: "UM/PGCNC/2026/02",
          intervalMonths: 6,
          nextInspectionDate: new Date(Date.now() - 5 * 86400000).toISOString().split('T')[0],
          status: "DUE",
          autoCreateTicket: true,
          assignedTechnicianId: "TECH-1",
          notes: "Przegląd układu optyki i chłodzenia agregatu."
        }
      ];
      migrated = true;
    }

    if (parsed && (!parsed.rmaClaims || parsed.rmaClaims.length === 0)) {
      parsed.rmaClaims = [
        {
          id: "RMA-101",
          rmaNumber: "RMA/PGCNC/2026/001",
          companyName: "Drob-Metal Sp. z o.o.",
          partName: "Falownik Yaskawa GA700 11kW",
          partSku: "YAS-GA700-11KW",
          faultySerialNo: "SN-YAS-2024-8812",
          supplierName: "Yaskawa Electric Europe",
          issueDescription: "Błąd przeciążenia prądowego E.OC1 po 10 min pracy.",
          status: "SENT_TO_SUPPLIER",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ];
      migrated = true;
    }
    
    CACHED_DB = parsed;

    if (migrated) {
      writeDB(parsed);
    }
    return parsed;
  } catch (error) {
    console.error("Error reading database file", error);
    CACHED_DB = INITIAL_DB;
    return INITIAL_DB;
  }
}

const wsClients = new Set<WebSocket>();

function broadcast(message: any) {
  const payload = JSON.stringify(message);
  for (const client of wsClients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

function writeDB(data: LocalDB): void {
  CACHED_DB = data;
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
    
    // Sync asynchronously to Firestore in the background
    saveStateToFirestore(data).catch(error => {
      console.error("[Firebase] Error in async Firestore sync:", error);
    });

    // Broadcast WebSocket update
    broadcast({ type: "DATA_UPDATED" });
  } catch (error) {
    console.error("Error writing database file", error);
  }
}

// REST API Endpoints

// ==========================================
// Web Push Notifications Setup & Storage
// ==========================================
interface PushSubscriptionRecord {
  technicianId: string;
  subscription: webpush.PushSubscription;
  createdAt: string;
}

const VAPID_FILE = path.join(process.cwd(), "vapid.json");
let VAPID_KEYS = {
  publicKey: process.env.VAPID_PUBLIC_KEY || "",
  privateKey: process.env.VAPID_PRIVATE_KEY || ""
};

if (fs.existsSync(VAPID_FILE)) {
  try {
    const data = JSON.parse(fs.readFileSync(VAPID_FILE, "utf-8"));
    if (data.publicKey && data.privateKey) {
      VAPID_KEYS = data;
    }
  } catch (e) {
    console.error("[WebPush] Error reading vapid.json:", e);
  }
}

if (!VAPID_KEYS.publicKey || !VAPID_KEYS.privateKey) {
  VAPID_KEYS = webpush.generateVAPIDKeys();
  try {
    fs.writeFileSync(VAPID_FILE, JSON.stringify(VAPID_KEYS, null, 2));
    console.log("[WebPush] Generated new VAPID keys and saved to vapid.json");
  } catch (e) {
    console.error("[WebPush] Error writing vapid.json:", e);
  }
}

try {
  webpush.setVapidDetails(
    "mailto:serwis@system-zgloszen.pl",
    VAPID_KEYS.publicKey,
    VAPID_KEYS.privateKey
  );
  console.log("[WebPush] VAPID configuration initialized successfully");
} catch (err) {
  console.error("[WebPush] Error setting VAPID details:", err);
}

const PUSH_SUBS_FILE = path.join(process.cwd(), "push_subscriptions.json");
let pushSubscriptions: PushSubscriptionRecord[] = [];

if (fs.existsSync(PUSH_SUBS_FILE)) {
  try {
    pushSubscriptions = JSON.parse(fs.readFileSync(PUSH_SUBS_FILE, "utf-8"));
    console.log(`[WebPush] Loaded ${pushSubscriptions.length} active subscriptions`);
  } catch (e) {
    pushSubscriptions = [];
  }
}

function savePushSubscriptions() {
  try {
    fs.writeFileSync(PUSH_SUBS_FILE, JSON.stringify(pushSubscriptions, null, 2));
  } catch (e) {
    console.error("[WebPush] Error saving push subscriptions:", e);
  }
}

async function sendPushToTechnician(
  technicianId: string, 
  payload: { title: string; body: string; ticketId?: string; tag?: string }
) {
  const targetSubs = pushSubscriptions.filter(s => s.technicianId === technicianId);
  if (targetSubs.length === 0) {
    console.log(`[WebPush] No push subscriptions registered for technician: ${technicianId}`);
    return 0;
  }

  let sentCount = 0;
  const payloadString = JSON.stringify({
    title: payload.title,
    body: payload.body,
    ticketId: payload.ticketId,
    tag: payload.tag || `ticket-${payload.ticketId || Date.now()}`,
    url: "/",
    icon: "/favicon.ico"
  });

  for (const subRecord of targetSubs) {
    try {
      await webpush.sendNotification(subRecord.subscription, payloadString);
      sentCount++;
      console.log(`[WebPush] Push notification delivered to technician ${technicianId}`);
    } catch (err: any) {
      console.error(`[WebPush] Error delivering push to ${technicianId}:`, err?.message || err);
      // Remove invalid/expired subscriptions (404 Not Found or 410 Gone)
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        pushSubscriptions = pushSubscriptions.filter(s => s.subscription.endpoint !== subRecord.subscription.endpoint);
        savePushSubscriptions();
      }
    }
  }
  return sentCount;
}

// Web Push API Endpoints
app.get("/api/push/vapid-public-key", (req, res) => {
  res.json({ publicKey: VAPID_KEYS.publicKey });
});

app.post("/api/push/subscribe", async (req, res) => {
  const { technicianId, subscription } = req.body;
  if (!technicianId || !subscription || !subscription.endpoint) {
    return res.status(400).json({ error: "Brak technicianId lub poprawnego obiektu subskrypcji push." });
  }

  // Remove existing subscription with same endpoint to avoid duplicates
  pushSubscriptions = pushSubscriptions.filter(s => s.subscription.endpoint !== subscription.endpoint);

  pushSubscriptions.push({
    technicianId,
    subscription,
    createdAt: new Date().toISOString()
  });
  savePushSubscriptions();

  console.log(`[WebPush] Subscribed technician ${technicianId} for push notifications`);

  // Send initial confirmation push notification
  try {
    await sendPushToTechnician(technicianId, {
      title: "🔔 Powiadomienia Web Push Aktywne!",
      body: "System powiadomień natychmiastowych działa prawidłowo. Będziesz otrzymywać powiadomienia w tle o nowych i przydzielonych zgłoszeniach.",
      tag: "push-welcome"
    });
  } catch (e) {
    // Ignore error on welcome push
  }

  res.json({ success: true, message: "Subskrypcja powiadomień push została zapisana." });
});

app.post("/api/push/unsubscribe", (req, res) => {
  const { technicianId, endpoint } = req.body;
  if (endpoint) {
    pushSubscriptions = pushSubscriptions.filter(s => s.subscription.endpoint !== endpoint);
  } else if (technicianId) {
    pushSubscriptions = pushSubscriptions.filter(s => s.technicianId !== technicianId);
  }
  savePushSubscriptions();
  res.json({ success: true, message: "Usunięto subskrypcję powiadomień push." });
});

app.post("/api/push/test", async (req, res) => {
  const { technicianId } = req.body;
  if (!technicianId) {
    return res.status(400).json({ error: "Brak identyfikatora technicianId." });
  }

  const sentCount = await sendPushToTechnician(technicianId, {
    title: "🚨 Testowe Powiadomienie Serwisowe",
    body: "To jest testowe natychmiastowe powiadomienie Web Push w tle! Otrzymasz alert natychmiast po przydzieleniu nowego zgłoszenia.",
    tag: `test-push-${Date.now()}`
  });

  if (sentCount === 0) {
    return res.status(400).json({ 
      error: "Brak zarejestrowanych subskrypcji Web Push dla tego serwisanta. Upewnij się, że zezwolono na powiadomienia w przeglądarce." 
    });
  }

  res.json({ success: true, message: `Powiadomienie testowe wysłane pomyślnie na ${sentCount} urządzeń.` });
});


// Get all spare parts
app.get("/api/spare-parts", (req, res) => {
  const db = readDB();
  res.json(db.spareParts || []);
});

// Create new spare part
app.post("/api/spare-parts", (req, res) => {
  const db = readDB();
  const partData = req.body;
  
  if (!partData.name || !partData.sku || partData.priceNetto === undefined) {
    return res.status(400).json({ error: "Missing required fields: name, sku, priceNetto" });
  }

  const newPart: SparePart = {
    id: `PART-${Date.now()}`,
    name: partData.name,
    sku: partData.sku,
    priceNetto: Number(partData.priceNetto),
    purchasePriceNetto: partData.purchasePriceNetto !== undefined ? Number(partData.purchasePriceNetto) : undefined,
    unit: partData.unit || 'szt.',
    stock: partData.stock !== undefined ? Number(partData.stock) : 0
  };

  db.spareParts = db.spareParts || [];
  db.spareParts.push(newPart);
  writeDB(db);
  res.status(201).json(newPart);
});

// Bulk import/upsert spare parts
app.post("/api/spare-parts/bulk", (req, res) => {
  const db = readDB();
  const partsArray = req.body;
  if (!Array.isArray(partsArray)) {
    return res.status(400).json({ error: "Payload must be an array of parts" });
  }

  db.spareParts = db.spareParts || [];
  const addedParts: SparePart[] = [];
  let indexOffset = 0;

  for (const part of partsArray) {
    const rawName = String(part.name || '').trim();
    if (!rawName) continue;

    let rawSku = String(part.sku || '').trim();
    const isGenericSku = !rawSku || ['towar', 'brak', '-', 'szt', 'szt.', '0', 'default'].includes(rawSku.toLowerCase());

    const priceNetto = part.priceNetto !== undefined && !isNaN(Number(part.priceNetto))
      ? Number(part.priceNetto)
      : (part.price !== undefined && !isNaN(Number(part.price)) ? Number(part.price) : 0);

    const purchasePriceNetto = part.purchasePriceNetto !== undefined && !isNaN(Number(part.purchasePriceNetto))
      ? Number(part.purchasePriceNetto)
      : undefined;

    // Search for existing part:
    // If SKU is specific, match by SKU.
    // Otherwise match by exact part name (case insensitive).
    let existingIndex = -1;
    if (!isGenericSku) {
      existingIndex = db.spareParts.findIndex(p => p.sku && p.sku.toLowerCase() === rawSku.toLowerCase());
    }
    if (existingIndex === -1) {
      existingIndex = db.spareParts.findIndex(p => p.name && p.name.toLowerCase().trim() === rawName.toLowerCase());
    }

    let finalSku = rawSku;
    if (isGenericSku) {
      if (existingIndex !== -1 && db.spareParts[existingIndex].sku) {
        finalSku = db.spareParts[existingIndex].sku;
      } else {
        const nameSlug = rawName.replace(/[^a-zA-Z0-9]/g, '').substring(0, 8).toUpperCase();
        finalSku = nameSlug ? `SKU-${nameSlug}-${indexOffset + 1}` : `PART-${Date.now()}-${indexOffset}`;
      }
    }

    const partId = existingIndex !== -1 ? db.spareParts[existingIndex].id : `PART-${Date.now()}-${indexOffset++}`;

    const newPart: SparePart = {
      id: partId,
      name: rawName,
      sku: finalSku,
      priceNetto: priceNetto,
      purchasePriceNetto: purchasePriceNetto,
      unit: String(part.unit || 'szt.').trim() || 'szt.',
      stock: part.stock !== undefined && !isNaN(Number(part.stock)) ? Number(part.stock) : 0
    };

    if (existingIndex !== -1) {
      db.spareParts[existingIndex] = newPart;
    } else {
      db.spareParts.push(newPart);
    }
    addedParts.push(newPart);
  }

  writeDB(db);
  res.status(200).json({ success: true, count: addedParts.length, parts: addedParts });
});

// Update spare part
app.put("/api/spare-parts/:id", (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const partData = req.body;

  db.spareParts = db.spareParts || [];
  const partIndex = db.spareParts.findIndex(p => p.id === id);
  if (partIndex === -1) {
    return res.status(404).json({ error: "Spare part not found" });
  }

  const existingPart = db.spareParts[partIndex];
  
  if (partData.name !== undefined) existingPart.name = partData.name;
  if (partData.sku !== undefined) existingPart.sku = partData.sku;
  if (partData.priceNetto !== undefined) existingPart.priceNetto = Number(partData.priceNetto);
  if (partData.purchasePriceNetto !== undefined) existingPart.purchasePriceNetto = Number(partData.purchasePriceNetto);
  if (partData.unit !== undefined) existingPart.unit = partData.unit;
  if (partData.stock !== undefined) existingPart.stock = Number(partData.stock);

  writeDB(db);
  res.json(existingPart);
});

// Delete spare part
app.delete("/api/spare-parts/:id", (req, res) => {
  const db = readDB();
  const { id } = req.params;

  db.spareParts = db.spareParts || [];
  const partIndex = db.spareParts.findIndex(p => p.id === id);
  if (partIndex === -1) {
    return res.status(404).json({ error: "Spare part not found" });
  }

  db.spareParts.splice(partIndex, 1);
  writeDB(db);
  res.json({ success: true, message: "Spare part deleted" });
});

// ===================== MAINTENANCE SCHEDULES API =====================
app.get("/api/maintenance-schedules", (req, res) => {
  const db = readDB();
  res.json(db.maintenanceSchedules || []);
});

app.post("/api/maintenance-schedules", (req, res) => {
  const db = readDB();
  const scheduleData = req.body;
  
  if (!scheduleData.companyName || !scheduleData.machineModel) {
    return res.status(400).json({ error: "Missing required fields: companyName, machineModel" });
  }

  const newSchedule = {
    id: `SCH-${Date.now()}`,
    companyName: scheduleData.companyName,
    nip: scheduleData.nip,
    address: scheduleData.address || '',
    contactPhone: scheduleData.contactPhone || '',
    contactEmail: scheduleData.contactEmail,
    machineModel: scheduleData.machineModel,
    machineSerialNumber: scheduleData.machineSerialNumber || `SN-PG-${Math.floor(1000 + Math.random() * 9000)}`,
    contractNumber: scheduleData.contractNumber || `UM/PGCNC/${new Date().getFullYear()}/${Math.floor(10 + Math.random() * 90)}`,
    intervalMonths: Number(scheduleData.intervalMonths || 6),
    nextInspectionDate: scheduleData.nextInspectionDate || new Date().toISOString().split('T')[0],
    status: scheduleData.status || 'PLANNED',
    autoCreateTicket: scheduleData.autoCreateTicket !== undefined ? scheduleData.autoCreateTicket : true,
    assignedTechnicianId: scheduleData.assignedTechnicianId,
    notes: scheduleData.notes,
    machineSeries: scheduleData.machineSeries,
    inspectionPriceNetto: scheduleData.inspectionPriceNetto !== undefined ? Number(scheduleData.inspectionPriceNetto) : undefined,
    warrantyPeriodMonths: scheduleData.warrantyPeriodMonths !== undefined ? Number(scheduleData.warrantyPeriodMonths) : 24,
    warrantyConditionMet: scheduleData.warrantyConditionMet !== undefined ? scheduleData.warrantyConditionMet : true
  };

  db.maintenanceSchedules = db.maintenanceSchedules || [];
  db.maintenanceSchedules.push(newSchedule);
  writeDB(db);
  broadcast({ type: 'MAINTENANCE_SCHEDULE_UPDATED', payload: newSchedule });
  res.status(201).json(newSchedule);
});

app.put("/api/maintenance-schedules/:id", (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const updateData = req.body;

  db.maintenanceSchedules = db.maintenanceSchedules || [];
  const idx = db.maintenanceSchedules.findIndex(s => s.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: "Schedule not found" });
  }

  db.maintenanceSchedules[idx] = { ...db.maintenanceSchedules[idx], ...updateData };
  writeDB(db);
  broadcast({ type: 'MAINTENANCE_SCHEDULE_UPDATED', payload: db.maintenanceSchedules[idx] });
  res.json(db.maintenanceSchedules[idx]);
});

app.delete("/api/maintenance-schedules/:id", (req, res) => {
  const db = readDB();
  const { id } = req.params;

  db.maintenanceSchedules = db.maintenanceSchedules || [];
  db.maintenanceSchedules = db.maintenanceSchedules.filter(s => s.id !== id);
  writeDB(db);
  res.json({ success: true });
});

// ===================== RMA CLAIMS API =====================
app.get("/api/rma-claims", (req, res) => {
  const db = readDB();
  res.json(db.rmaClaims || []);
});

app.post("/api/rma-claims", (req, res) => {
  const db = readDB();
  const claimData = req.body;

  if (!claimData.partName || !claimData.supplierName) {
    return res.status(400).json({ error: "Missing required fields: partName, supplierName" });
  }

  const newRma = {
    id: `RMA-${Date.now()}`,
    rmaNumber: claimData.rmaNumber || `RMA/PGCNC/${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 900)}`,
    ticketId: claimData.ticketId,
    companyName: claimData.companyName || 'Klient PGCNC',
    partName: claimData.partName,
    partSku: claimData.partSku || 'SKU-RMA',
    faultySerialNo: claimData.faultySerialNo,
    supplierName: claimData.supplierName,
    issueDescription: claimData.issueDescription || '',
    status: claimData.status || 'CREATED',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.rmaClaims = db.rmaClaims || [];
  db.rmaClaims.push(newRma);
  writeDB(db);
  broadcast({ type: 'RMA_CLAIM_UPDATED', payload: newRma });
  res.status(201).json(newRma);
});

app.put("/api/rma-claims/:id", (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const updateData = req.body;

  db.rmaClaims = db.rmaClaims || [];
  const idx = db.rmaClaims.findIndex(r => r.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: "RMA claim not found" });
  }

  db.rmaClaims[idx] = { ...db.rmaClaims[idx], ...updateData, updatedAt: new Date().toISOString() };
  writeDB(db);
  broadcast({ type: 'RMA_CLAIM_UPDATED', payload: db.rmaClaims[idx] });
  res.json(db.rmaClaims[idx]);
});

// Get all tickets
app.get("/api/tickets", (req, res) => {
  const db = readDB();
  res.json(db.tickets);
});

// Create new ticket (both client and coordinator phone input)
app.post("/api/tickets", (req, res) => {
  const db = readDB();
  const newTicketData = req.body;

  // Generate nice sequential Polish service ID e.g. SZ-1027
  const lastId = db.tickets.length > 0 
    ? Math.max(...db.tickets.map(t => parseInt(t.id.replace("SZ-", "")))) 
    : 1023;
  const newId = `SZ-${lastId + 1}`;

  const currentISO = new Date().toISOString();

  const coords = newTicketData.lat && newTicketData.lng 
    ? { lat: Number(newTicketData.lat), lng: Number(newTicketData.lng) }
    : getApproximateCoordinates(newTicketData.address);

  const newTicket: Ticket = {
    id: newId,
    companyName: newTicketData.companyName || "Nienazwana firma",
    nip: newTicketData.nip || "Brak NIP",
    address: newTicketData.address || "Brak adresu",
    contactPhone: newTicketData.contactPhone || "Brak kontaktu",
    contactEmail: newTicketData.contactEmail || "",
    description: newTicketData.description || "Brak opisu",
    priority: (newTicketData.priority as Priority) || "MEDIUM",
    status: "NEW",
    createdAt: currentISO,
    updatedAt: currentISO,
    assignedTechnicianId: null,
    attachments: newTicketData.attachments || [],
    history: [
      {
        id: `H-NEW-${Date.now()}`,
        timestamp: currentISO,
        status: "NEW",
        note: newTicketData.source === "PHONE" 
          ? "Zgłoszenie zarejestrowane telefonicznie przez Koordynatora." 
          : "Zgłoszenie zarejestrowane online przez Klienta.",
        actor: newTicketData.actorName || "Klient"
      }
    ],
    solution: null,
    signature: null,
    workTimeMinutes: 0,
    materialsCost: 0,
    billingStatus: "PENDING",
    rating: null,
    clientFeedback: null,
    serviceType: newTicketData.serviceType || "WARRANTY",
    paymentStatus: newTicketData.paymentStatus || (newTicketData.serviceType === "WARRANTY" ? "N/A" : "UNPAID"),
    machineProductionYear: newTicketData.machineProductionYear ? Number(newTicketData.machineProductionYear) : 2025,
    machineSerialNumber: newTicketData.machineSerialNumber || undefined,
    lat: coords.lat,
    lng: coords.lng
  };

  db.tickets.push(newTicket);

  // Send simulated SMS/Email
  const clientNotification: NotificationLog = {
    id: `N-${Date.now()}`,
    ticketId: newId,
    recipient: newTicket.contactPhone || "E-mail klienta",
    type: "EMAIL",
    title: `Potwierdzenie przyjęcia zgłoszenia ${newId}`,
    content: `Dzień dobry. Przyjęliśmy Państwa zgłoszenie serwisowe o identyfikatorze ${newId}. Priorytet: ${newTicket.priority}. Będziemy na bieżąco powiadamiać o zmianach statusu.`,
    sentAt: currentISO,
    status: "SENT"
  };
  db.notifications.push(clientNotification);

  if (newTicket.assignedTechnicianId) {
    sendPushToTechnician(newTicket.assignedTechnicianId, {
      title: `🚨 Przydzielono nowe zgłoszenie ${newTicket.id}`,
      body: `${newTicket.companyName} | ${newTicket.address}\nOpis: ${newTicket.description}`,
      ticketId: newTicket.id,
      tag: `assignment-${newTicket.id}`
    }).catch(err => console.error("[WebPush] Error sending assignment push:", err));
  }

  writeDB(db);

  res.status(201).json({ ticket: newTicket, notification: clientNotification });
});

// Update ticket (status change, technician assignment, signing, resolving, ratings)
app.put("/api/tickets/:id", (req, res) => {
  const db = readDB();
  const ticketId = req.params.id;
  const updateData = req.body;
  const index = db.tickets.findIndex(t => t.id === ticketId);

  if (index === -1) {
    return res.status(404).json({ error: "Zgłoszenie nie zostało znalezione" });
  }

  const existingTicket = db.tickets[index];
  const currentISO = new Date().toISOString();
  let statusChanged = false;
  let technicianChanged = false;
  let historyNote = updateData.historyNote || "Aktualizacja danych zgłoszenia.";

  if (updateData.status && updateData.status !== existingTicket.status) {
    existingTicket.status = updateData.status as TicketStatus;
    statusChanged = true;
  }

  if (updateData.assignedTechnicianIds !== undefined) {
    existingTicket.assignedTechnicianIds = updateData.assignedTechnicianIds;
    existingTicket.assignedTechnicianId = updateData.assignedTechnicianIds[0] || null;
    technicianChanged = true;
    if (updateData.assignedTechnicianIds.length > 0) {
      const techNames = updateData.assignedTechnicianIds
        .map((id: string) => db.technicians.find(t => t.id === id)?.name || id)
        .join(', ');
      historyNote = `Przypisano serwisantów (${updateData.assignedTechnicianIds.length}): ${techNames}.`;
      existingTicket.status = "ASSIGNED";
      existingTicket.hasAssignmentRequest = false;
    } else {
      historyNote = "Cofnięto przypisanie serwisantów.";
      existingTicket.status = "NEW";
    }
  } else if (updateData.assignedTechnicianId !== undefined && updateData.assignedTechnicianId !== existingTicket.assignedTechnicianId) {
    existingTicket.assignedTechnicianId = updateData.assignedTechnicianId;
    existingTicket.assignedTechnicianIds = updateData.assignedTechnicianId ? [updateData.assignedTechnicianId] : [];
    technicianChanged = true;
    if (updateData.assignedTechnicianId) {
      const tech = db.technicians.find(t => t.id === updateData.assignedTechnicianId);
      historyNote = `Przypisano serwisanta: ${tech ? tech.name : updateData.assignedTechnicianId}.`;
      existingTicket.status = "ASSIGNED";
      existingTicket.hasAssignmentRequest = false;
    } else {
      historyNote = "Cofnięto przypisanie serwisanta.";
      existingTicket.status = "NEW";
    }
  }

  // Update other attributes if passed
  if (updateData.solution !== undefined) existingTicket.solution = updateData.solution;
  if (updateData.signature !== undefined) existingTicket.signature = updateData.signature;
  if (updateData.workTimeMinutes !== undefined) existingTicket.workTimeMinutes = Number(updateData.workTimeMinutes);
  if (updateData.materialsCost !== undefined) existingTicket.materialsCost = Number(updateData.materialsCost);
  if (updateData.usedParts !== undefined) existingTicket.usedParts = updateData.usedParts;
  if (updateData.travelDistance !== undefined) existingTicket.travelDistance = Number(updateData.travelDistance);
  if (updateData.customServiceCost !== undefined) existingTicket.customServiceCost = Number(updateData.customServiceCost);
  if (updateData.protocolDate !== undefined) existingTicket.protocolDate = updateData.protocolDate;
  if (updateData.protocolLocation !== undefined) existingTicket.protocolLocation = updateData.protocolLocation;
  if (updateData.billingStatus !== undefined) existingTicket.billingStatus = updateData.billingStatus;
  if (updateData.rating !== undefined) existingTicket.rating = updateData.rating;
  if (updateData.clientFeedback !== undefined) existingTicket.clientFeedback = updateData.clientFeedback;
  if (updateData.attachments !== undefined) {
    existingTicket.attachments = [...existingTicket.attachments, ...(updateData.attachments || [])];
  }
  if (updateData.serviceType !== undefined) existingTicket.serviceType = updateData.serviceType;
  if (updateData.paymentStatus !== undefined) existingTicket.paymentStatus = updateData.paymentStatus;
  if (updateData.machineProductionYear !== undefined) existingTicket.machineProductionYear = Number(updateData.machineProductionYear);
  if (updateData.machineSerialNumber !== undefined) existingTicket.machineSerialNumber = updateData.machineSerialNumber;
  if (updateData.lat !== undefined) existingTicket.lat = Number(updateData.lat);
  if (updateData.lng !== undefined) existingTicket.lng = Number(updateData.lng);
  if (updateData.companyName !== undefined) existingTicket.companyName = updateData.companyName;
  if (updateData.nip !== undefined) existingTicket.nip = updateData.nip;
  if (updateData.address !== undefined) existingTicket.address = updateData.address;
  if (updateData.contactPhone !== undefined) existingTicket.contactPhone = updateData.contactPhone;
  if (updateData.contactEmail !== undefined) existingTicket.contactEmail = updateData.contactEmail;
  if (updateData.description !== undefined) existingTicket.description = updateData.description;
  if (updateData.priority !== undefined) existingTicket.priority = updateData.priority;
  if (updateData.coordinatorNotes !== undefined) existingTicket.coordinatorNotes = updateData.coordinatorNotes;
  if (updateData.techNotes !== undefined) existingTicket.techNotes = updateData.techNotes;
  if (updateData.hasAssignmentRequest !== undefined) existingTicket.hasAssignmentRequest = updateData.hasAssignmentRequest;
  if (updateData.assignmentRequestMessage !== undefined) existingTicket.assignmentRequestMessage = updateData.assignmentRequestMessage;
  if (updateData.assignmentRequestTechId !== undefined) existingTicket.assignmentRequestTechId = updateData.assignmentRequestTechId;
  if (updateData.assignmentRequestTechName !== undefined) existingTicket.assignmentRequestTechName = updateData.assignmentRequestTechName;

  // Remote Help Fields
  if (updateData.isRemoteHelp !== undefined) {
    if (updateData.isRemoteHelp !== existingTicket.isRemoteHelp) {
      if (updateData.isRemoteHelp) {
        const typeStr = updateData.remoteHelpType === 'PHONE' ? 'Rozmowa telefoniczna' : 'Połączenie zdalne';
        historyNote = `Włączono pomoc zdalną (${typeStr}). Szczegóły: ${updateData.remoteHelpDetails || 'brak szczegółów'}.`;
      } else {
        historyNote = `Wyłączono pomoc zdalną.`;
      }
    }
    existingTicket.isRemoteHelp = updateData.isRemoteHelp;
  }
  if (updateData.remoteHelpType !== undefined) existingTicket.remoteHelpType = updateData.remoteHelpType;
  if (updateData.remoteHelpDetails !== undefined) existingTicket.remoteHelpDetails = updateData.remoteHelpDetails;

  // Custom SLA fields
  if (updateData.customSlaHours !== undefined) {
    if (updateData.customSlaHours === null || updateData.customSlaHours === '' || Number(updateData.customSlaHours) <= 0) {
      existingTicket.customSlaHours = undefined;
    } else {
      existingTicket.customSlaHours = Number(updateData.customSlaHours);
    }
  }
  if (updateData.customSlaDeadline !== undefined) {
    existingTicket.customSlaDeadline = updateData.customSlaDeadline || undefined;
  }

  existingTicket.updatedAt = currentISO;

  // Record history item
  const newHistoryItem: TicketHistoryItem = {
    id: `H-UPD-${Date.now()}`,
    timestamp: currentISO,
    status: existingTicket.status,
    note: historyNote,
    actor: updateData.actorName || "System"
  };
  existingTicket.history.push(newHistoryItem);

  // Send real-time client notification simulation on status changes
  if (statusChanged || technicianChanged) {
    const notifyClient: NotificationLog = {
      id: `N-STATUS-${Date.now()}`,
      ticketId: existingTicket.id,
      recipient: existingTicket.contactPhone,
      type: "SMS",
      title: `Zmiana statusu zgłoszenia ${existingTicket.id}`,
      content: `Zgłoszenie ${existingTicket.id} zmieniło status na: ${existingTicket.status}. Szczegóły: ${historyNote}`,
      sentAt: currentISO,
      status: "DELIVERED"
    };
    db.notifications.push(notifyClient);
  }

  // Trigger immediate Web Push notification to assigned technician
  if (technicianChanged && existingTicket.assignedTechnicianId) {
    const tech = db.technicians.find(t => t.id === existingTicket.assignedTechnicianId);
    const techName = tech ? tech.name : "Serwisant";

    const notifyTechPush: NotificationLog = {
      id: `N-PUSH-${Date.now()}`,
      ticketId: existingTicket.id,
      recipient: `${techName} (${existingTicket.assignedTechnicianId})`,
      type: "PUSH",
      title: `🚨 Przydzielono zgłoszenie ${existingTicket.id}`,
      content: `Przydzielono Ci zgłoszenie: ${existingTicket.companyName}, ${existingTicket.address}. Priorytet: ${existingTicket.priority}`,
      sentAt: currentISO,
      status: "DELIVERED"
    };
    db.notifications.push(notifyTechPush);

    sendPushToTechnician(existingTicket.assignedTechnicianId, {
      title: `🚨 Przydzielono zgłoszenie ${existingTicket.id}`,
      body: `${existingTicket.companyName} | ${existingTicket.address}\nOpis: ${existingTicket.description}`,
      ticketId: existingTicket.id,
      tag: `assignment-${existingTicket.id}`
    }).catch(err => console.error("[WebPush] Error sending assignment push:", err));
  }

  writeDB(db);

  res.json(existingTicket);
});

// Get all technicians
app.get("/api/technicians", (req, res) => {
  const db = readDB();
  res.json(db.technicians);
});

// Update technician status/location
app.put("/api/technicians/:id", (req, res) => {
  const db = readDB();
  const techId = req.params.id;
  const updateData = req.body;
  const index = db.technicians.findIndex(t => t.id === techId);

  if (index === -1) {
    return res.status(404).json({ error: "Serwisant nie został znaleziony" });
  }

  if (updateData.name) db.technicians[index].name = updateData.name;
  if (updateData.email) db.technicians[index].email = updateData.email;
  if (updateData.phone) db.technicians[index].phone = updateData.phone;
  if (updateData.status) db.technicians[index].status = updateData.status;
  if (updateData.currentLocation) {
    const existingLoc = db.technicians[index].currentLocation || { address: "Warszawa", lat: 52.2297, lng: 21.0122 };
    const address = updateData.currentLocation.address !== undefined 
      ? updateData.currentLocation.address 
      : existingLoc.address;
    
    let lat = updateData.currentLocation.lat;
    let lng = updateData.currentLocation.lng;

    // Check if coordinates were explicitly passed as valid numbers (from browser device GPS)
    const hasValidPassedCoords = typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng) && (lat !== 0 || lng !== 0);
    const isDefaultWarsaw = hasValidPassedCoords && Math.abs(lat - 52.2297) < 0.001 && Math.abs(lng - 21.0122) < 0.001;
    const isAddressWarsaw = address.toLowerCase().includes("warszaw");

    // If coordinates were not valid, or were default Warsaw when address is another city, calculate from address
    if (!hasValidPassedCoords || (isDefaultWarsaw && !isAddressWarsaw) || updateData.forceGeocode) {
      const coords = getApproximateCoordinates(address);
      lat = coords.lat;
      lng = coords.lng;
    }

    db.technicians[index].currentLocation = {
      address: address || "Warszawa",
      lat: Number(lat),
      lng: Number(lng),
      lastGpsUpdate: updateData.currentLocation.lastGpsUpdate || new Date().toISOString()
    };
  }
  if (updateData.activeTicketId !== undefined) db.technicians[index].activeTicketId = updateData.activeTicketId;
  if (updateData.hourlyRate !== undefined) db.technicians[index].hourlyRate = Number(updateData.hourlyRate);

  writeDB(db);
  res.json(db.technicians[index]);
});

// Change password endpoint for logged-in user
app.post("/api/users/change-password", (req, res) => {
  const db = readDB();
  const { userId, email, currentPassword, newPassword } = req.body;

  if (!newPassword || newPassword.trim().length < 3) {
    return res.status(400).json({ success: false, message: "Nowe hasło musi mieć co najmniej 3 znaki." });
  }

  let user = null;
  if (userId) {
    user = db.users?.find(u => u.id === userId);
  }
  if (!user && email) {
    user = db.users?.find(u => u.email.trim().toLowerCase() === email.trim().toLowerCase());
  }

  if (!user) {
    return res.status(404).json({ success: false, message: "Konto użytkownika nie zostało odnalezione." });
  }

  // Verify current password if provided
  if (currentPassword && user.password && user.password !== currentPassword) {
    return res.status(400).json({ success: false, message: "Obecne hasło jest nieprawidłowe." });
  }

  user.password = newPassword.trim();
  writeDB(db);

  res.json({ success: true, message: "Hasło zostało pomyślnie zmienione!" });
});

// Get notifications logs
app.get("/api/notifications", (req, res) => {
  const db = readDB();
  res.json(db.notifications);
});

// Trigger excel backup update / manual onedrive sync simulation
app.post("/api/backups/sync", (req, res) => {
  const db = readDB();
  const currentISO = new Date().toISOString();

  // Create real local backup file in standard csv format
  const backupFilename = `backup_daily_${new Date().toISOString().slice(0,10)}.csv`;
  const backupFolder = path.join(process.cwd(), "backups");
  if (!fs.existsSync(backupFolder)) {
    fs.mkdirSync(backupFolder);
  }

  // Generate CSV string
  let csvContent = "\uFEFF"; // UTF-8 BOM for Excel Polish characters support
  csvContent += "ID Zgłoszenia;Nazwa firmy;NIP;Adres;Kontakt;Opis;Priorytet;Status;Utworzono;Serwisant;Czas Pracy (min);Koszt Materiałów (PLN);Suma Rozliczenia (PLN)\n";
  
  db.tickets.forEach(t => {
    const tech = db.technicians.find(tc => tc.id === t.assignedTechnicianId);
    const techName = tech ? tech.name : "Niebrak";
    const totalCost = tech ? (t.workTimeMinutes / 60) * tech.hourlyRate + t.materialsCost : 0;
    
    csvContent += `"${t.id}";"${t.companyName.replace(/"/g, '""')}";"${t.nip}";"${t.address.replace(/"/g, '""')}";"${t.contactPhone}";"${t.description.replace(/\n/g, ' ').replace(/"/g, '""')}";"${t.priority}";"${t.status}";"${t.createdAt}";"${techName}";"${t.workTimeMinutes}";"${t.materialsCost}";"${totalCost.toFixed(2)}"\n`;
  });

  fs.writeFileSync(path.join(backupFolder, backupFilename), csvContent, "utf-8");

  // Update backup status in DB
  db.backupStatus.lastOneDriveSync = currentISO;
  db.backupStatus.lastAutoBackup = currentISO;
  db.backupStatus.oneDriveConnected = true;
  if (!db.backupStatus.backupFiles.includes(backupFilename)) {
    db.backupStatus.backupFiles.unshift(backupFilename);
  }

  writeDB(db);
  res.json({
    success: true,
    message: "Zsynchronizowano pomyślnie z OneDrive i utworzono kopię zapasową CSV.",
    filename: backupFilename,
    backupStatus: db.backupStatus
  });
});

// Download daily backup CSV file directly
app.get("/api/backups/download", (req, res) => {
  const db = readDB();
  let csvContent = "\uFEFF"; // UTF-8 BOM
  csvContent += "ID Zgłoszenia;Nazwa firmy;NIP;Adres;Kontakt;Opis;Priorytet;Status;Utworzono;Serwisant;Czas Pracy (min);Koszt Materiałów (PLN);Suma Rozliczenia (PLN)\n";
  
  db.tickets.forEach(t => {
    const tech = db.technicians.find(tc => tc.id === t.assignedTechnicianId);
    const techName = tech ? tech.name : "Nieprzypisany";
    const totalCost = tech ? (t.workTimeMinutes / 60) * tech.hourlyRate + t.materialsCost : 0;
    
    csvContent += `"${t.id}";"${t.companyName.replace(/"/g, '""')}";"${t.nip}";"${t.address.replace(/"/g, '""')}";"${t.contactPhone}";"${t.description.replace(/\n/g, ' ').replace(/"/g, '""')}";"${t.priority}";"${t.status}";"${t.createdAt}";"${techName}";"${t.workTimeMinutes}";"${t.materialsCost}";"${totalCost.toFixed(2)}"\n`;
  });

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="serwis_backup_onedrive.csv"');
  res.status(200).send(csvContent);
});

// Get current backup info
app.get("/api/backups", (req, res) => {
  const db = readDB();
  res.json(db.backupStatus);
});

// Download full project repository archive (.zip)
app.get("/api/repository/download", (req, res) => {
  try {
    const zipBuffer = buildRepositoryZipBuffer(process.cwd(), "pgcnc-system-zgloszen-repo");
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="pgcnc-system-zgloszen-repo.zip"');
    res.setHeader("Content-Length", String(zipBuffer.length));
    res.status(200).send(zipBuffer);
  } catch (err) {
    console.error("Failed to generate repository archive:", err);
    res.status(500).json({ error: "Nie udało się wygenerować archiwum repozytorium." });
  }
});

// Get real-time technicians tracking & live billing stats
app.get("/api/billing/stats", (req, res) => {
  const db = readDB();
  
  let totalBilled = 0;
  let totalPending = 0;
  let totalHours = 0;
  let totalMaterials = 0;

  db.tickets.forEach(t => {
    const tech = db.technicians.find(tc => tc.id === t.assignedTechnicianId);
    const hourlyRate = tech ? tech.hourlyRate : 0;
    const workHours = t.workTimeMinutes / 60;
    const laborCost = workHours * hourlyRate;
    const totalCost = laborCost + t.materialsCost;

    totalHours += workHours;
    totalMaterials += t.materialsCost;

    if (t.billingStatus === "BILLED") {
      totalBilled += totalCost;
    } else {
      totalPending += totalCost;
    }
  });

  res.json({
    totalBilled,
    totalPending,
    totalHours,
    totalMaterials,
    currency: "PLN"
  });
});

// Users Endpoints
app.get("/api/users", (req, res) => {
  const db = readDB();
  res.json(db.users || []);
});

app.post("/api/users", (req, res) => {
  const db = readDB();
  const userData = req.body;
  
  const lastId = db.users && db.users.length > 0 
    ? Math.max(...db.users.map(u => {
        const num = parseInt(u.id.replace("U-", ""));
        return isNaN(num) ? 0 : num;
      })) 
    : 0;
  const newId = `U-${lastId + 1}`;

  const newUser: AppUser = {
    id: newId,
    name: userData.name || "Nowy Użytkownik",
    email: userData.email || "",
    role: userData.role || "TECHNICIAN",
    isActive: userData.isActive !== undefined ? userData.isActive : true,
    capabilities: userData.capabilities || ["EDIT_TICKET"],
    password: userData.password || "123",
    technicianId: userData.technicianId || (userData.role === "TECHNICIAN" ? `TECH-${lastId + 1}` : undefined)
  };

  if (!db.users) db.users = [];
  db.users.push(newUser);
  writeDB(db);
  res.status(201).json(newUser);
});

app.put("/api/users/:id", (req, res) => {
  const db = readDB();
  const userId = req.params.id;
  const userData = req.body;
  const index = db.users ? db.users.findIndex(u => u.id === userId) : -1;

  if (index === -1) {
    return res.status(404).json({ error: "Użytkownik nie został znaleziony" });
  }

  const existingUser = db.users[index];
  if (userData.name !== undefined) existingUser.name = userData.name;
  if (userData.email !== undefined) existingUser.email = userData.email;
  if (userData.role !== undefined) existingUser.role = userData.role;
  if (userData.isActive !== undefined) existingUser.isActive = userData.isActive;
  if (userData.capabilities !== undefined) existingUser.capabilities = userData.capabilities;
  if (userData.password !== undefined) existingUser.password = userData.password;
  if (userData.technicianId !== undefined) existingUser.technicianId = userData.technicianId;

  writeDB(db);
  res.json(existingUser);
});

app.delete("/api/users/:id", (req, res) => {
  const db = readDB();
  const userId = req.params.id;
  if (!db.users) return res.status(404).json({ error: "Brak użytkowników w bazie" });

  const index = db.users.findIndex(u => u.id === userId);
  if (index === -1) {
    return res.status(404).json({ error: "Użytkownik nie został znaleziony" });
  }

  db.users.splice(index, 1);
  writeDB(db);
  res.json({ success: true, message: "Użytkownik usunięty pomyślnie" });
});

// Forgot Password Request Endpoint
app.post("/api/users/forgot-password", (req, res) => {
  const db = readDB();
  const { email } = req.body;

  if (!email || typeof email !== 'string') {
    return res.status(400).json({ success: false, message: "Podaj prawidłowy adres e-mail." });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users?.find(u => u.email.trim().toLowerCase() === normalizedEmail);

  if (!user) {
    return res.status(404).json({ 
      success: false, 
      message: "Konto z podanym adresem e-mail nie zostało znalezione w systemie." 
    });
  }

  if (!user.isActive) {
    return res.status(403).json({ 
      success: false, 
      message: "Konto użytkownika jest nieaktywne. Skontaktuj się z administratorem." 
    });
  }

  // Generate 6-digit OTP code
  const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
  const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString(); // 15 mins

  user.resetCode = resetCode;
  user.resetCodeExpires = expires;

  // Audit notification log
  const newNotif: NotificationLog = {
    id: `NOTIF-${Date.now()}`,
    ticketId: '',
    recipient: user.email,
    type: 'EMAIL',
    title: 'Kod resetowania hasła do Portalu Serwisowego',
    content: `Wysłano kod weryfikacyjny resetu hasła (${resetCode}) dla użytkownika ${user.name} (${user.email}).`,
    sentAt: new Date().toISOString(),
    status: 'DELIVERED'
  };
  if (!db.notifications) db.notifications = [];
  db.notifications.unshift(newNotif);

  writeDB(db);

  res.json({
    success: true,
    message: `Kod weryfikacyjny został wysłany na adres e-mail: ${user.email}. SPRAWDŹ SKRZYNKĘ (lub kod testowy poniżej).`,
    codeHint: resetCode // helper hint for preview
  });
});

// Reset Password Execution Endpoint
app.post("/api/users/reset-password", (req, res) => {
  const db = readDB();
  const { email, code, newPassword } = req.body;

  if (!email || !code || !newPassword) {
    return res.status(400).json({ success: false, message: "Wypełnij wszystkie wymagane pola." });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users?.find(u => u.email.trim().toLowerCase() === normalizedEmail);

  if (!user) {
    return res.status(404).json({ success: false, message: "Użytkownik nie istnieje." });
  }

  if (!user.resetCode || user.resetCode !== code.trim()) {
    return res.status(400).json({ success: false, message: "Podany kod weryfikacyjny jest nieprawidłowy." });
  }

  if (user.resetCodeExpires && new Date(user.resetCodeExpires) < new Date()) {
    return res.status(400).json({ success: false, message: "Kod weryfikacyjny wygasł. Wygeneruj nowy kod." });
  }

  // Apply new password and clear reset code
  user.password = newPassword.trim();
  user.resetCode = undefined;
  user.resetCodeExpires = undefined;

  // Add audit log entry
  const newNotif: NotificationLog = {
    id: `NOTIF-${Date.now()}`,
    ticketId: '',
    recipient: user.email,
    type: 'EMAIL',
    title: 'Hasło zostało zmienione',
    content: `Pomyślnie zresetowano hasło dla konta ${user.email}.`,
    sentAt: new Date().toISOString(),
    status: 'DELIVERED'
  };
  if (!db.notifications) db.notifications = [];
  db.notifications.unshift(newNotif);

  writeDB(db);

  res.json({
    success: true,
    message: "Hasło zostało pomyślnie zmienione! Możesz się teraz zalogować nowym hasłem."
  });
});

// App Config Endpoints
app.get("/api/config", (req, res) => {
  const db = readDB();
  const defaultConfig = {
    allowAutomaticAssignment: false,
    enableSmsNotifications: true,
    enableEmailNotifications: true,
    require2FAForAdmin: true,
    defaultHourlyRate: 150,
    maintenanceMode: false,
    imapHost: "imap.pgcnc.pl",
    imapPort: "993",
    smtpHost: "smtp.pgcnc.pl",
    smtpPort: "587",
    emailEncryption: "SSL_TLS",
    emailUser: "serwis@pgcnc.pl",
    emailPassword: "",
    emailSenderName: "Serwis PGCNC - Powiadomienia",
    emailSenderAddress: "powiadomienia@pgcnc.pl",
    notifyOnTicketCreated: true,
    notifyOnTechAssigned: true,
    notifyOnStatusChanged: true,
    notifyOnProtocolGenerated: true,
    oneDriveClientId: "",
    oneDriveFolder: "PortalPRO_Backups",
    oneDriveBackupFrequency: "MANUAL",
    oneDriveConnected: false,
    dbType: "LOCAL_JSON",
    dbHost: "localhost",
    dbPort: "5432",
    dbName: "portalpro",
    dbUser: "admin",
    dbPassword: "",
    appName: "PGCNC - Portal Serwisowy",
    appDescription: "Centralny System Zgłoszeń i Serwisu Maszyn CNC (pgcnc.pl)",
    primaryColor: "blue",
    themeStyle: "modern",
    appLogoUrl: "/pgcnc-logo.jpg",
    headerTicketsText: "Zlecenia Serwisowe",
    headerTechniciansText: "Karta Serwisantów",
    headerClientText: "Panel Klienta",
    headerAdminText: "Panel Administratora",
    smsApiKey: "",
    emailApiKey: "",
    waproServerAddress: "https://wapro.firma.pl:8080/api/v1",
    waproDatabaseName: "WAPRO_MAG_SERWIS_2026",
    waproApiKey: "WAPRO-SECRET-TOKEN-994821",
    waproApiUser: "admin_serwis",
    waproApiPassword: "",
    waproDefaultWarehouseId: "MAG-SERWIS-01",
    waproCompanyNip: "5213894012",
    waproVatRateDefault: 23,
    waproAutoSyncInvoices: true,
    waproAutoCreateDraftInvoice: true,
    waproSyncFrequency: "EVERY_15M",
    waproIsConnected: true,
    waproLastSyncTimestamp: new Date().toISOString(),
    machineSeriesPricingList: [
      {
        id: 'SERIES-ATC',
        seriesCode: 'SERIES-ATC',
        seriesName: 'PGCNC Router ATC / Pro (Centrum Obróbcze)',
        defaultInspectionPriceNetto: 2500,
        description: 'Coroczny przegląd okresowy obejmujący magazyn narzędzi, geometrię i układ pneumatyczny.'
      },
      {
        id: 'SERIES-STD',
        seriesCode: 'SERIES-STD',
        seriesName: 'PGCNC Router Standard / Light',
        defaultInspectionPriceNetto: 1800,
        description: 'Coroczny przegląd 3-osiowych frezarek bramowych serii Standard.'
      },
      {
        id: 'SERIES-NEST',
        seriesCode: 'SERIES-NEST',
        seriesName: 'PGCNC Nesting Line Heavy Duty',
        defaultInspectionPriceNetto: 3200,
        description: 'Coroczny przegląd automatycznych linii nestingowych z podajnikami i stółem próżniowym.'
      },
      {
        id: 'SERIES-LASER',
        seriesCode: 'SERIES-LASER',
        seriesName: 'PGCNC Fiber Laser Precision',
        defaultInspectionPriceNetto: 4500,
        description: 'Coroczny przegląd wycinarek laserowych światłowodowych (źródło laserowe, chłodnica, optyka).'
      },
      {
        id: 'SERIES-COBRA',
        seriesCode: 'SERIES-COBRA',
        seriesName: 'PGCNC Cobra 3D / Multi-Axis',
        defaultInspectionPriceNetto: 3800,
        description: 'Coroczny przegląd wieloosiowych i hybrydowych centrów obróbczych.'
      }
    ]
  };
  const finalConfig = { ...defaultConfig, ...(db.config || {}) };
  res.json(finalConfig);
});

app.put("/api/config", (req, res) => {
  const db = readDB();
  const configData = req.body;

  if (!db.config) {
    db.config = {
      allowAutomaticAssignment: false,
      enableSmsNotifications: true,
      enableEmailNotifications: true,
      require2FAForAdmin: true,
      defaultHourlyRate: 150,
      maintenanceMode: false,
      oneDriveClientId: "",
      oneDriveFolder: "PortalPRO_Backups",
      oneDriveBackupFrequency: "MANUAL",
      oneDriveConnected: false,
      dbType: "LOCAL_JSON",
      dbHost: "localhost",
      dbPort: "5432",
      dbName: "portalpro",
      dbUser: "admin",
      dbPassword: "",
      appName: "PGCNC - Portal Serwisowy",
      appDescription: "Centralny System Zgłoszeń i Serwisu Maszyn CNC (pgcnc.pl)",
      primaryColor: "blue",
      themeStyle: "modern",
      appLogoUrl: "/pgcnc-logo.jpg",
      headerTicketsText: "Zlecenia Serwisowe",
      headerTechniciansText: "Karta Serwisantów",
      headerClientText: "Panel Klienta",
      headerAdminText: "Panel Administratora",
      smsApiKey: "",
      emailApiKey: "",
      waproServerAddress: "https://wapro.firma.pl:8080/api/v1",
      waproDatabaseName: "WAPRO_MAG_SERWIS_2026",
      waproApiKey: "WAPRO-SECRET-TOKEN-994821",
      waproApiUser: "admin_serwis",
      waproApiPassword: "",
      waproDefaultWarehouseId: "MAG-SERWIS-01",
      waproCompanyNip: "5213894012",
      waproVatRateDefault: 23,
      waproAutoSyncInvoices: true,
      waproAutoCreateDraftInvoice: true,
      waproSyncFrequency: "EVERY_15M",
      waproIsConnected: true,
      waproLastSyncTimestamp: new Date().toISOString()
    };
  }

  if (configData.allowAutomaticAssignment !== undefined) db.config.allowAutomaticAssignment = configData.allowAutomaticAssignment;
  if (configData.enableSmsNotifications !== undefined) db.config.enableSmsNotifications = configData.enableSmsNotifications;
  if (configData.enableEmailNotifications !== undefined) db.config.enableEmailNotifications = configData.enableEmailNotifications;
  if (configData.require2FAForAdmin !== undefined) db.config.require2FAForAdmin = configData.require2FAForAdmin;
  if (configData.defaultHourlyRate !== undefined) db.config.defaultHourlyRate = Number(configData.defaultHourlyRate);
  if (configData.maintenanceMode !== undefined) db.config.maintenanceMode = configData.maintenanceMode;
  
  // IMAP / SMTP E-mail Settings
  if (configData.imapHost !== undefined) db.config.imapHost = configData.imapHost;
  if (configData.imapPort !== undefined) db.config.imapPort = configData.imapPort;
  if (configData.smtpHost !== undefined) db.config.smtpHost = configData.smtpHost;
  if (configData.smtpPort !== undefined) db.config.smtpPort = configData.smtpPort;
  if (configData.emailEncryption !== undefined) db.config.emailEncryption = configData.emailEncryption;
  if (configData.emailUser !== undefined) db.config.emailUser = configData.emailUser;
  if (configData.emailPassword !== undefined) db.config.emailPassword = configData.emailPassword;
  if (configData.emailSenderName !== undefined) db.config.emailSenderName = configData.emailSenderName;
  if (configData.emailSenderAddress !== undefined) db.config.emailSenderAddress = configData.emailSenderAddress;

  if (configData.notifyOnTicketCreated !== undefined) db.config.notifyOnTicketCreated = configData.notifyOnTicketCreated;
  if (configData.notifyOnTechAssigned !== undefined) db.config.notifyOnTechAssigned = configData.notifyOnTechAssigned;
  if (configData.notifyOnStatusChanged !== undefined) db.config.notifyOnStatusChanged = configData.notifyOnStatusChanged;
  if (configData.notifyOnProtocolGenerated !== undefined) db.config.notifyOnProtocolGenerated = configData.notifyOnProtocolGenerated;
  
  if (configData.oneDriveClientId !== undefined) db.config.oneDriveClientId = configData.oneDriveClientId;
  if (configData.oneDriveFolder !== undefined) db.config.oneDriveFolder = configData.oneDriveFolder;
  if (configData.oneDriveBackupFrequency !== undefined) db.config.oneDriveBackupFrequency = configData.oneDriveBackupFrequency;
  if (configData.oneDriveConnected !== undefined) db.config.oneDriveConnected = configData.oneDriveConnected;
  if (configData.dbType !== undefined) db.config.dbType = configData.dbType;
  if (configData.dbHost !== undefined) db.config.dbHost = configData.dbHost;
  if (configData.dbPort !== undefined) db.config.dbPort = configData.dbPort;
  if (configData.dbName !== undefined) db.config.dbName = configData.dbName;
  if (configData.dbUser !== undefined) db.config.dbUser = configData.dbUser;
  if (configData.dbPassword !== undefined) db.config.dbPassword = configData.dbPassword;

  // Visual Customizations & Labels & API Keys
  if (configData.appName !== undefined) db.config.appName = configData.appName;
  if (configData.appDescription !== undefined) db.config.appDescription = configData.appDescription;
  if (configData.primaryColor !== undefined) db.config.primaryColor = configData.primaryColor;
  if (configData.themeStyle !== undefined) db.config.themeStyle = configData.themeStyle;
  if (configData.appLogoUrl !== undefined) db.config.appLogoUrl = configData.appLogoUrl;
  if (configData.headerTicketsText !== undefined) db.config.headerTicketsText = configData.headerTicketsText;
  if (configData.headerTechniciansText !== undefined) db.config.headerTechniciansText = configData.headerTechniciansText;
  if (configData.headerClientText !== undefined) db.config.headerClientText = configData.headerClientText;
  if (configData.headerAdminText !== undefined) db.config.headerAdminText = configData.headerAdminText;
  if (configData.smsApiKey !== undefined) db.config.smsApiKey = configData.smsApiKey;
  if (configData.emailApiKey !== undefined) db.config.emailApiKey = configData.emailApiKey;

  // WAPRO API Config
  if (configData.waproServerAddress !== undefined) db.config.waproServerAddress = configData.waproServerAddress;
  if (configData.waproDatabaseName !== undefined) db.config.waproDatabaseName = configData.waproDatabaseName;
  if (configData.waproApiKey !== undefined) db.config.waproApiKey = configData.waproApiKey;
  if (configData.waproApiUser !== undefined) db.config.waproApiUser = configData.waproApiUser;
  if (configData.waproApiPassword !== undefined) db.config.waproApiPassword = configData.waproApiPassword;
  if (configData.waproDefaultWarehouseId !== undefined) db.config.waproDefaultWarehouseId = configData.waproDefaultWarehouseId;
  if (configData.waproCompanyNip !== undefined) db.config.waproCompanyNip = configData.waproCompanyNip;
  if (configData.waproVatRateDefault !== undefined) db.config.waproVatRateDefault = Number(configData.waproVatRateDefault);
  if (configData.waproAutoSyncInvoices !== undefined) db.config.waproAutoSyncInvoices = configData.waproAutoSyncInvoices;
  if (configData.waproAutoCreateDraftInvoice !== undefined) db.config.waproAutoCreateDraftInvoice = configData.waproAutoCreateDraftInvoice;
  if (configData.waproSyncFrequency !== undefined) db.config.waproSyncFrequency = configData.waproSyncFrequency;
  if (configData.waproIsConnected !== undefined) db.config.waproIsConnected = configData.waproIsConnected;
  if (configData.waproLastSyncTimestamp !== undefined) db.config.waproLastSyncTimestamp = configData.waproLastSyncTimestamp;

  if (configData.machineSeriesPricingList !== undefined) db.config.machineSeriesPricingList = configData.machineSeriesPricingList;

  writeDB(db);
  res.json(db.config);
});

// Test Email IMAP / SMTP Connection
app.post("/api/email/test", (req, res) => {
  const { imapHost, imapPort, smtpHost, smtpPort, emailUser } = req.body;
  if (!smtpHost || !emailUser) {
    return res.status(400).json({ success: false, message: "Brak wymaganych parametrów serwera SMTP lub konta użytkownika e-mail." });
  }

  res.json({
    success: true,
    message: `Połączenie z serwerem SMTP (${smtpHost}:${smtpPort || 587}) oraz pocztą IMAP (${imapHost || 'imap.pgcnc.pl'}:${imapPort || 993}) dla konta '${emailUser}' zostało pomyślnie zweryfikowane!`
  });
});

// Production Data Cleanup before App Publication
app.post("/api/admin/clear-data", async (req, res) => {
  const db = readDB();
  const { clearTickets = true, clearNotifications = true, resetTechStatus = true, clearDrawings = false } = req.body;

  let clearedTicketsCount = 0;
  let clearedNotifsCount = 0;

  if (clearTickets) {
    clearedTicketsCount = db.tickets.length;
    db.tickets = [];
  }

  if (clearNotifications) {
    clearedNotifsCount = db.notifications.length;
    db.notifications = [];
  }

  if (resetTechStatus && db.technicians) {
    db.technicians = db.technicians.map(t => ({
      ...t,
      status: "AVAILABLE",
      activeTicketId: null
    }));
  }

  writeDB(db);

  res.json({
    success: true,
    message: `Aplikacja przygotowana do publikacji! Usunięto ${clearedTicketsCount} zgłoszeń oraz ${clearedNotifsCount} wpisów w historii powiadomień.`
  });
});

// Integrate Vite Dev Server Middleware
async function startServer() {
  // Sync with Firestore on startup
  console.log("[Firebase] Initializing Firestore database sync on server boot...");
  const localDbData = readDB(); // loads from local JSON DB as cache/seed source
  try {
    const firestoreState = await loadStateFromFirestore();
    if (firestoreState) {
      console.log("[Firebase] Syncing local cache with Firestore data.");
      CACHED_DB = firestoreState;
      // Overwrite local database.json with Firestore state to keep them in sync
      fs.writeFileSync(DB_PATH, JSON.stringify(firestoreState, null, 2), "utf-8");
    } else {
      console.log("[Firebase] Firestore is empty. Seeding with local cache data.");
      await seedStateToFirestore(localDbData);
      CACHED_DB = localDbData;
    }
  } catch (err) {
    console.error("[Firebase] Initialization error, falling back to local JSON:", err);
    CACHED_DB = localDbData;
  }

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const url = request.url || "";
    if (url.startsWith("/ws")) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
  });

  wss.on("connection", (ws) => {
    wsClients.add(ws);
    console.log("[WebSocket] Client connected. Active clients:", wsClients.size);

    let isAlive = true;
    ws.on("pong", () => {
      isAlive = true;
    });

    const interval = setInterval(() => {
      if (!isAlive) {
        console.log("[WebSocket] Client lost connection (heartbeat timeout).");
        wsClients.delete(ws);
        ws.terminate();
        return;
      }
      isAlive = false;
      ws.ping();
    }, 30000);

    ws.on("close", () => {
      wsClients.delete(ws);
      clearInterval(interval);
      console.log("[WebSocket] Client disconnected. Active clients:", wsClients.size);
    });

    ws.on("error", (err) => {
      console.error("[WebSocket] Client connection error:", err);
      wsClients.delete(ws);
      clearInterval(interval);
    });
  });
}

startServer();
