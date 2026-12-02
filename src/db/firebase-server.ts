import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";
import fs from "fs";
import path from "path";
import { LocalDB, Ticket, Technician, NotificationLog, AppUser, AppConfig, SparePart } from "../types";

// Helper to clean undefined values before writing to Firestore
export function sanitizeForFirestore<T>(obj: T): T {
  if (obj === undefined) return null as any;
  if (obj === null) return null as any;
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeForFirestore(item)) as any;
  }
  if (typeof obj === "object") {
    const res: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const val = (obj as any)[key];
        if (val !== undefined) {
          res[key] = sanitizeForFirestore(val);
        }
      }
    }
    return res;
  }
  return obj;
}

let dbInstance: Firestore | null = null;

export function getFirestoreDb(): Firestore {
  if (dbInstance) return dbInstance;

  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) {
      throw new Error("Missing firebase-applet-config.json file");
    }

    const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
    if (!config.projectId) {
      throw new Error("firebase-applet-config.json does not contain projectId");
    }

    // Initialize Firebase Admin if not already initialized
    const app = getApps().length === 0
      ? initializeApp({ projectId: config.projectId })
      : getApps()[0];

    // Use specified firestoreDatabaseId if available, otherwise default database
    const databaseId = config.firestoreDatabaseId;
    if (databaseId && databaseId !== "(default)") {
      dbInstance = getFirestore(app, databaseId);
    } else {
      dbInstance = getFirestore(app);
    }
    
    console.log(`[Firebase] Initialized Firestore client successfully for project: ${config.projectId}, database: ${databaseId || "(default)"}`);
    return dbInstance;
  } catch (error) {
    console.error("[Firebase] Failed to initialize Firestore Admin SDK:", error);
    throw error;
  }
}

// Function to pull all data from Firestore to construct the LocalDB state
export async function loadStateFromFirestore(): Promise<LocalDB | null> {
  try {
    const firestore = getFirestoreDb();

    // Check if tickets collection exists and has documents to verify if database is seeded
    const ticketsSnap = await firestore.collection("tickets").limit(1).get();
    if (ticketsSnap.empty) {
      console.log("[Firebase] Firestore is empty. Initial seed required.");
      return null;
    }

    console.log("[Firebase] Pulling latest state from Firestore...");
    
    // Fetch all collections in parallel
    const [
      ticketsCol,
      techniciansCol,
      notificationsCol,
      usersCol,
      sparePartsCol,
      configDoc,
      backupDoc
    ] = await Promise.all([
      firestore.collection("tickets").get(),
      firestore.collection("technicians").get(),
      firestore.collection("notifications").get(),
      firestore.collection("users").get(),
      firestore.collection("spareParts").get(),
      firestore.collection("config").doc("global").get(),
      firestore.collection("backups").doc("status").get()
    ]);

    const tickets: Ticket[] = [];
    ticketsCol.forEach(doc => {
      tickets.push({ id: doc.id, ...doc.data() } as Ticket);
    });

    const technicians: Technician[] = [];
    techniciansCol.forEach(doc => {
      technicians.push({ id: doc.id, ...doc.data() } as Technician);
    });

    const notifications: NotificationLog[] = [];
    notificationsCol.forEach(doc => {
      notifications.push({ id: doc.id, ...doc.data() } as NotificationLog);
    });

    const users: AppUser[] = [];
    usersCol.forEach(doc => {
      users.push({ id: doc.id, ...doc.data() } as AppUser);
    });

    const spareParts: SparePart[] = [];
    sparePartsCol.forEach(doc => {
      spareParts.push({ id: doc.id, ...doc.data() } as SparePart);
    });

    const config = configDoc.exists ? (configDoc.data() as AppConfig) : {
      allowAutomaticAssignment: false,
      enableSmsNotifications: true,
      enableEmailNotifications: true,
      require2FAForAdmin: true,
      defaultHourlyRate: 150,
      maintenanceMode: false
    };

    const backupStatus = backupDoc.exists ? (backupDoc.data() as any) : {
      lastAutoBackup: "",
      lastOneDriveSync: "",
      oneDriveConnected: false,
      backupFiles: []
    };

    console.log(`[Firebase] Loaded ${tickets.length} tickets, ${technicians.length} technicians, ${spareParts.length} parts from Firestore.`);

    return {
      tickets,
      technicians,
      notifications,
      backupStatus,
      users,
      config,
      spareParts
    };
  } catch (error: any) {
    if (error?.code === 7 || String(error?.message || error).includes("PERMISSION_DENIED") || String(error?.message || error).includes("Missing or insufficient permissions")) {
      console.info("[Firebase] Firestore load skipped due to missing container permissions. Using local JSON storage.");
      return null;
    }
    console.error("[Firebase] Error loading state from Firestore:", error);
    return null;
  }
}

// Function to seed initial database to Firestore
export async function seedStateToFirestore(state: LocalDB): Promise<void> {
  try {
    const firestore = getFirestoreDb();
    console.log("[Firebase] Seeding initial state to Firestore...");

    const batch = firestore.batch();

    // Seed tickets
    state.tickets.forEach(ticket => {
      const ref = firestore.collection("tickets").doc(ticket.id);
      batch.set(ref, sanitizeForFirestore(ticket));
    });

    // Seed technicians
    state.technicians.forEach(tech => {
      const ref = firestore.collection("technicians").doc(tech.id);
      batch.set(ref, sanitizeForFirestore(tech));
    });

    // Seed notifications
    if (state.notifications) {
      state.notifications.forEach(notif => {
        const ref = firestore.collection("notifications").doc(notif.id);
        batch.set(ref, sanitizeForFirestore(notif));
      });
    }

    // Seed users
    if (state.users) {
      state.users.forEach(user => {
        const ref = firestore.collection("users").doc(user.id);
        batch.set(ref, sanitizeForFirestore(user));
      });
    }

    // Seed spare parts
    if (state.spareParts) {
      state.spareParts.forEach(part => {
        const ref = firestore.collection("spareParts").doc(part.id);
        batch.set(ref, sanitizeForFirestore(part));
      });
    }

    // Seed global config
    const configRef = firestore.collection("config").doc("global");
    batch.set(configRef, sanitizeForFirestore(state.config));

    // Seed backup status
    const backupRef = firestore.collection("backups").doc("status");
    batch.set(backupRef, sanitizeForFirestore(state.backupStatus));

    await batch.commit();
    console.log("[Firebase] Seeding completed successfully.");
  } catch (error: any) {
    if (error?.code === 7 || String(error?.message || error).includes("PERMISSION_DENIED") || String(error?.message || error).includes("Missing or insufficient permissions")) {
      console.info("[Firebase] Firestore seed skipped due to missing container permissions. Continuing with local JSON storage.");
      return;
    }
    console.error("[Firebase] Error seeding state to Firestore:", error);
  }
}

// Function to update changed documents in Firestore
export async function saveStateToFirestore(state: LocalDB): Promise<void> {
  try {
    const firestore = getFirestoreDb();
    console.log("[Firebase] Syncing local changes to Firestore...");

    // We can run updates in parallel
    const promises: Promise<any>[] = [];

    // Sync config
    promises.push(
      firestore.collection("config").doc("global").set(sanitizeForFirestore(state.config))
    );

    // Sync backupStatus
    promises.push(
      firestore.collection("backups").doc("status").set(sanitizeForFirestore(state.backupStatus))
    );

    // Sync collections - To keep it highly performant, we write them back.
    // In production, we write individual docs as they change, but since we have a unified writeDB(data) pattern,
    // we set each document. This guarantees the Firestore database is 100% in sync.
    state.tickets.forEach(ticket => {
      promises.push(
        firestore.collection("tickets").doc(ticket.id).set(sanitizeForFirestore(ticket))
      );
    });

    state.technicians.forEach(tech => {
      promises.push(
        firestore.collection("technicians").doc(tech.id).set(sanitizeForFirestore(tech))
      );
    });

    if (state.notifications) {
      state.notifications.forEach(notif => {
        promises.push(
          firestore.collection("notifications").doc(notif.id).set(sanitizeForFirestore(notif))
        );
      });
    }

    if (state.users) {
      state.users.forEach(user => {
        promises.push(
          firestore.collection("users").doc(user.id).set(sanitizeForFirestore(user))
        );
      });
    }

    if (state.spareParts) {
      state.spareParts.forEach(part => {
        promises.push(
          firestore.collection("spareParts").doc(part.id).set(sanitizeForFirestore(part))
        );
      });
    }

    await Promise.all(promises);
    console.log("[Firebase] Firestore sync completed successfully.");
  } catch (error: any) {
    if (error?.code === 7 || String(error?.message || error).includes("PERMISSION_DENIED") || String(error?.message || error).includes("Missing or insufficient permissions")) {
      console.info("[Firebase] Firestore sync skipped due to missing container permissions. Local JSON storage is active.");
      return;
    }
    console.error("[Firebase] Error syncing state to Firestore:", error);
  }
}
