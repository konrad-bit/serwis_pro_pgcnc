import { WaproInvoice, WaproConfig } from '../types';

export const INITIAL_WAPRO_CONFIG: WaproConfig = {
  serverAddress: '192.168.1.150:1433 (WAPRO-SERVER-SQL)',
  databaseName: 'WAPRO_MAG_SERWIS_2026',
  apiKey: 'WAPRO_SEC_API_99482710482_LIVE',
  isConnected: true,
  lastSyncTimestamp: new Date().toISOString(),
  autoSyncInvoices: true,
  defaultWarehouseId: 'MAG-SERWIS-01'
};

export const INITIAL_WAPRO_INVOICES: WaproInvoice[] = [];
