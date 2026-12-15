export interface Wms3plClient {
  id: string;
  code: string;
  name: string;
  taxCode: string;
  contactName: string;
  contactPhone: string;
  storageRatePerPalletDayVnd: number;
  inboundHandlingVnd: number;
  outboundHandlingVnd: number;
  fefoStrict: boolean;
  palletsOccupied: number;
  inboundCasesMonth: number;
  outboundCasesMonth: number;
  lastInvoiceCode?: string;
  lastInvoiceAmountVnd?: number;
  lastInvoiceAt?: string;
}

export interface Wms3plClientStock {
  id: string;
  ownerId: string;
  ownerName: string;
  sku: string;
  productName: string;
  binCode: string;
  zone: 'Kệ Nhanh A' | 'Kệ Chính B' | 'Kho Lạnh C' | 'Khu 3PL D';
  lotNo: string;
  expiryDate: string; // YYYY-MM-DD
  qtyCases: number;
  qtyUnits: number;
  unitLabel: string;
  pallets: number;
  status: 'available' | 'near_expiry' | 'quarantine';
}

export interface Wms3plBillingInvoice {
  id: string;
  code: string;
  ownerId: string;
  ownerName: string;
  periodLabel: string;
  daysBilled: number;
  palletsBilled: number;
  storageFeeVnd: number;
  inboundFeeVnd: number;
  outboundFeeVnd: number;
  vasFeeVnd: number;
  totalVnd: number;
  status: 'draft' | 'issued' | 'paid';
  createdAt: string;
}

export interface WmsWavePickLine {
  id: string;
  binCode: string;
  sku: string;
  productName: string;
  ownerName: string;
  lotNo: string;
  expiryDate: string;
  qtyRequired: number;
  qtyPicked: number;
  scannedConfirmed: boolean;
}

export interface WmsWavePickRecord {
  id: string;
  waveCode: string;
  warehouseName: string;
  orderCount: number;
  pickerName: string;
  status: 'queued' | 'picking' | 'packing' | 'dispatched';
  accuracyPct: number;
  createdAt: string;
  lines: WmsWavePickLine[];
}

export interface WmsDaysOfCoverAlert {
  id: string;
  warehouseName: string;
  sku: string;
  productName: string;
  onHandQty: number;
  avgDailySales: number;
  daysLeft: number;
  suggestedOrderQty: number;
  unitCostVnd: number;
  preferredVendor: string;
  status: 'critical' | 'warning' | 'healthy';
  lastActionCode?: string;
  lastActionType?: 'po' | 'transfer';
  lastActionAt?: string;
}

export interface Wms3plState {
  warehouses: string[];
  clients: Wms3plClient[];
  stocks: Wms3plClientStock[];
  invoices: Wms3plBillingInvoice[];
  waves: WmsWavePickRecord[];
  daysOfCoverAlerts: WmsDaysOfCoverAlert[];
  updatedAt: string;
}
