import type express from 'express';
import type { ErpEmployeeProfile, ErpSuiteState } from '../../src/nexo-erp/types/erpTypes.js';
import type { ErpRouterDeps } from './serverErpRoutes.js';
import type { StoredMemberLike } from './serverErpRbacDemoRoutes.js';
import { COMPANY_DEMO_ACCOUNTS } from '../../src/nexo-erp/data/erpCompanyOrgMatrix.js';
import { hydrateSupplyChainState } from './serverErpSupplyChainRoutes.js';
import { hydrateProcSalesProState } from './serverErpProcSalesProRoutes.js';
import { hydrateWmsAcctProState } from './serverErpWmsAcctProRoutes.js';
import { hydrateCatalogPricingState } from './serverErpCatalogPricingRoutes.js';
import { hydrateEnterpriseState } from './serverErpEnterpriseRoutes.js';
import { hydrateDeliveryOpsState } from './serverErpDeliveryOpsRoutes.js';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function clampStr(v: unknown, max = 220): string {
  return String(v ?? '').trim().slice(0, max);
}

function clampNum(v: unknown, min = 0, max = 10_000_000_000): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

const SAMPLE_BANKS = [
  { name: 'Vietcombank (VCB)', branch: 'CN Tân Định — TP.HCM', prefix: '007100' },
  { name: 'Techcombank (TCB)', branch: 'CN Sài Gòn — TP.HCM', prefix: '190368' },
  { name: 'MB Bank', branch: 'CN Sở Giao Dịch 2', prefix: '068011' },
  { name: 'ACB', branch: 'CN Quận 1 — TP.HCM', prefix: '218899' },
  { name: 'BIDV', branch: 'CN Gia Định — TP.HCM', prefix: '310100' },
];

const SAMPLE_HOMETOWNS = [
  'TP. Thủ Đức, TP. Hồ Chí Minh',
  'Quận Hoàn Kiếm, TP. Hà Nội',
  'Quận Hải Châu, TP. Đà Nẵng',
  'TP. Biên Hòa, Tỉnh Đồng Nai',
  'TP. Mỹ Tho, Tỉnh Tiền Giang',
  'TP. Cần Thơ',
  'TP. Nha Trang, Tỉnh Khánh Hòa',
  'TP. Quy Nhơn, Tỉnh Bình Định',
  'TP. Huế, Thừa Thiên Huế',
  'TP. Thủ Dầu Một, Tỉnh Bình Dương',
];

const SAMPLE_UNIVERSITIES: Record<string, { school: string; major: string; level: ErpEmployeeProfile['educationLevel'] }> = {
  bod: { school: 'ĐH Kinh tế TP.HCM (UEH) — MBA', major: 'Quản trị Kinh doanh Điều hành', level: 'master' },
  finance_audit: { school: 'ĐH Kinh tế TP.HCM (UEH)', major: 'Kế toán — Kiểm toán & Tài chính Doanh nghiệp', level: 'bachelor' },
  hr_legal: { school: 'ĐH Luật TP.HCM / ĐH Kinh tế', major: 'Quản trị Nhân lực & Luật Kinh tế', level: 'bachelor' },
  sales: { school: 'ĐH Ngoại Thương (FTU2)', major: 'Kinh doanh Quốc tế & Quản trị Bán hàng', level: 'bachelor' },
  marketing_ecom: { school: 'ĐH Kinh tế Tài chính (UEF) / RMIT', major: 'Marketing & Thương mại Điện tử', level: 'bachelor' },
  supply_wms: { school: 'ĐH Giao thông Vận tải TP.HCM', major: 'Logistics & Quản lý Chuỗi cung ứng', level: 'bachelor' },
  retail_ops: { school: 'CĐ Kinh tế Đối ngoại TP.HCM', major: 'Quản trị Bán lẻ & Chuỗi cửa hàng', level: 'college' },
  it_admin: { school: 'ĐH Bách Khoa TP.HCM (HCMUT)', major: 'Khoa học Máy tính & Hệ thống ERP', level: 'bachelor' },
};

function buildSeedProfileFromCompanyAccount(
  acc: (typeof COMPANY_DEMO_ACCOUNTS)[number],
  idx: number
): ErpEmployeeProfile {
  const now = new Date().toISOString();
  const bank = SAMPLE_BANKS[idx % SAMPLE_BANKS.length];
  const hometown = SAMPLE_HOMETOWNS[idx % SAMPLE_HOMETOWNS.length];
  const edu = SAMPLE_UNIVERSITIES[acc.departmentId] || SAMPLE_UNIVERSITIES.sales;
  const isDriver = acc.roleId.includes('delivery') || acc.roleId.includes('shipper') || acc.roleId.includes('wms');
  const isExec = acc.memberRole === 'manager' || acc.departmentId === 'bod';
  const isMarried = idx % 3 !== 0;
  const birthYear = isExec ? 1982 + (idx % 9) : 1990 + (idx % 10);
  const birthMonth = String((idx % 12) + 1).padStart(2, '0');
  const birthDay = String(((idx * 3) % 26) + 1).padStart(2, '0');
  const hireYear = isExec ? 2021 + (idx % 3) : 2023 + (idx % 3);

  const baseSalaryVnd =
    acc.roleId === 'role_ceo'
      ? 95_000_000
      : acc.departmentId === 'bod'
      ? 68_000_000
      : acc.titleVi.includes('Giám đốc') || acc.titleVi.includes('Kế toán trưởng') || acc.roleId === 'role_rsm'
      ? 42_000_000
      : acc.titleVi.includes('Manager') || acc.titleVi.includes('Trưởng') || acc.roleId === 'role_asm' || acc.roleId === 'role_sales_sup'
      ? 26_000_000
      : 14_500_000 + (idx % 5) * 1_500_000;

  const driverLicenseClass: ErpEmployeeProfile['driverLicenseClass'] = acc.roleId.includes('delivery')
    ? 'C'
    : isExec || acc.roleId === 'role_rsm' || acc.roleId === 'role_asm'
    ? 'B2'
    : 'A1';

  const certs: string[] = [];
  if (acc.departmentId === 'finance_audit') certs.push('Chứng chỉ Kế toán trưởng / Thuế TT200');
  if (acc.departmentId === 'hr_legal') certs.push('Chứng chỉ Hành nghề Nhân sự / C&B');
  if (acc.departmentId === 'supply_wms') certs.push('Chứng chỉ An toàn Kho vận & 5S');
  if (acc.departmentId === 'marketing_ecom') certs.push('Google Ads & TikTok Shop Certified');
  if (acc.departmentId === 'sales') certs.push('Kỹ năng Đàm phán B2B & Quản lý Tuyến DMS');
  if (acc.departmentId === 'bod') certs.push('Chứng chỉ Quản trị Doanh nghiệp CEO');
  if (acc.departmentId === 'it_admin') certs.push('Chứng chỉ Bảo mật Hệ thống & ERP Admin');
  if (acc.departmentId === 'retail_ops') certs.push('Chứng chỉ Quản lý Cửa hàng Chuỗi & VSATTP');

  const benefits = [
    'BHXH — BHYT — BHTN đầy đủ theo luật',
    'Thưởng tháng 13 & KPI theo Quý',
    'Khám sức khỏe tổng quát định kỳ hằng năm',
    'Du lịch công ty & Team Building hằng năm',
    ...(isExec ? ['Bảo hiểm sức khỏe cao cấp PVI Care', 'Chính sách thưởng ESOP / Chia lợi nhuận'] : ['Bảo hiểm tai nạn 24/7']),
  ];

  const cccdNum = `079${birthYear % 100}${String(100000 + idx * 3187).slice(0, 7)}`;

  return {
    id: `hrp_${acc.employeeCode.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    employeeCode: acc.employeeCode,
    linkedUsername: acc.username,
    rbacRoleId: acc.roleId,
    fullName: acc.fullName,
    workEmail: acc.email,
    personalEmail: `${acc.username}.personal@gmail.com`,
    workPhone: acc.phone,
    departmentId: acc.departmentId,
    departmentName: acc.departmentName,
    jobTitle: acc.titleVi,
    managerName: acc.reportsTo,
    workLocation:
      acc.departmentId === 'supply_wms'
        ? 'Kho Tổng Miền Nam — TP. Thủ Đức'
        : acc.departmentId === 'retail_ops'
        ? 'Cửa hàng Flagship Quận 1 — TP.HCM'
        : 'Trụ sở chính NEXO — Quận 1, TP.HCM',
    contractType: isExec ? 'indefinite' : idx % 4 === 0 ? 'fixed_36m' : 'fixed_12m',
    hireDate: `${hireYear}-${birthMonth}-01`,
    employmentStatus: 'active',
    gender: idx % 2 === 0 ? 'male' : 'female',
    dateOfBirth: `${birthYear}-${birthMonth}-${birthDay}`,
    nationality: 'Việt Nam',
    nationalId: cccdNum,
    nationalIdIssueDate: '2022-05-15',
    nationalIdIssuePlace: 'Cục Cảnh sát QLHC về TTXH',
    passportNo: isExec ? `P0${String(8123400 + idx * 173)}` : undefined,
    personalTaxCode: `8${String(345610000 + idx * 9137).slice(0, 9)}`,
    socialInsuranceNo: `79${String(21456000 + idx * 4519).slice(0, 8)}`,
    healthInsuranceNo: `DN479${String(2145600000 + idx * 7123).slice(0, 10)}`,
    maritalStatus: isMarried ? 'married' : 'single',
    spouseName: isMarried ? (idx % 2 === 0 ? `Nguyễn Thị Minh Anh (${acc.employeeCode})` : `Trần Hoàng Quân (${acc.employeeCode})`) : undefined,
    dependentsCount: isMarried ? (idx % 2) + 1 : 0,
    hometown,
    permanentAddress: `Số ${12 + idx * 3} Đường Lê Lợi, ${hometown}`,
    currentAddress: `Số ${45 + idx * 2} Đường Nguyễn Thị Minh Khai, Quận ${(idx % 10) + 1}, TP.HCM`,
    emergencyContactName: isMarried ? 'Người thân gia đình (Vợ/Chồng)' : 'Phụ huynh (Cha/Mẹ)',
    emergencyContactPhone: `0988 ${String(200 + idx * 11).slice(0, 3)} ${String(400 + idx * 17).slice(0, 3)}`,
    emergencyContactRelation: isMarried ? 'Vợ / Chồng' : 'Cha / Mẹ',
    educationLevel: edu.level,
    major: edu.major,
    university: edu.school,
    graduationYear: String(birthYear + 22),
    certifications: certs,
    driverLicenseClass,
    driverLicenseNo: `${isDriver ? '7902' : '7901'}${String(51000000 + idx * 18423).slice(0, 8)}`,
    driverLicenseIssueDate: '2021-08-20',
    driverLicenseExpiryDate: driverLicenseClass === 'A1' ? 'Không thời hạn' : '2031-08-20',
    bankName: bank.name,
    bankAccountNo: `${bank.prefix}${String(450012 + idx * 7919).slice(0, 6)}`,
    bankAccountHolder: acc.fullName.toUpperCase(),
    bankBranch: bank.branch,
    baseSalaryVnd,
    positionAllowanceVnd: isExec ? 6_000_000 : 1_500_000,
    mealAllowanceVnd: 1_200_000,
    transportPhoneAllowanceVnd: isDriver || acc.departmentId === 'sales' ? 2_500_000 : 1_000_000,
    insuranceSalaryVnd: Math.min(baseSalaryVnd, 36_000_000),
    annualLeaveDays: isExec ? 15 : 12,
    benefits,
    assignedAssets: isExec
      ? 'MacBook Pro 14" · Điện thoại công vụ'
      : isDriver
      ? 'Xe tải 1.5T 51D-682.45 · Máy quét mã vạch cầm tay'
      : 'Laptop doanh nghiệp · Thẻ ra vào NFC',
    syncSource: 'company_org',
    lastSyncedAt: now,
    updatedAt: now,
  };
}

export function hydrateHrProfilesState(state: ErpSuiteState): ErpSuiteState {
  if (state.zeroInitialized) {
    if (!Array.isArray(state.employeeProfiles)) state.employeeProfiles = [];
    return state;
  }
  if (!Array.isArray(state.employeeProfiles) || state.employeeProfiles.length === 0) {
    state.employeeProfiles = COMPANY_DEMO_ACCOUNTS.map((acc, idx) =>
      buildSeedProfileFromCompanyAccount(acc, idx)
    );
  }
  return state;
}

export interface ErpHrProfileDeps extends ErpRouterDeps {
  readMembers: () => StoredMemberLike[];
}

export function registerErpHrProfileRoutes(app: express.Express, deps: ErpHrProfileDeps) {
  const readFullState = (): ErpSuiteState => {
    const raw = deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, {} as ErpSuiteState);
    return hydrateHrProfilesState(
      hydrateDeliveryOpsState(
        hydrateEnterpriseState(
          hydrateCatalogPricingState(
            hydrateWmsAcctProState(hydrateProcSalesProState(hydrateSupplyChainState(raw as ErpSuiteState)))
          )
        )
      )
    );
  };

  const saveFullState = (next: ErpSuiteState) => {
    next.stateVersion = (next.stateVersion || 1) + 1;
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // 1. Bi-directional Sync from Member Accounts (members.json) + 34 Company Org Accounts
  app.post('/api/erp/hr/profiles/sync-members', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const members = deps.readMembers();
    const now = new Date().toISOString();
    const profiles = [...(state.employeeProfiles || [])];
    const byEmail = new Map(profiles.map((p) => [p.workEmail.toLowerCase(), p]));
    const byUsername = new Map(
      profiles.filter((p) => p.linkedUsername).map((p) => [p.linkedUsername!.toLowerCase(), p])
    );

    let syncedExisting = 0;
    let addedFromMembers = 0;

    // Ensure all 34 company accounts exist in HR directory
    COMPANY_DEMO_ACCOUNTS.forEach((acc, idx) => {
      const existing =
        byEmail.get(acc.email.toLowerCase()) || byUsername.get(acc.username.toLowerCase());
      if (!existing) {
        const created = buildSeedProfileFromCompanyAccount(acc, idx);
        profiles.push(created);
        byEmail.set(created.workEmail.toLowerCase(), created);
        if (created.linkedUsername) byUsername.set(created.linkedUsername.toLowerCase(), created);
        addedFromMembers++;
      }
    });

    // Overlay real members.json accounts
    for (const m of members) {
      const match =
        byEmail.get((m.email || '').toLowerCase()) ||
        byUsername.get((m.username || '').toLowerCase());
      if (match) {
        match.linkedMemberId = m.id;
        match.linkedUsername = m.username;
        if (m.fullName) match.fullName = m.fullName;
        if (m.phone) match.workPhone = m.phone;
        match.employmentStatus = m.active ? match.employmentStatus || 'active' : 'resigned';
        match.lastSyncedAt = now;
        syncedExisting++;
      } else {
        const idx = profiles.length;
        const empCode = `NV-${String(idx + 1).padStart(3, '0')}`;
        const bank = SAMPLE_BANKS[idx % SAMPLE_BANKS.length];
        const newProf: ErpEmployeeProfile = {
          id: uid('hrp'),
          employeeCode: empCode,
          linkedMemberId: m.id,
          linkedUsername: m.username,
          fullName: m.fullName || m.username,
          workEmail: m.email || `${m.username}@nexo.vn`,
          workPhone: m.phone || '0909 000 000',
          departmentId: (m.squadCode || 'sales').toLowerCase(),
          departmentName: m.role === 'manager' ? 'Quản lý & Điều hành' : `Khối ${m.squadCode || 'Nghiệp vụ'}`,
          jobTitle: m.role === 'manager' ? 'Quản lý Hệ thống / Điều hành' : 'Chuyên viên Kinh doanh / Vận hành',
          managerName: 'Ban Giám đốc (BOD)',
          workLocation: 'Trụ sở chính NEXO — TP.HCM',
          contractType: 'indefinite',
          hireDate: (m.createdAt || now).slice(0, 10),
          employmentStatus: m.active ? 'active' : 'resigned',
          gender: 'male',
          dateOfBirth: '1993-06-15',
          nationality: 'Việt Nam',
          nationalId: `079093${String(200000 + idx * 1423).slice(0, 6)}`,
          nationalIdIssueDate: '2022-04-10',
          nationalIdIssuePlace: 'Cục Cảnh sát QLHC về TTXH',
          personalTaxCode: `8${String(412000000 + idx * 517).slice(0, 9)}`,
          socialInsuranceNo: `79${String(31200000 + idx * 819).slice(0, 8)}`,
          healthInsuranceNo: `DN479${String(3120000000 + idx * 913).slice(0, 10)}`,
          maritalStatus: 'single',
          dependentsCount: 0,
          hometown: 'TP. Hồ Chí Minh',
          permanentAddress: 'TP. Hồ Chí Minh',
          currentAddress: 'TP. Hồ Chí Minh',
          emergencyContactName: 'Người thân gia đình',
          emergencyContactPhone: '0909 111 222',
          emergencyContactRelation: 'Gia đình',
          educationLevel: 'bachelor',
          major: 'Quản trị Kinh doanh',
          university: 'ĐH Kinh tế TP.HCM',
          graduationYear: '2016',
          certifications: ['Chứng chỉ Nghiệp vụ NEXO ERP'],
          driverLicenseClass: 'A1',
          bankName: bank.name,
          bankAccountNo: `${bank.prefix}${String(710000 + idx * 331).slice(0, 6)}`,
          bankAccountHolder: (m.fullName || m.username).toUpperCase(),
          bankBranch: bank.branch,
          baseSalaryVnd: m.role === 'manager' ? 35_000_000 : 15_000_000,
          positionAllowanceVnd: m.role === 'manager' ? 5_000_000 : 1_000_000,
          mealAllowanceVnd: 1_200_000,
          transportPhoneAllowanceVnd: 1_000_000,
          insuranceSalaryVnd: m.role === 'manager' ? 28_000_000 : 12_000_000,
          annualLeaveDays: 12,
          benefits: ['BHXH — BHYT — BHTN đầy đủ', 'Thưởng tháng 13 & KPI'],
          syncSource: 'member_account',
          lastSyncedAt: now,
          updatedAt: now,
        };
        profiles.unshift(newProf);
        addedFromMembers++;
      }
    }

    state.employeeProfiles = profiles;
    saveFullState(state);
    res.json({
      ok: true,
      totalProfiles: profiles.length,
      syncedExisting,
      addedFromMembers,
      state,
    });
  });

  // 2. Create a new comprehensive Odoo HR Employee Profile
  app.post('/api/erp/hr/profiles', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const b = req.body ?? {};
    const fullName = clampStr(b.fullName, 140);
    if (!fullName) {
      res.status(400).json({ error: 'Vui lòng nhập Họ và tên nhân viên.' });
      return;
    }
    const state = readFullState();
    const now = new Date().toISOString();
    const nextCode =
      clampStr(b.employeeCode, 30) ||
      `NX-${String((state.employeeProfiles || []).length + 1).padStart(3, '0')}`;

    const profile: ErpEmployeeProfile = {
      id: uid('hrp'),
      employeeCode: nextCode,
      linkedMemberId: clampStr(b.linkedMemberId, 60) || undefined,
      linkedUsername: clampStr(b.linkedUsername, 60) || undefined,
      rbacRoleId: clampStr(b.rbacRoleId, 60) || undefined,
      fullName,
      workEmail: clampStr(b.workEmail, 120) || `${nextCode.toLowerCase()}@nexo.vn`,
      personalEmail: clampStr(b.personalEmail, 120) || undefined,
      workPhone: clampStr(b.workPhone, 30) || '',
      departmentId: clampStr(b.departmentId, 40) || 'sales',
      departmentName: clampStr(b.departmentName, 100) || 'Khối Kinh doanh',
      jobTitle: clampStr(b.jobTitle, 120) || 'Chuyên viên',
      managerName: clampStr(b.managerName, 120) || 'Trưởng phòng',
      workLocation: clampStr(b.workLocation, 160) || 'Trụ sở chính TP.HCM',
      contractType: (['indefinite', 'fixed_12m', 'fixed_36m', 'probation', 'collaborator'].includes(b.contractType)
        ? b.contractType
        : 'fixed_12m') as ErpEmployeeProfile['contractType'],
      hireDate: clampStr(b.hireDate, 10) || now.slice(0, 10),
      employmentStatus: (['active', 'probation', 'on_leave', 'resigned'].includes(b.employmentStatus)
        ? b.employmentStatus
        : 'active') as ErpEmployeeProfile['employmentStatus'],
      gender: (['male', 'female', 'other'].includes(b.gender) ? b.gender : 'male') as ErpEmployeeProfile['gender'],
      dateOfBirth: clampStr(b.dateOfBirth, 10) || '1995-01-01',
      nationality: clampStr(b.nationality, 60) || 'Việt Nam',
      nationalId: clampStr(b.nationalId, 30) || '',
      nationalIdIssueDate: clampStr(b.nationalIdIssueDate, 10) || '',
      nationalIdIssuePlace: clampStr(b.nationalIdIssuePlace, 140) || 'Cục Cảnh sát QLHC về TTXH',
      passportNo: clampStr(b.passportNo, 30) || undefined,
      personalTaxCode: clampStr(b.personalTaxCode, 30) || '',
      socialInsuranceNo: clampStr(b.socialInsuranceNo, 30) || '',
      healthInsuranceNo: clampStr(b.healthInsuranceNo, 30) || '',
      maritalStatus: (['single', 'married', 'divorced', 'widowed'].includes(b.maritalStatus)
        ? b.maritalStatus
        : 'single') as ErpEmployeeProfile['maritalStatus'],
      spouseName: clampStr(b.spouseName, 120) || undefined,
      dependentsCount: Math.round(clampNum(b.dependentsCount, 0, 20)),
      hometown: clampStr(b.hometown, 200) || '',
      permanentAddress: clampStr(b.permanentAddress, 240) || '',
      currentAddress: clampStr(b.currentAddress, 240) || '',
      emergencyContactName: clampStr(b.emergencyContactName, 120) || '',
      emergencyContactPhone: clampStr(b.emergencyContactPhone, 30) || '',
      emergencyContactRelation: clampStr(b.emergencyContactRelation, 60) || 'Gia đình',
      educationLevel: (['high_school', 'vocational', 'college', 'bachelor', 'master', 'phd'].includes(b.educationLevel)
        ? b.educationLevel
        : 'bachelor') as ErpEmployeeProfile['educationLevel'],
      major: clampStr(b.major, 140) || '',
      university: clampStr(b.university, 160) || '',
      graduationYear: clampStr(b.graduationYear, 10) || '',
      certifications: Array.isArray(b.certifications)
        ? b.certifications.map((x: unknown) => clampStr(x, 120)).filter(Boolean).slice(0, 15)
        : clampStr(b.certificationsText, 400)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
      driverLicenseClass: (['none', 'A1', 'A2', 'B1', 'B2', 'C', 'D', 'E', 'FC'].includes(b.driverLicenseClass)
        ? b.driverLicenseClass
        : 'A1') as ErpEmployeeProfile['driverLicenseClass'],
      driverLicenseNo: clampStr(b.driverLicenseNo, 40) || undefined,
      driverLicenseIssueDate: clampStr(b.driverLicenseIssueDate, 10) || undefined,
      driverLicenseExpiryDate: clampStr(b.driverLicenseExpiryDate, 30) || undefined,
      bankName: clampStr(b.bankName, 100) || '',
      bankAccountNo: clampStr(b.bankAccountNo, 50) || '',
      bankAccountHolder: clampStr(b.bankAccountHolder, 120) || fullName.toUpperCase(),
      bankBranch: clampStr(b.bankBranch, 120) || '',
      baseSalaryVnd: Math.round(clampNum(b.baseSalaryVnd, 0)),
      positionAllowanceVnd: Math.round(clampNum(b.positionAllowanceVnd, 0)),
      mealAllowanceVnd: Math.round(clampNum(b.mealAllowanceVnd, 0)),
      transportPhoneAllowanceVnd: Math.round(clampNum(b.transportPhoneAllowanceVnd, 0)),
      insuranceSalaryVnd: Math.round(clampNum(b.insuranceSalaryVnd, 0)),
      annualLeaveDays: Math.round(clampNum(b.annualLeaveDays ?? 12, 0, 45)),
      benefits: Array.isArray(b.benefits)
        ? b.benefits.map((x: unknown) => clampStr(x, 140)).filter(Boolean).slice(0, 20)
        : clampStr(b.benefitsText, 500)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
      assignedAssets: clampStr(b.assignedAssets, 200) || undefined,
      syncSource: 'hr_manual',
      updatedAt: now,
    };

    state.employeeProfiles = [profile, ...(state.employeeProfiles || [])];
    saveFullState(state);
    res.status(201).json({ ok: true, profile, state });
  });

  // 3. Update any field of an Odoo HR Employee Profile
  app.patch('/api/erp/hr/profiles/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const { id } = req.params;
    const b = req.body ?? {};
    const state = readFullState();
    const prof = (state.employeeProfiles || []).find((p) => p.id === id);
    if (!prof) {
      res.status(404).json({ error: 'Không tìm thấy hồ sơ nhân sự.' });
      return;
    }

    const strFields: Array<keyof ErpEmployeeProfile> = [
      'fullName', 'workEmail', 'personalEmail', 'workPhone', 'departmentId', 'departmentName',
      'jobTitle', 'managerName', 'workLocation', 'hireDate', 'dateOfBirth', 'nationality',
      'nationalId', 'nationalIdIssueDate', 'nationalIdIssuePlace', 'passportNo',
      'personalTaxCode', 'socialInsuranceNo', 'healthInsuranceNo', 'spouseName',
      'hometown', 'permanentAddress', 'currentAddress', 'emergencyContactName',
      'emergencyContactPhone', 'emergencyContactRelation', 'major', 'university',
      'graduationYear', 'driverLicenseNo', 'driverLicenseIssueDate', 'driverLicenseExpiryDate',
      'bankName', 'bankAccountNo', 'bankAccountHolder', 'bankBranch', 'assignedAssets',
    ];
    for (const k of strFields) {
      if (b[k] !== undefined) {
        (prof as unknown as Record<string, unknown>)[k] = clampStr(b[k], 240);
      }
    }
    if (b.contractType && ['indefinite', 'fixed_12m', 'fixed_36m', 'probation', 'collaborator'].includes(b.contractType)) {
      prof.contractType = b.contractType;
    }
    if (b.employmentStatus && ['active', 'probation', 'on_leave', 'resigned'].includes(b.employmentStatus)) {
      prof.employmentStatus = b.employmentStatus;
    }
    if (b.gender && ['male', 'female', 'other'].includes(b.gender)) {
      prof.gender = b.gender;
    }
    if (b.maritalStatus && ['single', 'married', 'divorced', 'widowed'].includes(b.maritalStatus)) {
      prof.maritalStatus = b.maritalStatus;
    }
    if (b.educationLevel && ['high_school', 'vocational', 'college', 'bachelor', 'master', 'phd'].includes(b.educationLevel)) {
      prof.educationLevel = b.educationLevel;
    }
    if (b.driverLicenseClass && ['none', 'A1', 'A2', 'B1', 'B2', 'C', 'D', 'E', 'FC'].includes(b.driverLicenseClass)) {
      prof.driverLicenseClass = b.driverLicenseClass;
    }
    if (b.dependentsCount !== undefined) prof.dependentsCount = Math.round(clampNum(b.dependentsCount, 0, 20));
    if (b.baseSalaryVnd !== undefined) prof.baseSalaryVnd = Math.round(clampNum(b.baseSalaryVnd, 0));
    if (b.positionAllowanceVnd !== undefined) prof.positionAllowanceVnd = Math.round(clampNum(b.positionAllowanceVnd, 0));
    if (b.mealAllowanceVnd !== undefined) prof.mealAllowanceVnd = Math.round(clampNum(b.mealAllowanceVnd, 0));
    if (b.transportPhoneAllowanceVnd !== undefined) prof.transportPhoneAllowanceVnd = Math.round(clampNum(b.transportPhoneAllowanceVnd, 0));
    if (b.insuranceSalaryVnd !== undefined) prof.insuranceSalaryVnd = Math.round(clampNum(b.insuranceSalaryVnd, 0));
    if (b.annualLeaveDays !== undefined) prof.annualLeaveDays = Math.round(clampNum(b.annualLeaveDays, 0, 45));
    if (Array.isArray(b.certifications)) {
      prof.certifications = b.certifications.map((x: unknown) => clampStr(x, 120)).filter(Boolean).slice(0, 15);
    }
    if (Array.isArray(b.benefits)) {
      prof.benefits = b.benefits.map((x: unknown) => clampStr(x, 140)).filter(Boolean).slice(0, 20);
    }
    prof.updatedAt = new Date().toISOString();

    saveFullState(state);
    res.json({ ok: true, profile: prof, state });
  });
}
