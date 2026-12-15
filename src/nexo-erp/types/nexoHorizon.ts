export interface HorizonFranchiseContract {
  id: string;
  contractCode: string;
  franchiseeName: string;
  storeName: string;
  city: string;
  royaltyPct: number;
  marketingFundPct: number;
  techFeeVnd: number;
  todayPosRevenueVnd: number;
  mtdPosRevenueVnd: number;
  calculatedFeeDueVnd: number;
  vietQrRef: string;
  vietQrBankInfo: string;
  smartContractHash: string;
  status: 'accruing' | 'vietqr_issued' | 'settled';
  lastSettledAt?: string;
}

export interface HorizonFranchiseSettlementLog {
  id: string;
  contractCode: string;
  storeName: string;
  periodDate: string;
  posRevenueVnd: number;
  royaltyVnd: number;
  marketingVnd: number;
  techFeeVnd: number;
  totalSplitVnd: number;
  vietQrRef: string;
  status: 'vietqr_issued' | 'settled';
  createdAt: string;
}

export interface HorizonVrpStop {
  id: string;
  orderCode: string;
  customerName: string;
  district: string;
  weightKg: number;
  volumeM3: number;
  timeWindow: string;
  priority: 'urgent' | 'normal';
  gpsCoords: string;
}

export interface HorizonVrpRoutePlan {
  id: string;
  routeCode: string;
  vehiclePlate: string;
  driverName: string;
  capacityKg: number;
  usedKg: number;
  stops: HorizonVrpStop[];
  naiveDistanceKm: number;
  optimizedDistanceKm: number;
  fuelSavedPct: number;
  estimatedFuelCostVnd: number;
  co2SavedKg: number;
  aiReasoning: string;
  status: 'planned' | 'dispatched' | 'completed';
  updatedAt: string;
}

export interface HorizonAuctionBid {
  id: string;
  supplierName: string;
  otifPct: number;
  unitPriceVnd: number;
  leadTimeDays: number;
  note: string;
  submittedAt: string;
}

export interface HorizonReverseAuction {
  id: string;
  auctionCode: string;
  sku: string;
  materialName: string;
  qty: number;
  unit: string;
  ceilingPriceVnd: number;
  reserveTargetVnd: number;
  currentLowestBidVnd: number;
  savingsVsCeilingVnd: number;
  endsAtLabel: string;
  bids: HorizonAuctionBid[];
  status: 'live' | 'awarded' | 'closed';
  awardedSupplier?: string;
  awardedPoCode?: string;
  createdAt: string;
}

export interface HorizonInvestorRoomPublicLink {
  id: string;
  accessToken: string;
  title: string;
  audienceType: 'shareholder' | 'bank_credit' | 'external_auditor';
  periodLabel: string;
  expiresAt: string;
  active: boolean;
  accessCount: number;
  lastAccessedAt?: string;
  createdBy: string;
  createdAt: string;
}

export interface HorizonInvestorSnapshot {
  organizationName: string;
  domain: string;
  periodLabel: string;
  generatedAt: string;
  kpis: {
    monthlyRevenueVnd: number;
    grossMarginPct: number;
    ebitdaMarginPct: number;
    netCashVnd: number;
    cashRunwayMonths: number;
    activeStoresCount: number;
    yoyGrowthPct: number;
    otifCompliancePct: number;
  };
  monthlySeries: Array<{
    month: string;
    revenueM: number;
    ebitdaM: number;
    cashM: number;
  }>;
  boardroomMemo: string;
  auditTrail: Array<{
    id: string;
    timestamp: string;
    module: string;
    event: string;
    actor: string;
    sha256: string;
  }>;
}

export interface NexoHorizonState {
  franchiseContracts: HorizonFranchiseContract[];
  franchiseSettlements: HorizonFranchiseSettlementLog[];
  vrpPendingStops: HorizonVrpStop[];
  vrpRoutes: HorizonVrpRoutePlan[];
  reverseAuctions: HorizonReverseAuction[];
  investorRooms: HorizonInvestorRoomPublicLink[];
  investorSnapshot: HorizonInvestorSnapshot;
  updatedAt: string;
}
