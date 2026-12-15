import React from 'react';
import { UserCheck } from 'lucide-react';
import { openEmployeeProfileModal } from '../../utils/erpEmployeeOrgChart';

export interface ErpEmployeeLinkProps {
  name?: string | null;
  employeeCode?: string;
  roleId?: string;
  email?: string;
  username?: string;
  className?: string;
  showIcon?: boolean;
  subtitle?: string;
}

/**
 * Reusable clickable employee trigger that opens the 360° Employee Dossier Modal
 * (HR profile, direct & indirect reporting tree, Sales SO, Debt/COD, Advances, Attendance).
 */
export const ErpEmployeeLink: React.FC<ErpEmployeeLinkProps> = ({
  name,
  employeeCode,
  roleId,
  email,
  username,
  className = '',
  showIcon = false,
  subtitle,
}) => {
  const display = (name || employeeCode || username || '').trim();
  if (!display) {
    return <span className="text-slate-400">—</span>;
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openEmployeeProfileModal({
          name: name || undefined,
          employeeCode: employeeCode || undefined,
          roleId: roleId || undefined,
          email: email || undefined,
          username: username || undefined,
        });
      }}
      title={`Xem hồ sơ 360° · Bán hàng · Công nợ · Tạm ứng · Tuyến cấp dưới của ${display}`}
      className={`inline-flex items-center gap-1 text-left font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 hover:underline decoration-emerald-500/70 underline-offset-2 transition-colors cursor-pointer ${className}`}
    >
      {showIcon && <UserCheck className="h-3.5 w-3.5 shrink-0 opacity-80" />}
      <span className="truncate">{display}</span>
      {subtitle && (
        <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 no-underline">
          ({subtitle})
        </span>
      )}
    </button>
  );
};
