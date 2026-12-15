import type {
  ErpApprovalRecord,
  ErpCashTransaction,
  ErpDebtEntry,
  ErpJournalEntry,
  ErpManufacturingOrder,
  ErpOrderDeposit,
  ErpRfqRecord,
  ErpSalesOrder,
  ErpStockMove,
  ErpSuiteState,
  ErpWarehouseTransfer,
} from '../../types/erpTypes';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

export interface LinkedOrderGraph {
  salesOrders: ErpSalesOrder[];
  purchaseOrders: ErpRfqRecord[];
  transfers: ErpWarehouseTransfer[];
  stockMoves: ErpStockMove[];
  debts: ErpDebtEntry[];
  journals: ErpJournalEntry[];
  cashTransactions: ErpCashTransaction[];
  deposits: ErpOrderDeposit[];
  approvals: ErpApprovalRecord[];
  manufacturingOrders: ErpManufacturingOrder[];
}

export interface OriginDocumentLink {
  target: ErpDetailTarget;
  code: string;
  label: string;
  pillar: 'sales' | 'purchase' | 'warehouse' | 'accounting' | 'approval' | 'manufacturing';
}

const norm = (v?: string | null) => (v || '').trim().toUpperCase();

function pushUnique<T extends { id: string }>(arr: T[], item: T | undefined) {
  if (!item) return;
  if (!arr.some((x) => x.id === item.id)) arr.push(item);
}

/**
 * Given any document code (SO-..., PO-..., RFQ-..., XK-..., NK-..., AR-..., AP-..., PD-..., MO-...),
 * resolve the corresponding ErpDetailTarget so any downstream document can Link Back in 1 click.
 */
export function resolveTargetByCode(
  state: ErpSuiteState,
  rawCode?: string | null
): OriginDocumentLink | null {
  const code = norm(rawCode);
  if (!code) return null;

  const so = (state.salesOrders || []).find(
    (s) => norm(s.code) === code || code.includes(norm(s.code))
  );
  if (so) {
    return {
      target: { type: 'so', id: so.id },
      code: so.code,
      label: `Đơn Bán ${so.code}`,
      pillar: 'sales',
    };
  }

  const po = (state.rfqs || []).find(
    (r) => norm(r.code) === code || code.includes(norm(r.code))
  );
  if (po) {
    return {
      target: { type: 'rfq', id: po.id },
      code: po.code,
      label: `Đơn Mua ${po.code}`,
      pillar: 'purchase',
    };
  }

  const tr = (state.warehouseTransfers || []).find(
    (t) => norm(t.code) === code || code.includes(norm(t.code))
  );
  if (tr) {
    return {
      target: { type: 'transfer', id: tr.id },
      code: tr.code,
      label: `Phiếu Kho ${tr.code}`,
      pillar: 'warehouse',
    };
  }

  const debt = (state.debtEntries || []).find(
    (d) => norm(d.code) === code || code.includes(norm(d.code))
  );
  if (debt) {
    return {
      target: { type: 'debt', id: debt.id },
      code: debt.code,
      label: `Công nợ ${debt.code}`,
      pillar: 'accounting',
    };
  }

  const apr = (state.approvals || []).find(
    (a) => norm(a.code) === code || code.includes(norm(a.code))
  );
  if (apr) {
    return {
      target: { type: 'approval', id: apr.id },
      code: apr.code,
      label: `Phê duyệt ${apr.code}`,
      pillar: 'approval',
    };
  }

  const mo = (state.manufacturingOrders || []).find(
    (m) => norm(m.code) === code || code.includes(norm(m.code))
  );
  if (mo) {
    return {
      target: { type: 'mo', id: mo.id },
      code: mo.code,
      label: `Lệnh SX ${mo.code}`,
      pillar: 'manufacturing',
    };
  }

  const je = (state.journalEntries || []).find(
    (j) => norm(j.code) === code || code.includes(norm(j.code))
  );
  if (je) {
    return {
      target: { type: 'journal', id: je.id },
      code: je.code,
      label: `Bút toán ${je.code}`,
      pillar: 'accounting',
    };
  }

  const cash = (state.cashTransactions || []).find(
    (c) => norm(c.code) === code || code.includes(norm(c.code))
  );
  if (cash) {
    return {
      target: { type: 'cash', id: cash.id },
      code: cash.code,
      label: `Phiếu quỹ ${cash.code}`,
      pillar: 'accounting',
    };
  }

  return null;
}

/**
 * Resolve all linked vouchers across Purchasing <-> Sales <-> Warehouse <-> Accounting
 * anchored on a Sales Order (SO).
 */
export function resolveSalesOrderGraph(
  state: ErpSuiteState,
  so: ErpSalesOrder
): LinkedOrderGraph {
  const graph: LinkedOrderGraph = {
    salesOrders: [so],
    purchaseOrders: [],
    transfers: [],
    stockMoves: [],
    debts: [],
    journals: [],
    cashTransactions: [],
    deposits: [],
    approvals: [],
    manufacturingOrders: [],
  };

  const soCode = norm(so.code);
  const codeTokens = new Set<string>([soCode]);

  // 1. Linked Warehouse Transfers (including backorders & partial deliveries)
  for (const tr of state.warehouseTransfers || []) {
    if (
      tr.sourceDocId === so.id ||
      norm(tr.sourceDocCode) === soCode ||
      (so.warehouseTransferCode && norm(tr.code) === norm(so.warehouseTransferCode)) ||
      (tr.note && norm(tr.note).includes(soCode))
    ) {
      pushUnique(graph.transfers, tr);
      codeTokens.add(norm(tr.code));
    }
  }

  // 2. Linked Purchase Orders (MTO / Dropship / Replenish PO linked via referenceCode or note)
  for (const po of state.rfqs || []) {
    if (
      norm(po.referenceCode) === soCode ||
      (po.note && norm(po.note).includes(soCode))
    ) {
      pushUnique(graph.purchaseOrders, po);
      codeTokens.add(norm(po.code));
      if (po.warehouseTransferCode) {
        const poTr = (state.warehouseTransfers || []).find(
          (t) => norm(t.code) === norm(po.warehouseTransferCode)
        );
        pushUnique(graph.transfers, poTr);
        if (poTr) codeTokens.add(norm(poTr.code));
      }
      if (po.apCode) codeTokens.add(norm(po.apCode));
      if (po.approvalCode) codeTokens.add(norm(po.approvalCode));
    }
  }

  // 3. Linked AR 131 (and linked PO's AP 331) Debt Entries
  for (const d of state.debtEntries || []) {
    const matchesSo =
      norm(d.sourceDocCode) === soCode ||
      (so.arCode && norm(d.code) === norm(so.arCode));
    const matchesLinkedPo = graph.purchaseOrders.some(
      (po) =>
        norm(d.sourceDocCode) === norm(po.code) ||
        (po.apCode && norm(d.code) === norm(po.apCode))
    );
    if (matchesSo || matchesLinkedPo) {
      pushUnique(graph.debts, d);
      codeTokens.add(norm(d.code));
      for (const p of d.payments || []) {
        if (p.journalCode) codeTokens.add(norm(p.journalCode));
      }
    }
  }

  // 4. Linked Deposits / Prepayments
  for (const dep of state.orderDeposits || []) {
    const matchesSo = dep.docType === 'so' && (dep.docId === so.id || norm(dep.docCode) === soCode);
    const matchesPo = graph.purchaseOrders.some(
      (po) => dep.docType === 'po' && (dep.docId === po.id || norm(dep.docCode) === norm(po.code))
    );
    if (matchesSo || matchesPo) {
      pushUnique(graph.deposits, dep);
      codeTokens.add(norm(dep.code));
      if (dep.journalCode) codeTokens.add(norm(dep.journalCode));
    }
  }

  // 5. Linked Stock Moves (Thẻ kho XNT)
  for (const mv of state.stockMoves || []) {
    const ref = norm(mv.referenceCode);
    const note = norm(mv.note);
    if (
      Array.from(codeTokens).some(
        (tok) => tok && (ref === tok || ref.includes(tok) || note.includes(tok))
      )
    ) {
      pushUnique(graph.stockMoves, mv);
    }
  }

  // 6. Linked Journal Entries (Doanh thu 511, Giá vốn 632, Thu tiền 111/112, Nhập kho PO...)
  const explicitJournalCodes = new Set<string>(
    [
      norm(so.revenueJournalCode),
      norm(so.cogsJournalCode),
      ...graph.transfers.map((t) => norm(t.journalCode)),
      ...graph.purchaseOrders.map((p) => norm(p.journalCode)),
      ...graph.deposits.map((d) => norm(d.journalCode)),
      ...graph.debts.flatMap((d) => (d.payments || []).map((p) => norm(p.journalCode))),
    ].filter(Boolean)
  );

  for (const je of state.journalEntries || []) {
    const jCode = norm(je.code);
    const jRef = norm(je.reference);
    const jDesc = norm(je.description);
    if (
      explicitJournalCodes.has(jCode) ||
      Array.from(codeTokens).some(
        (tok) => tok && (jRef === tok || jRef.includes(tok) || jDesc.includes(tok))
      )
    ) {
      pushUnique(graph.journals, je);
    }
  }

  // 7. Linked Cashbook Transactions (Phiếu Thu / Chi PT/PC)
  for (const tx of state.cashTransactions || []) {
    const txDebt = norm(tx.linkedDebtCode);
    const txDesc = norm(tx.description);
    const txJournal = norm(tx.journalCode);
    if (
      (txDebt && codeTokens.has(txDebt)) ||
      (txJournal && explicitJournalCodes.has(txJournal)) ||
      Array.from(codeTokens).some((tok) => tok && txDesc.includes(tok))
    ) {
      pushUnique(graph.cashTransactions, tx);
    }
  }

  // 8. Linked Approvals
  for (const apr of state.approvals || []) {
    const aCode = norm(apr.code);
    const aTitle = norm(apr.title);
    const aDesc = norm(apr.description);
    if (
      codeTokens.has(aCode) ||
      Array.from(codeTokens).some((tok) => tok && (aTitle.includes(tok) || aDesc.includes(tok)))
    ) {
      pushUnique(graph.approvals, apr);
    }
  }

  return graph;
}

/**
 * Resolve all linked vouchers across Purchasing <-> Sales <-> Warehouse <-> Accounting
 * anchored on a Purchase Order / RFQ (PO).
 */
export function resolvePurchaseOrderGraph(
  state: ErpSuiteState,
  po: ErpRfqRecord
): LinkedOrderGraph {
  const graph: LinkedOrderGraph = {
    salesOrders: [],
    purchaseOrders: [po],
    transfers: [],
    stockMoves: [],
    debts: [],
    journals: [],
    cashTransactions: [],
    deposits: [],
    approvals: [],
    manufacturingOrders: [],
  };

  const poCode = norm(po.code);
  const codeTokens = new Set<string>([poCode]);

  // 1. Linked Sales Orders (if PO references an SO or SO references this PO)
  if (po.referenceCode) {
    const refNorm = norm(po.referenceCode);
    const matchedSo = (state.salesOrders || []).find(
      (s) => norm(s.code) === refNorm || refNorm.includes(norm(s.code))
    );
    if (matchedSo) {
      pushUnique(graph.salesOrders, matchedSo);
      codeTokens.add(norm(matchedSo.code));
      if (matchedSo.warehouseTransferCode) {
        const soTr = (state.warehouseTransfers || []).find(
          (t) => norm(t.code) === norm(matchedSo.warehouseTransferCode)
        );
        pushUnique(graph.transfers, soTr);
        if (soTr) codeTokens.add(norm(soTr.code));
      }
      if (matchedSo.arCode) codeTokens.add(norm(matchedSo.arCode));
    }
  }
  for (const so of state.salesOrders || []) {
    if (so.note && norm(so.note).includes(poCode)) {
      pushUnique(graph.salesOrders, so);
      codeTokens.add(norm(so.code));
    }
  }

  // 2. Linked Warehouse Transfers (Inbound PO Receipts + any linked SO Outbound)
  for (const tr of state.warehouseTransfers || []) {
    if (
      tr.sourceDocId === po.id ||
      norm(tr.sourceDocCode) === poCode ||
      (po.warehouseTransferCode && norm(tr.code) === norm(po.warehouseTransferCode)) ||
      (tr.note && norm(tr.note).includes(poCode))
    ) {
      pushUnique(graph.transfers, tr);
      codeTokens.add(norm(tr.code));
    }
  }

  // 3. Linked AP 331 (and linked SO's AR 131) Debt Entries
  for (const d of state.debtEntries || []) {
    const matchesPo =
      norm(d.sourceDocCode) === poCode ||
      (po.apCode && norm(d.code) === norm(po.apCode));
    const matchesLinkedSo = graph.salesOrders.some(
      (so) =>
        norm(d.sourceDocCode) === norm(so.code) ||
        (so.arCode && norm(d.code) === norm(so.arCode))
    );
    if (matchesPo || matchesLinkedSo) {
      pushUnique(graph.debts, d);
      codeTokens.add(norm(d.code));
      for (const p of d.payments || []) {
        if (p.journalCode) codeTokens.add(norm(p.journalCode));
      }
    }
  }

  // 4. Linked Deposits / Prepayments
  for (const dep of state.orderDeposits || []) {
    const matchesPo = dep.docType === 'po' && (dep.docId === po.id || norm(dep.docCode) === poCode);
    const matchesSo = graph.salesOrders.some(
      (so) => dep.docType === 'so' && (dep.docId === so.id || norm(dep.docCode) === norm(so.code))
    );
    if (matchesPo || matchesSo) {
      pushUnique(graph.deposits, dep);
      codeTokens.add(norm(dep.code));
      if (dep.journalCode) codeTokens.add(norm(dep.journalCode));
    }
  }

  // 5. Linked Approvals
  for (const apr of state.approvals || []) {
    const aCode = norm(apr.code);
    const aTitle = norm(apr.title);
    const aDesc = norm(apr.description);
    if (
      (po.approvalCode && aCode === norm(po.approvalCode)) ||
      aTitle.includes(poCode) ||
      aDesc.includes(poCode)
    ) {
      pushUnique(graph.approvals, apr);
      codeTokens.add(aCode);
    }
  }

  // 6. Linked Stock Moves
  for (const mv of state.stockMoves || []) {
    const ref = norm(mv.referenceCode);
    const note = norm(mv.note);
    if (
      Array.from(codeTokens).some(
        (tok) => tok && (ref === tok || ref.includes(tok) || note.includes(tok))
      )
    ) {
      pushUnique(graph.stockMoves, mv);
    }
  }

  // 7. Linked Journal Entries
  const explicitJournalCodes = new Set<string>(
    [
      norm(po.journalCode),
      ...graph.transfers.map((t) => norm(t.journalCode)),
      ...graph.salesOrders.flatMap((s) => [norm(s.revenueJournalCode), norm(s.cogsJournalCode)]),
      ...graph.deposits.map((d) => norm(d.journalCode)),
      ...graph.approvals.map((a) => norm(a.journalCode)),
      ...graph.debts.flatMap((d) => (d.payments || []).map((p) => norm(p.journalCode))),
    ].filter(Boolean)
  );

  for (const je of state.journalEntries || []) {
    const jCode = norm(je.code);
    const jRef = norm(je.reference);
    const jDesc = norm(je.description);
    if (
      explicitJournalCodes.has(jCode) ||
      Array.from(codeTokens).some(
        (tok) => tok && (jRef === tok || jRef.includes(tok) || jDesc.includes(tok))
      )
    ) {
      pushUnique(graph.journals, je);
    }
  }

  // 8. Linked Cashbook Transactions
  for (const tx of state.cashTransactions || []) {
    const txDebt = norm(tx.linkedDebtCode);
    const txDesc = norm(tx.description);
    const txJournal = norm(tx.journalCode);
    if (
      (txDebt && codeTokens.has(txDebt)) ||
      (txJournal && explicitJournalCodes.has(txJournal)) ||
      Array.from(codeTokens).some((tok) => tok && txDesc.includes(tok))
    ) {
      pushUnique(graph.cashTransactions, tx);
    }
  }

  return graph;
}

/**
 * Resolve all direct Link-Back origin targets for a Journal Entry, Debt Entry, or Cash Transaction.
 */
export function resolveJournalBacklinks(
  state: ErpSuiteState,
  je: ErpJournalEntry
): OriginDocumentLink[] {
  const results: OriginDocumentLink[] = [];
  const addLink = (link: OriginDocumentLink | null) => {
    if (!link) return;
    if (!results.some((r) => r.target.type === link.target.type && r.target.id === link.target.id)) {
      results.push(link);
    }
  };

  // Match by reference & description
  const ref = norm(je.reference);
  const desc = norm(je.description);
  const jeCode = norm(je.code);

  // Direct SO matches
  for (const so of state.salesOrders || []) {
    const sc = norm(so.code);
    if (
      norm(so.revenueJournalCode) === jeCode ||
      norm(so.cogsJournalCode) === jeCode ||
      ref.includes(sc) ||
      desc.includes(sc)
    ) {
      addLink({
        target: { type: 'so', id: so.id },
        code: so.code,
        label: `Đơn Bán ${so.code}`,
        pillar: 'sales',
      });
    }
  }

  // Direct PO matches
  for (const po of state.rfqs || []) {
    const pc = norm(po.code);
    if (norm(po.journalCode) === jeCode || ref.includes(pc) || desc.includes(pc)) {
      addLink({
        target: { type: 'rfq', id: po.id },
        code: po.code,
        label: `Đơn Mua ${po.code}`,
        pillar: 'purchase',
      });
    }
  }

  // Direct Transfer matches
  for (const tr of state.warehouseTransfers || []) {
    const tc = norm(tr.code);
    if (norm(tr.journalCode) === jeCode || ref.includes(tc) || desc.includes(tc)) {
      addLink({
        target: { type: 'transfer', id: tr.id },
        code: tr.code,
        label: `Phiếu Kho ${tr.code}`,
        pillar: 'warehouse',
      });
      if (tr.sourceDocCode) addLink(resolveTargetByCode(state, tr.sourceDocCode));
    }
  }

  // Direct Debt matches
  for (const d of state.debtEntries || []) {
    const dc = norm(d.code);
    const hasPay = (d.payments || []).some((p) => norm(p.journalCode) === jeCode);
    if (hasPay || ref.includes(dc) || desc.includes(dc)) {
      addLink({
        target: { type: 'debt', id: d.id },
        code: d.code,
        label: `Công nợ ${d.code}`,
        pillar: 'accounting',
      });
      if (d.sourceDocCode) addLink(resolveTargetByCode(state, d.sourceDocCode));
    }
  }

  // Direct Cashbook matches
  for (const tx of state.cashTransactions || []) {
    if (norm(tx.journalCode) === jeCode || ref === norm(tx.code)) {
      addLink({
        target: { type: 'cash', id: tx.id },
        code: tx.code,
        label: `Phiếu quỹ ${tx.code}`,
        pillar: 'accounting',
      });
    }
  }

  // Direct Approval / MO matches
  for (const apr of state.approvals || []) {
    const ac = norm(apr.code);
    if (norm(apr.journalCode) === jeCode || ref.includes(ac) || desc.includes(ac)) {
      addLink({
        target: { type: 'approval', id: apr.id },
        code: apr.code,
        label: `Phê duyệt ${apr.code}`,
        pillar: 'approval',
      });
    }
  }
  for (const mo of state.manufacturingOrders || []) {
    const mc = norm(mo.code);
    if (ref.includes(mc) || desc.includes(mc)) {
      addLink({
        target: { type: 'mo', id: mo.id },
        code: mo.code,
        label: `Lệnh SX ${mo.code}`,
        pillar: 'manufacturing',
      });
    }
  }

  // Fallback code lookup from je.reference
  if (results.length === 0 && je.reference) {
    addLink(resolveTargetByCode(state, je.reference));
  }

  return results;
}
