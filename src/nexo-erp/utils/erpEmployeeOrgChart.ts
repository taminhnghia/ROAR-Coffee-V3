import type { ErpEmployeeProfile } from '../types/erpTypes';
import { COMPANY_DEMO_ACCOUNTS } from '../data/erpCompanyOrgMatrix';

export const ERP_OPEN_EMPLOYEE_PROFILE_EVENT = 'nexo:erp-open-employee-profile';

export interface OpenEmployeeProfileQuery {
  id?: string;
  employeeCode?: string;
  name?: string;
  email?: string;
  username?: string;
  roleId?: string;
  focusOrgChart?: boolean;
}

export function openEmployeeProfileModal(query: OpenEmployeeProfileQuery): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<OpenEmployeeProfileQuery>(ERP_OPEN_EMPLOYEE_PROFILE_EVENT, {
      detail: query,
    })
  );
}

function normalizeVn(raw?: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractParenToken(raw?: string): string {
  const m = String(raw || '').match(/\(([^)]+)\)/);
  return m ? normalizeVn(m[1]) : '';
}

export function getInitials(fullName?: string): string {
  const parts = String(fullName || 'NV')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'NV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Merges real HR employeeProfiles in state with synthesized baseline profiles from
 * COMPANY_DEMO_ACCOUNTS (46 FMCG positions) so clicking ANY employee or position
 * always opens their full 360° dossier and complete multi-tier reporting tree,
 * even immediately after a zero-state reset.
 */
export function buildEffectiveEmployeeProfiles(
  stateProfiles: ErpEmployeeProfile[] | undefined
): ErpEmployeeProfile[] {
  const real = Array.isArray(stateProfiles) ? stateProfiles : [];
  const merged: ErpEmployeeProfile[] = [...real];
  const seenCodes = new Set(real.map((p) => p.employeeCode.toLowerCase()));
  const seenRoles = new Set(real.map((p) => (p.rbacRoleId || '').toLowerCase()).filter(Boolean));
  const seenEmails = new Set(real.map((p) => p.workEmail.toLowerCase()));
  const now = new Date().toISOString();

  for (const acc of COMPANY_DEMO_ACCOUNTS) {
    if (
      seenCodes.has(acc.employeeCode.toLowerCase()) ||
      seenRoles.has(acc.roleId.toLowerCase()) ||
      seenEmails.has(acc.email.toLowerCase())
    ) {
      continue;
    }
    merged.push({
      id: `org_${acc.roleId}`,
      employeeCode: acc.employeeCode,
      rbacRoleId: acc.roleId,
      linkedUsername: acc.username,
      fullName: acc.fullName,
      workEmail: acc.email,
      workPhone: acc.phone,
      departmentId: acc.departmentId,
      departmentName: acc.departmentName,
      jobTitle: acc.titleVi,
      managerName: acc.reportsTo,
      workLocation: acc.allowedBranchScope === 'ALL' ? 'Trụ sở chính · Toàn quốc' : acc.allowedBranchScope,
      contractType: 'indefinite',
      hireDate: '2025-01-01',
      employmentStatus: 'active',
      gender: 'other',
      dateOfBirth: '',
      nationality: 'Việt Nam',
      nationalId: '',
      nationalIdIssueDate: '',
      nationalIdIssuePlace: '',
      personalTaxCode: '',
      socialInsuranceNo: '',
      healthInsuranceNo: '',
      maritalStatus: 'single',
      dependentsCount: 0,
      hometown: '',
      permanentAddress: '',
      currentAddress: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      emergencyContactRelation: '',
      educationLevel: 'bachelor',
      major: acc.departmentName,
      university: '',
      graduationYear: '',
      certifications: [],
      driverLicenseClass: acc.roleId === 'delivery_driver' ? 'C' : 'none',
      bankName: '',
      bankAccountNo: '',
      bankAccountHolder: acc.fullName,
      bankBranch: '',
      baseSalaryVnd: 0,
      positionAllowanceVnd: 0,
      mealAllowanceVnd: 0,
      transportPhoneAllowanceVnd: 0,
      insuranceSalaryVnd: 0,
      annualLeaveDays: 12,
      benefits: [],
      syncSource: 'company_org',
      updatedAt: now,
    });
  }

  return merged;
}

/**
 * Resolves an employee profile by ID, code, username, email, roleId, or full/partial name.
 */
export function resolveEmployeeProfile(
  profiles: ErpEmployeeProfile[],
  query: OpenEmployeeProfileQuery
): ErpEmployeeProfile | null {
  if (!profiles.length) return null;

  if (query.id) {
    const hit = profiles.find((p) => p.id === query.id);
    if (hit) return hit;
  }
  if (query.employeeCode) {
    const code = query.employeeCode.trim().toLowerCase();
    const hit = profiles.find((p) => p.employeeCode.toLowerCase() === code);
    if (hit) return hit;
  }
  if (query.roleId) {
    const hit = profiles.find((p) => p.rbacRoleId === query.roleId);
    if (hit) return hit;
  }
  if (query.username) {
    const u = query.username.trim().toLowerCase();
    const hit = profiles.find((p) => (p.linkedUsername || '').toLowerCase() === u);
    if (hit) return hit;
  }
  if (query.email) {
    const em = query.email.trim().toLowerCase();
    const hit = profiles.find((p) => p.workEmail.toLowerCase() === em);
    if (hit) return hit;
  }
  if (query.name) {
    const rawName = query.name.trim();
    const qNorm = normalizeVn(rawName);
    const qBeforeParen = normalizeVn(rawName.split('(')[0]);
    const qParen = extractParenToken(rawName);

    const exactName = profiles.find(
      (p) =>
        normalizeVn(p.fullName) === qNorm ||
        (qBeforeParen && normalizeVn(p.fullName) === qBeforeParen)
    );
    if (exactName) return exactName;

    const exactTitle = profiles.find((p) => normalizeVn(p.jobTitle) === qNorm);
    if (exactTitle) return exactTitle;

    if (qParen && qParen.length >= 2) {
      const parenHit = profiles.find((p) => {
        const pParen = extractParenToken(p.jobTitle);
        return pParen === qParen || normalizeVn(p.rbacRoleId || '') === qParen;
      });
      if (parenHit) return parenHit;
    }

    const partialHit = profiles.find((p) => {
      const pName = normalizeVn(p.fullName);
      const pTitle = normalizeVn(p.jobTitle);
      return (
        (qBeforeParen.length >= 3 && (pName.includes(qBeforeParen) || qBeforeParen.includes(pName))) ||
        (qNorm.length >= 4 && (pTitle.includes(qNorm) || qNorm.includes(pTitle)))
      );
    });
    if (partialHit) return partialHit;
  }

  return null;
}

export function resolveEmployeeManager(
  profiles: ErpEmployeeProfile[],
  employee: ErpEmployeeProfile
): ErpEmployeeProfile | null {
  const rawMgr = (employee.managerName || '').trim();
  if (!rawMgr) return null;

  const normMgr = normalizeVn(rawMgr);
  if (normMgr.includes('co dong') || normMgr === 'dai hoi dong co dong') {
    return null;
  }

  return resolveEmployeeProfile(
    profiles.filter((p) => p.id !== employee.id),
    { name: rawMgr }
  );
}

export interface EmployeeOrgTreeNode {
  employee: ErpEmployeeProfile;
  children: EmployeeOrgTreeNode[];
  totalSubordinates: number;
}

export interface IndirectTierGroup {
  tier: number;
  label: string;
  items: Array<{
    employee: ErpEmployeeProfile;
    directManagerName: string;
    directManagerId?: string;
  }>;
}

export interface SubordinatePositionGroup {
  jobTitle: string;
  departmentName: string;
  count: number;
  directCount: number;
  indirectCount: number;
  employees: Array<{
    employee: ErpEmployeeProfile;
    tier: number;
  }>;
}

export interface EmployeeOrgRelations {
  ancestors: ErpEmployeeProfile[];
  directManager: ErpEmployeeProfile | null;
  peers: ErpEmployeeProfile[];
  directReports: Array<{
    employee: ErpEmployeeProfile;
    totalSubordinates: number;
    directChildren: ErpEmployeeProfile[];
  }>;
  indirectReportsByTier: IndirectTierGroup[];
  allSubordinates: ErpEmployeeProfile[];
  subordinatesByPosition: SubordinatePositionGroup[];
  totalSubordinates: number;
}

export function buildOrgAdjacency(profiles: ErpEmployeeProfile[]): {
  managerByEmpId: Map<string, ErpEmployeeProfile | null>;
  childrenByEmpId: Map<string, ErpEmployeeProfile[]>;
  subCountByEmpId: Map<string, number>;
  roots: ErpEmployeeProfile[];
} {
  const managerByEmpId = new Map<string, ErpEmployeeProfile | null>();
  const childrenByEmpId = new Map<string, ErpEmployeeProfile[]>();

  for (const p of profiles) {
    childrenByEmpId.set(p.id, []);
  }

  for (const p of profiles) {
    const mgr = resolveEmployeeManager(profiles, p);
    managerByEmpId.set(p.id, mgr);
  }

  for (const p of profiles) {
    const mgr = managerByEmpId.get(p.id);
    if (!mgr) continue;
    let cursor: ErpEmployeeProfile | null = mgr;
    let isCycle = false;
    const seen = new Set<string>([p.id]);
    while (cursor) {
      if (seen.has(cursor.id)) {
        isCycle = true;
        break;
      }
      seen.add(cursor.id);
      cursor = managerByEmpId.get(cursor.id) || null;
    }
    if (isCycle) {
      managerByEmpId.set(p.id, null);
    } else {
      const list = childrenByEmpId.get(mgr.id) || [];
      list.push(p);
      childrenByEmpId.set(mgr.id, list);
    }
  }

  const subCountByEmpId = new Map<string, number>();
  const computeCount = (id: string, stack = new Set<string>()): number => {
    if (subCountByEmpId.has(id)) return subCountByEmpId.get(id)!;
    if (stack.has(id)) return 0;
    stack.add(id);
    const kids = childrenByEmpId.get(id) || [];
    let total = kids.length;
    for (const k of kids) {
      total += computeCount(k.id, stack);
    }
    subCountByEmpId.set(id, total);
    return total;
  };

  for (const p of profiles) {
    computeCount(p.id);
  }

  const roots = profiles.filter((p) => !managerByEmpId.get(p.id));
  return { managerByEmpId, childrenByEmpId, subCountByEmpId, roots };
}

export function resolveEmployeeOrgRelations(
  profiles: ErpEmployeeProfile[],
  target: ErpEmployeeProfile
): EmployeeOrgRelations {
  const { managerByEmpId, childrenByEmpId, subCountByEmpId } = buildOrgAdjacency(profiles);

  // Ancestors top-down
  const ancestors: ErpEmployeeProfile[] = [];
  let cursor = managerByEmpId.get(target.id) || null;
  const seenAnc = new Set<string>([target.id]);
  while (cursor && !seenAnc.has(cursor.id)) {
    ancestors.unshift(cursor);
    seenAnc.add(cursor.id);
    cursor = managerByEmpId.get(cursor.id) || null;
  }

  const directManager = ancestors.length > 0 ? ancestors[ancestors.length - 1] : null;
  const peers = directManager
    ? (childrenByEmpId.get(directManager.id) || []).filter((p) => p.id !== target.id)
    : [];

  const directKids = childrenByEmpId.get(target.id) || [];
  const directReports = directKids.map((child) => ({
    employee: child,
    totalSubordinates: subCountByEmpId.get(child.id) || 0,
    directChildren: childrenByEmpId.get(child.id) || [],
  }));

  // BFS across ALL subordinate tiers (Tier 1 = Direct, Tier 2+ = Indirect!)
  const allSubordinates: ErpEmployeeProfile[] = [];
  const tierMap = new Map<
    number,
    Array<{ employee: ErpEmployeeProfile; directManagerName: string; directManagerId?: string }>
  >();
  const posMap = new Map<string, SubordinatePositionGroup>();
  const visited = new Set<string>([target.id]);
  const queue: Array<{ emp: ErpEmployeeProfile; tier: number; mgr: ErpEmployeeProfile }> = [];

  for (const k of directKids) {
    if (!visited.has(k.id)) {
      visited.add(k.id);
      queue.push({ emp: k, tier: 1, mgr: target });
    }
  }

  while (queue.length > 0) {
    const { emp, tier, mgr } = queue.shift()!;
    allSubordinates.push(emp);

    if (tier >= 2) {
      const arr = tierMap.get(tier) || [];
      arr.push({
        employee: emp,
        directManagerName: mgr.fullName,
        directManagerId: mgr.id,
      });
      tierMap.set(tier, arr);
    }

    const posKey = `${emp.jobTitle}__${emp.departmentName}`;
    const existingPos = posMap.get(posKey) || {
      jobTitle: emp.jobTitle,
      departmentName: emp.departmentName,
      count: 0,
      directCount: 0,
      indirectCount: 0,
      employees: [],
    };
    existingPos.count += 1;
    if (tier === 1) existingPos.directCount += 1;
    else existingPos.indirectCount += 1;
    existingPos.employees.push({ employee: emp, tier });
    posMap.set(posKey, existingPos);

    if (tier < 8) {
      const nextKids = childrenByEmpId.get(emp.id) || [];
      for (const nk of nextKids) {
        if (!visited.has(nk.id)) {
          visited.add(nk.id);
          queue.push({ emp: nk, tier: tier + 1, mgr: emp });
        }
      }
    }
  }

  const indirectReportsByTier: IndirectTierGroup[] = Array.from(tierMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([tier, items]) => ({
      tier,
      label: `Cấp dưới Gián tiếp · Tầng ${tier}`,
      items,
    }));

  const subordinatesByPosition = Array.from(posMap.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.jobTitle.localeCompare(b.jobTitle, 'vi');
  });

  return {
    ancestors,
    directManager,
    peers,
    directReports,
    indirectReportsByTier,
    allSubordinates,
    subordinatesByPosition,
    totalSubordinates: allSubordinates.length,
  };
}

export function buildCompanyOrgTree(profiles: ErpEmployeeProfile[]): EmployeeOrgTreeNode[] {
  const { childrenByEmpId, subCountByEmpId, roots } = buildOrgAdjacency(profiles);

  const buildNode = (emp: ErpEmployeeProfile, depth = 0): EmployeeOrgTreeNode => {
    const kids = depth < 8 ? childrenByEmpId.get(emp.id) || [] : [];
    return {
      employee: emp,
      totalSubordinates: subCountByEmpId.get(emp.id) || 0,
      children: kids.map((k) => buildNode(k, depth + 1)),
    };
  };

  return roots.map((r) => buildNode(r, 0));
}
