export interface ShortLinkRecord {
  id: number;
  slug: string;
  target_url: string;
  title: string;
  clicks: number;
  created_at: string;
}

export interface ESignProposalItem {
  sku: string;
  name: string;
  unit: string;
  qty: number;
  unitPriceVnd: number;
  lineTotalVnd: number;
}

export interface ESignProposalRecord {
  id: number;
  code: string;
  title: string;
  client_company: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  client_tax_id: string;
  valid_until: string;
  items: ESignProposalItem[];
  subtotal_vnd: number;
  discount_vnd: number;
  total_vnd: number;
  notes: string;
  status: 'pending' | 'signed';
  signer_name: string;
  signer_title: string;
  signature_data_url: string;
  signed_at: string;
  created_at: string;
}

export interface NpsSurveyRecord {
  id: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
  score: number;
  tags: string[];
  comment: string;
  created_at: string;
}

export interface SupplierRecord {
  id: number;
  code: string;
  name: string;
  contact_name: string;
  phone: string;
  email: string;
  region: string;
  category: string;
  payment_terms: string;
  rating: number;
  notes: string;
}

export interface PurchaseOrderLine {
  productId: number | null;
  sku: string;
  name: string;
  qty: number;
  unitCostVnd: number;
  lineTotalVnd?: number;
}

export interface PurchaseOrderRecord {
  id: number;
  po_number: string;
  supplier_id: number | null;
  supplier_name: string;
  expected_date: string;
  notes: string;
  items: PurchaseOrderLine[];
  total_vnd: number;
  status: 'ordered' | 'received';
  received_at: string;
  created_at: string;
}

const KEYS = {
  links: 'roar_short_links_v1',
  proposals: 'roar_esign_proposals_v1',
  nps: 'roar_nps_surveys_v1',
  suppliers: 'roar_suppliers_v1',
  pos: 'roar_purchase_orders_v1',
};

export function isSafeStaticRedirectUrl(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function jsonRes(data: any, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function readLs<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLs<T>(key: string, val: T) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore
  }
}

const DEFAULT_LINKS: ShortLinkRecord[] = [
  { id: 1, slug: 'shop', target_url: '/shop', title: 'Cửa hàng ROAR Coffee', clicks: 128, created_at: '2026-03-01' },
  { id: 2, slug: 'qua-dn', target_url: '/partners', title: 'Quà Tặng Doanh Nghiệp ROAR', clicks: 84, created_at: '2026-03-04' },
  { id: 3, slug: 'bao-gia', target_url: '/bao-gia-dien-tu', title: 'Tạo Báo Giá Ký Điện Tử', clicks: 49, created_at: '2026-03-06' },
];

const DEFAULT_SUPPLIERS: SupplierRecord[] = [
  { id: 1, code: 'SUP-CD-01', name: 'HTX Nông Trại Cầu Đất Highlands', contact_name: 'Nguyễn Văn Bình', phone: '0918 223 410', email: 'caudat@farm.vn', region: 'Đà Lạt, Lâm Đồng', category: 'green_bean', payment_terms: 'Net 15', rating: 5, notes: 'Arabica Typica & Bourbon chế biến ướt, độ cao 1.550m' },
  { id: 2, code: 'SUP-DL-02', name: 'Nông Hộ Fine Robusta Cư M’gar', contact_name: 'Y Blư Êban', phone: '0905 712 889', email: 'cumgar@farm.vn', region: 'Đắk Lắk', category: 'green_bean', payment_terms: 'Net 15', rating: 5, notes: 'Robusta Honey & Natural chín cây >95%' },
  { id: 3, code: 'SUP-PK-03', name: 'Xưởng Bao Bì Van 1 Chiều Sài Gòn Pack', contact_name: 'Trần Thu Hà', phone: '0909 331 992', email: 'sales@sgpack.vn', region: 'TP. Hồ Chí Minh', category: 'packaging', payment_terms: 'Net 30', rating: 5, notes: 'Túi Zipper đáy đứng, hộp cứng ép kim logo ROAR' },
];

const DEFAULT_NPS: NpsSurveyRecord[] = [
  { id: 1, order_number: 'ROAR-260301-101', customer_name: 'Nguyễn Minh Tuấn', customer_email: 'tuan@gmail.com', score: 10, tags: ['Hạt mới rang rất thơm', 'Giao hàng nhanh'], comment: 'Mở túi Cầu Đất ra thơm ngất ngây, pha Espresso crema dày và ngọt hậu.', created_at: '2026-03-05' },
  { id: 2, order_number: 'ROAR-260302-118', customer_name: 'Trần Ngọc Lan', customer_email: 'lan@company.vn', score: 9, tags: ['Đóng gói sang trọng', 'Tư vấn tận tâm'], comment: 'Đặt 20 hộp quà doanh nghiệp in logo ROAR đối tác khen nức nở.', created_at: '2026-03-07' },
];

export function tryHandleStaticEnterpriseApi(params: {
  pathname: string;
  method: string;
  body: any;
  isAdmin: boolean;
  userEmail?: string;
  userFullName?: string;
  onReceiveStock?: (items: PurchaseOrderLine[]) => void;
}): Response | null {
  const { pathname, method, body, onReceiveStock } = params;

  // Short Links
  if (pathname === '/api/short-links') {
    const links = readLs<ShortLinkRecord[]>(KEYS.links, DEFAULT_LINKS);
    if (method === 'GET') return jsonRes({ links });
    if (method === 'POST') {
      const targetUrl = String(body?.targetUrl || '').trim();
      if (!isSafeStaticRedirectUrl(targetUrl)) return jsonRes({ error: 'URL đích không hợp lệ.' }, 400);
      const slug =
        String(body?.slug || '')
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '')
          .slice(0, 48) || `r${Math.random().toString(36).slice(2, 7)}`;
      if (links.some((l) => l.slug === slug)) return jsonRes({ error: `Đuôi link "${slug}" đã tồn tại.` }, 409);
      const link: ShortLinkRecord = {
        id: Date.now(),
        slug,
        target_url: targetUrl,
        title: String(body?.title || '').trim(),
        clicks: 0,
        created_at: new Date().toISOString().slice(0, 10),
      };
      writeLs(KEYS.links, [link, ...links]);
      return jsonRes({ link }, 201);
    }
  }
  const resolveMatch = pathname.match(/^\/api\/short-links\/resolve\/([^/]+)$/);
  if (resolveMatch && method === 'GET') {
    const slug = decodeURIComponent(resolveMatch[1]).toLowerCase();
    const links = readLs<ShortLinkRecord[]>(KEYS.links, DEFAULT_LINKS);
    const found = links.find((l) => l.slug === slug);
    if (!found) return jsonRes({ error: 'Not found' }, 404);
    const updated = { ...found, clicks: (found.clicks || 0) + 1 };
    writeLs(KEYS.links, links.map((l) => (l.id === found.id ? updated : l)));
    return jsonRes({ link: updated });
  }
  const delLinkMatch = pathname.match(/^\/api\/short-links\/(\d+)$/);
  if (delLinkMatch && method === 'DELETE') {
    const id = Number(delLinkMatch[1]);
    const links = readLs<ShortLinkRecord[]>(KEYS.links, DEFAULT_LINKS);
    writeLs(KEYS.links, links.filter((l) => l.id !== id));
    return jsonRes({ ok: true });
  }

  // Proposals
  if (pathname === '/api/proposals') {
    const proposals = readLs<ESignProposalRecord[]>(KEYS.proposals, []);
    if (method === 'GET') return jsonRes({ proposals });
    if (method === 'POST') {
      const items: ESignProposalItem[] = (Array.isArray(body?.items) ? body.items : []).map((it: any) => {
        const qty = Math.max(1, Number(it.qty) || 1);
        const unitPriceVnd = Math.max(0, Number(it.unitPriceVnd) || 0);
        return { sku: String(it.sku || ''), name: String(it.name || ''), unit: String(it.unit || 'Gói'), qty, unitPriceVnd, lineTotalVnd: qty * unitPriceVnd };
      });
      const subtotal = items.reduce((s, it) => s + it.lineTotalVnd, 0);
      const discount = Math.max(0, Math.min(subtotal, Number(body?.discountVnd) || 0));
      const created: ESignProposalRecord = {
        id: Date.now(),
        code: `ROAR-QT-${String(Math.floor(10000 + Math.random() * 89999))}`,
        title: String(body?.title || 'Báo Giá ROAR Coffee'),
        client_company: String(body?.clientCompany || ''),
        client_name: String(body?.clientName || ''),
        client_email: String(body?.clientEmail || ''),
        client_phone: String(body?.clientPhone || ''),
        client_tax_id: String(body?.clientTaxId || ''),
        valid_until: String(body?.validUntil || ''),
        items,
        subtotal_vnd: subtotal,
        discount_vnd: discount,
        total_vnd: subtotal - discount,
        notes: String(body?.notes || ''),
        status: 'pending',
        signer_name: '',
        signer_title: '',
        signature_data_url: '',
        signed_at: '',
        created_at: new Date().toISOString().slice(0, 10),
      };
      writeLs(KEYS.proposals, [created, ...proposals]);
      return jsonRes({ proposal: created }, 201);
    }
  }
  const propSignMatch = pathname.match(/^\/api\/proposals\/([^/]+)\/sign$/);
  if (propSignMatch && method === 'POST') {
    const code = decodeURIComponent(propSignMatch[1]);
    const proposals = readLs<ESignProposalRecord[]>(KEYS.proposals, []);
    let updated: ESignProposalRecord | null = null;
    const next = proposals.map((p) => {
      if (p.code !== code) return p;
      updated = {
        ...p,
        status: 'signed',
        signer_name: String(body?.signerName || ''),
        signer_title: String(body?.signerTitle || ''),
        client_tax_id: String(body?.clientTaxId || p.client_tax_id),
        signature_data_url: String(body?.signatureDataUrl || ''),
        signed_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      };
      return updated;
    });
    if (!updated) return jsonRes({ error: 'Not found' }, 404);
    writeLs(KEYS.proposals, next);
    return jsonRes({ proposal: updated });
  }
  const propGetMatch = pathname.match(/^\/api\/proposals\/([^/]+)$/);
  if (propGetMatch && method === 'GET') {
    const code = decodeURIComponent(propGetMatch[1]);
    const proposals = readLs<ESignProposalRecord[]>(KEYS.proposals, []);
    const found = proposals.find((p) => p.code === code);
    if (!found) return jsonRes({ error: 'Không tìm thấy báo giá.' }, 404);
    return jsonRes({ proposal: found });
  }

  // NPS
  if (pathname === '/api/nps' && method === 'POST') {
    const surveys = readLs<NpsSurveyRecord[]>(KEYS.nps, DEFAULT_NPS);
    const created: NpsSurveyRecord = {
      id: Date.now(),
      order_number: String(body?.orderNumber || ''),
      customer_name: String(body?.customerName || 'Khách hàng ROAR'),
      customer_email: String(body?.customerEmail || ''),
      score: Math.min(10, Math.max(0, Math.round(Number(body?.score) || 10))),
      tags: Array.isArray(body?.tags) ? body.tags.map(String) : [],
      comment: String(body?.comment || ''),
      created_at: new Date().toISOString().slice(0, 10),
    };
    writeLs(KEYS.nps, [created, ...surveys]);
    return jsonRes({ survey: created }, 201);
  }
  if (pathname === '/api/admin/nps' && method === 'GET') {
    const surveys = readLs<NpsSurveyRecord[]>(KEYS.nps, DEFAULT_NPS);
    const total = surveys.length;
    const promoters = surveys.filter((s) => s.score >= 9).length;
    const passives = surveys.filter((s) => s.score >= 7 && s.score <= 8).length;
    const detractors = surveys.filter((s) => s.score <= 6).length;
    const npsScore = total > 0 ? Math.round(((promoters - detractors) / total) * 100) : 0;
    const avgScore = total > 0 ? Number((surveys.reduce((a, b) => a + b.score, 0) / total).toFixed(1)) : 0;
    return jsonRes({ summary: { total, promoters, passives, detractors, npsScore, avgScore }, surveys });
  }

  // Suppliers & POs
  if (pathname === '/api/admin/suppliers') {
    const suppliers = readLs<SupplierRecord[]>(KEYS.suppliers, DEFAULT_SUPPLIERS);
    if (method === 'GET') return jsonRes({ suppliers });
    if (method === 'POST') {
      const created: SupplierRecord = {
        id: Date.now(),
        code: String(body?.code || `SUP-${Date.now().toString().slice(-4)}`),
        name: String(body?.name || ''),
        contact_name: String(body?.contactName || ''),
        phone: String(body?.phone || ''),
        email: String(body?.email || ''),
        region: String(body?.region || ''),
        category: String(body?.category || 'green_bean'),
        payment_terms: String(body?.paymentTerms || 'Net 15'),
        rating: Number(body?.rating) || 5,
        notes: String(body?.notes || ''),
      };
      writeLs(KEYS.suppliers, [created, ...suppliers]);
      return jsonRes({ supplier: created }, 201);
    }
  }
  const supDel = pathname.match(/^\/api\/admin\/suppliers\/(\d+)$/);
  if (supDel && method === 'DELETE') {
    const id = Number(supDel[1]);
    writeLs(KEYS.suppliers, readLs<SupplierRecord[]>(KEYS.suppliers, DEFAULT_SUPPLIERS).filter((s) => s.id !== id));
    return jsonRes({ ok: true });
  }

  if (pathname === '/api/admin/purchase-orders') {
    const purchaseOrders = readLs<PurchaseOrderRecord[]>(KEYS.pos, []);
    if (method === 'GET') return jsonRes({ purchaseOrders });
    if (method === 'POST') {
      const items: PurchaseOrderLine[] = Array.isArray(body?.items) ? body.items : [];
      const total_vnd = items.reduce((s, it) => s + Math.max(1, Number(it.qty) || 1) * Math.max(0, Number(it.unitCostVnd) || 0), 0);
      const created: PurchaseOrderRecord = {
        id: Date.now(),
        po_number: `PO-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 8999))}`,
        supplier_id: Number(body?.supplierId) || null,
        supplier_name: String(body?.supplierName || ''),
        expected_date: String(body?.expectedDate || ''),
        notes: String(body?.notes || ''),
        items,
        total_vnd,
        status: 'ordered',
        received_at: '',
        created_at: new Date().toISOString().slice(0, 10),
      };
      writeLs(KEYS.pos, [created, ...purchaseOrders]);
      return jsonRes({ purchaseOrder: created }, 201);
    }
  }
  const poRecv = pathname.match(/^\/api\/admin\/purchase-orders\/(\d+)\/receive$/);
  if (poRecv && method === 'POST') {
    const id = Number(poRecv[1]);
    const pos = readLs<PurchaseOrderRecord[]>(KEYS.pos, []);
    const existing = pos.find((po) => po.id === id);
    if (!existing) return jsonRes({ error: 'Not found' }, 404);
    const updated: PurchaseOrderRecord = {
      ...existing,
      status: 'received',
      received_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
    };
    const next = pos.map((po) => (po.id === id ? updated : po));
    writeLs(KEYS.pos, next);
    if (onReceiveStock) onReceiveStock(updated.items || []);
    return jsonRes({ purchaseOrder: updated });
  }
  const poDel = pathname.match(/^\/api\/admin\/purchase-orders\/(\d+)$/);
  if (poDel && method === 'DELETE') {
    const id = Number(poDel[1]);
    writeLs(KEYS.pos, readLs<PurchaseOrderRecord[]>(KEYS.pos, []).filter((p) => p.id !== id));
    return jsonRes({ ok: true });
  }

  return null;
}
