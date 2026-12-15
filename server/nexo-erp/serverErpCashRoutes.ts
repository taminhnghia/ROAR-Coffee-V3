import crypto from 'crypto';
import type express from 'express';
import type {
  ErpCashDenominationLine,
  ErpCashShift,
  ErpCashTransaction,
  ErpCashVault,
  ErpJournalEntry,
  ErpStoreRemittance,
  ErpSuiteState,
} from '../../src/nexo-erp/types/erpTypes';
import { getDefaultErpSuiteState, type ErpRouterDeps } from './serverErpRoutes.js';
import { hydrateSupplyChainState } from './serverErpSupplyChainRoutes.js';
import { isAccountingPeriodLocked } from './serverErpStoreOmniRoutes.js';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampNum(val: unknown, min = 0, max = 50_000_000_000): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysOffset(days: number): string {
  return new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
}

function appendCashActivity(
  state: ErpSuiteState,
  recordCode: string,
  actorName: string,
  summary: string
): void {
  const logs = Array.isArray(state.activityLogs) ? state.activityLogs : [];
  state.activityLogs = [
    {
      id: uid('act'),
      module: 'cash_treasury' as const,
      recordCode,
      actorName,
      summary,
      createdAt: new Date().toISOString(),
    },
    ...logs,
  ].slice(0, 150);
}

export function getDefaultCashTreasurySlice(): Required<
  Pick<
    ErpSuiteState,
    'cashVaults' | 'cashTransactions' | 'cashShifts' | 'storeRemittances'
  >
> {
  const today = todayStr();
  const yesterday = daysOffset(-1);
  const nowIso = new Date().toISOString();

  const cashVaults: ErpCashVault[] = [
    {
      id: 'vault_hq',
      code: 'KET-TONG',
      name: 'Két Tổng Công ty (Quỹ 1111)',
      branchType: 'hq_safe',
      warehouseId: 'wh_dc',
      accountCode: '111',
      custodianName: 'Nguyễn Thị Lan (Thủ quỹ)',
      openingBalanceVnd: 35_000_000,
      currentBalanceVnd: 48_500_000,
      floatLimitVnd: 20_000_000,
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'vault_retail_q1',
      code: 'KET-CHQ1',
      name: 'Két Cửa hàng Bán lẻ Q1',
      branchType: 'retail_drawer',
      warehouseId: 'wh_retail_q1',
      accountCode: '111',
      custodianName: 'Lê Minh Tuấn (CHT Q1)',
      openingBalanceVnd: 2_000_000,
      currentBalanceVnd: 14_850_000,
      floatLimitVnd: 2_000_000,
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'vault_fnb_td',
      code: 'KET-FNB-TD',
      name: 'Két Chi nhánh F&B Thảo Điền',
      branchType: 'fnb_drawer',
      warehouseId: 'wh_fnb_td',
      accountCode: '111',
      custodianName: 'Phạm Thu Hà (QL F&B)',
      openingBalanceVnd: 2_000_000,
      currentBalanceVnd: 9_420_000,
      floatLimitVnd: 2_000_000,
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'vault_bank_hq',
      code: 'NH-VCB-01',
      name: 'TK Ngân hàng Công ty (TK 1121)',
      branchType: 'bank_account',
      warehouseId: 'wh_dc',
      accountCode: '112',
      custodianName: 'Kế toán trưởng',
      openingBalanceVnd: 250_000_000,
      currentBalanceVnd: 286_400_000,
      floatLimitVnd: 0,
      active: true,
      updatedAt: nowIso,
    },
  ];

  const cashShifts: ErpCashShift[] = [
    {
      id: 'shift_retail_q1_01',
      code: 'CA-CHQ1-01',
      vaultId: 'vault_retail_q1',
      vaultName: 'Két Cửa hàng Bán lẻ Q1',
      cashierName: 'Lê Minh Tuấn',
      openedAt: `${today}T08:00:00.000Z`,
      status: 'open',
      openingFloatVnd: 2_000_000,
      cashSalesInVnd: 13_450_000,
      arCollectedVnd: 0,
      cashOutExpenseVnd: 600_000,
      remittedInShiftVnd: 0,
      expectedCashVnd: 14_850_000,
      note: 'Ca sáng Cửa hàng Bán lẻ Quận 1',
    },
    {
      id: 'shift_fnb_td_01',
      code: 'CA-FNB-01',
      vaultId: 'vault_fnb_td',
      vaultName: 'Két Chi nhánh F&B Thảo Điền',
      cashierName: 'Phạm Thu Hà',
      openedAt: `${today}T07:30:00.000Z`,
      status: 'open',
      openingFloatVnd: 2_000_000,
      cashSalesInVnd: 8_270_000,
      arCollectedVnd: 0,
      cashOutExpenseVnd: 850_000,
      remittedInShiftVnd: 0,
      expectedCashVnd: 9_420_000,
      note: 'Ca sáng F&B Thảo Điền',
    },
  ];

  const cashTransactions: ErpCashTransaction[] = [
    {
      id: 'ctx_001',
      code: 'PT-2026-0001',
      date: today,
      vaultId: 'vault_retail_q1',
      vaultName: 'Két Cửa hàng Bán lẻ Q1',
      direction: 'in',
      category: 'receipt_sales',
      amountVnd: 13_450_000,
      balanceAfterVnd: 15_450_000,
      counterpartyName: 'Khách lẻ tại quầy Q1',
      linkedDocCode: 'POS-Q1-01',
      journalCode: 'BT-POS-001',
      shiftId: 'shift_retail_q1_01',
      paymentMethod: 'cash',
      description: 'Thu doanh thu bán lẻ tiền mặt ca sáng CH Q1',
      actorName: 'Lê Minh Tuấn',
      createdAt: nowIso,
    },
    {
      id: 'ctx_002',
      code: 'PC-2026-0001',
      date: today,
      vaultId: 'vault_retail_q1',
      vaultName: 'Két Cửa hàng Bán lẻ Q1',
      direction: 'out',
      category: 'payment_expense',
      amountVnd: 600_000,
      balanceAfterVnd: 14_850_000,
      counterpartyName: 'Dịch vụ Giao nhận & Túi đóng gói',
      journalCode: 'BT-CHI-001',
      shiftId: 'shift_retail_q1_01',
      paymentMethod: 'cash',
      description: 'Chi mua túi giấy, băng keo và phí ship nội thành tại CH Q1',
      actorName: 'Lê Minh Tuấn',
      createdAt: nowIso,
    },
    {
      id: 'ctx_003',
      code: 'PT-2026-0002',
      date: today,
      vaultId: 'vault_fnb_td',
      vaultName: 'Két Chi nhánh F&B Thảo Điền',
      direction: 'in',
      category: 'receipt_sales',
      amountVnd: 8_270_000,
      balanceAfterVnd: 10_270_000,
      counterpartyName: 'Khách dùng tại quán F&B Thảo Điền',
      linkedDocCode: 'POS-FNB-01',
      journalCode: 'BT-FNB-001',
      shiftId: 'shift_fnb_td_01',
      paymentMethod: 'cash',
      description: 'Thu tiền mặt đơn đồ uống & bánh ca sáng F&B Thảo Điền',
      actorName: 'Phạm Thu Hà',
      createdAt: nowIso,
    },
    {
      id: 'ctx_004',
      code: 'PC-2026-0002',
      date: today,
      vaultId: 'vault_fnb_td',
      vaultName: 'Két Chi nhánh F&B Thảo Điền',
      direction: 'out',
      category: 'payment_expense',
      amountVnd: 850_000,
      balanceAfterVnd: 9_420_000,
      counterpartyName: 'Chợ đầu mối & Đá viên sạch',
      journalCode: 'BT-CHI-002',
      shiftId: 'shift_fnb_td_01',
      paymentMethod: 'cash',
      description: 'Chi tiền mặt mua đá viên tinh khiết, chanh tươi, bạc hà bổ sung bếp bar',
      actorName: 'Phạm Thu Hà',
      createdAt: nowIso,
    },
    {
      id: 'ctx_005',
      code: 'PT-2026-0003',
      date: yesterday,
      vaultId: 'vault_hq',
      vaultName: 'Két Tổng Công ty (Quỹ 1111)',
      direction: 'in',
      category: 'remittance_in',
      amountVnd: 13_500_000,
      balanceAfterVnd: 48_500_000,
      counterpartyName: 'Két Chi nhánh F&B Thảo Điền',
      linkedDocCode: 'NT-2026-001',
      journalCode: 'BT-NT-001',
      paymentMethod: 'cash',
      description: 'Nhận tiền mặt nộp doanh thu cuối ngày từ Chi nhánh F&B Thảo Điền',
      actorName: 'Nguyễn Thị Lan (Thủ quỹ)',
      createdAt: nowIso,
    },
  ];

  const storeRemittances: ErpStoreRemittance[] = [
    {
      id: 'rem_002',
      code: 'NT-2026-002',
      date: today,
      fromVaultId: 'vault_retail_q1',
      fromVaultName: 'Két Cửa hàng Bán lẻ Q1',
      toVaultId: 'vault_hq',
      toVaultName: 'Két Tổng Công ty (Quỹ 1111)',
      channel: 'hq_handover',
      amountVnd: 8_500_000,
      submittedBy: 'Lê Minh Tuấn (CHT Q1)',
      submittedAt: nowIso,
      status: 'pending_confirm',
      note: 'Nộp doanh thu bán lẻ ca tối hôm qua (giữ lại 2.000.000đ gối đầu)',
    },
    {
      id: 'rem_001',
      code: 'NT-2026-001',
      date: yesterday,
      fromVaultId: 'vault_fnb_td',
      fromVaultName: 'Két Chi nhánh F&B Thảo Điền',
      toVaultId: 'vault_hq',
      toVaultName: 'Két Tổng Công ty (Quỹ 1111)',
      channel: 'hq_handover',
      amountVnd: 13_500_000,
      submittedBy: 'Phạm Thu Hà (QL F&B)',
      submittedAt: `${yesterday}T21:45:00.000Z`,
      status: 'confirmed',
      confirmedBy: 'Nguyễn Thị Lan (Thủ quỹ)',
      confirmedAt: `${today}T08:15:00.000Z`,
      journalCode: 'BT-NT-001',
      note: 'Đã kiểm đếm đủ tiền mặt bàn giao từ F&B Thảo Điền',
    },
  ];

  return { cashVaults, cashTransactions, cashShifts, storeRemittances };
}

export function hydrateCashTreasuryState(raw: ErpSuiteState): ErpSuiteState {
  if (raw.zeroInitialized) {
    return {
      ...raw,
      cashVaults: Array.isArray(raw.cashVaults) ? raw.cashVaults : [],
      cashTransactions: Array.isArray(raw.cashTransactions) ? raw.cashTransactions : [],
      cashShifts: Array.isArray(raw.cashShifts) ? raw.cashShifts : [],
      storeRemittances: Array.isArray(raw.storeRemittances) ? raw.storeRemittances : [],
    };
  }
  const defaults = getDefaultCashTreasurySlice();
  return {
    ...raw,
    cashVaults:
      Array.isArray(raw.cashVaults) && raw.cashVaults.length > 0
        ? raw.cashVaults
        : defaults.cashVaults,
    cashTransactions: Array.isArray(raw.cashTransactions)
      ? raw.cashTransactions
      : defaults.cashTransactions,
    cashShifts: Array.isArray(raw.cashShifts) ? raw.cashShifts : defaults.cashShifts,
    storeRemittances: Array.isArray(raw.storeRemittances)
      ? raw.storeRemittances
      : defaults.storeRemittances,
  };
}

/**
 * Called by POS F&B Checkout or Accounting AR/AP Debt Payment so cash vaults,
 * active shifts, and the cashbook stay 100% synchronized automatically.
 */
export function recordCashMovementFromExternal(
  state: ErpSuiteState,
  opts: {
    preferredVaultId?: string;
    paymentMethod: 'cash' | 'bank';
    direction: 'in' | 'out';
    category: ErpCashTransaction['category'];
    amountVnd: number;
    counterpartyName: string;
    linkedDebtCode?: string;
    linkedDocCode?: string;
    journalCode?: string;
    description: string;
    actorName: string;
  }
): ErpCashTransaction | null {
  const amount = Math.round(clampNum(opts.amountVnd, 0));
  if (amount <= 0) return null;

  const hydrated = hydrateCashTreasuryState(state);
  state.cashVaults = hydrated.cashVaults;
  state.cashTransactions = hydrated.cashTransactions;
  state.cashShifts = hydrated.cashShifts;
  state.storeRemittances = hydrated.storeRemittances;

  const vaults = state.cashVaults || [];
  let vault =
    (opts.preferredVaultId ? vaults.find((v) => v.id === opts.preferredVaultId) : undefined) ||
    (opts.paymentMethod === 'bank'
      ? vaults.find((v) => v.branchType === 'bank_account')
      : vaults.find((v) => v.branchType === 'hq_safe')) ||
    vaults[0];
  if (!vault) return null;

  const delta = opts.direction === 'in' ? amount : -amount;
  vault.currentBalanceVnd = Math.round(vault.currentBalanceVnd + delta);
  vault.updatedAt = new Date().toISOString();

  // Sync into active open shift if this vault has one
  const openShift = (state.cashShifts || []).find(
    (s) => s.vaultId === vault!.id && s.status === 'open'
  );
  if (openShift) {
    if (opts.direction === 'in') {
      if (opts.category === 'receipt_ar') {
        openShift.arCollectedVnd += amount;
      } else {
        openShift.cashSalesInVnd += amount;
      }
    } else if (opts.category === 'remittance_out') {
      openShift.remittedInShiftVnd += amount;
    } else {
      openShift.cashOutExpenseVnd += amount;
    }
    openShift.expectedCashVnd =
      openShift.openingFloatVnd +
      openShift.cashSalesInVnd +
      openShift.arCollectedVnd -
      openShift.cashOutExpenseVnd -
      openShift.remittedInShiftVnd;
  }

  const prefix = opts.direction === 'in' ? 'PT' : 'PC';
  const txCode = `${prefix}-${new Date().getFullYear()}-${String((state.cashTransactions || []).length + 1).padStart(4, '0')}`;
  const tx: ErpCashTransaction = {
    id: uid('ctx'),
    code: txCode,
    date: todayStr(),
    vaultId: vault.id,
    vaultName: vault.name,
    direction: opts.direction,
    category: opts.category,
    amountVnd: amount,
    balanceAfterVnd: vault.currentBalanceVnd,
    counterpartyName: clampStr(opts.counterpartyName, 140) || 'Đối tác',
    linkedDebtCode: opts.linkedDebtCode,
    linkedDocCode: opts.linkedDocCode,
    journalCode: opts.journalCode,
    shiftId: openShift?.id,
    paymentMethod: opts.paymentMethod,
    description: clampStr(opts.description, 240),
    actorName: clampStr(opts.actorName, 100) || 'Hệ thống NEXO',
    createdAt: new Date().toISOString(),
  };

  state.cashTransactions = [tx, ...(state.cashTransactions || [])].slice(0, 600);
  return tx;
}

export function registerErpCashRoutes(app: express.Express, deps: ErpRouterDeps): void {
  const readFullState = (): ErpSuiteState => {
    const raw = deps.readJsonFile<Partial<ErpSuiteState>>(
      deps.erpSuiteStateFile,
      getDefaultErpSuiteState()
    );
    const merged: ErpSuiteState = {
      ...getDefaultErpSuiteState(),
      ...raw,
    };
    return hydrateCashTreasuryState(hydrateSupplyChainState(merged));
  };

  const saveFullState = (state: ErpSuiteState): void => {
    deps.writeJsonFile(deps.erpSuiteStateFile, state);
  };

  // =========================================================================
  // 1. CREATE NEW STORE CASH VAULT / REGISTER (Manager only)
  // =========================================================================
  app.post('/api/erp/cash/vaults', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const name = clampStr(body.name, 120);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên két tiền mặt / quỹ chi nhánh.' });
      return;
    }

    const state = readFullState();
    const validTypes: ErpCashVault['branchType'][] = [
      'hq_safe',
      'retail_drawer',
      'fnb_drawer',
      'bank_account',
    ];
    const branchType: ErpCashVault['branchType'] = validTypes.includes(body.branchType)
      ? body.branchType
      : 'retail_drawer';
    const openingBalanceVnd = Math.round(clampNum(body.openingBalanceVnd, 0));
    const floatLimitVnd = Math.round(clampNum(body.floatLimitVnd, 0));
    const code =
      clampStr(body.code, 24).toUpperCase() ||
      `KET-${String((state.cashVaults || []).length + 1).padStart(2, '0')}`;

    const vault: ErpCashVault = {
      id: uid('vault'),
      code,
      name,
      branchType,
      warehouseId: clampStr(body.warehouseId, 40) || undefined,
      accountCode: branchType === 'bank_account' ? '112' : '111',
      custodianName: clampStr(body.custodianName, 100) || session.payload.fullName || 'Cửa hàng trưởng',
      openingBalanceVnd,
      currentBalanceVnd: openingBalanceVnd,
      floatLimitVnd,
      active: true,
      updatedAt: new Date().toISOString(),
    };

    state.cashVaults = [...(state.cashVaults || []), vault].slice(0, 60);
    appendCashActivity(
      state,
      vault.code,
      session.payload.fullName || 'Quản trị viên',
      `Tạo quỹ mới ${vault.name} (Số dư ban đầu ${openingBalanceVnd.toLocaleString('vi-VN')} đ).`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, vault, state });
  });

  // =========================================================================
  // 2. CREATE CASH RECEIPT (PHIẾU THU) OR PAYMENT (PHIẾU CHI)
  //    Supports direct AR (TK 131) & AP (TK 331) settlement!
  // =========================================================================
  app.post('/api/erp/cash/transactions', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();

    const vaults = state.cashVaults || [];
    const vault = vaults.find((v) => v.id === String(body.vaultId || '')) || vaults[0];
    if (!vault) {
      res.status(400).json({ error: 'Không tìm thấy két tiền mặt hợp lệ.' });
      return;
    }

    const direction: 'in' | 'out' = body.direction === 'out' ? 'out' : 'in';
    const amountVnd = Math.round(clampNum(body.amountVnd, 0));
    if (amountVnd <= 0) {
      res.status(400).json({ error: 'Số tiền thu/chi phải lớn hơn 0.' });
      return;
    }

    const allowedCategories: ErpCashTransaction['category'][] = [
      'receipt_sales',
      'receipt_ar',
      'payment_ap',
      'payment_expense',
      'shift_float',
    ];
    let category: ErpCashTransaction['category'] = allowedCategories.includes(body.category)
      ? body.category
      : direction === 'in'
        ? 'receipt_sales'
        : 'payment_expense';

    const actor = session.payload.fullName || 'Thu ngân / Thủ quỹ';
    const today = clampStr(body.date, 10) || todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({
        error: `Kỳ kế toán ${today.slice(0, 7)} đã KHÓA SỔ. Không thể ghi nhận phiếu thu/chi vào kỳ đã khóa.`,
      });
      return;
    }
    const linkedDebtId = clampStr(body.linkedDebtId, 60);
    let linkedDebtCode: string | undefined;
    let linkedDocCode: string | undefined = clampStr(body.linkedDocCode, 60) || undefined;
    let counterpartyName = clampStr(body.counterpartyName, 140);
    let description = clampStr(body.description, 240);

    // Optional link to AR (TK 131) or AP (TK 331)
    let effectiveAmount = amountVnd;
    const linkedDebt = linkedDebtId
      ? (state.debtEntries || []).find((d) => d.id === linkedDebtId)
      : undefined;

    if (linkedDebt) {
      if (linkedDebt.remainingAmountVnd <= 0) {
        res.status(400).json({ error: 'Khoản công nợ được chọn đã thanh toán xong.' });
        return;
      }
      if (linkedDebt.type === 'receivable' && direction !== 'in') {
        res.status(400).json({ error: 'Công nợ Phải thu (TK 131) phải lập Phiếu Thu.' });
        return;
      }
      if (linkedDebt.type === 'payable' && direction !== 'out') {
        res.status(400).json({ error: 'Công nợ Phải trả (TK 331) phải lập Phiếu Chi.' });
        return;
      }
      effectiveAmount = Math.min(amountVnd, linkedDebt.remainingAmountVnd);
      category = linkedDebt.type === 'receivable' ? 'receipt_ar' : 'payment_ap';
      linkedDebtCode = linkedDebt.code;
      linkedDocCode = linkedDebt.sourceDocCode;
      if (!counterpartyName) counterpartyName = linkedDebt.partnerName;
      if (!description) {
        description =
          linkedDebt.type === 'receivable'
            ? `Thu tiền mặt/CK công nợ phải thu ${linkedDebt.code} (${linkedDebt.sourceDocCode})`
            : `Chi trả công nợ nhà cung cấp ${linkedDebt.code} (${linkedDebt.sourceDocCode})`;
      }
    }

    if (direction === 'out' && vault.currentBalanceVnd < effectiveAmount) {
      res.status(400).json({
        error: `Số dư tại ${vault.name} chỉ còn ${vault.currentBalanceVnd.toLocaleString('vi-VN')} đ, không đủ để chi ${effectiveAmount.toLocaleString('vi-VN')} đ.`,
      });
      return;
    }

    if (!counterpartyName) {
      counterpartyName = direction === 'in' ? 'Khách hàng / Nguồn thu' : 'Đơn vị nhận chi';
    }
    if (!description) {
      description = direction === 'in' ? `Thu tiền tại ${vault.name}` : `Chi tiền tại ${vault.name}`;
    }

    const payMethod: 'cash' | 'bank' = vault.accountCode === '112' ? 'bank' : 'cash';
    const cashAcc = vault.accountCode;
    const cashAccName = cashAcc === '112' ? 'Tiền gửi ngân hàng' : 'Tiền mặt tại quỹ';
    const jePrefix = direction === 'in' ? 'BT-PT' : 'BT-PC';
    const jeCode = `${jePrefix}-${String(state.journalEntries.length + 1).padStart(4, '0')}`;

    let jeLines: ErpJournalEntry['lines'];
    let jeSource: ErpJournalEntry['source'] = 'manual';

    if (category === 'receipt_ar') {
      jeSource = 'sales';
      jeLines = [
        { accountCode: cashAcc, accountName: cashAccName, debitVnd: effectiveAmount, creditVnd: 0 },
        { accountCode: '131', accountName: 'Phải thu của khách hàng', debitVnd: 0, creditVnd: effectiveAmount },
      ];
    } else if (category === 'payment_ap') {
      jeSource = 'purchase';
      jeLines = [
        { accountCode: '331', accountName: 'Phải trả cho người bán', debitVnd: effectiveAmount, creditVnd: 0 },
        { accountCode: cashAcc, accountName: cashAccName, debitVnd: 0, creditVnd: effectiveAmount },
      ];
    } else if (category === 'receipt_sales') {
      jeSource = 'sales';
      jeLines = [
        { accountCode: cashAcc, accountName: cashAccName, debitVnd: effectiveAmount, creditVnd: 0 },
        {
          accountCode: '511',
          accountName: 'Doanh thu bán hàng và cung cấp dịch vụ',
          debitVnd: 0,
          creditVnd: effectiveAmount,
        },
      ];
    } else if (category === 'payment_expense') {
      jeSource = 'manual';
      const expAcc = body.expenseAccount === '641' ? '641' : '642';
      const expName =
        expAcc === '641'
          ? 'Chi phí bán hàng tại cửa hàng'
          : 'Chi phí quản lý & vận hành chi nhánh';
      jeLines = [
        { accountCode: expAcc, accountName: expName, debitVnd: effectiveAmount, creditVnd: 0 },
        { accountCode: cashAcc, accountName: cashAccName, debitVnd: 0, creditVnd: effectiveAmount },
      ];
    } else {
      jeSource = 'manual';
      jeLines = [
        { accountCode: cashAcc, accountName: cashAccName, debitVnd: effectiveAmount, creditVnd: 0 },
        { accountCode: '111', accountName: 'Tiền mặt tại quỹ (Bổ sung gối đầu)', debitVnd: 0, creditVnd: effectiveAmount },
      ];
    }

    const je: ErpJournalEntry = {
      id: uid('je'),
      code: jeCode,
      date: today,
      reference: linkedDebtCode || vault.code,
      source: jeSource,
      description: `${description} — ${counterpartyName}`,
      lines: jeLines,
      totalVnd: effectiveAmount,
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };
    state.journalEntries = [je, ...state.journalEntries].slice(0, 500);

    // Update linked AR/AP debt entry & SO/PO status
    if (linkedDebt) {
      linkedDebt.paidAmountVnd += effectiveAmount;
      linkedDebt.remainingAmountVnd = Math.max(0, linkedDebt.totalAmountVnd - linkedDebt.paidAmountVnd);
      linkedDebt.status = linkedDebt.remainingAmountVnd === 0 ? 'paid' : 'partial';
      linkedDebt.payments.unshift({
        id: uid('pay'),
        date: today,
        amountVnd: effectiveAmount,
        method: payMethod,
        journalCode: jeCode,
        actor,
        note: `Ghi nhận từ ${vault.name}: ${description}`,
      });
      if (linkedDebt.type === 'receivable') {
        const linkedSo = (state.salesOrders || []).find((s) => s.code === linkedDebt.sourceDocCode);
        if (linkedSo) {
          linkedSo.paymentStatus = linkedDebt.remainingAmountVnd === 0 ? 'paid' : 'partial';
          if (linkedDebt.remainingAmountVnd === 0) linkedSo.status = 'paid';
        }
      } else {
        const linkedRfq = (state.rfqs || []).find((r) => r.code === linkedDebt.sourceDocCode);
        if (linkedRfq && linkedDebt.remainingAmountVnd === 0) {
          linkedRfq.status = 'matched_paid';
        }
      }
    }

    // Update vault + open shift + transaction log
    const tx = recordCashMovementFromExternal(state, {
      preferredVaultId: vault.id,
      paymentMethod: payMethod,
      direction,
      category,
      amountVnd: effectiveAmount,
      counterpartyName,
      linkedDebtCode,
      linkedDocCode,
      journalCode: jeCode,
      description,
      actorName: actor,
    });

    if (tx) {
      appendCashActivity(
        state,
        tx.code,
        actor,
        `${direction === 'in' ? 'Lập Phiếu Thu' : 'Lập Phiếu Chi'} ${effectiveAmount.toLocaleString('vi-VN')} đ tại ${vault.name} (${counterpartyName}) — đã ghi sổ ${jeCode}.`
      );
    }

    saveFullState(state);
    res.status(201).json({ ok: true, transaction: tx, state });
  });

  // =========================================================================
  // 3. OPEN & CLOSE CASHIER SHIFT (Mở ca / Kiểm đếm mệnh giá / Chốt ca)
  // =========================================================================
  app.post('/api/erp/cash/shifts/open', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();

    const vault = (state.cashVaults || []).find((v) => v.id === String(body.vaultId || ''));
    if (!vault) {
      res.status(400).json({ error: 'Vui lòng chọn két tiền mặt chi nhánh để mở ca.' });
      return;
    }
    const existingOpen = (state.cashShifts || []).find(
      (s) => s.vaultId === vault.id && s.status === 'open'
    );
    if (existingOpen) {
      res.status(400).json({
        error: `${vault.name} đang có ca ${existingOpen.code} mở. Vui lòng chốt ca hiện tại trước khi mở ca mới.`,
      });
      return;
    }

    const openingFloatVnd = Math.round(
      clampNum(body.openingFloatVnd ?? vault.currentBalanceVnd, 0)
    );
    const cashierName = clampStr(body.cashierName, 100) || session.payload.fullName || 'Thu ngân';
    const shiftCode = `CA-${vault.code.replace('KET-', '')}-${String((state.cashShifts || []).length + 1).padStart(2, '0')}`;

    const shift: ErpCashShift = {
      id: uid('shift'),
      code: shiftCode,
      vaultId: vault.id,
      vaultName: vault.name,
      cashierName,
      openedAt: new Date().toISOString(),
      status: 'open',
      openingFloatVnd,
      cashSalesInVnd: 0,
      arCollectedVnd: 0,
      cashOutExpenseVnd: 0,
      remittedInShiftVnd: 0,
      expectedCashVnd: openingFloatVnd,
      note: clampStr(body.note, 200) || `Mở ca thu ngân tại ${vault.name}`,
    };

    vault.currentBalanceVnd = openingFloatVnd;
    vault.updatedAt = new Date().toISOString();

    state.cashShifts = [shift, ...(state.cashShifts || [])].slice(0, 300);
    appendCashActivity(
      state,
      shift.code,
      cashierName,
      `Mở ca thu ngân ${shift.code} tại ${vault.name} với tiền gối đầu ${openingFloatVnd.toLocaleString('vi-VN')} đ.`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, shift, state });
  });

  app.post('/api/erp/cash/shifts/:id/close', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const shift = (state.cashShifts || []).find((s) => s.id === req.params.id);
    if (!shift) {
      res.status(404).json({ error: 'Không tìm thấy ca thu ngân.' });
      return;
    }
    if (shift.status === 'closed') {
      res.status(400).json({ error: 'Ca thu ngân này đã được chốt trước đó.' });
      return;
    }

    const vault = (state.cashVaults || []).find((v) => v.id === shift.vaultId);
    const rawDenoms = Array.isArray(req.body?.denominations) ? req.body.denominations : [];
    const allowedDenoms = [500_000, 200_000, 100_000, 50_000, 20_000, 10_000, 5_000, 2_000, 1_000];
    const denominations: ErpCashDenominationLine[] = rawDenoms
      .map((d: Record<string, unknown>) => ({
        denomination: allowedDenoms.includes(Number(d.denomination)) ? Number(d.denomination) : 0,
        qty: Math.round(clampNum(d.qty, 0, 50_000)),
      }))
      .filter((d: ErpCashDenominationLine) => d.denomination > 0 && d.qty > 0);

    const countedFromDenoms = denominations.reduce((s, d) => s + d.denomination * d.qty, 0);
    const countedCashVnd =
      denominations.length > 0
        ? countedFromDenoms
        : Math.round(clampNum(req.body?.countedCashVnd ?? shift.expectedCashVnd, 0));

    const expectedCashVnd = vault ? vault.currentBalanceVnd : shift.expectedCashVnd;
    const varianceVnd = countedCashVnd - expectedCashVnd;
    const actor = session.payload.fullName || shift.cashierName;

    shift.expectedCashVnd = expectedCashVnd;
    shift.countedCashVnd = countedCashVnd;
    shift.varianceVnd = varianceVnd;
    shift.denominations = denominations;
    shift.status = 'closed';
    shift.closedAt = new Date().toISOString();
    if (req.body?.note) {
      shift.note = clampStr(req.body.note, 220);
    }

    // If variance != 0, adjust vault balance to actual physical cash & auto-post GL (1381/3381)
    if (varianceVnd !== 0 && vault) {
      const absVar = Math.abs(varianceVnd);
      const jeCode = `BT-KK-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      shift.varianceJournalCode = jeCode;
      const isShortage = varianceVnd < 0;

      const je: ErpJournalEntry = {
        id: uid('je'),
        code: jeCode,
        date: todayStr(),
        reference: shift.code,
        source: 'manual',
        description: isShortage
          ? `Kiểm kê chốt ca ${shift.code} thiếu quỹ tại ${vault.name} (${absVar.toLocaleString('vi-VN')} đ)`
          : `Kiểm kê chốt ca ${shift.code} thừa quỹ tại ${vault.name} (${absVar.toLocaleString('vi-VN')} đ)`,
        lines: isShortage
          ? [
              { accountCode: '1381', accountName: 'Tài sản thiếu chờ xử lý', debitVnd: absVar, creditVnd: 0 },
              { accountCode: '111', accountName: 'Tiền mặt tại quỹ', debitVnd: 0, creditVnd: absVar },
            ]
          : [
              { accountCode: '111', accountName: 'Tiền mặt tại quỹ', debitVnd: absVar, creditVnd: 0 },
              { accountCode: '3381', accountName: 'Tài sản thừa chờ giải quyết', debitVnd: 0, creditVnd: absVar },
            ],
        totalVnd: absVar,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      };
      state.journalEntries = [je, ...state.journalEntries].slice(0, 500);

      vault.currentBalanceVnd = countedCashVnd;
      vault.updatedAt = new Date().toISOString();
      const txCode = `KK-${new Date().getFullYear()}-${String((state.cashTransactions || []).length + 1).padStart(4, '0')}`;
      state.cashTransactions = [
        {
          id: uid('ctx'),
          code: txCode,
          date: todayStr(),
          vaultId: vault.id,
          vaultName: vault.name,
          direction: isShortage ? ('out' as const) : ('in' as const),
          category: 'variance_adj' as const,
          amountVnd: absVar,
          balanceAfterVnd: countedCashVnd,
          counterpartyName: 'Biên bản Kiểm kê Chốt ca',
          linkedDocCode: shift.code,
          journalCode: jeCode,
          shiftId: shift.id,
          paymentMethod: 'cash' as const,
          description: isShortage
            ? `Điều chỉnh thiếu két chốt ca ${shift.code} (-${absVar.toLocaleString('vi-VN')} đ)`
            : `Điều chỉnh thừa két chốt ca ${shift.code} (+${absVar.toLocaleString('vi-VN')} đ)`,
          actorName: actor,
          createdAt: new Date().toISOString(),
        },
        ...(state.cashTransactions || []),
      ].slice(0, 600);
    }

    appendCashActivity(
      state,
      shift.code,
      actor,
      `Chốt ca ${shift.code} tại ${shift.vaultName}: Thực đếm ${countedCashVnd.toLocaleString('vi-VN')} đ (Chênh lệch: ${varianceVnd >= 0 ? '+' : ''}${varianceVnd.toLocaleString('vi-VN')} đ).`
    );
    saveFullState(state);
    res.json({ ok: true, shift, state });
  });

  // =========================================================================
  // 4. STORE CASH REMITTANCE TO HQ SAFE / BANK (Nộp tiền Cửa hàng -> Tổng Cty)
  // =========================================================================
  app.post('/api/erp/cash/remittances', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();

    const vaults = state.cashVaults || [];
    const fromVault = vaults.find((v) => v.id === String(body.fromVaultId || ''));
    const toVault = vaults.find((v) => v.id === String(body.toVaultId || ''));
    if (!fromVault || !toVault) {
      res.status(400).json({ error: 'Vui lòng chọn Két cửa hàng nộp tiền và Quỹ/Ngân hàng nhận.' });
      return;
    }
    if (fromVault.id === toVault.id) {
      res.status(400).json({ error: 'Quỹ nguồn và Quỹ đích phải khác nhau.' });
      return;
    }

    const amountVnd = Math.round(clampNum(body.amountVnd, 0));
    if (amountVnd <= 0) {
      res.status(400).json({ error: 'Số tiền nộp phải lớn hơn 0.' });
      return;
    }
    if (fromVault.currentBalanceVnd < amountVnd) {
      res.status(400).json({
        error: `Két ${fromVault.name} chỉ còn ${fromVault.currentBalanceVnd.toLocaleString('vi-VN')} đ, không đủ để nộp ${amountVnd.toLocaleString('vi-VN')} đ.`,
      });
      return;
    }

    const actor = session.payload.fullName || fromVault.custodianName;
    const channel: ErpStoreRemittance['channel'] =
      body.channel === 'bank_deposit_cdm' || toVault.branchType === 'bank_account'
        ? 'bank_deposit_cdm'
        : 'hq_handover';
    const remCode = `NT-${new Date().getFullYear()}-${String((state.storeRemittances || []).length + 1).padStart(3, '0')}`;

    const remittance: ErpStoreRemittance = {
      id: uid('rem'),
      code: remCode,
      date: todayStr(),
      fromVaultId: fromVault.id,
      fromVaultName: fromVault.name,
      toVaultId: toVault.id,
      toVaultName: toVault.name,
      channel,
      bankRefCode: clampStr(body.bankRefCode, 60) || undefined,
      amountVnd,
      submittedBy: actor,
      submittedAt: new Date().toISOString(),
      status: 'pending_confirm',
      note: clampStr(body.note, 220) || `Nộp doanh thu từ ${fromVault.name} về ${toVault.name}`,
    };

    // Deduct immediately from source store drawer (money is now Cash-in-Transit pending HQ confirm)
    recordCashMovementFromExternal(state, {
      preferredVaultId: fromVault.id,
      paymentMethod: fromVault.accountCode === '112' ? 'bank' : 'cash',
      direction: 'out',
      category: 'remittance_out',
      amountVnd,
      counterpartyName: toVault.name,
      linkedDocCode: remCode,
      description: `Xuất két nộp tiền về ${toVault.name} (${remCode}) — Chờ Tổng công ty xác nhận`,
      actorName: actor,
    });

    state.storeRemittances = [remittance, ...(state.storeRemittances || [])].slice(0, 300);
    appendCashActivity(
      state,
      remCode,
      actor,
      `${fromVault.name} lập phiếu nộp tiền ${amountVnd.toLocaleString('vi-VN')} đ về ${toVault.name} (Chờ Thủ quỹ xác nhận).`
    );

    saveFullState(state);
    res.status(201).json({ ok: true, remittance, state });
  });

  app.post('/api/erp/cash/remittances/:id/confirm', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const rem = (state.storeRemittances || []).find((r) => r.id === req.params.id);
    if (!rem) {
      res.status(404).json({ error: 'Không tìm thấy phiếu nộp tiền.' });
      return;
    }
    if (rem.status !== 'pending_confirm') {
      res.status(400).json({ error: 'Phiếu nộp tiền này đã được xử lý trước đó.' });
      return;
    }

    const toVault = (state.cashVaults || []).find((v) => v.id === rem.toVaultId);
    if (!toVault) {
      res.status(400).json({ error: 'Không tìm thấy quỹ đích nhận tiền.' });
      return;
    }

    const actor = session.payload.fullName || 'Thủ quỹ Tổng công ty';
    const jeCode = `BT-NT-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    const isBankDeposit = toVault.accountCode === '112' || rem.channel === 'bank_deposit_cdm';

    const je: ErpJournalEntry = {
      id: uid('je'),
      code: jeCode,
      date: todayStr(),
      reference: rem.code,
      source: 'manual',
      description: isBankDeposit
        ? `Xác nhận nộp tiền mặt cửa hàng vào Ngân hàng (${rem.fromVaultName} → ${rem.toVaultName})`
        : `Xác nhận thủ quỹ nhận tiền mặt nộp về từ ${rem.fromVaultName} (${rem.code})`,
      lines: isBankDeposit
        ? [
            { accountCode: '112', accountName: 'Tiền gửi ngân hàng', debitVnd: rem.amountVnd, creditVnd: 0 },
            { accountCode: '111', accountName: 'Tiền mặt tại quỹ chi nhánh', debitVnd: 0, creditVnd: rem.amountVnd },
          ]
        : [
            { accountCode: '111', accountName: 'Tiền mặt tại Két Tổng (1111)', debitVnd: rem.amountVnd, creditVnd: 0 },
            { accountCode: '113', accountName: 'Tiền đang chuyển nội bộ chi nhánh', debitVnd: 0, creditVnd: rem.amountVnd },
          ],
      totalVnd: rem.amountVnd,
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };
    state.journalEntries = [je, ...state.journalEntries].slice(0, 500);

    recordCashMovementFromExternal(state, {
      preferredVaultId: toVault.id,
      paymentMethod: toVault.accountCode === '112' ? 'bank' : 'cash',
      direction: 'in',
      category: 'remittance_in',
      amountVnd: rem.amountVnd,
      counterpartyName: rem.fromVaultName,
      linkedDocCode: rem.code,
      journalCode: jeCode,
      description: `Xác nhận nhận tiền nộp ${rem.code} từ ${rem.fromVaultName}`,
      actorName: actor,
    });

    rem.status = 'confirmed';
    rem.confirmedBy = actor;
    rem.confirmedAt = new Date().toISOString();
    rem.journalCode = jeCode;

    appendCashActivity(
      state,
      rem.code,
      actor,
      `Thủ quỹ xác nhận đã nhận đủ ${rem.amountVnd.toLocaleString('vi-VN')} đ từ ${rem.fromVaultName} vào ${toVault.name} (${jeCode}).`
    );

    saveFullState(state);
    res.json({ ok: true, remittance: rem, state });
  });

  app.post('/api/erp/cash/remittances/:id/reject', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const rem = (state.storeRemittances || []).find((r) => r.id === req.params.id);
    if (!rem) {
      res.status(404).json({ error: 'Không tìm thấy phiếu nộp tiền.' });
      return;
    }
    if (rem.status !== 'pending_confirm') {
      res.status(400).json({ error: 'Phiếu nộp tiền này đã được xử lý trước đó.' });
      return;
    }

    const actor = session.payload.fullName || 'Thủ quỹ Tổng công ty';
    const reason = clampStr(req.body?.reason, 200) || 'Số tiền thực nhận không khớp, hoàn lại két cửa hàng kiểm đếm lại';

    // Refund money back to source store drawer
    recordCashMovementFromExternal(state, {
      preferredVaultId: rem.fromVaultId,
      paymentMethod: 'cash',
      direction: 'in',
      category: 'shift_float',
      amountVnd: rem.amountVnd,
      counterpartyName: rem.toVaultName,
      linkedDocCode: rem.code,
      description: `Hoàn trả phiếu nộp tiền bị từ chối ${rem.code}: ${reason}`,
      actorName: actor,
    });

    rem.status = 'rejected';
    rem.confirmedBy = actor;
    rem.confirmedAt = new Date().toISOString();
    rem.rejectReason = reason;

    appendCashActivity(
      state,
      rem.code,
      actor,
      `Từ chối phiếu nộp tiền ${rem.code} (${rem.amountVnd.toLocaleString('vi-VN')} đ) và hoàn lại số dư về ${rem.fromVaultName}.`
    );

    saveFullState(state);
    res.json({ ok: true, remittance: rem, state });
  });
}
