export type FnbStationId = 'hot_kitchen' | 'bar' | 'dessert';
export type FnbCourseId = 'appetizer' | 'main' | 'dessert';
export type FloorTableStatus = 'available' | 'occupied' | 'billing' | 'reserved';
export type TableOrderItemStatus = 'pending' | 'cooking' | 'ready' | 'served' | 'voided';

export interface FnbModifierOption {
  id: string;
  label: string;
  extraVnd: number;
}

export interface FnbModifierGroup {
  id: string;
  name: string;
  multiSelect: boolean;
  options: FnbModifierOption[];
}

export interface FnbMenuItemPro {
  id: string;
  sku: string;
  name: string;
  category: 'Món chính' | 'Khai vị' | 'Đồ uống' | 'Tráng miệng' | 'Combo';
  station: FnbStationId;
  defaultCourse: FnbCourseId;
  priceVnd: number;
  cogsVnd: number;
  soldCount30d: number;
  prepMinutes: number;
  is86d: boolean;
  modifierGroups: FnbModifierGroup[];
}

export interface FloorTableOrderItem {
  id: string;
  menuItemId: string;
  name: string;
  station: FnbStationId;
  course: FnbCourseId;
  courseFired: boolean;
  firedAt?: string;
  seatNo: number;
  qty: number;
  unitPriceVnd: number;
  modifiers: string[];
  modifierExtraVnd: number;
  note?: string;
  status: TableOrderItemStatus;
  createdAt: string;
}

export interface FloorTableRecord {
  id: string;
  code: string;
  name: string;
  zone: 'Sảnh chính' | 'Sân vườn' | 'Phòng VIP';
  seats: number;
  x: number; // 0..100 percentage position on visual floor plan
  y: number; // 0..100 percentage position on visual floor plan
  status: FloorTableStatus;
  guestCount: number;
  seatedAt?: string;
  reservationName?: string;
  reservationTime?: string;
  orders: FloorTableOrderItem[];
}

export interface ReservationWaitlistEntry {
  id: string;
  type: 'reservation' | 'waitlist';
  guestName: string;
  phone: string;
  partySize: number;
  scheduledTime: string;
  tableId?: string;
  tableName?: string;
  status: 'waiting' | 'notified' | 'seated' | 'cancelled';
  note?: string;
  createdAt: string;
}

export interface KioskOrderRecord {
  id: string;
  ticketNo: string;
  diningMode: 'dine_in' | 'takeaway';
  customerPhone?: string;
  items: Array<{
    menuItemId: string;
    name: string;
    station: FnbStationId;
    qty: number;
    modifiers: string[];
    lineTotalVnd: number;
  }>;
  totalVnd: number;
  paymentMethod: 'vietqr' | 'card' | 'cash_counter';
  status: 'in_kitchen' | 'ready_pickup' | 'completed';
  createdAt: string;
}

export interface RetailMatrixVariant {
  variantSku: string;
  size: string;
  color: string;
  branchStocks: Record<string, number>;
}

export interface RetailMatrixProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  basePriceVnd: number;
  variants: RetailMatrixVariant[];
}

export interface EndlessAisleOrder {
  id: string;
  code: string;
  customerName: string;
  customerPhone: string;
  productName: string;
  variantSku: string;
  size: string;
  color: string;
  fromBranch: string;
  toBranch: string;
  qty: number;
  totalVnd: number;
  deliveryType: 'ship_to_customer' | 'transfer_to_store';
  status: 'confirmed' | 'picking' | 'dispatched' | 'delivered';
  createdAt: string;
}

export type LossPreventionActionType =
  | 'void_item'
  | 'high_discount'
  | 'no_sale_drawer'
  | 'price_override';

export interface LossPreventionLog {
  id: string;
  timestamp: string;
  cashierName: string;
  branchName: string;
  actionType: LossPreventionActionType;
  amountVnd: number;
  reason: string;
  approvedBy: string;
  riskLevel: 'low' | 'medium' | 'high';
}

export interface BlindCashCountRecord {
  id: string;
  shiftCode: string;
  cashierName: string;
  branchName: string;
  closedAt: string;
  denominations: Record<string, number>;
  countedCashVnd: number;
  expectedCashVnd: number;
  varianceVnd: number;
  vietQrReconciledVnd: number;
  cardReconciledVnd: number;
  deliveryAppGrossVnd: number;
  deliveryCommissionVnd: number;
  status: 'balanced' | 'overage' | 'shortage';
  note?: string;
}

export interface HourlyDemandPoint {
  hourLabel: string;
  weekdayOrders: number;
  weekendOrders: number;
  recommendedStaff: number;
  prepBatchNote: string;
}

export interface PosHardwareProfile {
  paperWidth: '58mm' | '80mm';
  autoCut: boolean;
  autoOpenDrawer: boolean;
  printLogo: boolean;
  kitchenRoutingEnabled: boolean;
  baudRate: 9600 | 19200 | 38400 | 115200;
  printerLabel: string;
}

export interface PosChainProState {
  branches: string[];
  activeBranch: string;
  floorTables: FloorTableRecord[];
  fnbMenu: FnbMenuItemPro[];
  reservationsWaitlist: ReservationWaitlistEntry[];
  kioskOrders: KioskOrderRecord[];
  retailMatrixProducts: RetailMatrixProduct[];
  endlessAisleOrders: EndlessAisleOrder[];
  lossPreventionLogs: LossPreventionLog[];
  blindCashCounts: BlindCashCountRecord[];
  hourlyDemandForecast: HourlyDemandPoint[];
  hardwareProfile: PosHardwareProfile;
  hasCustomPin: boolean;
  updatedAt: string;
}
