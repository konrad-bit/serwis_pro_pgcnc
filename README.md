# System Zgłoszeń Serwisowych — PGCNC Service

Kompleksowy system zarządzania działem serwisu maszyn CNC, obsługą zgłoszeń serwisowych i reklamacyjnych (gwarancja 2/3 lata, harmonogramy corocznych przeglądów okresowych), pracą techników w terenie (GPS, interaktywne listy kontrolne, protokoły PDF z podpisem cyfrowym) oraz magazynem części zamiennych.

## Główne moduły i funkcje

- **Panel Koordynatora (`CoordinatorView`)**:
  - Rejestracja i obsługa zgłoszeń serwisowych (SLA, priorytety, przypisywanie wielu techników, historia zmian).
  - Mapa i planowanie tras serwisantów z podglądem GPS na żywo (`MapPlanner`).
  - Harmonogram przeglądów okresowych i umów serwisowych CNC z ograniczeniem do 1 aktywnego zgłoszenia na maszynę oraz konfiguracją stawek przeglądów dla serii maszyn (`MaintenanceSchedulesPanel`).
  - Obsługa zgłoszeń reklamacyjnych i weryfikacja gwarancji (`WarrantyClaimModal`).
  - Baza części zamiennych, zapotrzebowanie na części (`RequiredPartsDashboard`), kalkulator wycen (`QuoteCalculatorPanel`) i integracja WAPRO ERP (`WaproInvoicePanel`).
  - Kopie zapasowe CSV i logi powiadomień (Email / SMS / Web Push).
- **Panel Serwisanta (`TechnicianView`)**:
  - Obsługa aktywnego zlecenia w terenie, rejestracja czasu pracy, zużytych części i dojazdu.
  - Interaktywny protokół geometrii i odczytów CNC (`InspectionChecklistEditor`).
  - Generowanie i podgląd protokołów serwisowych PDF z podpisem klienta (`ServiceProtocolModal`, `SignaturePad`) i dokumentacją zdjęciową (`CameraCaptureModal`).
  - Mapa zleceń i aktualizacja lokalizacji GPS urządzenia.
- **Panel Administratora (`AdminView`)**:
  - Zarządzanie użytkownikami, rolami, uprawnieniami, konfiguracją motywu i parametrami systemu.
  - Statystyki, raporty miesięczne PDF, eksport/import kopii JSON oraz pobieranie repozytorium projektu.
- **Portal Klienta (`ClientForm`)**:
  - Samodzielna rejestracja zgłoszeń serwisowych przez klienta i podgląd statusu.

## Stos technologiczny

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Recharts, jsPDF, `@vis.gl/react-google-maps`
- **Backend**: Node.js, Express, WebSocket (`ws`), `web-push`, `tsx`
- **Persystencja danych**: lokalny plik `database.json` z opcjonalną synchronizacją Firebase Firestore (`firebase-admin`)

## Wymagania wstępne

- Node.js 20+
- npm lub bun

## Instalacja i uruchomienie

1. Zainstaluj zależności:
   ```bash
   npm install
   ```
2. Skonfiguruj zmienne środowiskowe na podstawie pliku `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Uzupełnij odpowiednie klucze (np. `GEMINI_API_KEY`, `GOOGLE_MAPS_PLATFORM_KEY`, `APP_URL`).
3. Uruchom serwer deweloperski (port `3000`):
   ```bash
   npm run dev
   ```
4. Weryfikacja typów i budowanie wersji produkcyjnej:
   ```bash
   npm run lint
   npm run build
   npm start
   ```

## Struktura projektu

- `server.ts` — serwer Express + WebSocket + API REST (`/api/*`) + serwowanie Vite/statycznych zasobów
- `src/App.tsx` — główny komponent aplikacji, routing ról i synchronizacja stanu
- `src/types.ts` — definicje typów TypeScript (zgłoszenia, serwisanci, harmonogramy, reklamacje, części)
- `src/components/` — widoki i komponenty UI (Koordynator, Serwisant, Administrator, Portal Klienta, Mapy, Protokoły)
- `src/db/` — warstwa integracji z Firebase Firestore po stronie serwera
- `src/utils/` — narzędzia pomocnicze (generator PDF, eksport repozytorium ZIP)
- `public/` — zasoby statyczne, manifest PWA i Service Worker (`sw.js`)
